import { NextResponse } from 'next/server'
import { generateSignedUrl, generateSignedCdnUrl } from '@/lib/cloudinary'
import { requireAuth, AuthenticatedRequest } from '@/lib/middleware'
import { canUserAccessResume } from '@/lib/resume-access'
import { checkFileScanAccess } from '@/lib/file-scan-gate'
import { safeOutboundFetch } from '@/lib/ssrf-guard'

const CLOUDINARY_ALLOWED_HOSTS = ['res.cloudinary.com', 'api.cloudinary.com']

export const dynamic = 'force-dynamic'

/**
 * GET /api/resume/view
 * Authenticated resume viewer/proxy that serves Cloudinary raw files only to authorized users.
 * - Requires authentication (cookie or Bearer token)
 * - Enforces role/ownership checks via canUserAccessResume()
 * - Rejects arbitrary external URLs (prevents SSRF)
 * - Never sends wildcard CORS headers
 */
async function viewResumeHandler(request: AuthenticatedRequest) {
    try {
        const { searchParams } = new URL(request.url)
        const fileParam =
            searchParams.get('url') ||
            searchParams.get('publicId') ||
            searchParams.get('file')
        const isDownload =
            searchParams.get('download') === 'true' ||
            searchParams.get('download') === '1'

        if (!fileParam) {
            return NextResponse.json(
                { error: 'File URL or publicId parameter is required' },
                { status: 400 }
            )
        }

        const access = await canUserAccessResume(
            request.user!.userId,
            request.user!.role,
            fileParam
        )

        if (!access.publicId) {
            return NextResponse.json(
                { error: 'Invalid or unsupported resume identifier' },
                { status: 400 }
            )
        }

        if (!access.allowed) {
            return NextResponse.json(
                { error: 'Forbidden - You do not have permission to access this resume' },
                { status: 403 }
            )
        }

        const { publicId, extension } = access

        // Mandatory fail-closed scan gate BEFORE generating any signed URL or streaming bytes
        const scanAccess = await checkFileScanAccess(publicId, {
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

        // Generate signed Cloudinary URLs only for the validated publicId
        // Generate signed Cloudinary URL only for the validated, CLEAN publicId.
        // Only fall back to signed CDN URL on 401/403/404 to avoid redundant bandwidth credits
        // on upstream 5xx errors or size-limit rejections.
        const signedUrl = generateSignedUrl(publicId, 300)
        let fetchResult = await safeOutboundFetch(signedUrl, {
            allowedHosts: CLOUDINARY_ALLOWED_HOSTS,
            timeoutMs: 12_000,
            maxBytes: 15 * 1024 * 1024,
        })
        let upstreamRes = fetchResult.ok ? fetchResult.response : undefined

        const shouldTryCdnFallback =
            !upstreamRes ||
            upstreamRes.status === 401 ||
            upstreamRes.status === 403 ||
            upstreamRes.status === 404

        if (shouldTryCdnFallback && fetchResult.error !== 'Upstream response exceeds maximum allowed size.') {
            const cdnUrl = generateSignedCdnUrl(publicId)
            fetchResult = await safeOutboundFetch(cdnUrl, {
                allowedHosts: CLOUDINARY_ALLOWED_HOSTS,
                timeoutMs: 12_000,
                maxBytes: 15 * 1024 * 1024,
            })
            upstreamRes = fetchResult.ok ? fetchResult.response : undefined
        }

        if (!upstreamRes || !upstreamRes.ok) {
            console.error(`Cloudinary resume fetch failed for ${publicId}. Status: ${upstreamRes?.status}`)
            return NextResponse.json(
                {
                    error: 'Failed to retrieve resume from storage.',
                },
                { status: upstreamRes?.status === 404 ? 404 : 502 }
            )
        }

        const arrayBuffer = await upstreamRes.arrayBuffer()
        const rawFileName = publicId.split('/').pop() || `Resume.${extension}`
        const sanitizedFileName = rawFileName.replace(/[^a-zA-Z0-9_.-]/g, '_')

        let contentType = 'application/octet-stream'
        if (extension === 'pdf') {
            contentType = 'application/pdf'
        } else if (extension === 'docx') {
            contentType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        } else if (extension === 'doc') {
            contentType = 'application/msword'
        }

        const dispositionType = isDownload ? 'attachment' : 'inline'

        return new NextResponse(arrayBuffer, {
            status: 200,
            headers: {
                'Content-Type': contentType,
                'Content-Disposition': `${dispositionType}; filename="${sanitizedFileName}"`,
                'Content-Length': arrayBuffer.byteLength.toString(),
                'Cache-Control': 'private, no-store, max-age=0',
                'X-Content-Type-Options': 'nosniff',
            },
        })
    } catch (error) {
        console.error('Error serving resume preview:', error)
        return NextResponse.json(
            { error: 'Failed to retrieve resume file' },
            { status: 500 }
        )
    }
}

export const GET = requireAuth(viewResumeHandler)
