import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { hashPassword } from '@/lib/auth'
import { recruiterRegisterSchema } from '@/lib/validation'
import { ApprovalStatus, UserRole, InvitationStatus } from '@prisma/client'
import crypto from 'crypto'

export async function POST(request: NextRequest) {
    try {
        const body = await request.json()
        const validatedData = recruiterRegisterSchema.parse(body)
        const rawToken = validatedData.token.trim()
        const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex')
        const normalizedEmail = validatedData.email.trim().toLowerCase()

        const invitation = await prisma.recruiterInvitation.findFirst({
            where: {
                OR: [{ tokenHash }, { token: tokenHash }, { token: rawToken }],
            },
        })

        if (!invitation) {
            return NextResponse.json(
                { error: 'Invalid invitation token. Registration is by invitation only.' },
                { status: 403 }
            )
        }

        if (invitation.status === InvitationStatus.REVOKED) {
            return NextResponse.json(
                { error: 'This invitation has been revoked by an administrator.' },
                { status: 403 }
            )
        }

        if (invitation.status === InvitationStatus.ACCEPTED) {
            return NextResponse.json(
                { error: 'This invitation has already been used to register an account.' },
                { status: 400 }
            )
        }

        if (invitation.status === InvitationStatus.EXPIRED || new Date(invitation.expiresAt) < new Date()) {
            return NextResponse.json(
                { error: 'This invitation has expired. Please ask your administrator to send a new invitation.' },
                { status: 400 }
            )
        }

        if (normalizedEmail !== invitation.email.trim().toLowerCase()) {
            return NextResponse.json(
                { error: `Registration email (${normalizedEmail}) must match the invited email (${invitation.email}).` },
                { status: 400 }
            )
        }

        const existingUser = await prisma.user.findFirst({
            where: { email: { equals: normalizedEmail, mode: 'insensitive' } },
        })

        if (existingUser) {
            return NextResponse.json(
                { error: 'A user with this email already exists' },
                { status: 400 }
            )
        }

        const hashedPassword = await hashPassword(validatedData.password)

        const user = await prisma.$transaction(async (tx) => {
            const created = await tx.user.create({
                data: {
                    email: normalizedEmail,
                    password: hashedPassword,
                    role: UserRole.RECRUITER,
                    approvalStatus: ApprovalStatus.APPROVED,
                    unsubscribeToken: crypto.randomBytes(24).toString('hex'),
                    recruiterProfile: {
                        create: {
                            companyName: validatedData.companyName.trim(),
                            companyWebsite: validatedData.companyWebsite || null,
                            phone: validatedData.phone?.trim() || null,
                            location: validatedData.location?.trim() || null,
                            designation: validatedData.designation?.trim() || null,
                        },
                    },
                },
                include: {
                    recruiterProfile: true,
                },
            })

            await tx.recruiterInvitation.update({
                where: { id: invitation.id },
                data: {
                    status: InvitationStatus.ACCEPTED,
                },
            })

            return created
        })

        return NextResponse.json(
            {
                message: 'Recruiter account created successfully! You can now log in.',
                user: {
                    id: user.id,
                    email: user.email,
                    role: user.role,
                    approvalStatus: user.approvalStatus,
                },
            },
            { status: 201 }
        )
    } catch (error: any) {
        console.error('Recruiter registration error:', error)

        if (error.name === 'ZodError') {
            return NextResponse.json(
                { error: 'Invalid input', details: error.issues },
                { status: 400 }
            )
        }

        return NextResponse.json(
            { error: error.message || 'Failed to register' },
            { status: 500 }
        )
    }
}
