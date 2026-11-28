import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireRole, AuthenticatedRequest } from '@/lib/middleware'
import { UserRole, InvitationStatus } from '@prisma/client'
import { inviteRecruiterSchema } from '@/lib/validation'
import { sendRecruiterInvitationEmail } from '@/lib/email'
import crypto from 'crypto'

// GET /api/admin/recruiters/invite - Get all recruiter invitations
async function getInvitationsHandler(request: AuthenticatedRequest) {
    try {
        const invitations = await prisma.recruiterInvitation.findMany({
            orderBy: { createdAt: 'desc' },
        })

        // Check and mark expired invitations in response
        const now = new Date()
        const formatted = invitations.map((inv) => ({
            ...inv,
            isExpired: inv.status === InvitationStatus.PENDING && new Date(inv.expiresAt) < now,
        }))

        return NextResponse.json({ invitations: formatted })
    } catch (error) {
        console.error('Get recruiter invitations error:', error)
        return NextResponse.json(
            { error: 'Failed to fetch invitations' },
            { status: 500 }
        )
    }
}

// POST /api/admin/recruiters/invite - Create and send recruiter invitation email
async function createInvitationHandler(request: AuthenticatedRequest) {
    try {
        const body = await request.json()
        const validatedData = inviteRecruiterSchema.parse(body)
        const email = validatedData.email.trim().toLowerCase()
        const companyName = validatedData.companyName?.trim() || null

        // Check if a user with this email already exists
        const existingUser = await prisma.user.findUnique({
            where: { email },
            include: { recruiterProfile: true },
        })

        if (existingUser) {
            if (existingUser.role === UserRole.RECRUITER) {
                return NextResponse.json(
                    { error: 'A recruiter with this email already exists' },
                    { status: 400 }
                )
            }
            return NextResponse.json(
                { error: `A user with this email already exists as a ${existingUser.role.toLowerCase()}` },
                { status: 400 }
            )
        }

        // Generate a cryptographically secure token
        const token = crypto.randomBytes(32).toString('hex')
        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days

        // Upsert invitation (if previously invited, refresh token and validity)
        const invitation = await prisma.recruiterInvitation.upsert({
            where: { email },
            update: {
                token,
                companyName,
                status: InvitationStatus.PENDING,
                expiresAt,
                invitedBy: request.user?.email || 'admin',
            },
            create: {
                email,
                token,
                companyName,
                status: InvitationStatus.PENDING,
                expiresAt,
                invitedBy: request.user?.email || 'admin',
            },
        })

        // Build invitation link
        const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
        const invitationLink = `${baseUrl}/auth/recruiter-register?token=${token}`

        // Send invitation email
        let emailSent = true
        let emailError: string | null = null
        try {
            await sendRecruiterInvitationEmail(email, invitationLink, companyName || undefined)
        } catch (mailErr: any) {
            console.error('Failed to send recruiter invitation email:', mailErr)
            emailSent = false
            emailError = mailErr?.message || 'Failed to dispatch email'
        }

        return NextResponse.json(
            {
                message: emailSent
                    ? `Invitation sent successfully to ${email}`
                    : `Invitation created, but email could not be delivered: ${emailError}`,
                invitation,
                invitationLink,
                emailSent,
            },
            { status: 201 }
        )
    } catch (error: any) {
        console.error('Create invitation error:', error)
        if (error.name === 'ZodError') {
            return NextResponse.json(
                { error: 'Invalid input', details: error.errors },
                { status: 400 }
            )
        }
        return NextResponse.json(
            { error: error.message || 'Failed to send invitation' },
            { status: 500 }
        )
    }
}

// DELETE /api/admin/recruiters/invite - Delete/revoke an invitation
async function deleteInvitationHandler(request: AuthenticatedRequest) {
    try {
        const { searchParams } = new URL(request.url)
        const id = searchParams.get('id')

        if (!id) {
            return NextResponse.json(
                { error: 'Invitation ID is required' },
                { status: 400 }
            )
        }

        await prisma.recruiterInvitation.delete({
            where: { id },
        })

        return NextResponse.json({ message: 'Invitation deleted successfully' })
    } catch (error) {
        console.error('Delete invitation error:', error)
        return NextResponse.json(
            { error: 'Failed to delete invitation' },
            { status: 500 }
        )
    }
}

export const GET = requireRole([UserRole.ADMIN])(getInvitationsHandler)
export const POST = requireRole([UserRole.ADMIN])(createInvitationHandler)
export const DELETE = requireRole([UserRole.ADMIN])(deleteInvitationHandler)
