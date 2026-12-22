import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireRole, AuthenticatedRequest } from '@/lib/middleware'
import { UserRole, ExternalCandidateStatus } from '@prisma/client'

// GET /api/candidate/link-external - Check if verified user has a matching external recruitment profile.
// Does NOT expose imported personal details before email verification!
async function checkExternalLinkHandler(request: AuthenticatedRequest) {
    try {
        const user = await prisma.user.findUnique({
            where: { id: request.user!.userId },
            select: { id: true, email: true, emailVerified: true },
        })
        if (!user) {
            return NextResponse.json({ error: 'User not found' }, { status: 404 })
        }

        const record = await prisma.externalCandidate.findUnique({
            where: { email: user.email.trim().toLowerCase() },
            select: {
                id: true,
                status: true,
                linkedUserId: true,
                linkedAt: true,
                source: true,
                fullName: true,
                city: true,
            },
        })

        // Do not reveal existence or details of external records prior to email verification
        if (!user.emailVerified) {
            return NextResponse.json({
                emailVerified: false,
                hasMatch: false,
                record: null,
            })
        }

        return NextResponse.json({
            emailVerified: true,
            hasMatch: Boolean(record),
            alreadyLinked: Boolean(record && record.linkedUserId === user.id && record.status === ExternalCandidateStatus.REGISTERED),
            record: record
                ? {
                    id: record.id,
                    status: record.status,
                    linkedAt: record.linkedAt,
                    source: record.source,
                }
                : null,
        })
    } catch (error) {
        console.error('Check external link error:', error)
        return NextResponse.json({ error: 'Failed to check external candidate link' }, { status: 500 })
    }
}

// POST /api/candidate/link-external - Securely link matching ExternalCandidate record ONLY after email verification.
async function linkExternalHandler(request: AuthenticatedRequest) {
    try {
        const user = await prisma.user.findUnique({
            where: { id: request.user!.userId },
            select: { id: true, email: true, role: true, emailVerified: true },
        })
        if (!user) {
            return NextResponse.json({ error: 'User not found' }, { status: 404 })
        }

        if (!user.emailVerified) {
            return NextResponse.json(
                { error: 'Please verify your email address before linking an external recruitment profile.' },
                { status: 403 }
            )
        }

        const normalizedEmail = user.email.trim().toLowerCase()
        const existing = await prisma.externalCandidate.findUnique({
            where: { email: normalizedEmail },
        })

        if (!existing) {
            return NextResponse.json({ error: 'No matching external candidate record found' }, { status: 404 })
        }

        if (existing.linkedUserId && existing.linkedUserId !== user.id) {
            return NextResponse.json(
                { error: 'This external candidate record is already linked to another account' },
                { status: 409 }
            )
        }

        if (existing.status === ExternalCandidateStatus.REGISTERED && existing.linkedUserId === user.id) {
            return NextResponse.json({
                message: 'External candidate record is already linked to your account.',
                alreadyLinked: true,
            })
        }

        await prisma.$transaction(async (tx) => {
            await tx.externalCandidate.update({
                where: { id: existing.id },
                data: {
                    status: ExternalCandidateStatus.REGISTERED,
                    linkedUserId: user.id,
                    linkedAt: new Date(),
                },
            })

            await tx.externalCandidateAuditLog.create({
                data: {
                    externalCandidateId: existing.id,
                    action: 'LINKED_TO_ACCOUNT',
                    actorId: user.id,
                    actorRole: user.role,
                    details: {
                        previousStatus: existing.status,
                        newStatus: ExternalCandidateStatus.REGISTERED,
                        verifiedEmail: true,
                    },
                },
            })
        })

        return NextResponse.json({
            message: 'Your external recruitment profile has been securely linked to your Hirezium account.',
            linked: true,
        })
    } catch (error) {
        console.error('Link external candidate error:', error)
        return NextResponse.json({ error: 'Failed to link external candidate record' }, { status: 500 })
    }
}

export const GET = requireRole([UserRole.CANDIDATE, UserRole.ADMIN])(checkExternalLinkHandler)
export const POST = requireRole([UserRole.CANDIDATE, UserRole.ADMIN])(linkExternalHandler)
