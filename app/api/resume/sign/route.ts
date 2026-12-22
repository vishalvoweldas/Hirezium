import { NextResponse } from 'next/server'
import { generateSignedUrl } from '@/lib/cloudinary'
import { requireAuth, AuthenticatedRequest } from '@/lib/middleware'
import { canUserAccessResume } from '@/lib/resume-access'
import { checkFileScanAccess } from '@/lib/file-scan-gate'

export const dynamic = 'force-dynamic'

// GET /api/resume/sign?publicId=... or ?url=...
async function signResumeHandler(request: AuthenticatedRequest) {
    try {
        const { searchParams } = new URL(request.url)
        const target = searchParams.get('publicId') || searchParams.get('url')

        if (!target) {
            return NextResponse.json({ error: 'publicId or url is required' }, { status: 400 })
        }

        const access = await canUserAccessResume(
            request.user!.userId,
            request.user!.role,
            target
        )

        if (!access.publicId) {
            return NextResponse.json({ error: 'Invalid or unsupported resume identifier' }, { status: 400 })
        }

        if (!access.allowed) {
            return NextResponse.json(
                { error: 'Forbidden - You do not have permission to access this resume' },
                { status: 403 }
            )
        }

        // Mandatory fail-closed scan gate BEFORE minting any signed download URL
        const scanAccess = await checkFileScanAccess(access.publicId, {
            actorId: request.user!.userId,
            actorRole: request.user!.role,
        })
        if (!scanAccess.allowed) {
            return NextResponse.json(
                {
                    error: scanAccess.reason || 'File is not available until malware scanning completes.',
                    scanStatus: scanAccess.status,
                },
                { status: 403 }
            )
        }

        // Generate short-lived signed URL (5 minutes)
        const signedUrl = generateSignedUrl(access.publicId, 300)
        return NextResponse.json({ signedUrl, publicId: access.publicId })
    } catch (error) {
        console.error('Signing error:', error)
        return NextResponse.json({ error: 'Failed to sign URL' }, { status: 500 })
    }
}

export const GET = requireAuth(signResumeHandler)
