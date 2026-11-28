import { NextRequest, NextResponse } from 'next/server'
import { generateSignedUrl, extractCloudinaryPublicId } from '@/lib/cloudinary'

export const dynamic = 'force-dynamic'

// GET /api/resume/sign?publicId=... or ?url=...
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const target = searchParams.get('publicId') || searchParams.get('url')

    if (!target) {
      return NextResponse.json({ error: 'publicId or url is required' }, { status: 400 })
    }

    const extracted = extractCloudinaryPublicId(target)
    const publicId = extracted ? extracted.publicId : target

    // Generate signed URL with 2-hour expiration
    const signedUrl = generateSignedUrl(publicId, 7200)
    return NextResponse.json({ signedUrl, publicId })
  } catch (error: any) {
    console.error('Signing error:', error)
    return NextResponse.json({ error: 'Failed to sign URL', details: error.message }, { status: 500 })
  }
}
