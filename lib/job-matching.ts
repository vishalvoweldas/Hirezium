import {
    compareTerms,
    findTermEvidenceInText,
    getCanonicalKey,
    getTaxonomyEntry,
    normalizeTerm,
} from './skill-taxonomy'
import { analyzeJobDescription, type ParsedJobRequirements } from './jd-analyzer'
import {
    computeEmploymentSummary,
    extractIntelligenceFromResumeText,
    type EmploymentEntryInput,
} from './resume-intelligence'

export type MatchCandidateSource = 'EXTERNAL' | 'REGISTERED'

export type EligibilityStatus = 'ELIGIBLE' | 'POTENTIALLY_ELIGIBLE' | 'NOT_ELIGIBLE'

export type MatchCategory = 'EXCELLENT' | 'GOOD' | 'PARTIAL' | 'LOW'

export interface MatchingWeights {
    requiredSkills: number
    preferredSkills: number
    experience: number
    education: number
    domainRole: number
    location: number
    preferences: number
    certificationsLanguages: number
}

export const DEFAULT_MATCHING_WEIGHTS: MatchingWeights = {
    requiredSkills: 22,
    preferredSkills: 8,
    experience: 20,
    education: 15,
    domainRole: 10,
    location: 10,
    preferences: 10,
    certificationsLanguages: 5,
}

export interface MatchThresholds {
    excellent: number
    good: number
    partial: number
}

export const DEFAULT_MATCH_THRESHOLDS: MatchThresholds = {
    excellent: 85,
    good: 70,
    partial: 55,
}

export interface MatchJobInput {
    id: string
    title: string
    description?: string | null
    location: string
    experience: string
    skills: string[]
    workMode?: string
    jobType?: string | null
    salary?: string | null
    isRemote?: boolean
    parsedRequirements?: ParsedJobRequirements | null
}

export interface MatchCandidateInput {
    id: string
    source: MatchCandidateSource
    email: string
    fullName: string | null
    city: string | null
    state?: string | null
    location: string | null
    experience: number | null
    skills: string[]
    softSkills?: string[]
    bio?: string | null
    currentRole?: string | null
    currentCompany?: string | null
    qualification?: string | null
    educations?: Array<{
        qualification?: string | null
        degree?: string | null
        specialization?: string | null
        institution?: string | null
    }>
    experiences?: EmploymentEntryInput[]
    certifications?: Array<{ name?: string | null; issuer?: string | null }>
    languages?: Array<{ language?: string | null }>
    preferredLocations?: string[]
    preferredWorkModes?: string[]
    preferredJobTypes?: string[]
    preferredJobTitles?: string[]
    willingToRelocate?: boolean
    resumeUrl?: string | null
    resumePublicId?: string | null
    resumeParseStatus?: string | null
    resumeText?: string | null
    searchVectorText?: string | null
    externalStatus?: 'UNREGISTERED' | 'LINK_PENDING' | 'REGISTERED'
    contactPermission?: boolean
    unsubscribed?: boolean
    linkedUserId?: string | null
    hasApplied?: boolean
}

export interface MatchEvidenceItem {
    term: string
    source: 'PROFILE' | 'RESUME' | 'EDUCATION' | 'EXPERIENCE' | 'CERTIFICATION' | 'LOCATION' | 'PREFERENCE'
    snippet: string
}

export interface DimensionScore {
    score: number // 0..100 raw score for this dimension
    weight: number // configured weight
    applicable: boolean // false if JD did not specify this dimension
    reason: string
}

export interface MatchResult extends MatchCandidateInput {
    score: number
    matchedSkills: string[]
    missingSkills: string[]
    locationMatched: boolean
    experienceMatched: boolean
    experienceLabel: string
    // Hybrid intelligence fields
    eligibilityStatus: EligibilityStatus
    matchCategory: MatchCategory
    experienceClassification: 'FRESHER' | 'EXPERIENCED' | 'UNKNOWN'
    semanticScore: number
    matchedKeywords: string[]
    relatedKeywords: string[]
    missingMandatory: string[]
    missingPreferred: string[]
    unverifiedRequirements: string[]
    evidence: MatchEvidenceItem[]
    dimensions: {
        requiredSkills: DimensionScore
        preferredSkills: DimensionScore
        experience: DimensionScore
        education: DimensionScore
        domainRole: DimensionScore
        location: DimensionScore
        preferences: DimensionScore
        certificationsLanguages: DimensionScore
    }
    explanation: string
}

/**
 * Backward-compatible helper: parses a job experience string into { min, max }.
 */
export function parseJobExperienceRange(expText: string | null | undefined): {
    min: number | null
    max: number | null
} {
    if (!expText) return { min: null, max: null }
    const lower = expText.toLowerCase().trim()
    if (/fresher|entry\s*level|0\s*years?/i.test(lower) && !/\d\s*[-–to]+\s*\d/.test(lower)) {
        return { min: 0, max: 1 }
    }
    const rangeMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)/)
    if (rangeMatch) {
        return { min: parseFloat(rangeMatch[1]), max: parseFloat(rangeMatch[2]) }
    }
    const plusMatch = lower.match(/(\d+(?:\.\d+)?)\s*\+/)
    if (plusMatch) {
        return { min: parseFloat(plusMatch[1]), max: null }
    }
    const singleMatch = lower.match(/(\d+(?:\.\d+)?)/)
    if (singleMatch) {
        const val = parseFloat(singleMatch[1])
        return { min: val, max: val + 1 }
    }
    return { min: null, max: null }
}

const STOP_WORDS = new Set([
    'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'you', 'will', 'have',
    'your', 'our', 'can', 'not', 'but', 'all', 'has', 'was', 'were', 'been', 'being',
    'into', 'more', 'other', 'than', 'then', 'they', 'them', 'their', 'what', 'when',
    'where', 'who', 'which', 'while', 'about', 'also', 'must', 'should', 'would',
    'could', 'role', 'work', 'team', 'years', 'year', 'experience', 'job', 'position',
    'candidate', 'required', 'preferred', 'strong', 'good', 'able', 'skills', 'skill',
])

function tokenizeForSemantic(text: string): Map<string, number> {
    const counts = new Map<string, number>()
    if (!text) return counts
    const tokens = normalizeTerm(text).split(' ')
    for (const tok of tokens) {
        if (tok.length < 3 || STOP_WORDS.has(tok)) continue
        const key = getCanonicalKey(tok)
        counts.set(key, (counts.get(key) || 0) + 1)
    }
    return counts
}

/**
 * Deterministic cosine similarity over normalized canonical token frequencies.
 * Supplements exact/structured matching — never overrides hard eligibility gates.
 */
export function computeDeterministicSemanticScore(jdText: string, candidateCorpus: string): number {
    const a = tokenizeForSemantic(jdText)
    const b = tokenizeForSemantic(candidateCorpus)
    if (a.size === 0 || b.size === 0) return 0

    let dot = 0
    let magA = 0
    let magB = 0
    for (const [k, v] of a.entries()) {
        magA += v * v
        const bv = b.get(k)
        if (bv) dot += v * bv
    }
    for (const v of b.values()) {
        magB += v * v
    }
    const denom = Math.sqrt(magA) * Math.sqrt(magB)
    if (denom === 0) return 0
    return Math.min(100, Math.round((dot / denom) * 100))
}

function classifyMatchCategory(score: number, thresholds: MatchThresholds): MatchCategory {
    if (score >= thresholds.excellent) return 'EXCELLENT'
    if (score >= thresholds.good) return 'GOOD'
    if (score >= thresholds.partial) return 'PARTIAL'
    return 'LOW'
}

/**
 * Full hybrid evaluation of a single candidate against a job (and its parsed JD).
 * Evaluates structured eligibility separately from weighted match scoring.
 */
export function evaluateCandidateHybrid(
    job: MatchJobInput,
    candidate: MatchCandidateInput,
    options?: {
        parsedJD?: ParsedJobRequirements | null
        weights?: Partial<MatchingWeights>
        thresholds?: Partial<MatchThresholds>
    }
): MatchResult {
    const weights: MatchingWeights = { ...DEFAULT_MATCHING_WEIGHTS, ...(options?.weights || {}) }
    const thresholds: MatchThresholds = { ...DEFAULT_MATCH_THRESHOLDS, ...(options?.thresholds || {}) }
    const jd = options?.parsedJD || job.parsedRequirements || analyzeJobDescription(job)

    // Gather candidate evidence across ALL available sources (never profile skills alone!)
    const profileSkills = [...(candidate.skills || []), ...(candidate.softSkills || [])].filter(Boolean)
    const eduStrings = [
        ...(candidate.qualification ? [candidate.qualification] : []),
        ...(candidate.educations || []).flatMap((e) => [e.qualification, e.degree, e.specialization, e.institution].filter(Boolean) as string[]),
    ]
    const expStrings = [
        ...(candidate.currentRole ? [candidate.currentRole] : []),
        ...(candidate.currentCompany ? [candidate.currentCompany] : []),
        ...(candidate.experiences || []).flatMap((e) => [e.jobTitle, e.company, e.description].filter(Boolean) as string[]),
    ]
    const certStrings = (candidate.certifications || []).flatMap((c) => [c.name, c.issuer].filter(Boolean) as string[])
    const langStrings = (candidate.languages || []).map((l) => l.language).filter(Boolean) as string[]
    const resumeText = candidate.resumeText || ''
    const resumeIntel = resumeText ? extractIntelligenceFromResumeText(resumeText) : null

    const fullCandidateCorpus = [
        candidate.fullName || '',
        candidate.bio || '',
        profileSkills.join(' '),
        eduStrings.join(' '),
        expStrings.join(' '),
        certStrings.join(' '),
        langStrings.join(' '),
        resumeText,
        candidate.searchVectorText || '',
    ].filter(Boolean).join('\n')

    const candidateTermsAll = Array.from(
        new Set([
            ...profileSkills,
            ...eduStrings,
            ...certStrings,
            ...langStrings,
            ...(resumeIntel?.skills || []),
            ...(resumeIntel?.qualifications || []),
            ...(resumeIntel?.certifications || []),
            ...(resumeIntel?.languages || []),
            ...(resumeIntel?.domains || []),
            ...(resumeIntel?.roles || []),
        ])
    )

    const evidence: MatchEvidenceItem[] = []
    const matchedKeywords = new Set<string>()
    const relatedKeywords = new Set<string>()
    const missingMandatory: string[] = []
    const missingPreferred: string[] = []
    const unverifiedRequirements: string[] = []
    const matchedSkills: string[] = []
    const missingSkills: string[] = []

    const addEvidence = (term: string, source: MatchEvidenceItem['source'], snippet: string) => {
        const key = `${source}:${term.toLowerCase()}`
        if (!evidence.some((e) => `${e.source}:${e.term.toLowerCase()}` === key)) {
            evidence.push({ term, source, snippet: snippet.slice(0, 140) })
        }
    }

    // Helper: check a single requirement across profile, education, experience, certs, and resume text
    const checkRequirement = (term: string, opts?: { strict?: boolean }) => {
        const entry = getTaxonomyEntry(term)
        // 1. Profile skills
        const profCmp = compareTerms(term, profileSkills)
        if (profCmp.matchType === 'EXACT' || profCmp.matchType === 'SYNONYM') {
            addEvidence(term, 'PROFILE', `${profCmp.matchedTerm} in profile skills`)
            return { matched: true, kind: profCmp.matchType }
        }
        // 2. Education
        const eduCmp = compareTerms(term, eduStrings)
        if (eduCmp.matchType === 'EXACT' || eduCmp.matchType === 'SYNONYM') {
            addEvidence(term, 'EDUCATION', `${eduCmp.matchedTerm} in education`)
            return { matched: true, kind: eduCmp.matchType }
        }
        // 3. Certifications
        const certCmp = compareTerms(term, certStrings)
        if (certCmp.matchType === 'EXACT' || certCmp.matchType === 'SYNONYM') {
            addEvidence(term, 'CERTIFICATION', `${certCmp.matchedTerm} in certifications`)
            return { matched: true, kind: certCmp.matchType }
        }
        // 4. Employment history text (negation-safe)
        const expText = expStrings.join(' | ')
        const aliasesToCheck = entry ? entry.aliases : [term]
        for (const al of aliasesToCheck) {
            const hit = findTermEvidenceInText(expText, al)
            if (hit.found && !hit.negated) {
                addEvidence(term, 'EXPERIENCE', hit.snippet || al)
                return { matched: true, kind: al.toLowerCase() === term.toLowerCase() ? 'EXACT' : 'SYNONYM' }
            }
        }
        // 5. Full extracted resume text (negation-safe)
        if (resumeText) {
            for (const al of aliasesToCheck) {
                const hit = findTermEvidenceInText(resumeText, al)
                if (hit.found && !hit.negated) {
                    addEvidence(term, 'RESUME', hit.snippet || al)
                    return { matched: true, kind: al.toLowerCase() === term.toLowerCase() ? 'EXACT' : 'SYNONYM' }
                }
            }
        }
        // 6. Related concept check (only for non-strict requirements)
        if (!opts?.strict) {
            const relCmp = compareTerms(term, candidateTermsAll)
            if (relCmp.matchType === 'RELATED' && relCmp.matchedTerm) {
                relatedKeywords.add(relCmp.matchedTerm)
                return { matched: false, kind: 'RELATED' as const }
            }
        }
        return { matched: false, kind: 'NONE' as const }
    }

    // ---- 1. Required Skills (22%) ----
    const reqSkills = jd.mandatorySkills
    let reqSkillHitScore = 0
    for (const sk of reqSkills) {
        const res = checkRequirement(sk.value)
        if (res.matched) {
            matchedSkills.push(sk.value)
            matchedKeywords.add(sk.value)
            reqSkillHitScore += 1
        } else if (res.kind === 'RELATED') {
            missingSkills.push(sk.value)
            missingMandatory.push(sk.value)
            reqSkillHitScore += 0.35
        } else {
            missingSkills.push(sk.value)
            missingMandatory.push(sk.value)
        }
    }
    const requiredSkillsDim: DimensionScore = {
        applicable: reqSkills.length > 0,
        weight: weights.requiredSkills,
        score: reqSkills.length > 0 ? Math.round((reqSkillHitScore / reqSkills.length) * 100) : 0,
        reason:
            reqSkills.length > 0
                ? `${matchedSkills.length}/${reqSkills.length} required skill(s) matched across profile & resume`
                : 'No mandatory skills specified in JD',
    }

    // ---- 2. Preferred Skills (8%) ----
    const prefSkills = jd.preferredSkills
    let prefHit = 0
    for (const sk of prefSkills) {
        const res = checkRequirement(sk.value)
        if (res.matched) {
            matchedKeywords.add(sk.value)
            prefHit += 1
        } else {
            missingPreferred.push(sk.value)
        }
    }
    const preferredSkillsDim: DimensionScore = {
        applicable: prefSkills.length > 0,
        weight: weights.preferredSkills,
        score: prefSkills.length > 0 ? Math.round((prefHit / prefSkills.length) * 100) : 0,
        reason:
            prefSkills.length > 0
                ? `${prefHit}/${prefSkills.length} preferred skill(s) matched`
                : 'No preferred skills specified in JD',
    }

    // ---- 3. Experience (20%) & Classification ----
    const empSummary = computeEmploymentSummary(candidate.experiences, candidate.experience)
    const hasClinicalInternshipInResume = /\bclinical\s+intern(ship)?\b|\bclinical\s+rotations?\b/i.test(resumeText)
    const expRange = jd.experience
    const hasExpReq = expRange.min !== null || expRange.max !== null || expRange.fresherEligible
    let effectiveExp: number | null = null
    if (empSummary.classification !== 'UNKNOWN') {
        effectiveExp = empSummary.fullTimeYears
        if (expRange.internshipAccepted) {
            effectiveExp += empSummary.internshipYears
        }
    } else if (hasClinicalInternshipInResume) {
        effectiveExp = 0
    }

    let experienceMatched = false
    let experienceUnknown = false
    let expScore = 0
    let experienceLabel = 'Not Specified'

    if (empSummary.classification === 'UNKNOWN' && !hasClinicalInternshipInResume) {
        experienceUnknown = true
        experienceLabel = 'Not Specified'
        expScore = 50 // Unknown is not penalized as 0 mismatch
    } else {
        if (hasClinicalInternshipInResume && (effectiveExp === 0 || empSummary.isInternshipOnly)) {
            experienceLabel = 'Fresher — relevant clinical internship experience'
            addEvidence('Clinical Internship', 'RESUME', 'Clinical internship / rotations found in resume')
        } else {
            experienceLabel =
                empSummary.isInternshipOnly
                    ? `Fresher (Internship: ${empSummary.internshipYears} yrs)`
                    : effectiveExp === 0
                    ? 'Fresher (0 yrs)'
                    : `${effectiveExp} yrs`
        }

        if (!hasExpReq) {
            experienceMatched = true
            expScore = 100
        } else if (expRange.fresherEligible && effectiveExp === 0) {
            experienceMatched = true
            expScore = 100
        } else if (expRange.min !== null && expRange.max !== null) {
            if (effectiveExp! >= expRange.min && effectiveExp! <= expRange.max) {
                experienceMatched = true
                expScore = 100
            } else if (effectiveExp! > expRange.max) {
                // Overqualified is partial, not a hard failure
                experienceMatched = true
                expScore = 80
            } else {
                const gap = expRange.min - effectiveExp!
                expScore = Math.max(0, Math.round(100 - gap * 40))
            }
        } else if (expRange.min !== null) {
            if (effectiveExp! >= expRange.min) {
                experienceMatched = true
                expScore = 100
            } else {
                const gap = expRange.min - effectiveExp!
                expScore = Math.max(0, Math.round(100 - gap * 40))
            }
        } else {
            experienceMatched = true
            expScore = 100
        }
    }

    const experienceDim: DimensionScore = {
        applicable: hasExpReq,
        weight: weights.experience,
        score: expScore,
        reason: experienceUnknown
            ? 'Candidate experience not specified — requires verification'
            : experienceMatched
            ? `${experienceLabel} meets requirement (${expRange.evidence || 'open'})`
            : `${experienceLabel} below required (${expRange.evidence || `${expRange.min}+ yrs`})`,
    }

    // ---- 4. Education (15%) ----
    const reqEdu = jd.requiredEducation
    let eduMatchedCount = 0
    let eduHardFail = false
    const hasUnindexedResume = Boolean((candidate.resumeUrl || candidate.resumePublicId) && !resumeText)
    const hasEduData = eduStrings.length > 0 || Boolean(resumeIntel?.qualifications.length)
    for (const q of reqEdu) {
        const res = checkRequirement(q.value, { strict: !jd.acceptsEquivalentEducation })
        if (res.matched) {
            matchedKeywords.add(q.value)
            eduMatchedCount++
        } else if (!hasEduData) {
            unverifiedRequirements.push(
                hasUnindexedResume
                    ? `Resume uploaded but not yet indexed — run backfill to verify ${q.value}`
                    : `Education (${q.value}) not specified in profile/resume`
            )
        } else if (jd.acceptsEquivalentEducation) {
            // Equivalent accepted — mark for verification rather than hard fail
            unverifiedRequirements.push(`Education equivalence for ${q.value} requires review`)
            eduMatchedCount += 0.5
        } else {
            missingMandatory.push(q.value)
            eduHardFail = true
        }
    }
    const educationDim: DimensionScore = {
        applicable: reqEdu.length > 0,
        weight: weights.education,
        score:
            reqEdu.length > 0
                ? !hasEduData
                    ? 50
                    : Math.round((eduMatchedCount / reqEdu.length) * 100)
                : 0,
        reason:
            reqEdu.length === 0
                ? 'No specific education required in JD'
                : !hasEduData
                ? hasUnindexedResume
                    ? 'Resume uploaded — text not yet indexed (run backfill)'
                    : 'Candidate education missing — requires verification'
                : `${Math.floor(eduMatchedCount)}/${reqEdu.length} required qualification(s) verified`,
    }

    // ---- 5. Job Title / Domain Relevance + Semantic (10%) ----
    const semanticScore = computeDeterministicSemanticScore(
        `${job.title}\n${job.description || ''}\n${(job.skills || []).join(' ')}`,
        fullCandidateCorpus
    )
    const titleCorpus = `${candidate.currentRole || ''} ${(candidate.preferredJobTitles || []).join(' ')} ${expStrings.join(' ')} ${resumeText}`
    const titleEntry = getTaxonomyEntry(job.title)
    const titleAliases = titleEntry ? titleEntry.aliases : [job.title]
    let titleMatched = false
    let titleSnippet = job.title
    for (const al of titleAliases) {
        const h = findTermEvidenceInText(titleCorpus, al)
        if (h.found && !h.negated) {
            titleMatched = true
            titleSnippet = h.snippet || al
            break
        }
    }
    const domainScore = Math.min(100, Math.round((titleMatched ? 65 : 0) + semanticScore * 0.6))
    if (titleMatched) {
        addEvidence(job.title, 'EXPERIENCE', titleSnippet)
    }
    const domainRoleDim: DimensionScore = {
        applicable: true,
        weight: weights.domainRole,
        score: domainScore,
        reason: titleMatched
            ? `Role title match + ${semanticScore}% contextual overlap`
            : `${semanticScore}% contextual/domain keyword overlap`,
    }

    // ---- 6. Location Compatibility (10%) ----
    const isRemote = jd.location.workMode === 'REMOTE'
    const jobLocLower = (job.location || '').toLowerCase()
    const candCityLower = (candidate.city || candidate.location || '').split(',')[0]?.trim().toLowerCase() || ''
    const candLocLower = (candidate.location || '').toLowerCase()
    const prefLocMatch = (candidate.preferredLocations || []).some(
        (pl) => pl && jobLocLower.includes(pl.toLowerCase().trim())
    )
    const locationMatched =
        isRemote ||
        Boolean(candCityLower && jobLocLower.includes(candCityLower)) ||
        Boolean(candLocLower && jobLocLower && (candLocLower.includes(jobLocLower) || jobLocLower.includes(candLocLower))) ||
        prefLocMatch ||
        Boolean(candidate.willingToRelocate)

    if (locationMatched) {
        addEvidence(
            isRemote ? 'Remote' : candidate.city || candidate.location || 'Preferred location',
            'LOCATION',
            isRemote
                ? 'Remote role compatible with all locations'
                : candidate.willingToRelocate
                ? 'Candidate willing to relocate'
                : `Matched location: ${candidate.city || candidate.location}`
        )
    }
    const locationKnown = Boolean(candCityLower || candLocLower || candidate.preferredLocations?.length || candidate.willingToRelocate)
    const locationDim: DimensionScore = {
        applicable: jd.location.workMode !== 'UNSPECIFIED' || Boolean(job.location),
        weight: weights.location,
        score: locationMatched ? 100 : !locationKnown ? 50 : 0,
        reason: isRemote
            ? 'Remote role — location compatible'
            : locationMatched
            ? `Location compatible (${candidate.city || candidate.location || 'preferred/relocate'})`
            : !locationKnown
            ? 'Candidate location not specified'
            : `Candidate location (${candidate.city || candidate.location}) differs from ${job.location}`,
    }

    // ---- 7. Shift, Work Mode & Job Preferences (10%) ----
    const prefChecks: boolean[] = []
    if (jd.location.workMode !== 'UNSPECIFIED' && candidate.preferredWorkModes?.length) {
        prefChecks.push(
            candidate.preferredWorkModes.some((m) => m.toUpperCase() === jd.location.workMode)
        )
    }
    if (jd.location.employmentType && candidate.preferredJobTypes?.length) {
        prefChecks.push(
            candidate.preferredJobTypes.some((t) => t.toUpperCase() === jd.location.employmentType?.toUpperCase())
        )
    }
    const prefApplicable = prefChecks.length > 0
    const prefScore = prefApplicable
        ? Math.round((prefChecks.filter(Boolean).length / prefChecks.length) * 100)
        : 0
    const preferencesDim: DimensionScore = {
        applicable: prefApplicable,
        weight: weights.preferences,
        score: prefScore,
        reason: prefApplicable
            ? `${prefChecks.filter(Boolean).length}/${prefChecks.length} preference(s) match`
            : 'No conflicting work-mode or job-type preferences',
    }

    // ---- 8. Mandatory Certifications / Licences & Languages (5%) ----
    const reqCerts = jd.mandatoryCertifications
    const reqLangs = jd.languages
    let certLangHits = 0
    const totalCertLang = reqCerts.length + reqLangs.length
    for (const c of reqCerts) {
        const res = checkRequirement(c.value, { strict: true })
        if (res.matched) {
            matchedKeywords.add(c.value)
            certLangHits++
        } else {
            // Licences/registrations are frequently missing from profiles; flag for verification
            unverifiedRequirements.push(`${c.value} requires verification`)
        }
    }
    for (const l of reqLangs) {
        const res = checkRequirement(l.value)
        if (res.matched) {
            matchedKeywords.add(l.value)
            certLangHits++
        } else if (langStrings.length === 0 && !resumeText) {
            unverifiedRequirements.push(`Language (${l.value}) not specified`)
        } else {
            missingPreferred.push(l.value)
        }
    }
    const certLangDim: DimensionScore = {
        applicable: totalCertLang > 0,
        weight: weights.certificationsLanguages,
        score: totalCertLang > 0 ? Math.round((certLangHits / totalCertLang) * 100) : 0,
        reason:
            totalCertLang > 0
                ? `${certLangHits}/${totalCertLang} certification/language requirement(s) verified`
                : 'No specific certifications or languages required in JD',
    }

    // ---- Normalized Weighted Overall Score (applicable dimensions only) ----
    const dims = [
        requiredSkillsDim,
        preferredSkillsDim,
        experienceDim,
        educationDim,
        domainRoleDim,
        locationDim,
        preferencesDim,
        certLangDim,
    ]
    const totalApplicableWeight = dims.filter((d) => d.applicable).reduce((s, d) => s + d.weight, 0)
    const overallScore =
        totalApplicableWeight > 0
            ? Math.min(
                  100,
                  Math.round(
                      dims
                          .filter((d) => d.applicable)
                          .reduce((s, d) => s + d.score * d.weight, 0) / totalApplicableWeight
                  )
              )
            : semanticScore

    // ---- Separate Eligibility Gate ----
    let eligibilityStatus: EligibilityStatus = 'ELIGIBLE'
    const clearExpFailure =
        hasExpReq &&
        !experienceUnknown &&
        expRange.mandatory &&
        expRange.min !== null &&
        effectiveExp !== null &&
        effectiveExp < expRange.min

    if (eduHardFail || clearExpFailure) {
        eligibilityStatus = 'NOT_ELIGIBLE'
    } else if (unverifiedRequirements.length > 0 || experienceUnknown || (reqSkills.length > 0 && matchedSkills.length === 0 && !resumeText)) {
        eligibilityStatus = 'POTENTIALLY_ELIGIBLE'
    }

    // Build honest, evidence-based explanation
    const explanationParts: string[] = []
    if (matchedSkills.length > 0) explanationParts.push(`Matched: ${matchedSkills.slice(0, 5).join(', ')}`)
    if (relatedKeywords.size > 0) explanationParts.push(`Related: ${Array.from(relatedKeywords).slice(0, 3).join(', ')}`)
    if (unverifiedRequirements.length > 0) explanationParts.push(`Needs verification: ${unverifiedRequirements.slice(0, 2).join('; ')}`)
    if (eligibilityStatus === 'NOT_ELIGIBLE') {
        const reasons: string[] = []
        if (eduHardFail) reasons.push('mandatory qualification not met')
        if (clearExpFailure) reasons.push(`experience below ${expRange.min} yrs`)
        explanationParts.push(`Ineligible: ${reasons.join(', ')}`)
    }
    const explanation = explanationParts.join(' • ') || `${overallScore}% match based on available profile/resume data`

    return {
        ...candidate,
        score: overallScore,
        matchedSkills,
        missingSkills,
        locationMatched,
        experienceMatched,
        experienceLabel,
        eligibilityStatus,
        matchCategory: classifyMatchCategory(overallScore, thresholds),
        experienceClassification: empSummary.classification,
        semanticScore,
        matchedKeywords: Array.from(matchedKeywords),
        relatedKeywords: Array.from(relatedKeywords),
        missingMandatory,
        missingPreferred,
        unverifiedRequirements,
        evidence,
        dimensions: {
            requiredSkills: requiredSkillsDim,
            preferredSkills: preferredSkillsDim,
            experience: experienceDim,
            education: educationDim,
            domainRole: domainRoleDim,
            location: locationDim,
            preferences: preferencesDim,
            certificationsLanguages: certLangDim,
        },
        explanation,
    }
}

/**
 * Backward-compatible entry point used by existing callers and tests.
 * Delegates to the unified hybrid engine.
 */
export function scoreCandidateForJob(
    job: MatchJobInput,
    candidate: MatchCandidateInput
): MatchResult {
    return evaluateCandidateHybrid(job, candidate)
}
