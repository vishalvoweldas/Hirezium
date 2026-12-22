import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { signTrackingToken, verifyTrackingToken, sanitizeInternalPath } from '@/lib/tracking-token'
import { getAppUrl } from '@/lib/email-config'

export const dynamic = 'force-dynamic'

const ATTRIBUTION_COOKIE_NAME = 'hz_campaign_attr'
const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 14 // 14 days

// GET /api/email/track/click?t=<signedToken>
// Validates HMAC token & purpose, records CLICK or APPLY_CLICK event, sets SIGNED HttpOnly cookie, redirects safely.
export async function GET(request: NextRequest) {
    const appUrl = getAppUrl()
    try {
        const { searchParams } = new URL(request.url)
        const token = searchParams.get('t')?.trim()
        if (!token) {
            return NextResponse.redirect(`${appUrl}/jobs`)
        }

        const payload = verifyTrackingToken(token, {
            expectedPurposes: ['APPLY', 'LINK'],
        })
        if (!payload) {
            return NextResponse.redirect(`${appUrl}/jobs`)
        }

        const safePath = sanitizeInternalPath(
            payload.u || (payload.j ? `/jobs/${payload.j}` : '/jobs')
        )

        // Verify campaign exists (and matches job if both present) before persisting attribution
        const campaign = await prisma.bulkEmailCampaign.findUnique({
            where: { id: payload.c },
            select: { id: true, jobId: true },
        })

        if (campaign) {
            const effectiveJobId =
                payload.j && (!campaign.jobId || campaign.jobId === payload.j)
                    ? payload.j
                    : campaign.jobId || null

            await prisma.campaignTrackingEvent.create({
                data: {
                    campaignId: campaign.id,
                    jobId: effectiveJobId,
                    recipientKey: payload.r,
                    eventType: payload.t === 'APPLY' ? 'APPLY_CLICK' : 'CLICK',
                    targetUrl: safePath,
                    ctaId: payload.ctaId ? String(payload.ctaId).slice(0, 80) : null,
                    ctaLabel: payload.ctaLabel ? String(payload.ctaLabel).slice(0, 120) : null,
                },
            })
        }

        // Preserve non-PII attribution parameters on destination URL
        const redirectUrl = new URL(safePath, appUrl)
        redirectUrl.searchParams.set('utm_source', 'email_campaign')
        redirectUrl.searchParams.set('utm_medium', 'email')
        redirectUrl.searchParams.set('utm_campaign', payload.c)

        const response = NextResponse.redirect(redirectUrl.toString())

        if (campaign) {
            const effectiveJobId =
                payload.j && (!campaign.jobId || campaign.jobId === payload.j)
                    ? payload.j
                    : campaign.jobId || undefined

            const signedCookieValue = signTrackingToken(
                {
                    c: campaign.id,
                    j: effectiveJobId,
                    r: payload.r,
                    t: 'ATTR',
                    s: 'email_campaign',
                },
                COOKIE_MAX_AGE_SECONDS
            )

            response.cookies.set(ATTRIBUTION_COOKIE_NAME, signedCookieValue, {
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                sameSite: 'lax',
                maxAge: COOKIE_MAX_AGE_SECONDS,
                path: '/',
            })
        }

        return response
    } catch (error) {
        console.error('Click tracking error:', error)
        return NextResponse.redirect(`${appUrl}/jobs`)
    }
}
