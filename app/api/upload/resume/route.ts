import { NextRequest, NextResponse } from 'next/server'
import { uploadToCloudinary } from '@/lib/cloudinary'
import { requireAuth, AuthenticatedRequest } from '@/lib/middleware'
import { prisma } from '@/lib/prisma'
import { validateUploadedFile } from '@/lib/file-validation'
import {
    computeFileChecksum,
    registerPendingFileUpload,
    applyVerifiedScanResult,
} from '@/lib/file-scan-gate'
import { scanFileBuffer, isMalwareScanningEnabled } from '@/lib/malware-scanner'
import {
    extractResumeTextWithStatus,
    extractIntelligenceFromResumeText,
    buildCandidateSearchVector,
} from '@/lib/resume-intelligence'

const MAX_FILE_SIZE = 5 * 1024 * 1024 // 5MB
const ALLOWED_TYPES = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']

async function handler(request: AuthenticatedRequest) {
    try {
        const formData = await request.formData()
        const file = formData.get('file') as File

        if (!file) {
            return NextResponse.json(
                { error: 'No file provided' },
                { status: 400 }
            )
        }

        // Read bytes once and validate extension, MIME, size, path safety, and real magic bytes
        const arrayBuf = await file.arrayBuffer()
        const buffer = Buffer.from(arrayBuf)
        const validation = validateUploadedFile(buffer, file.name, file.type, {
            allowedExtensions: ['pdf', 'doc', 'docx'],
            maxBytes: MAX_FILE_SIZE,
        })
        if (!validation.ok) {
            return NextResponse.json(
                { error: validation.error || 'Invalid resume file.' },
                { status: 400 }
            )
        }

        // Compute integrity checksum before storage & scanning
        const sha256Checksum = computeFileChecksum(buffer)

        // Upload to Cloudinary (authenticated raw storage)
        const { url, publicId } = await uploadToCloudinary(file, 'resumes')

        // 1. Register as PENDING_SCAN immediately (invalidates any previous CLEAN result if replaced)
        await registerPendingFileUpload({
            ownerId: request.user!.userId,
            resourceType: 'RESUME',
            publicId,
            originalFilename: validation.sanitizedName,
            mimeType: file.type || 'application/octet-stream',
            sizeBytes: buffer.length,
            sha256Checksum,
        })

        // 2. Run private malware scanner when explicitly enabled; otherwise defer
        //    WITHOUT marking the file as CLEAN (remains PENDING_SCAN / unscanned).
        const scanningEnabled = isMalwareScanningEnabled()
        let effectiveScanStatus: 'PENDING_SCAN' | 'CLEAN' | 'QUARANTINED' | 'SCAN_FAILED' = 'PENDING_SCAN'

        if (scanningEnabled) {
            const scanResult = await scanFileBuffer(buffer)
            effectiveScanStatus = scanResult.verdict
            await applyVerifiedScanResult({
                publicId,
                sha256Checksum,
                nextStatus: scanResult.verdict,
                scannerName: scanResult.scannerName,
                scannerVersion: scanResult.scannerVersion,
                resultMetadata: scanResult.signature ? { signature: scanResult.signature } : undefined,
            })

            // 3. Reject quarantined threats immediately without parsing or AI ingestion
            if (scanResult.verdict === 'QUARANTINED') {
                return NextResponse.json(
                    {
                        error: 'Uploaded file was quarantined by malware scanning and cannot be used.',
                        scanStatus: 'QUARANTINED',
                    },
                    { status: 422 }
                )
            }
        } else {
            console.warn(
                JSON.stringify({
                    type: 'MALWARE_SCAN_DEFERRED',
                    timestamp: new Date().toISOString(),
                    route: '/api/upload/resume',
                    publicId,
                    status: 'PENDING_SCAN',
                })
            )
        }

        // 4. When scanning is enabled, parse/index ONLY verified CLEAN files.
        //    When deferred, preserve existing parsing workflow while keeping status PENDING_SCAN.
        const shouldParse = scanningEnabled ? effectiveScanStatus === 'CLEAN' : true
        let extractedChars = 0
        let parseStatus = shouldParse ? 'SKIPPED' : 'BLOCKED_UNSCANNED'
        if (shouldParse) {
            try {
                const extraction = await extractResumeTextWithStatus(buffer, file.type, validation.sanitizedName)
                parseStatus = extraction.status
                const resumeText = extraction.text
                extractedChars = extraction.charCount
                if (extraction.status === 'PARSE_FAILED' && extraction.error) {
                    console.warn('Resume text extraction failed:', extraction.error)
                }

                const existingProfile = await prisma.candidateProfile.findUnique({
                    where: { userId: request.user!.userId },
                    include: {
                        educations: true,
                        experiences: true,
                        certifications: true,
                        languages: true,
                    },
                })
                if (existingProfile) {
                    if (extraction.status === 'INDEXED' && resumeText) {
                        const extractedData = extractIntelligenceFromResumeText(resumeText)
                        const searchVectorText = buildCandidateSearchVector({
                            fullName: [existingProfile.firstName, existingProfile.lastName].filter(Boolean).join(' '),
                            currentRole: existingProfile.currentRole,
                            currentCompany: existingProfile.currentCompany,
                            city: existingProfile.city,
                            state: existingProfile.state,
                            location: existingProfile.location,
                            bio: existingProfile.bio,
                            skills: existingProfile.skills,
                            softSkills: existingProfile.softSkills,
                            educations: existingProfile.educations,
                            experiences: existingProfile.experiences,
                            certifications: existingProfile.certifications,
                            languages: existingProfile.languages,
                            preferredLocations: existingProfile.preferredLocations,
                            preferredJobTitles: existingProfile.preferredJobTitles,
                            resumeText,
                        })
                        await prisma.candidateProfile.update({
                            where: { userId: request.user!.userId },
                            data: {
                                resumeText,
                                resumeParsedAt: new Date(),
                                resumeParseStatus: extraction.status,
                                resumeExtractedData: extractedData as any,
                                searchVectorText,
                            },
                        })
                    } else {
                        await prisma.candidateProfile.update({
                            where: { userId: request.user!.userId },
                            data: {
                                resumeParsedAt: new Date(),
                                resumeParseStatus: extraction.status,
                            },
                        })
                    }
                }
            } catch (extractErr) {
                parseStatus = 'PARSE_FAILED'
                console.warn('Resume intelligence indexing skipped:', extractErr instanceof Error ? extractErr.message : 'unknown error')
            }
        }

        return NextResponse.json({
            message:
                effectiveScanStatus === 'CLEAN'
                    ? 'File uploaded and verified successfully'
                    : scanningEnabled
                        ? 'File uploaded to quarantine pending malware verification'
                        : 'File uploaded (malware scanning is temporarily deferred)',
            url,
            publicId,
            scanStatus: effectiveScanStatus,
            malwareScanDeferred: !scanningEnabled,
            resumeIndexed: shouldParse && parseStatus === 'INDEXED',
            parseStatus,
            extractedCharacters: extractedChars,
        })
    } catch (error) {
        console.error('Upload error:', error)
        return NextResponse.json(
            { error: 'Failed to upload file' },
            { status: 500 }
        )
    }
}

export const POST = requireAuth(handler)
