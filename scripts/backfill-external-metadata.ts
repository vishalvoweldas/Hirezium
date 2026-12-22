/**
 * Safe, idempotent backfill utility for already-imported ExternalCandidate records.
 * Reads `rawMetadata` and populates missing normalized fields (experience, qualification,
 * phone, currentCompany, city, searchVectorText) WITHOUT overwriting non-null columns.
 *
 * Usage:
 *   npx.cmd tsx scripts/backfill-external-metadata.ts --dry-run
 *   npx.cmd tsx scripts/backfill-external-metadata.ts --apply
 */

import { prisma } from '../lib/prisma'
import { normalizeExperienceToMonths, pickMetadataField } from '../lib/experience-normalizer'

const isApply = process.argv.includes('--apply')

async function run() {
    console.log(`ExternalCandidate Metadata Backfill | mode=${isApply ? 'APPLY' : 'DRY-RUN'}\n`)
    const rows = await prisma.externalCandidate.findMany({
        select: {
            id: true,
            email: true,
            fullName: true,
            phone: true,
            city: true,
            location: true,
            experience: true,
            qualification: true,
            currentCompany: true,
            currentRole: true,
            skills: true,
            searchVectorText: true,
            rawMetadata: true,
        },
    })

    let wouldUpdate = 0
    let updated = 0

    for (const r of rows) {
        const meta = (r.rawMetadata as Record<string, any> | null) || null
        if (!meta) continue

        const patch: Record<string, any> = {}
        if (r.experience === null || r.experience === undefined) {
            const rawExp = pickMetadataField(meta, [/\byears?\s+of\s+exp/i, /\btotal\s+exp/i, /\bexperience\b/i, /\bexp\b/i, /\byoe\b/i])
            const norm = normalizeExperienceToMonths(rawExp)
            if (norm.years !== null) patch.experience = norm.years
        }
        if (!r.phone) {
            const v = pickMetadataField(meta, [/\bphone\b/, /\bmobile\b/, /\bcontact\b/])
            if (v) patch.phone = v
        }
        if (!r.qualification) {
            const v = pickMetadataField(meta, [/\bhighest\s+qual/, /\bqualification\b/, /\beducation\b/, /\bdegree\b/])
            if (v) patch.qualification = v
        }
        if (!r.currentCompany) {
            const v = pickMetadataField(meta, [/\blast\s+org/, /\bcurrent\s+org/, /\borganization\b/, /\bcompany\b/])
            if (v) patch.currentCompany = v
        }
        if (!r.city) {
            const v = pickMetadataField(meta, [/\bcity\b/, /\blocation\b/, /\bplace\b/])
            if (v) {
                patch.city = v
                if (!r.location) patch.location = v
            }
        }
        if (!r.searchVectorText) {
            patch.searchVectorText = [
                r.fullName,
                patch.currentCompany || r.currentCompany,
                patch.qualification || r.qualification,
                patch.city || r.city || r.location,
                (r.skills || []).join(' '),
                Object.values(meta).join(' '),
            ]
                .filter(Boolean)
                .join(' ')
                .replace(/\s+/g, ' ')
                .trim()
                .slice(0, 15000)
        }

        if (Object.keys(patch).length > 0) {
            wouldUpdate++
            if (isApply) {
                await prisma.externalCandidate.update({
                    where: { id: r.id },
                    data: patch,
                })
                updated++
            }
        }
    }

    console.log(`Scanned: ${rows.length} | Eligible for update: ${wouldUpdate} | Updated: ${updated}`)
    if (!isApply) console.log('Dry-run only. Re-run with --apply to write changes.')
}

run()
    .catch((err) => {
        console.error('Backfill failed:', err)
        process.exit(1)
    })
    .finally(async () => {
        await prisma.$disconnect()
    })
