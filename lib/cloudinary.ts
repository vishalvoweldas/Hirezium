import { v2 as cloudinary } from 'cloudinary'

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
})

/**
 * Safely extracts publicId and extension from any Cloudinary URL or existing publicId.
 * Supports raw, authenticated, upload, and nested paths.
 */
export function extractCloudinaryPublicId(urlOrId: string | null | undefined): { publicId: string; extension: string } | null {
  if (!urlOrId) return null
  let clean = decodeURIComponent(String(urlOrId)).trim()

  // Remove any query parameters
  clean = clean.split('?')[0]

  // Look for hirezium/ or hireflow/ root folder in path
  const hirezMatch = clean.match(/(?:hirezium|hireflow)\/resumes\/[^\s\?&#]+/i)
  if (hirezMatch) {
    const publicId = hirezMatch[0]
    const extension = publicId.split('.').pop()?.toLowerCase() || 'pdf'
    return { publicId, extension }
  }

  // Look for folder after /v\d+/
  const vMatch = clean.match(/\/v\d+\/([^\s\?&#]+)/)
  if (vMatch) {
    const publicId = vMatch[1]
    const extension = publicId.split('.').pop()?.toLowerCase() || 'pdf'
    return { publicId, extension }
  }

  // Fallback: strip leading https://res.cloudinary.com/... if present
  if (clean.includes('res.cloudinary.com')) {
    const parts = clean.split('/')
    const lastParts = parts.slice(-3).join('/') // e.g. hirezium/resumes/filename.pdf
    const extension = lastParts.split('.').pop()?.toLowerCase() || 'pdf'
    return { publicId: lastParts, extension }
  }

  const extension = clean.split('.').pop()?.toLowerCase() || 'pdf'
  return { publicId: clean, extension }
}

/**
 * Uploads a resume (PDF/DOC/DOCX) to Cloudinary authenticated raw folder.
 */
export async function uploadToCloudinary(
  file: File,
  folder: string = 'resumes'
): Promise<{ url: string; publicId: string }> {
  const arrayBuffer = await file.arrayBuffer()
  const buffer = Buffer.from(arrayBuffer)

  // Extract file extension
  const fileExtension = file.name.split('.').pop()?.toLowerCase() || 'pdf'

  // Safe public_id: timestamp + sanitized file name
  const timestamp = Date.now()
  const baseName = file.name.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9]/g, '_')
  const publicId = `${timestamp}_${baseName}.${fileExtension}`

  return new Promise((resolve, reject) => {
    cloudinary.uploader
      .upload_stream(
        {
          folder: `hirezium/${folder}`,
          resource_type: 'raw',    // Raw type for PDF/DOC/DOCX
          public_id: publicId,
          type: 'authenticated',   // Required for signed URLs
        },
        (error, result) => {
          if (error) reject(error)
          else if (result) {
            resolve({
              url: result.secure_url,
              publicId: result.public_id,
            })
          } else reject(new Error('Upload failed'))
        }
      )
      .end(buffer)
  })
}

/**
 * Generates a temporary signed URL for a Cloudinary authenticated raw resource.
 * TypeScript-safe: accepts either publicId or full Cloudinary URL.
 */
export function generateSignedUrl(
  publicIdOrUrl: string,
  expiresInSeconds: number = 7200
): string {
  const extracted = extractCloudinaryPublicId(publicIdOrUrl)
  const publicId = extracted ? extracted.publicId : publicIdOrUrl
  const extension = extracted ? extracted.extension : (publicId.split('.').pop() || 'pdf')

  // In Cloudinary, raw assets retain their extension in public_id.
  // Passing the format parameter to private_download_url causes Cloudinary to duplicate the extension (.pdf.pdf).
  // Thus, if publicId already includes the extension, pass empty string as the format.
  const format = publicId.toLowerCase().endsWith(`.${extension.toLowerCase()}`) ? '' : extension

  return cloudinary.utils.private_download_url(publicId, format, {
    resource_type: 'raw',       // Must match upload
    type: 'authenticated',      // Must match upload
    expires_at: Math.floor(Date.now() / 1000) + expiresInSeconds, // Default 2 hours
    attachment: false,          // Inline preview in iframe
  })
}

/**
 * Generates a signed CDN delivery URL for a Cloudinary authenticated raw resource.
 */
export function generateSignedCdnUrl(publicIdOrUrl: string): string {
  const extracted = extractCloudinaryPublicId(publicIdOrUrl)
  const publicId = extracted ? extracted.publicId : publicIdOrUrl

  return cloudinary.url(publicId, {
    resource_type: 'raw',
    type: 'authenticated',
    sign_url: true,
    secure: true,
  })
}

/**
 * Returns a reliable universal resume viewing URL on the local Next.js domain.
 */
export function getResumeViewUrl(urlOrId: string | null | undefined, download: boolean = false): string | null {
  if (!urlOrId) return null
  return `/api/resume/view?url=${encodeURIComponent(urlOrId)}${download ? '&download=true' : ''}`
}

/**
 * Deletes a file from Cloudinary using its publicId.
 */
export async function deleteFromCloudinary(publicId: string): Promise<void> {
  const extracted = extractCloudinaryPublicId(publicId)
  const targetId = extracted ? extracted.publicId : publicId

  await cloudinary.uploader.destroy(targetId, {
    resource_type: 'raw',
    type: 'authenticated',
  })
}

// Export Cloudinary instance if needed elsewhere
export { cloudinary }
