import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { hashPassword } from '@/lib/auth'
import { signupSchema } from '@/lib/validation'
import { ApprovalStatus, UserRole } from '@prisma/client'
import { calculateProfileCompletion } from '@/lib/utils'
import { getClientIp, enforceRateLimits, buildRateLimitResponse } from '@/lib/rate-limit'
import crypto from 'crypto'

export async function POST(request: NextRequest) {
    try {
        const clientIp = getClientIp(request)
        const ipLimit = await enforceRateLimits([
            {
                identifier: clientIp,
                rule: { namespace: 'auth:signup:ip', limit: 10, windowMs: 60 * 60 * 1000 },
            },
        ])
        if (!ipLimit.allowed) {
            return buildRateLimitResponse(
                ipLimit,
                'Too many signup attempts from this network. Please try again later.'
            )
        }

        const body = await request.json()

        // Validate input
        const validatedData = signupSchema.parse(body)
        const normalizedEmail = validatedData.email.trim().toLowerCase()

        const acctLimit = await enforceRateLimits([
            {
                identifier: normalizedEmail,
                rule: { namespace: 'auth:signup:acct', limit: 5, windowMs: 60 * 60 * 1000 },
            },
        ])
        if (!acctLimit.allowed) {
            return buildRateLimitResponse(
                acctLimit,
                'Too many signup attempts. Please try again later.'
            )
        }

        // Check if user already exists (case-insensitive)
        const existingUser = await prisma.user.findFirst({
            where: { email: { equals: normalizedEmail, mode: 'insensitive' } },
        })

        if (existingUser) {
            return NextResponse.json(
                { error: 'User with this email already exists' },
                { status: 400 }
            )
        }

        // Hash password
        const hashedPassword = await hashPassword(validatedData.password)

        // Create user with candidate profile
        const user = await prisma.user.create({
            data: {
                email: normalizedEmail,
                password: hashedPassword,
                role: UserRole.CANDIDATE,
                approvalStatus: ApprovalStatus.APPROVED,
                unsubscribeToken: crypto.randomBytes(24).toString('hex'),
                candidateProfile: {
                    create: {
                        firstName: validatedData.firstName,
                        lastName: validatedData.lastName,
                        phone: validatedData.phone,
                        location: validatedData.location,
                        skills: [],
                        profileCompletion: 0,
                    },
                },
            },
            include: {
                candidateProfile: true,
            },
        })

        // Calculate profile completion
        if (user.candidateProfile) {
            const completion = calculateProfileCompletion(user.candidateProfile)
            await prisma.candidateProfile.update({
                where: { id: user.candidateProfile.id },
                data: { profileCompletion: completion },
            })
        }

        // Flag any matching UNREGISTERED ExternalCandidate record as LINK_PENDING
        // Never overwrites the new user's profile and never creates job applications.
        let externalLinkPending = false
        try {
            const matchingExternal = await prisma.externalCandidate.findUnique({
                where: { email: normalizedEmail },
                select: { id: true, status: true },
            })
            if (matchingExternal && matchingExternal.status === 'UNREGISTERED') {
                await prisma.$transaction([
                    prisma.externalCandidate.update({
                        where: { id: matchingExternal.id },
                        data: { status: 'LINK_PENDING' },
                    }),
                    prisma.externalCandidateAuditLog.create({
                        data: {
                            externalCandidateId: matchingExternal.id,
                            action: 'REGISTRATION_MATCH_PENDING',
                            actorId: user.id,
                            actorRole: user.role,
                            details: { note: 'Matching candidate registered; awaiting verified link confirmation.' },
                        },
                    }),
                ])
                externalLinkPending = true
            }
        } catch (extErr) {
            console.error('External candidate link check error (non-blocking):', extErr)
        }

        return NextResponse.json(
            {
                message: 'Account created successfully',
                externalLinkPending,
                user: {
                    id: user.id,
                    email: user.email,
                    role: user.role,
                },
            },
            { status: 201 }
        )
    } catch (error: any) {
        console.error('Signup error:', error)

        if (error.name === 'ZodError') {
            return NextResponse.json(
                { error: 'Invalid input', details: error.issues },
                { status: 400 }
            )
        }

        return NextResponse.json(
            { error: 'Failed to create account' },
            { status: 500 }
        )
    }
}
