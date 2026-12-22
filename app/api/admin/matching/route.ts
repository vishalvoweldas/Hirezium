import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireRole, AuthenticatedRequest } from '@/lib/middleware'
import { UserRole } from '@prisma/client'
import { evaluateCandidateHybrid, type MatchResult } from '@/lib/job-matching'
import { analyzeJobDescription, type ParsedJobRequirements } from '@/lib/jd-analyzer'
import { evaluateEligibilityState } from '@/lib/recipient-eligibility'
import {
    normalizeExperienceToMonths,
    matchesExperienceBucket,
    pickMetadataField,
    type ExperienceFilterBucket,
} from '@/lib/experience-normalizer'

export const dynamic = 'force-dynamic'

export interface EnrichedMatchResult extends MatchResult {
    eligibleForCampaign: boolean
    eligibilityReason?: string
    currentCompany?: string | null
    currentRole?: string | null
    noticePeriod?: string | null
    resumeUrl?: string | null
    resumePublicId?: string | null
    experienceMonths?: number | null
    rawExperience?: string | null
    hasResume?: boolean
}

// GET /api/admin/matching - Unified Hybrid Explainable Matching with eligibility, JD intelligence, pagination & filters
async function getMatchingHandler(request: AuthenticatedRequest) {
    try {
        const { searchParams } = new URL(request.url)
        const jobId = searchParams.get('jobId')?.trim()
        const sourceFilter = (searchParams.get('source') || 'ALL').toUpperCase()
        const eligibilityFilter = (searchParams.get('eligibility') || 'ALL').toUpperCase()
        const minScore = Math.max(0, Math.min(100, parseInt(searchParams.get('minScore') || '0', 10) || 0))
        const maxScore = Math.max(minScore, Math.min(100, parseInt(searchParams.get('maxScore') || '100', 10) || 100))
        const candidateType = (searchParams.get('candidateType') || 'ALL').toUpperCase()
        const expFilter = (searchParams.get('expFilter') || 'ALL').toUpperCase() as ExperienceFilterBucket
        const sortBy = (searchParams.get('sortBy') || 'score_desc').toLowerCase()
        const locationFilter = searchParams.get('location')?.trim().toLowerCase() || ''
        const skillFilter = searchParams.get('skill')?.trim().toLowerCase() || ''
        const qFilter = searchParams.get('q')?.trim().toLowerCase() || ''
        const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1)
        const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '25', 10) || 25))

        if (!jobId) {
            return NextResponse.json({ error: 'jobId is required' }, { status: 400 })
        }

        const job = await prisma.job.findUnique({
            where: { id: jobId },
            select: {
                id: true,
                title: true,
                description: true,
                location: true,
                experience: true,
                skills: true,
                workMode: true,
                jobType: true,
                salary: true,
                isRemote: true,
                parsedRequirements: true,
                recruiterId: true,
            },
        })
        if (!job) {
            return NextResponse.json({ error: 'Job not found' }, { status: 404 })
        }

        const isAdmin = request.user!.role === UserRole.ADMIN
        if (!isAdmin && job.recruiterId !== request.user!.userId) {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
        }

        // Reuse cached/recruiter-reviewed JD analysis when present; otherwise analyze live
        const parsedJD =
            (job.parsedRequirements as unknown as ParsedJobRequirements | null) ||
            analyzeJobDescription(job)

        const includeRegistered = sourceFilter === 'ALL' || sourceFilter === 'REGISTERED'
        const includeExternal = isAdmin && (sourceFilter === 'ALL' || sourceFilter === 'EXTERNAL')

        const [registeredUsers, externalRecords, existingApps, campaignAppsCount] = await Promise.all([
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
                                city: true,
                                state: true,
                                location: true,
                                experience: true,
                                skills: true,
                                softSkills: true,
                                bio: true,
                                currentCompany: true,
                                currentRole: true,
                                noticePeriod: true,
                                resumeUrl: true,
                                resumePublicId: true,
                                resumeText: true,
                                searchVectorText: true,
                                preferredLocations: true,
                                preferredWorkModes: true,
                                preferredJobTypes: true,
                                preferredJobTitles: true,
                                willingToRelocate: true,
                                educations: {
                                    select: {
                                        qualification: true,
                                        degree: true,
                                        specialization: true,
                                        institution: true,
                                    },
                                },
                                experiences: {
                                    select: {
                                        jobTitle: true,
                                        company: true,
                                        startDate: true,
                                        endDate: true,
                                        isCurrent: true,
                                        description: true,
                                    },
                                },
                                certifications: {
                                    select: {
                                        name: true,
                                        issuer: true,
                                    },
                                },
                                languages: {
                                    select: {
                                        language: true,
                                    },
                                },
                            },
                        },
                    },
                })
                : Promise.resolve([]),
            includeExternal
                ? prisma.externalCandidate.findMany({
                    where: { status: { in: ['UNREGISTERED', 'LINK_PENDING'] } },
                    select: {
                        id: true,
                        email: true,
                        fullName: true,
                        firstName: true,
                        lastName: true,
                        city: true,
                        state: true,
                        location: true,
                        experience: true,
                        skills: true,
                        currentCompany: true,
                        currentRole: true,
                        qualification: true,
                        resumeText: true,
                        searchVectorText: true,
                        rawMetadata: true,
                        status: true,
                        contactPermission: true,
                        unsubscribed: true,
                        unsubscribeToken: true,
                        linkedUserId: true,
                    },
                })
                : Promise.resolve([]),
            prisma.application.findMany({
                where: { jobId: job.id },
                select: { candidateId: true },
            }),
            prisma.application.count({
                where: { jobId: job.id, bulkCampaignId: { not: null } },
            }),
        ])

        const appliedUserIds = new Set(existingApps.map((a) => a.candidateId))
        const allScored: EnrichedMatchResult[] = []

        const matchJobInput = {
            ...job,
            parsedRequirements: parsedJD,
        }

        for (const u of registeredUsers) {
            const p = u.candidateProfile
            const name = [p?.firstName, p?.lastName].filter(Boolean).join(' ').trim() || null
            const base = evaluateCandidateHybrid(
                matchJobInput,
                {
                    id: u.id,
                    source: 'REGISTERED',
                    email: u.email,
                    fullName: name,
                    city: p?.city || null,
                    state: p?.state || null,
                    location: p?.location || null,
                    experience: p?.experience ?? null,
                    skills: p?.skills || [],
                    softSkills: p?.softSkills || [],
                    bio: p?.bio || null,
                    currentRole: p?.currentRole || null,
                    currentCompany: p?.currentCompany || null,
                    educations: p?.educations || [],
                    experiences: p?.experiences || [],
                    certifications: p?.certifications || [],
                    languages: p?.languages || [],
                    preferredLocations: p?.preferredLocations || [],
                    preferredWorkModes: p?.preferredWorkModes || [],
                    preferredJobTypes: p?.preferredJobTypes || [],
                    preferredJobTitles: p?.preferredJobTitles || [],
                    willingToRelocate: p?.willingToRelocate || false,
                    resumeUrl: p?.resumeUrl || null,
                    resumePublicId: p?.resumePublicId || null,
                    resumeText: p?.resumeText || null,
                    searchVectorText: p?.searchVectorText || null,
                    hasApplied: appliedUserIds.has(u.id),
                },
                { parsedJD }
            )
            const elig = evaluateEligibilityState({ email: u.email, user: u })
            const normExp = normalizeExperienceToMonths(p?.experience ?? null)
            allScored.push({
                ...base,
                eligibleForCampaign: elig.eligible,
                eligibilityReason: elig.reason,
                currentCompany: p?.currentCompany || null,
                currentRole: p?.currentRole || null,
                noticePeriod: p?.noticePeriod || null,
                resumeUrl: p?.resumeUrl || null,
                resumePublicId: p?.resumePublicId || null,
                experienceMonths: normExp.months,
                rawExperience: normExp.raw,
                hasResume: Boolean(p?.resumeUrl || p?.resumePublicId),
            })
        }

        for (const ext of externalRecords) {
            const meta = (ext.rawMetadata as Record<string, any> | null) || null
            const rawExpMeta = pickMetadataField(meta, [
                /\byears?\s+of\s+exp/i,
                /\btotal\s+exp/i,
                /\bexperience\b/i,
                /\bexp\b/i,
                /\byoe\b/i,
            ])
            const normExp = normalizeExperienceToMonths(
                ext.experience !== null && ext.experience !== undefined
                    ? ext.experience
                    : rawExpMeta || null
            )
            const resolvedQual =
                ext.qualification ||
                pickMetadataField(meta, [/\bhighest\s+qual/i, /\bqualification\b/i, /\beducation\b/i, /\bdegree\b/i]) ||
                null
            const resolvedCompany =
                ext.currentCompany ||
                pickMetadataField(meta, [/\blast\s+org/i, /\bcurrent\s+org/i, /\borganization\b/i, /\bcompany\b/i, /\bemployer\b/i]) ||
                null
            const resolvedRole =
                ext.currentRole ||
                pickMetadataField(meta, [/\bcurrent\s+role/i, /\bdesignation\b/i, /\bjob\s+title\b/i, /\brole\b/i]) ||
                null
            const resolvedNotice =
                pickMetadataField(meta, [/\bnotice\s*period\b/i, /\bnotice\b/i]) || null
            const resolvedCity =
                ext.city ||
                pickMetadataField(meta, [/\bcity\b/i, /\blocation\b/i, /\bplace\b/i]) ||
                null
            const metaSkillsStr = pickMetadataField(meta, [/\bskills?\b/i, /\bexpertise\b/i])
            const resolvedSkills =
                ext.skills?.length > 0
                    ? ext.skills
                    : metaSkillsStr
                    ? metaSkillsStr.split(/[,;|]/).map((s) => s.trim()).filter(Boolean)
                    : []
            const name = ext.fullName || [ext.firstName, ext.lastName].filter(Boolean).join(' ').trim() || null
            const base = evaluateCandidateHybrid(
                matchJobInput,
                {
                    id: ext.id,
                    source: 'EXTERNAL',
                    email: ext.email,
                    fullName: name,
                    city: resolvedCity,
                    state: ext.state || null,
                    location: ext.location || resolvedCity,
                    experience: normExp.years,
                    skills: resolvedSkills,
                    currentCompany: resolvedCompany,
                    currentRole: resolvedRole,
                    qualification: resolvedQual,
                    resumeText: ext.resumeText || null,
                    searchVectorText:
                        ext.searchVectorText ||
                        [name, resolvedRole, resolvedCompany, resolvedQual, resolvedCity, resolvedSkills.join(' ')]
                            .filter(Boolean)
                            .join(' ') ||
                        null,
                    externalStatus: ext.status,
                    contactPermission: ext.contactPermission,
                    unsubscribed: ext.unsubscribed,
                    linkedUserId: ext.linkedUserId,
                },
                { parsedJD }
            )
            const elig = evaluateEligibilityState({ email: ext.email, external: ext })
            allScored.push({
                ...base,
                experienceLabel: normExp.months !== null ? normExp.label : base.experienceLabel,
                eligibleForCampaign: elig.eligible,
                eligibilityReason: elig.reason,
                currentCompany: resolvedCompany,
                currentRole: resolvedRole,
                noticePeriod: resolvedNotice,
                resumeUrl: null,
                resumePublicId: null,
                experienceMonths: normExp.months,
                rawExperience: normExp.raw,
                hasResume: Boolean(ext.resumeText),
            })
        }

        // Analytics computed over ALL evaluated candidates (before pagination)
        const highMatch = allScored.filter((r) => r.score >= 70).length
        const mediumMatch = allScored.filter((r) => r.score >= 55 && r.score < 70).length
        const lowMatch = allScored.filter((r) => r.score < 55).length
        const eligibleCandidates = allScored.filter((r) => r.eligibilityStatus === 'ELIGIBLE').length
        const potentiallyEligibleCandidates = allScored.filter((r) => r.eligibilityStatus === 'POTENTIALLY_ELIGIBLE').length
        const ineligibleCandidates = allScored.filter((r) => r.eligibilityStatus === 'NOT_ELIGIBLE').length

        // Apply filters
        const filtered = allScored
            .filter((r) => r.score >= minScore && r.score <= maxScore)
            .filter((r) => {
                if (eligibilityFilter === 'ALL') return true
                return r.eligibilityStatus === eligibilityFilter
            })
            .filter((r) => {
                if (candidateType === 'FRESHER') return r.experienceMonths === 0 || r.experienceClassification === 'FRESHER'
                if (candidateType === 'EXPERIENCED') return (r.experienceMonths !== null && r.experienceMonths !== undefined && r.experienceMonths > 0) || r.experienceClassification === 'EXPERIENCED'
                return true
            })
            .filter((r) => matchesExperienceBucket(r.experienceMonths, expFilter))
            .filter((r) => {
                if (!locationFilter) return true
                const hay = `${r.city || ''} ${r.state || ''} ${r.location || ''} ${(r.preferredLocations || []).join(' ')}`.toLowerCase()
                return hay.includes(locationFilter)
            })
            .filter((r) => {
                if (!skillFilter) return true
                const hay = `${r.skills.join(' ')} ${r.matchedKeywords.join(' ')} ${r.resumeText || ''}`.toLowerCase()
                return hay.includes(skillFilter)
            })
            .filter((r) => {
                if (!qFilter) return true
                const hay = `${r.fullName || ''} ${r.email} ${r.currentRole || ''} ${r.currentCompany || ''} ${r.qualification || ''} ${r.skills.join(' ')} ${r.bio || ''} ${r.resumeText || ''} ${r.searchVectorText || ''}`.toLowerCase()
                return hay.includes(qFilter)
            })
            .sort((a, b) => {
                if (sortBy === 'exp_desc') {
                    return (b.experienceMonths ?? -1) - (a.experienceMonths ?? -1) || b.score - a.score
                }
                if (sortBy === 'score_asc') {
                    return a.score - b.score || a.email.localeCompare(b.email)
                }
                // Default: Eligible first, then Potentially Eligible, then Not Eligible; then by score descending
                const rank = { ELIGIBLE: 0, POTENTIALLY_ELIGIBLE: 1, NOT_ELIGIBLE: 2 }
                const diff = rank[a.eligibilityStatus] - rank[b.eligibilityStatus]
                if (diff !== 0) return diff
                return b.score - a.score || a.email.localeCompare(b.email)
            })

        const totalFiltered = filtered.length
        const totalPages = Math.max(1, Math.ceil(totalFiltered / limit))
        const safePage = Math.min(page, totalPages)
        const paginated = filtered.slice((safePage - 1) * limit, safePage * limit)

        // Exact campaign eligibility breakdown over the CURRENT filtered set
        let campaignEligibleCount = 0
        const campaignExclusionBreakdown: Record<string, number> = {}
        const excludedRecordsSample: Array<{ source: string; email: string; reason: string }> = []
        for (const r of filtered) {
            if (r.eligibleForCampaign) {
                campaignEligibleCount++
            } else {
                const reasonKey = `${r.source}:${r.eligibilityReason || 'EXCLUDED'}`
                campaignExclusionBreakdown[reasonKey] = (campaignExclusionBreakdown[reasonKey] || 0) + 1
                if (excludedRecordsSample.length < 25) {
                    excludedRecordsSample.push({
                        source: r.source,
                        email: r.email,
                        reason: r.eligibilityReason || 'EXCLUDED',
                    })
                }
            }
        }
        const campaignExcludedCount = totalFiltered - campaignEligibleCount

        return NextResponse.json({
            engineType: 'HYBRID_EXPLAINABLE',
            job: {
                id: job.id,
                title: job.title,
                location: job.location,
                experience: job.experience,
                skills: job.skills,
                workMode: job.workMode,
                jobType: job.jobType,
            },
            parsedJD,
            data: paginated,
            results: paginated,
            pagination: {
                page: safePage,
                limit,
                pageSize: limit,
                total: totalFiltered,
                totalRecords: totalFiltered,
                totalPages,
                hasNextPage: safePage < totalPages,
                hasPreviousPage: safePage > 1,
            },
            summary: {
                totalEvaluated: allScored.length,
                evaluated: allScored.length,
                matchedCount: totalFiltered,
                registeredCount: allScored.filter((r) => r.source === 'REGISTERED').length,
                externalCount: allScored.filter((r) => r.source === 'EXTERNAL').length,
                highMatch,
                mediumMatch,
                lowMatch,
                eligibleCandidates,
                eligible: eligibleCandidates,
                potentiallyEligibleCandidates,
                potentiallyEligible: potentiallyEligibleCandidates,
                ineligibleCandidates,
                notEligible: ineligibleCandidates,
                eligibleCount: campaignEligibleCount,
                campaignEligible: campaignEligibleCount,
                campaignExcludedCount,
                campaignExclusionBreakdown,
                excludedRecordsSample,
                campaignApplications: campaignAppsCount,
            },
        })
    } catch (error) {
        console.error('Unified job matching error:', error)
        return NextResponse.json({ error: 'Failed to run job matching' }, { status: 500 })
    }
}

export const GET = requireRole([UserRole.ADMIN, UserRole.RECRUITER])(getMatchingHandler)
