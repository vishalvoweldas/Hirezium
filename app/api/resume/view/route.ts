import { NextRequest, NextResponse } from 'next/server'
import { extractCloudinaryPublicId, generateSignedUrl, generateSignedCdnUrl } from '@/lib/cloudinary'

export const dynamic = 'force-dynamic'

/**
 * GET /api/resume/view
 * Universal resume viewer and proxy that serves authenticated Cloudinary files.
 * Works across Admin, Recruiter, and Candidate roles, in new tabs, iframes, and Excel links.
 */
export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url)
        const fileParam = searchParams.get('url') || searchParams.get('publicId') || searchParams.get('file')
        const isDownload = searchParams.get('download') === 'true' || searchParams.get('download') === '1'

        if (!fileParam) {
            return NextResponse.json(
                { error: 'File URL or publicId parameter is required' },
                { status: 400 }
            )
        }

        const extracted = extractCloudinaryPublicId(fileParam)
        if (!extracted) {
            return NextResponse.json(
                { error: 'Invalid or missing resume identifier' },
                { status: 400 }
            )
        }

        const { publicId, extension } = extracted

        // Generate signed download URL and CDN signed URL with a 2-hour window
        const signedUrl = generateSignedUrl(publicId, 7200)
        const cdnUrl = generateSignedCdnUrl(publicId)

        // Attempt fetching file through Cloudinary endpoints
        let upstreamRes = await fetch(signedUrl).catch(() => null)

        if (!upstreamRes || !upstreamRes.ok) {
            upstreamRes = await fetch(cdnUrl).catch(() => null)
        }

        if ((!upstreamRes || !upstreamRes.ok) && fileParam.startsWith('http')) {
            upstreamRes = await fetch(fileParam).catch(() => null)
        }

        if (!upstreamRes || !upstreamRes.ok) {
            console.error(`Cloudinary resume fetch failed for ${publicId}. Status: ${upstreamRes?.status}`)
            return NextResponse.json(
                {
                    error: 'Failed to retrieve resume from Cloudinary storage.',
                    details: 'The document could not be accessed. Please verify that the file exists and has valid permissions.'
                },
                { status: upstreamRes?.status || 404 }
            )
        }

        const arrayBuffer = await upstreamRes.arrayBuffer()
        const rawFileName = publicId.split('/').pop() || `Resume.${extension}`
        const sanitizedFileName = rawFileName.replace(/[^a-zA-Z0-9_.-]/g, '_')

        // Determine correct Content-Type for inline rendering
        let contentType = 'application/octet-stream'
        if (extension === 'pdf') {
            contentType = 'application/pdf'
        } else if (extension === 'docx') {
            contentType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        } else if (extension === 'doc') {
            contentType = 'application/msword'
        } else {
            contentType = upstreamRes.headers.get('content-type') || 'application/octet-stream'
        }

        const dispositionType = isDownload ? 'attachment' : 'inline'

        return new NextResponse(arrayBuffer, {
            status: 200,
            headers: {
                'Content-Type': contentType,
                'Content-Disposition': `${dispositionType}; filename="${sanitizedFileName}"`,
                'Content-Length': arrayBuffer.byteLength.toString(),
                'Cache-Control': 'private, no-transform, max-age=3600',
                'Access-Control-Allow-Origin': '*',
            },
        })
    } catch (error: any) {
        console.error('Error serving resume preview:', error)
        return NextResponse.json(
            { error: 'Failed to retrieve resume file', details: error.message },
            { status: 500 }
        )
    }
}
