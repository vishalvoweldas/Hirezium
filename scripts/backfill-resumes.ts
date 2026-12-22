/**
 * Safe, resumable, idempotent backfill utility for existing candidate resumes.
 *
 * Defaults to DRY-RUN mode so production data is never touched accidentally.
 *
 * Usage:
 *   npx.cmd tsx scripts/backfill-resumes.ts --dry-run --batch-size=25
 *   npx.cmd tsx scripts/backfill-resumes.ts --apply --batch-size=25 --max-retries=2
 *
 * Never overwrites manually entered candidate skills, education, or employment records.
 */

import { prisma } from '../lib/prisma'
import {
    extractCloudinaryPublicId,
    generateSignedUrl,
    generateSignedCdnUrl,
} from '../lib/cloudinary'
import {
    extractResumeTextWithStatus,
    extractIntelligenceFromResumeText,
    buildCandidateSearchVector,
} from '../lib/resume-intelligence'

const args = process.argv.slice(2)
const isApply = args.includes('--apply')
const isDryRun = !isApply || args.includes('--dry-run')
const batchSizeArg = args.find((a) => a.startsWith('--batch-size='))
const batchSize = Math.max(1, Math.min(100, parseInt(batchSizeArg?.split('=')[1] || '25', 10) || 25))
const retriesArg = args.find((a) => a.startsWith('--max-retries='))
const maxRetries = Math.max(0, Math.min(5, parseInt(retriesArg?.split('=')[1] || '2', 10) || 2))

async function fetchResumeBuffer(resumeUrl: string, resumePublicId: string | null): Promise<{ buf: Buffer; fileName: string; mime: string }> {
    const idSource = resumePublicId || resumeUrl
    const extracted = extractCloudinaryPublicId(idSource)
    const ext = extracted?.extension || 'pdf'
    const fileName = `resume.${ext}`
    const mime =
        ext === 'pdf'
            ? 'application/pdf'
            : ext === 'docx'
            ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
            : ext === 'doc'
            ? 'application/msword'
            : 'application/octet-stream'

    const candidates: string[] = []
    if (extracted?.publicId) {
        candidates.push(generateSignedUrl(extracted.publicId, 3600))
        candidates.push(generateSignedCdnUrl(extracted.publicId))
    }
    if (resumeUrl.startsWith('http')) {
        candidates.push(resumeUrl)
    }

    let lastErr: Error | null = null
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
        for (const url of candidates) {
            try {
                const res = await fetch(url)
                if (res.ok) {
                    const arr = await res.arrayBuffer()
                    return { buf: Buffer.from(arr), fileName, mime }
                }
                lastErr = new Error(`HTTP ${res.status}`)
            } catch (err) {
                lastErr = err instanceof Error ? err : new Error('fetch error')
            }
        }
    }
    throw lastErr || new Error('Unable to fetch resume')
}

async function run() {
    console.log(`Resume Backfill Utility | mode=${isDryRun ? 'DRY-RUN' : 'APPLY'} | batchSize=${batchSize} | maxRetries=${maxRetries}\n`)

    const where = {
        AND: [
            { OR: [{ resumeUrl: { not: null } }, { resumePublicId: { not: null } }] },
            { OR: [{ resumeText: null }, { searchVectorText: null }] },
        ],
    }

    const totalPending = await prisma.candidateProfile.count({ where })
    console.log(`Found ${totalPending} candidate profile(s) with unindexed resumes.`)

    if (isDryRun) {
        const sample = await prisma.candidateProfile.findMany({
            where,
            select: { id: true, userId: true, resumeUrl: true, resumePublicId: true, resumeParseStatus: true },
            take: Math.min(batchSize, 20),
        })
        console.log(`Dry-run sample (${sample.length} shown):`)
        for (const p of sample) {
            console.log(`  - profile=${p.id} publicId=${p.resumePublicId || 'none'} status=${p.resumeParseStatus || 'UNPROCESSED'}`)
        }
        console.log('\nDry-run complete. No database records were modified. Pass --apply to execute.')
        return
    }

    let cursor: string | undefined
    const stats = { processed: 0, indexed: 0, scanned: 0, unsupported: 0, failed: 0, skipped: 0 }

    while (true) {
        const batch = await prisma.candidateProfile.findMany({
            where,
            include: {
                educations: true,
                experiences: true,
                certifications: true,
                languages: true,
            },
            orderBy: { id: 'asc' },
            take: batchSize,
            ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        })
        if (batch.length === 0) break
        cursor = batch[batch.length - 1].id

        for (const profile of batch) {
            stats.processed++
            try {
                if (!profile.resumeUrl && !profile.resumePublicId) {
                    stats.skipped++
                    continue
                }
                const { buf, fileName, mime } = await fetchResumeBuffer(
                    profile.resumeUrl || '',
                    profile.resumePublicId
                )
                const extraction = await extractResumeTextWithStatus(buf, mime, fileName)
                const extractedData = extraction.text
                    ? extractIntelligenceFromResumeText(extraction.text)
                    : null
                const searchVectorText = buildCandidateSearchVector({
                    fullName: [profile.firstName, profile.lastName].filter(Boolean).join(' '),
                    currentRole: profile.currentRole,
                    currentCompany: profile.currentCompany,
                    city: profile.city,
                    state: profile.state,
                    location: profile.location,
                    bio: profile.bio,
                    skills: profile.skills,
                    softSkills: profile.softSkills,
                    educations: profile.educations,
                    experiences: profile.experiences,
                    certifications: profile.certifications,
                    languages: profile.languages,
                    preferredLocations: profile.preferredLocations,
                    preferredJobTitles: profile.preferredJobTitles,
                    resumeText: extraction.text || null,
                })

                await prisma.candidateProfile.update({
                    where: { id: profile.id },
                    data: {
                        resumeText: extraction.text || profile.resumeText,
                        resumeParsedAt: new Date(),
                        resumeParseStatus: extraction.status,
                        resumeExtractedData: (extractedData || profile.resumeExtractedData) as any,
                        searchVectorText,
                    },
                })

                if (extraction.status === 'INDEXED') stats.indexed++
                else if (extraction.status === 'SCANNED_OR_IMAGE_ONLY') stats.scanned++
                else if (extraction.status === 'UNSUPPORTED_FORMAT') stats.unsupported++
                else stats.failed++
            } catch (err) {
                stats.failed++
                console.error(`  FAIL profile=${profile.id}: ${err instanceof Error ? err.message : 'unknown error'}`)
            }
        }
        console.log(`Progress: ${stats.processed}/${totalPending} | indexed=${stats.indexed} scanned=${stats.scanned} unsupported=${stats.unsupported} failed=${stats.failed}`)
    }

    console.log('\nBackfill complete:', stats)
}

run()
    .catch((err) => {
        console.error('Backfill fatal error:', err)
        process.exit(1)
    })
    .finally(async () => {
        await prisma.$disconnect()
    })
