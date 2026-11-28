import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { hashPassword } from '@/lib/auth'
import { recruiterRegisterSchema } from '@/lib/validation'
import { ApprovalStatus, UserRole, InvitationStatus } from '@prisma/client'

export async function POST(request: NextRequest) {
    try {
        const body = await request.json()

        // Validate input
        const validatedData = recruiterRegisterSchema.parse(body)

        // Validate invitation token
        if (!validatedData.token) {
            return NextResponse.json(
                { error: 'Recruiter registration is by invitation only. A valid invitation token is required.' },
                { status: 403 }
            )
        }

        const invitation = await prisma.recruiterInvitation.findUnique({
            where: { token: validatedData.token },
        })

        if (!invitation) {
            return NextResponse.json(
                { error: 'Invalid invitation token. Registration is by invitation only.' },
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

        // Email must match the invited email
        if (validatedData.email.trim().toLowerCase() !== invitation.email.trim().toLowerCase()) {
            return NextResponse.json(
                { error: `Registration email (${validatedData.email}) must match the invited email (${invitation.email}).` },
                { status: 400 }
            )
        }

        // Check if user already exists
        const existingUser = await prisma.user.findUnique({
            where: { email: validatedData.email.trim().toLowerCase() },
        })

        if (existingUser) {
            return NextResponse.json(
                { error: 'A user with this email already exists' },
                { status: 400 }
            )
        }

        // Hash password
        const hashedPassword = await hashPassword(validatedData.password)

        // Create user with recruiter profile (APPROVED directly because admin invited them)
        const user = await prisma.user.create({
            data: {
                email: validatedData.email.trim().toLowerCase(),
                password: hashedPassword,
                role: UserRole.RECRUITER,
                approvalStatus: ApprovalStatus.APPROVED,
                recruiterProfile: {
                    create: {
                        companyName: validatedData.companyName,
                        companyWebsite: validatedData.companyWebsite || null,
                        phone: validatedData.phone,
                        location: validatedData.location,
                        designation: validatedData.designation,
                    },
                },
            },
            include: {
                recruiterProfile: true,
            },
        })

        // Mark invitation as accepted
        await prisma.recruiterInvitation.update({
            where: { id: invitation.id },
            data: {
                status: InvitationStatus.ACCEPTED,
            },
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
                { error: 'Invalid input', details: error.errors },
                { status: 400 }
            )
        }

        return NextResponse.json(
            { error: error.message || 'Failed to register' },
            { status: 500 }
        )
    }
}
