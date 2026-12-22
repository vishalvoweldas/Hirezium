import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireRole, AuthenticatedRequest } from '@/lib/middleware'
import { UserRole, InvitationStatus } from '@prisma/client'
import { inviteRecruiterSchema } from '@/lib/validation'
import { sendRecruiterInvitationEmail, getAppUrl } from '@/lib/email'
import crypto from 'crypto'

function hashInvitationToken(rawToken: string): string {
    return crypto.createHash('sha256').update(rawToken).digest('hex')
}

// GET /api/admin/recruiters/invite - List invitations (never exposing raw tokens)
async function getInvitationsHandler(_request: AuthenticatedRequest) {
    try {
        const invitations = await prisma.recruiterInvitation.findMany({
            select: {
                id: true,
                email: true,
                companyName: true,
                status: true,
                invitedBy: true,
                expiresAt: true,
                revokedAt: true,
                lastSentAt: true,
                sendCount: true,
                createdAt: true,
                updatedAt: true,
            },
            orderBy: { createdAt: 'desc' },
        })

        // Fetch latest email delivery status per invitation
        const invitationIds = invitations.map((i) => i.id)
        const emailLogs = invitationIds.length > 0
            ? await prisma.emailNotification.findMany({
                where: { invitationId: { in: invitationIds } },
                orderBy: { createdAt: 'desc' },
                select: {
                    invitationId: true,
                    status: true,
                    lastError: true,
                    acceptedAt: true,
                    createdAt: true,
                },
            })
            : []

        const latestEmailByInvite = new Map<string, typeof emailLogs[number]>()
        for (const log of emailLogs) {
            if (log.invitationId && !latestEmailByInvite.has(log.invitationId)) {
                latestEmailByInvite.set(log.invitationId, log)
            }
        }

        const now = new Date()
        const formatted = invitations.map((inv) => {
            const emailLog = latestEmailByInvite.get(inv.id)
            return {
                ...inv,
                isExpired: inv.status === InvitationStatus.PENDING && new Date(inv.expiresAt) < now,
                emailDeliveryStatus: emailLog?.status || null,
                emailLastError: emailLog?.lastError || null,
            }
        })

        return NextResponse.json({ invitations: formatted })
    } catch (error) {
        console.error('Get recruiter invitations error:', error)
        return NextResponse.json(
            { error: 'Failed to fetch invitations' },
            { status: 500 }
        )
    }
}

// POST /api/admin/recruiters/invite - Create and send recruiter invitation
async function createInvitationHandler(request: AuthenticatedRequest) {
    try {
        const body = await request.json()
        const validatedData = inviteRecruiterSchema.parse(body)
        const email = validatedData.email.trim().toLowerCase()
        const companyName = validatedData.companyName?.trim() || null
        const allowResend = Boolean(body.resend)

        // Check if a user with this email already exists
        const existingUser = await prisma.user.findFirst({
            where: { email: { equals: email, mode: 'insensitive' } },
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

        const existingInvite = await prisma.recruiterInvitation.findUnique({
            where: { email },
        })

        if (
            existingInvite &&
            existingInvite.status === InvitationStatus.PENDING &&
            new Date(existingInvite.expiresAt) > new Date() &&
            !allowResend
        ) {
            return NextResponse.json(
                {
                    error: 'An active pending invitation already exists for this email. Use Resend to send a fresh invitation.',
                    existingInvitationId: existingInvite.id,
                },
                { status: 409 }
            )
        }

        const rawToken = crypto.randomBytes(32).toString('hex')
        const tokenHash = hashInvitationToken(rawToken)
        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days
        const now = new Date()

        const invitation = await prisma.recruiterInvitation.upsert({
            where: { email },
            update: {
                token: tokenHash,
                tokenHash,
                companyName,
                status: InvitationStatus.PENDING,
                expiresAt,
                revokedAt: null,
                lastSentAt: now,
                sendCount: { increment: 1 },
                invitedBy: request.user?.email || 'admin',
            },
            create: {
                email,
                token: tokenHash,
                tokenHash,
                companyName,
                status: InvitationStatus.PENDING,
                expiresAt,
                lastSentAt: now,
                sendCount: 1,
                invitedBy: request.user?.email || 'admin',
            },
            select: {
                id: true,
                email: true,
                companyName: true,
                status: true,
                invitedBy: true,
                expiresAt: true,
                lastSentAt: true,
                sendCount: true,
                createdAt: true,
            },
        })

        const baseUrl = getAppUrl()
        const invitationLink = `${baseUrl}/auth/recruiter-register?token=${rawToken}`

        const dispatch = await sendRecruiterInvitationEmail(
            email,
            invitationLink,
            companyName || undefined,
            invitation.id
        )

        return NextResponse.json(
            {
                message: dispatch.accepted
                    ? `Invitation created and emailed to ${email}`
                    : `Invitation created, but email delivery failed: ${dispatch.error || 'SMTP error'}`,
                invitation,
                emailSent: dispatch.accepted,
                emailStatus: dispatch.status,
                notificationId: dispatch.notificationId,
            },
            { status: 201 }
        )
    } catch (error: any) {
        console.error('Create invitation error:', error)
        if (error.name === 'ZodError') {
            return NextResponse.json(
                { error: 'Invalid input', details: error.issues },
                { status: 400 }
            )
        }
        return NextResponse.json(
            { error: error.message || 'Failed to send invitation' },
            { status: 500 }
        )
    }
}

// PATCH /api/admin/recruiters/invite - Resend or revoke an invitation
async function updateInvitationHandler(request: AuthenticatedRequest) {
    try {
        const body = await request.json()
        const { id, action } = body

        if (!id || !['RESEND', 'REVOKE'].includes(action)) {
            return NextResponse.json(
                { error: 'Valid invitation id and action (RESEND or REVOKE) are required' },
                { status: 400 }
            )
        }

        const existing = await prisma.recruiterInvitation.findUnique({ where: { id } })
        if (!existing) {
            return NextResponse.json({ error: 'Invitation not found' }, { status: 404 })
        }

        if (action === 'REVOKE') {
            const updated = await prisma.recruiterInvitation.update({
                where: { id },
                data: {
                    status: InvitationStatus.REVOKED,
                    revokedAt: new Date(),
                },
                select: {
                    id: true,
                    email: true,
                    status: true,
                    revokedAt: true,
                },
            })
            return NextResponse.json({ message: 'Invitation revoked', invitation: updated })
        }

        // RESEND
        if (existing.status === InvitationStatus.ACCEPTED) {
            return NextResponse.json(
                { error: 'Cannot resend an invitation that has already been accepted' },
                { status: 400 }
            )
        }

        const rawToken = crypto.randomBytes(32).toString('hex')
        const tokenHash = hashInvitationToken(rawToken)
        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)

        const updated = await prisma.recruiterInvitation.update({
            where: { id },
            data: {
                token: tokenHash,
                tokenHash,
                status: InvitationStatus.PENDING,
                expiresAt,
                revokedAt: null,
                lastSentAt: new Date(),
                sendCount: { increment: 1 },
            },
            select: {
                id: true,
                email: true,
                companyName: true,
                status: true,
                expiresAt: true,
                lastSentAt: true,
                sendCount: true,
            },
        })

        const invitationLink = `${getAppUrl()}/auth/recruiter-register?token=${rawToken}`
        const dispatch = await sendRecruiterInvitationEmail(
            updated.email,
            invitationLink,
            updated.companyName || undefined,
            updated.id
        )

        return NextResponse.json({
            message: dispatch.accepted
                ? `Invitation resent to ${updated.email}`
                : `Invitation updated, but email delivery failed: ${dispatch.error || 'SMTP error'}`,
            invitation: updated,
            emailSent: dispatch.accepted,
            emailStatus: dispatch.status,
            notificationId: dispatch.notificationId,
        })
    } catch (error) {
        console.error('Update invitation error:', error)
        return NextResponse.json({ error: 'Failed to update invitation' }, { status: 500 })
    }
}

// DELETE /api/admin/recruiters/invite - Revoke an invitation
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

        await prisma.recruiterInvitation.update({
            where: { id },
            data: {
                status: InvitationStatus.REVOKED,
                revokedAt: new Date(),
            },
        })

        return NextResponse.json({ message: 'Invitation revoked successfully' })
    } catch (error) {
        console.error('Revoke invitation error:', error)
        return NextResponse.json(
            { error: 'Failed to revoke invitation' },
            { status: 500 }
        )
    }
}

export const GET = requireRole([UserRole.ADMIN])(getInvitationsHandler)
export const POST = requireRole([UserRole.ADMIN])(createInvitationHandler)
export const PATCH = requireRole([UserRole.ADMIN])(updateInvitationHandler)
export const DELETE = requireRole([UserRole.ADMIN])(deleteInvitationHandler)
