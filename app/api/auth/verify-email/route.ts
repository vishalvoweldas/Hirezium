import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth, AuthenticatedRequest } from '@/lib/middleware'
import { queueAndSendEmail, getAppUrl } from '@/lib/email'
import { escapeHtml } from '@/lib/email-format'
import { renderBrandedEmailHeader } from '@/lib/email-templates'
import crypto from 'crypto'

const VERIFY_EXPIRY_MS = 24 * 60 * 60 * 1000 // 24 hours
const RESEND_COOLDOWN_MS = 60 * 1000 // 60 seconds

// POST /api/auth/verify-email - Send or resend verification email to authenticated user
async function sendVerificationHandler(request: AuthenticatedRequest) {
    try {
        const user = await prisma.user.findUnique({
            where: { id: request.user!.userId },
            select: {
                id: true,
                email: true,
                emailVerified: true,
                emailVerificationRequestedAt: true,
            },
        })

        if (!user) {
            return NextResponse.json({ error: 'User not found' }, { status: 404 })
        }

        if (user.emailVerified) {
            return NextResponse.json({
                message: 'Your email address is already verified.',
                alreadyVerified: true,
            })
        }

        if (user.emailVerificationRequestedAt) {
            const elapsed = Date.now() - new Date(user.emailVerificationRequestedAt).getTime()
            if (elapsed < RESEND_COOLDOWN_MS) {
                return NextResponse.json(
                    { error: 'Please wait a minute before requesting another verification email.' },
                    { status: 429 }
                )
            }
        }

        const rawToken = crypto.randomBytes(32).toString('hex')
        const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex')
        const now = new Date()
        const expiresAt = new Date(now.getTime() + VERIFY_EXPIRY_MS)

        await prisma.user.update({
            where: { id: user.id },
            data: {
                emailVerificationTokenHash: tokenHash,
                emailVerificationExpiresAt: expiresAt,
                emailVerificationRequestedAt: now,
            },
        })

        const verifyUrl = `${getAppUrl()}/api/auth/verify-email?token=${rawToken}`
        const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:16px;background:#FAF9F6;font-family:'Segoe UI',Tahoma,Geneva,Verdana,sans-serif;color:#061D29;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
    ${renderBrandedEmailHeader('Email Verification')}
    <div style="padding:28px 24px;line-height:1.6;font-size:15px;color:#1e293b;">
      <h2 style="color:#0B3048;margin:0 0 12px 0;">Verify Your Email Address</h2>
      <p>Please confirm your email address to complete your Hirezium account verification. This link expires in 24 hours and can only be used once.</p>
      <div style="text-align:center;margin:28px 0;">
        <a href="${escapeHtml(verifyUrl)}" style="background-color:#0B3048;color:#FAF9F6;padding:13px 26px;text-decoration:none;border-radius:8px;font-weight:600;display:inline-block;">Verify Email</a>
      </div>
    </div>
  </div>
</body>
</html>`

        const dispatch = await queueAndSendEmail({
            eventType: 'EMAIL_VERIFICATION',
            recipient: user.email,
            subject: 'Verify your Hirezium email address',
            templateId: 'email_verification',
            html,
            text: `Verify your Hirezium email address (expires in 24 hours): ${verifyUrl}`,
            isTransactional: true,
        })

        return NextResponse.json({
            message: 'Verification email has been queued.',
            emailSent: dispatch.accepted,
        })
    } catch (error) {
        console.error('Send email verification error:', error)
        return NextResponse.json({ error: 'Failed to send verification email' }, { status: 500 })
    }
}

// GET /api/auth/verify-email?token=... - Single-use email verification endpoint
export async function GET(request: NextRequest) {
    const appUrl = getAppUrl()
    try {
        const { searchParams } = new URL(request.url)
        const token = searchParams.get('token')?.trim()
        if (!token) {
            return NextResponse.redirect(`${appUrl}/candidate/home?verified=invalid`)
        }

        const tokenHash = crypto.createHash('sha256').update(token).digest('hex')
        const user = await prisma.user.findFirst({
            where: {
                emailVerificationTokenHash: tokenHash,
                emailVerificationExpiresAt: { gt: new Date() },
            },
            select: { id: true },
        })

        if (!user) {
            return NextResponse.redirect(`${appUrl}/candidate/home?verified=expired`)
        }

        await prisma.user.update({
            where: { id: user.id },
            data: {
                emailVerified: true,
                emailVerifiedAt: new Date(),
                emailVerificationTokenHash: null,
                emailVerificationExpiresAt: null,
            },
        })

        return NextResponse.redirect(`${appUrl}/candidate/home?verified=success`)
    } catch (error) {
        console.error('Verify email GET error:', error)
        return NextResponse.redirect(`${appUrl}/candidate/home?verified=error`)
    }
}

export const POST = requireAuth(sendVerificationHandler)
