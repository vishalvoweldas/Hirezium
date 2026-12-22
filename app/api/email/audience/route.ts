import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireRole, AuthenticatedRequest } from '@/lib/middleware'
import { UserRole } from '@prisma/client'
import { evaluateEligibilityState } from '@/lib/recipient-eligibility'
import {
    normalizeExperienceToMonths,
    matchesExperienceBucket,
    pickMetadataField,
    type ExperienceFilterBucket,
} from '@/lib/experience-normalizer'

export const dynamic = 'force-dynamic'

export interface AudienceCandidateRow {
    key: string
    id: string
    source: 'REGISTERED' | 'EXTERNAL'
    name: string
    firstName: string
    lastName: string
    email: string
    phone: string | null
    city: string | null
    qualification: string | null
    currentCompany: string | null
    noticePeriod: string | null
    experienceMonths: number | null
    experienceLabel: string
    skills: string[]
    hasResume: boolean
    lifecycleStatus: string
    contactPermission: boolean
    unsubscribed: boolean
    eligibleForCampaign: boolean
    exclusionReason: string | null
}

// GET /api/email/audience
// Server-side filtered, paginated, deduplicated, compliance-checked candidate audience query.
// Never grants contact permission and never creates User/CandidateProfile/JobApplication records.
async function getEmailAudienceHandler(request: AuthenticatedRequest) {
    try {
        const { searchParams } = new URL(request.url)
        const isAdmin = request.user!.role === UserRole.ADMIN
        const requestedSource = (searchParams.get('source') || (isAdmin ? 'BOTH' : 'REGISTERED')).toUpperCase()
        // Recruiters can only access REGISTERED candidates; EXTERNAL remains ADMIN-only
        const source = isAdmin ? requestedSource : 'REGISTERED'

        const search = searchParams.get('search')?.trim().toLowerCase() || ''
        const cityFilter = searchParams.get('city')?.trim().toLowerCase() || ''
        const qualFilter = searchParams.get('qualification')?.trim().toLowerCase() || ''
        const companyFilter = searchParams.get('company')?.trim().toLowerCase() || ''
        const skillFilter = searchParams.get('skill')?.trim().toLowerCase() || ''
        const noticeFilter = searchParams.get('noticePeriod')?.trim().toLowerCase() || ''
        const expFilter = (searchParams.get('expFilter') || 'ALL').toUpperCase() as ExperienceFilterBucket
        const hasResumeFilter = (searchParams.get('hasResume') || 'ALL').toUpperCase()
        const lifecycleFilter = (searchParams.get('lifecycle') || 'ALL').toUpperCase()
        const permissionFilter = (searchParams.get('permission') || 'ALL').toUpperCase()

        const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1)
        const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '25', 10) || 25))

        const includeRegistered = source === 'REGISTERED' || source === 'BOTH'
        const includeExternal = isAdmin && (source === 'EXTERNAL' || source === 'BOTH')

        const [users, externals] = await Promise.all([
            includeRegistered
                ? prisma.user.findMany({
                    where: { role: UserRole.CANDIDATE },
                    select: {
                        id: true,
                        email: true,
                        marketingOptOut: true,
                        unsubscribeToken: true,
                        candidateProfile: {
                            select: {
                                firstName: true,
                                lastName: true,
                                phone: true,
                                city: true,
                                location: true,
                                experience: true,
                                skills: true,
                                currentCompany: true,
                                noticePeriod: true,
                                resumeUrl: true,
                                resumePublicId: true,
                                educations: {
                                    select: { degree: true, qualification: true },
                                    take: 2,
                                },
                            },
                        },
                    },
                    orderBy: { createdAt: 'desc' },
                })
                : Promise.resolve([]),
            includeExternal
                ? prisma.externalCandidate.findMany({
                    select: {
                        id: true,
                        email: true,
                        fullName: true,
                        firstName: true,
                        lastName: true,
                        phone: true,
                        city: true,
                        location: true,
                        experience: true,
                        skills: true,
                        qualification: true,
                        currentCompany: true,
                        status: true,
                        contactPermission: true,
                        unsubscribed: true,
                        unsubscribeToken: true,
                        resumeText: true,
                        rawMetadata: true,
                    },
                    orderBy: { createdAt: 'desc' },
                })
                : Promise.resolve([]),
        ])

        const combined: AudienceCandidateRow[] = []
        const seenEmails = new Set<string>()
        let duplicatesSkipped = 0

        for (const u of users) {
            const normEmail = u.email.trim().toLowerCase()
            if (seenEmails.has(normEmail)) {
                duplicatesSkipped++
                continue
            }
            seenEmails.add(normEmail)

            const p = u.candidateProfile
            const firstName = p?.firstName || ''
            const lastName = p?.lastName || ''
            const name = [firstName, lastName].filter(Boolean).join(' ').trim()
            const normExp = normalizeExperienceToMonths(p?.experience ?? null)
            const qual =
                p?.educations?.map((e) => e.degree || e.qualification).filter(Boolean).join(', ') || null
            const elig = evaluateEligibilityState({ email: u.email, user: u })

            combined.push({
                key: `REGISTERED:${u.id}`,
                id: u.id,
                source: 'REGISTERED',
                name,
                firstName,
                lastName,
                email: u.email,
                phone: p?.phone || null,
                city: p?.city || p?.location || null,
                qualification: qual,
                currentCompany: p?.currentCompany || null,
                noticePeriod: p?.noticePeriod || null,
                experienceMonths: normExp.months,
                experienceLabel: normExp.label,
                skills: p?.skills || [],
                hasResume: Boolean(p?.resumeUrl || p?.resumePublicId),
                lifecycleStatus: 'REGISTERED',
                contactPermission: !u.marketingOptOut,
                unsubscribed: u.marketingOptOut,
                eligibleForCampaign: elig.eligible,
                exclusionReason: elig.reason || null,
            })
        }

        for (const ext of externals) {
            const normEmail = ext.email.trim().toLowerCase()
            if (seenEmails.has(normEmail)) {
                duplicatesSkipped++
                continue
            }
            seenEmails.add(normEmail)

            const meta = (ext.rawMetadata as Record<string, any> | null) || null
            const rawExp = pickMetadataField(meta, [/\byears?\s+of\s+exp/i, /\btotal\s+exp/i, /\bexperience\b/i, /\bexp\b/i, /\byoe\b/i])
            const normExp = normalizeExperienceToMonths(
                ext.experience !== null && ext.experience !== undefined ? ext.experience : rawExp || null
            )
            const qual =
                ext.qualification ||
                pickMetadataField(meta, [/\bhighest\s+qual/i, /\bqualification\b/i, /\beducation\b/i, /\bdegree\b/i]) ||
                null
            const company =
                ext.currentCompany ||
                pickMetadataField(meta, [/\blast\s+org/i, /\bcurrent\s+org/i, /\borganization\b/i, /\bcompany\b/i]) ||
                null
            const phone =
                ext.phone ||
                pickMetadataField(meta, [/\bphone\b/, /\bmobile\b/, /\bcontact\b/]) ||
                null
            const city =
                ext.city ||
                ext.location ||
                pickMetadataField(meta, [/\bcity\b/, /\blocation\b/, /\bplace\b/]) ||
                null
            const notice = pickMetadataField(meta, [/\bnotice\s*period\b/, /\bnotice\b/]) || null
            const name = ext.fullName || [ext.firstName, ext.lastName].filter(Boolean).join(' ').trim()
            const parts = name ? name.split(/\s+/) : []
            const elig = evaluateEligibilityState({ email: ext.email, external: ext })

            combined.push({
                key: `EXTERNAL:${ext.id}`,
                id: ext.id,
                source: 'EXTERNAL',
                name,
                firstName: ext.firstName || parts[0] || '',
                lastName: ext.lastName || (parts.length > 1 ? parts.slice(1).join(' ') : ''),
                email: ext.email,
                phone,
                city,
                qualification: qual,
                currentCompany: company,
                noticePeriod: notice,
                experienceMonths: normExp.months,
                experienceLabel: normExp.label,
                skills: ext.skills || [],
                hasResume: Boolean(ext.resumeText),
                lifecycleStatus: ext.status,
                contactPermission: ext.contactPermission,
                unsubscribed: ext.unsubscribed,
                eligibleForCampaign: elig.eligible,
                exclusionReason: elig.reason || null,
            })
        }

        // Apply all filters BEFORE computing summary & pagination
        const filtered = combined.filter((r) => {
            if (search) {
                const hay = `${r.name} ${r.email} ${r.phone || ''} ${r.city || ''} ${r.qualification || ''} ${r.currentCompany || ''} ${r.skills.join(' ')}`.toLowerCase()
                if (!hay.includes(search)) return false
            }
            if (cityFilter && !(r.city || '').toLowerCase().includes(cityFilter)) return false
            if (qualFilter && !(r.qualification || '').toLowerCase().includes(qualFilter)) return false
            if (companyFilter && !(r.currentCompany || '').toLowerCase().includes(companyFilter)) return false
            if (skillFilter && !r.skills.some((s) => s.toLowerCase().includes(skillFilter))) return false
            if (noticeFilter && !(r.noticePeriod || '').toLowerCase().includes(noticeFilter)) return false
            if (!matchesExperienceBucket(r.experienceMonths, expFilter)) return false
            if (hasResumeFilter === 'YES' && !r.hasResume) return false
            if (hasResumeFilter === 'NO' && r.hasResume) return false
            if (lifecycleFilter !== 'ALL' && r.lifecycleStatus !== lifecycleFilter) return false
            if (permissionFilter === 'PERMITTED' && !r.eligibleForCampaign) return false
            if (permissionFilter === 'NO_PERMISSION' && r.exclusionReason !== 'NO_CONTACT_PERMISSION') return false
            if (permissionFilter === 'UNSUBSCRIBED' && r.exclusionReason !== 'EXTERNAL_UNSUBSCRIBED' && r.exclusionReason !== 'USER_OPTED_OUT') return false
            return true
        })

        // Compute compliance & validation summary across ALL matching records
        let validEmails = 0
        let invalidEmails = 0
        let eligible = 0
        let suppressed = 0
        let unsubscribed = 0
        let noPermission = 0
        for (const r of filtered) {
            if (r.exclusionReason === 'INVALID_EMAIL') {
                invalidEmails++
            } else {
                validEmails++
            }
            if (r.eligibleForCampaign) {
                eligible++
            } else if (r.exclusionReason === 'EXTERNAL_UNSUBSCRIBED') {
                suppressed++
                unsubscribed++
            } else if (r.exclusionReason === 'USER_OPTED_OUT') {
                unsubscribed++
            } else if (r.exclusionReason === 'NO_CONTACT_PERMISSION') {
                noPermission++
            }
        }

        const totalRecords = filtered.length
        const totalPages = Math.max(1, Math.ceil(totalRecords / limit))
        const safePage = Math.min(page, totalPages)
        const paginated = filtered.slice((safePage - 1) * limit, safePage * limit)

        return NextResponse.json({
            data: paginated,
            pagination: {
                page: safePage,
                limit,
                pageSize: limit,
                totalRecords,
                totalPages,
                hasNextPage: safePage < totalPages,
                hasPreviousPage: safePage > 1,
            },
            summary: {
                totalMatching: totalRecords,
                validEmails,
                invalidEmails,
                duplicates: duplicatesSkipped,
                eligible,
                suppressed,
                unsubscribed,
                noPermission,
            },
        })
    } catch (error) {
        console.error('Get email audience error:', error)
        return NextResponse.json({ error: 'Failed to load database audience' }, { status: 500 })
    }
}

export const GET = requireRole([UserRole.ADMIN, UserRole.RECRUITER])(getEmailAudienceHandler)
