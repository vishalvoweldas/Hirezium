import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyTrackingToken } from '@/lib/tracking-token'

export const dynamic = 'force-dynamic'

// 1x1 transparent GIF
const TRANSPARENT_GIF = Buffer.from(
    'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
    'base64'
)

// GET /api/email/track/open?t=<signedToken>
// Validates HMAC token, purpose ('OPEN'), expiration, and campaign existence before recording OPEN.
export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url)
        const token = searchParams.get('t')?.trim()
        if (token) {
            const payload = verifyTrackingToken(token, { expectedPurposes: ['OPEN'] })
            if (payload) {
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
                            eventType: 'OPEN',
                        },
                    })
                }
            }
        }
    } catch (error) {
        console.error('Open tracking error (non-blocking):', error)
    }

    return new NextResponse(TRANSPARENT_GIF, {
        status: 200,
        headers: {
            'Content-Type': 'image/gif',
            'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
        },
    })
}
