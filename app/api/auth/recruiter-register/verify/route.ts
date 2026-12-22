import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { InvitationStatus } from '@prisma/client'
import crypto from 'crypto'

// GET /api/auth/recruiter-register/verify?token=... - Verify invitation token
export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url)
        const token = searchParams.get('token')?.trim()

        if (!token) {
            return NextResponse.json(
                { valid: false, error: 'Invitation token is missing' },
                { status: 400 }
            )
        }

        const tokenHash = crypto.createHash('sha256').update(token).digest('hex')

        const invitation = await prisma.recruiterInvitation.findFirst({
            where: {
                OR: [{ tokenHash }, { token: tokenHash }, { token }],
            },
        })

        if (!invitation) {
            return NextResponse.json(
                { valid: false, error: 'Invalid invitation token' },
                { status: 404 }
            )
        }

        if (invitation.status === InvitationStatus.REVOKED) {
            return NextResponse.json(
                { valid: false, error: 'This invitation has been revoked by the administrator' },
                { status: 400 }
            )
        }

        if (invitation.status === InvitationStatus.ACCEPTED) {
            return NextResponse.json(
                { valid: false, error: 'This invitation has already been used to create an account' },
                { status: 400 }
            )
        }

        if (invitation.status === InvitationStatus.EXPIRED || new Date(invitation.expiresAt) < new Date()) {
            return NextResponse.json(
                { valid: false, error: 'This invitation has expired. Please ask the administrator to resend the invitation.' },
                { status: 400 }
            )
        }

        return NextResponse.json({
            valid: true,
            email: invitation.email,
            companyName: invitation.companyName || '',
        })
    } catch (error) {
        console.error('Verify invitation token error:', error)
        return NextResponse.json(
            { valid: false, error: 'Failed to verify invitation token' },
            { status: 500 }
        )
    }
}
