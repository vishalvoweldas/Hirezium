import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireRole, AuthenticatedRequest } from '@/lib/middleware'
import { UserRole, ExternalCandidateStatus } from '@prisma/client'
import {
    sanitizeSpreadsheetText,
    isValidEmailAddress,
} from '@/lib/excel-parser'
import { normalizeExperienceToMonths } from '@/lib/experience-normalizer'
import crypto from 'crypto'

interface ImportCandidateInput {
    email?: string
    fullName?: string
    name?: string
    firstName?: string
    middleName?: string
    lastName?: string
    phone?: string
    city?: string
    state?: string
    country?: string
    location?: string
    experience?: number | string | null
    skills?: string[] | string
    qualification?: string
    currentCompany?: string
    currentRole?: string
    extra?: Record<string, string>
}

function parseFlexibleExperience(raw: number | string | null | undefined): number | null {
    return normalizeExperienceToMonths(raw).years
}

// POST /api/admin/external-candidates/import
// Imports external candidates strictly into ExternalCandidate table.
// NEVER creates User, CandidateProfile, or Application records.
// Uses batched createMany({ skipDuplicates: true }) so 10,000+ rows import safely and quickly.
async function importExternalCandidatesHandler(request: AuthenticatedRequest) {
    try {
        const body = await request.json()
        const {
            fileName = 'manual-import.xlsx',
            source = 'EXCEL_IMPORT',
            contactPermission = false,
            permissionBasis = null,
            candidates = [],
        } = body

        if (!Array.isArray(candidates) || candidates.length === 0) {
            return NextResponse.json({ error: 'No candidate rows provided' }, { status: 400 })
        }

        const MAX_IMPORT_ROWS = 25_000
        if (candidates.length > MAX_IMPORT_ROWS) {
            return NextResponse.json(
                { error: `Import batch exceeds maximum of ${MAX_IMPORT_ROWS} rows per request.` },
                { status: 400 }
            )
        }

        const fileHash = crypto
            .createHash('sha256')
            .update(`${fileName}:${candidates.length}:${Date.now()}`)
            .digest('hex')

        const seenInPayload = new Set<string>()
        let duplicateInPayload = 0
        let invalidCount = 0

        const preparedRows: Array<{
            email: string
            rawEmail: string
            firstName: string | null
            middleName: string | null
            lastName: string | null
            fullName: string | null
            phone: string | null
            city: string | null
            state: string | null
            country: string | null
            location: string | null
            experience: number | null
            skills: string[]
            qualification: string | null
            currentCompany: string | null
            currentRole: string | null
            searchVectorText: string | null
            source: string
            status: ExternalCandidateStatus
            contactPermission: boolean
            permissionBasis: string | null
            unsubscribeToken: string
            rawMetadata: any
        }> = []

        for (const raw of candidates as ImportCandidateInput[]) {
            const rawEmail = sanitizeSpreadsheetText(raw?.email, true)
            const normalizedEmail = rawEmail.toLowerCase()

            if (!normalizedEmail || !isValidEmailAddress(normalizedEmail)) {
                invalidCount++
                continue
            }
            if (seenInPayload.has(normalizedEmail)) {
                duplicateInPayload++
                continue
            }
            seenInPayload.add(normalizedEmail)

            const full = sanitizeSpreadsheetText(raw.fullName || raw.name)
            const first = sanitizeSpreadsheetText(raw.firstName)
            const middle = sanitizeSpreadsheetText(raw.middleName)
            const last = sanitizeSpreadsheetText(raw.lastName)
            const combinedFull = full || [first, middle, last].filter(Boolean).join(' ').trim() || null

            const parsedExp = parseFlexibleExperience(raw.experience)

            let parsedSkills: string[] = []
            if (Array.isArray(raw.skills)) {
                parsedSkills = raw.skills.map((s) => sanitizeSpreadsheetText(s)).filter(Boolean)
            } else if (typeof raw.skills === 'string' && raw.skills.trim()) {
                parsedSkills = raw.skills
                    .split(/[,;|]/)
                    .map((s) => sanitizeSpreadsheetText(s))
                    .filter(Boolean)
            }

            const city = sanitizeSpreadsheetText(raw.city) || null
            const state = sanitizeSpreadsheetText(raw.state) || null
            const country = sanitizeSpreadsheetText(raw.country) || null
            const location =
                sanitizeSpreadsheetText(raw.location) ||
                [city, state, country].filter(Boolean).join(', ') ||
                null
            const qualification = sanitizeSpreadsheetText(raw.qualification) || null
            const currentCompany = sanitizeSpreadsheetText(raw.currentCompany) || null
            const currentRole = sanitizeSpreadsheetText(raw.currentRole) || null
            const searchVectorText = [
                combinedFull,
                currentRole,
                currentCompany,
                qualification,
                location,
                parsedSkills.join(' '),
                raw.extra ? Object.values(raw.extra).join(' ') : '',
            ]
                .filter(Boolean)
                .join(' ')
                .replace(/\s+/g, ' ')
                .trim()
                .slice(0, 15000) || null

            preparedRows.push({
                email: normalizedEmail,
                rawEmail,
                firstName: first || (combinedFull ? combinedFull.split(/\s+/)[0] : null),
                middleName: middle || null,
                lastName:
                    last ||
                    (combinedFull && combinedFull.split(/\s+/).length > 1
                        ? combinedFull.split(/\s+/).slice(1).join(' ')
                        : null),
                fullName: combinedFull,
                phone: sanitizeSpreadsheetText(raw.phone) || null,
                city,
                state,
                country,
                location,
                experience: parsedExp,
                skills: parsedSkills,
                qualification,
                currentCompany,
                currentRole,
                searchVectorText,
                source: String(source).slice(0, 60),
                status: ExternalCandidateStatus.UNREGISTERED, // Always UNREGISTERED on import
                contactPermission: Boolean(contactPermission),
                permissionBasis: permissionBasis ? String(permissionBasis).slice(0, 200) : null,
                unsubscribeToken: crypto.randomBytes(24).toString('hex'),
                rawMetadata: raw.extra && Object.keys(raw.extra).length > 0 ? raw.extra : undefined,
            })
        }

        // Create import batch record
        const batch = await prisma.externalCandidateImportBatch.create({
            data: {
                fileName: String(fileName).slice(0, 200),
                fileHash,
                source: String(source).slice(0, 60),
                importedById: request.user!.userId,
                totalRows: candidates.length,
                invalidCount,
            },
        })

        // Insert in chunks of 500 to handle 10,000+ candidate imports safely
        const CHUNK_SIZE = 500
        let insertedCount = 0

        for (let i = 0; i < preparedRows.length; i += CHUNK_SIZE) {
            const chunk = preparedRows.slice(i, i + CHUNK_SIZE).map((row) => ({
                ...row,
                importBatchId: batch.id,
            }))
            const res = await prisma.externalCandidate.createMany({
                data: chunk,
                skipDuplicates: true,
            })
            insertedCount += res.count
        }

        const existingDuplicates = preparedRows.length - insertedCount
        const totalDuplicates = duplicateInPayload + existingDuplicates

        await prisma.externalCandidateImportBatch.update({
            where: { id: batch.id },
            data: {
                insertedCount,
                duplicateCount: totalDuplicates,
                skippedCount: invalidCount + totalDuplicates,
            },
        })

        // Record batch-level sample audit logs (cap inline log creation at 200 per import for performance)
        const newlyCreatedSample = await prisma.externalCandidate.findMany({
            where: { importBatchId: batch.id },
            select: { id: true },
            take: 200,
        })
        if (newlyCreatedSample.length > 0) {
            await prisma.externalCandidateAuditLog.createMany({
                data: newlyCreatedSample.map((c) => ({
                    externalCandidateId: c.id,
                    action: 'IMPORTED',
                    actorId: request.user!.userId,
                    actorRole: request.user!.role,
                    details: { batchId: batch.id, fileName, source },
                })),
            })
        }

        return NextResponse.json(
            {
                message: `Imported ${insertedCount} external candidate(s) into isolated ExternalCandidate storage. Zero User accounts were created.`,
                batchId: batch.id,
                totalRows: candidates.length,
                insertedCount,
                duplicateCount: totalDuplicates,
                invalidCount,
            },
            { status: 201 }
        )
    } catch (error) {
        console.error('External candidate import error:', error)
        return NextResponse.json(
            { error: 'Failed to import external candidates' },
            { status: 500 }
        )
    }
}

export const POST = requireRole([UserRole.ADMIN])(importExternalCandidatesHandler)
