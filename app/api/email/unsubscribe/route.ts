import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { escapeHtml } from '@/lib/email-format'
import { renderBrandedEmailHeader } from '@/lib/email-templates'

async function processUnsubscribe(token: string) {
    const [user, external] = await Promise.all([
        prisma.user.findUnique({
            where: { unsubscribeToken: token },
            select: { id: true, email: true, marketingOptOut: true },
        }),
        prisma.externalCandidate.findUnique({
            where: { unsubscribeToken: token },
            select: { id: true, email: true, unsubscribed: true },
        }),
    ])

    if (!user && !external) {
        return { found: false as const }
    }

    const email = (user?.email || external?.email || '').toLowerCase()

    // Idempotent suppression on ALL matching records (both User and ExternalCandidate if present)
    const ops: Promise<any>[] = []

    if (user && !user.marketingOptOut) {
        ops.push(
            prisma.user.update({
                where: { id: user.id },
                data: { marketingOptOut: true, jobAlerts: false },
            })
        )
    }

    if (external && !external.unsubscribed) {
        ops.push(
            prisma.$transaction([
                prisma.externalCandidate.update({
                    where: { id: external.id },
                    data: {
                        unsubscribed: true,
                        unsubscribedAt: new Date(),
                        suppressedReason: 'Self-unsubscribed via email link',
                    },
                }),
                prisma.externalCandidateAuditLog.create({
                    data: {
                        externalCandidateId: external.id,
                        action: 'UNSUBSCRIBED',
                        actorRole: 'CANDIDATE',
                        details: { via: 'unsubscribe_token' },
                    },
                }),
            ])
        )
    }

    // Also suppress any matching ExternalCandidate record if user clicked their User unsubscribe token
    if (user && !external) {
        ops.push(
            prisma.externalCandidate.updateMany({
                where: { email, unsubscribed: false },
                data: {
                    unsubscribed: true,
                    unsubscribedAt: new Date(),
                    suppressedReason: 'Unsubscribed via linked Hirezium account',
                },
            })
        )
    }

    if (ops.length > 0) {
        await Promise.all(ops)
    }

    return { found: true as const, email }
}

function renderUnsubscribeHtml(title: string, message: string) {
    return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>${escapeHtml(title)}</title></head>
<body style="margin:0;padding:24px;background:#FAF9F6;font-family:'Segoe UI',Tahoma,Geneva,Verdana,sans-serif;color:#061D29;">
  <div style="max-width:560px;margin:40px auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
    ${renderBrandedEmailHeader('Email Preferences')}
    <div style="padding:28px 24px;text-align:center;line-height:1.6;">
      <h2 style="color:#0B3048;margin:0 0 12px 0;font-size:20px;">${escapeHtml(title)}</h2>
      <p style="color:#475569;font-size:15px;margin:0;">${message}</p>
    </div>
  </div>
</body>
</html>`
}

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url)
        const token = searchParams.get('token')?.trim()

        if (!token) {
            return new NextResponse(
                renderUnsubscribeHtml(
                    'Invalid Unsubscribe Link',
                    'The unsubscribe link is missing a valid token.'
                ),
                { status: 400, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
            )
        }

        const res = await processUnsubscribe(token)
        if (!res.found) {
            return new NextResponse(
                renderUnsubscribeHtml(
                    'Link Not Recognized',
                    'This unsubscribe link is invalid or has already been replaced.'
                ),
                { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
            )
        }

        return new NextResponse(
            renderUnsubscribeHtml(
                'You Have Been Unsubscribed',
                `Promotional and recruitment campaign emails have been disabled for <strong>${escapeHtml(res.email)}</strong>. Transactional account and application updates will still be delivered.`
            ),
            { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        )
    } catch (error) {
        console.error('Unsubscribe GET error:', error)
        return new NextResponse(
            renderUnsubscribeHtml(
                'Unable to Process Request',
                'Please try again later or contact support@hirezium.com.'
            ),
            { status: 500, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        )
    }
}

// RFC 8058 One-Click Unsubscribe support
export async function POST(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url)
        const token = searchParams.get('token')?.trim()
        if (!token) {
            return NextResponse.json({ error: 'Token required' }, { status: 400 })
        }
        const res = await processUnsubscribe(token)
        if (!res.found) {
            return NextResponse.json({ error: 'Invalid token' }, { status: 404 })
        }
        return NextResponse.json({ unsubscribed: true })
    } catch (error) {
        console.error('Unsubscribe POST error:', error)
        return NextResponse.json({ error: 'Failed to unsubscribe' }, { status: 500 })
    }
}
