import { extractTaxonomyTermsFromText, normalizeTerm } from './skill-taxonomy'

export type RequirementStrength = 'MANDATORY' | 'PREFERRED' | 'OPTIONAL'

export interface ExtractedRequirement {
    value: string
    normalized: string
    type:
        | 'SKILL'
        | 'QUALIFICATION'
        | 'CERTIFICATION'
        | 'LANGUAGE'
        | 'EXPERIENCE'
        | 'LOCATION'
        | 'WORK_MODE'
        | 'SHIFT'
        | 'RESPONSIBILITY'
    strength: RequirementStrength
    confidence: number // 0..1
    evidence: string
    sourceSection?: string
}

export interface ParsedJobRequirements {
    version: number
    jobTitle: string
    domain: string | null
    seniorityLevel: 'FRESHER' | 'JUNIOR' | 'MID' | 'SENIOR' | 'LEAD' | 'UNSPECIFIED'
    responsibilities: string[]
    mandatorySkills: ExtractedRequirement[]
    preferredSkills: ExtractedRequirement[]
    optionalSkills: ExtractedRequirement[]
    requiredEducation: ExtractedRequirement[]
    preferredEducation: ExtractedRequirement[]
    acceptsEquivalentEducation: boolean
    mandatoryCertifications: ExtractedRequirement[]
    preferredCertifications: ExtractedRequirement[]
    languages: ExtractedRequirement[]
    experience: {
        min: number | null
        max: number | null
        fresherEligible: boolean
        internshipAccepted: boolean
        mandatory: boolean
        evidence: string | null
    }
    location: {
        raw: string
        cities: string[]
        workMode: 'REMOTE' | 'HYBRID' | 'ON_SITE' | 'UNSPECIFIED'
        shift: string | null
        employmentType: string | null
        salaryRange: string | null
    }
    keywords: string[]
    conflicts: string[]
    confidenceOverall: number
    parsedAt: string
}

export interface AnalyzeJobInput {
    title: string
    description?: string | null
    location?: string | null
    experience?: string | null
    skills?: string[]
    workMode?: string | null
    jobType?: string | null
    salary?: string | null
    isRemote?: boolean
}

const PREFERRED_HEADER_RE = /\b(preferred|nice to have|good to have|bonus|plus|desired|optional|advantage)\b/i
const MANDATORY_HEADER_RE = /\b(required|mandatory|must have|essential|eligibility|minimum qualification|qualifications|requirements|who you are)\b/i
const RESP_HEADER_RE = /\b(responsibilities|key duties|what you will do|role overview|duties)\b/i

function splitIntoSections(text: string): Array<{ heading: string; strength: RequirementStrength | 'RESPONSIBILITY'; body: string }> {
    const lines = text.split(/\r?\n/)
    const sections: Array<{ heading: string; strength: RequirementStrength | 'RESPONSIBILITY'; body: string }> = []
    let current = { heading: 'general', strength: 'MANDATORY' as RequirementStrength | 'RESPONSIBILITY', lines: [] as string[] }

    for (const rawLine of lines) {
        const line = rawLine.trim()
        const isHeading = line.length > 2 && line.length < 70 && (line.endsWith(':') || /^#{1,4}\s/.test(line) || /^(mandatory|required|preferred|nice to have|qualifications|requirements|responsibilities|eligibility)\b/i.test(line))
        if (isHeading) {
            if (current.lines.length > 0) {
                sections.push({ heading: current.heading, strength: current.strength, body: current.lines.join('\n') })
            }
            let strength: RequirementStrength | 'RESPONSIBILITY' = 'MANDATORY'
            if (PREFERRED_HEADER_RE.test(line)) strength = 'PREFERRED'
            else if (RESP_HEADER_RE.test(line)) strength = 'RESPONSIBILITY'
            else if (MANDATORY_HEADER_RE.test(line)) strength = 'MANDATORY'
            current = { heading: line.replace(/^#+\s*/, '').replace(/:$/, ''), strength, lines: [] }
        } else if (line) {
            current.lines.push(line)
        }
    }
    if (current.lines.length > 0) {
        sections.push({ heading: current.heading, strength: current.strength, body: current.lines.join('\n') })
    }
    return sections
}

export function parseJobExperience(expText: string | null | undefined, fullText = ''): ParsedJobRequirements['experience'] {
    const combined = `${expText || ''}\n${fullText}`
    const lower = (expText || '').toLowerCase().trim()
    const combinedLower = combined.toLowerCase()

    const fresherExplicit =
        /\b(fresher|freshers|entry\s*level|0\s*years?|fresh graduate|no prior experience)\b/i.test(lower) ||
        /\b(freshers?\s+(can|may|are)\s+(apply|eligible|welcome)|open to freshers?)\b/i.test(combinedLower)
    const internshipAccepted = /\binternship\s+(experience\s+)?(accepted|considered|counts|counted|eligible)\b/i.test(combinedLower)

    let min: number | null = null
    let max: number | null = null
    let evidence: string | null = expText?.trim() || null

    if (lower) {
        const rangeMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)/)
        const plusMatch = lower.match(/(\d+(?:\.\d+)?)\s*\+/)
        const singleMatch = lower.match(/(\d+(?:\.\d+)?)/)

        if (rangeMatch) {
            min = parseFloat(rangeMatch[1])
            max = parseFloat(rangeMatch[2])
        } else if (fresherExplicit && !singleMatch) {
            min = 0
            max = 1
        } else if (plusMatch) {
            min = parseFloat(plusMatch[1])
            max = null
        } else if (singleMatch) {
            const val = parseFloat(singleMatch[1])
            min = val
            max = val === 0 ? 1 : val + 1
        }
    } else {
        const descRange = combinedLower.match(/(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)\s*(?:years?|yrs?)/)
        if (descRange) {
            min = parseFloat(descRange[1])
            max = parseFloat(descRange[2])
            evidence = descRange[0]
        } else if (fresherExplicit) {
            min = 0
            max = 1
            evidence = 'Freshers eligible'
        }
    }

    const fresherEligible = fresherExplicit || min === 0
    const mandatory = !/\b(experience\s+is\s+(preferred|optional|a plus))\b/i.test(combinedLower) && (min !== null && min > 0)

    return {
        min,
        max,
        fresherEligible,
        internshipAccepted,
        mandatory,
        evidence,
    }
}

function inferSeniority(title: string, minExp: number | null): ParsedJobRequirements['seniorityLevel'] {
    const t = title.toLowerCase()
    if (/\b(lead|principal|architect|head|director|vp)\b/.test(t)) return 'LEAD'
    if (/\b(senior|sr\.?|manager|specialist)\b/.test(t)) return 'SENIOR'
    if (/\b(intern|trainee|fresher|apprentice|graduate)\b/.test(t)) return 'FRESHER'
    if (/\b(junior|jr\.?|associate)\b/.test(t)) return 'JUNIOR'
    if (minExp === 0) return 'FRESHER'
    if (minExp !== null && minExp >= 5) return 'SENIOR'
    if (minExp !== null && minExp >= 2) return 'MID'
    if (minExp !== null && minExp < 2) return 'JUNIOR'
    return 'UNSPECIFIED'
}

export function analyzeJobDescription(job: AnalyzeJobInput): ParsedJobRequirements {
    const desc = job.description || ''
    const title = job.title || ''
    const fullText = `${title}\n${desc}`
    const sections = splitIntoSections(desc)
    const conflicts: string[] = []

    const mandatorySkillsMap = new Map<string, ExtractedRequirement>()
    const preferredSkillsMap = new Map<string, ExtractedRequirement>()
    const optionalSkillsMap = new Map<string, ExtractedRequirement>()
    const reqEduMap = new Map<string, ExtractedRequirement>()
    const prefEduMap = new Map<string, ExtractedRequirement>()
    const reqCertMap = new Map<string, ExtractedRequirement>()
    const prefCertMap = new Map<string, ExtractedRequirement>()
    const langMap = new Map<string, ExtractedRequirement>()
    const responsibilities: string[] = []
    let detectedDomain: string | null = null

    // 1. Structured job.skills are treated as mandatory (high confidence, explicitly provided by recruiter)
    for (const rawSkill of job.skills || []) {
        const cleaned = rawSkill.trim()
        if (!cleaned) continue
        const norm = normalizeTerm(cleaned)
        mandatorySkillsMap.set(norm, {
            value: cleaned,
            normalized: norm,
            type: 'SKILL',
            strength: 'MANDATORY',
            confidence: 0.98,
            evidence: `Job skills field: ${cleaned}`,
            sourceSection: 'job.skills',
        })
    }

    // Detect primary domain from job title first so incidental cross-domain terms aren't promoted to mandatory
    const titleHits = extractTaxonomyTermsFromText(title)
    for (const h of titleHits) {
        if (!detectedDomain && h.entry.domain && h.entry.domain !== 'General') {
            detectedDomain = h.entry.domain
        }
    }

    // 2. Scan JD sections with section-aware strength (mandatory vs preferred vs responsibilities)
    for (const section of sections) {
        if (section.strength === 'RESPONSIBILITY') {
            const bullets = section.body
                .split(/\r?\n/)
                .map((l) => l.replace(/^[-*•\d.)]+\s*/, '').trim())
                .filter((l) => l.length > 10)
            responsibilities.push(...bullets.slice(0, 12))
        }

        const isPref = section.strength === 'PREFERRED'
        const isOpt = /\boptional\b/i.test(section.heading)
        const strength: RequirementStrength = isOpt ? 'OPTIONAL' : isPref ? 'PREFERRED' : 'MANDATORY'

        const hits = extractTaxonomyTermsFromText(section.body)
        for (const h of hits) {
            if (!detectedDomain && h.entry.domain && h.entry.domain !== 'General') {
                detectedDomain = h.entry.domain
            }
            // Prevent incidental HR terms (e.g. "recruitment process", "hiring") from becoming
            // mandatory skills on clearly non-HR JDs (Healthcare, Software, Finance, Banking, etc.)
            if (
                detectedDomain &&
                detectedDomain !== 'Human Resources' &&
                h.entry.domain === 'Human Resources' &&
                h.entry.category === 'SKILL'
            ) {
                continue
            }
            const req: ExtractedRequirement = {
                value: h.entry.canonical,
                normalized: h.entry.canonical,
                type:
                    h.entry.category === 'QUALIFICATION'
                        ? 'QUALIFICATION'
                        : h.entry.category === 'CERTIFICATION'
                        ? 'CERTIFICATION'
                        : h.entry.category === 'LANGUAGE'
                        ? 'LANGUAGE'
                        : 'SKILL',
                strength,
                confidence: isPref ? 0.78 : 0.88,
                evidence: h.snippet,
                sourceSection: section.heading,
            }

            if (h.entry.category === 'QUALIFICATION') {
                if (isPref && !reqEduMap.has(req.normalized)) prefEduMap.set(req.normalized, req)
                else if (!isPref) reqEduMap.set(req.normalized, req)
            } else if (h.entry.category === 'CERTIFICATION') {
                if (isPref && !prefCertMap.has(req.normalized)) prefCertMap.set(req.normalized, req)
                else if (!isPref) reqCertMap.set(req.normalized, req)
            } else if (h.entry.category === 'LANGUAGE') {
                langMap.set(req.normalized, req)
            } else if (h.entry.category === 'SKILL') {
                if (isOpt && !mandatorySkillsMap.has(req.normalized)) optionalSkillsMap.set(req.normalized, req)
                else if (isPref && !mandatorySkillsMap.has(req.normalized)) preferredSkillsMap.set(req.normalized, req)
                else if (!mandatorySkillsMap.has(req.normalized)) mandatorySkillsMap.set(req.normalized, req)
            }
        }
    }

    // 3. Ensure title keywords are captured (already detected domain above)

    // 4. Experience analysis + conflict detection
    const experience = parseJobExperience(job.experience, desc)
    if (experience.min !== null && experience.min >= 2 && /\bfreshers?\s+(are\s+)?(welcome|eligible|can apply)\b/i.test(desc)) {
        conflicts.push(`Experience field requires ${experience.min}+ years, but JD mentions freshers may apply.`)
    }
    if (experience.min !== null && experience.max !== null && experience.min > experience.max) {
        conflicts.push(`Invalid experience range: min (${experience.min}) exceeds max (${experience.max}).`)
    }

    // 5. Equivalent education flag (explicit only)
    const acceptsEquivalentEducation = /\b(or equivalent|equivalent qualification|any relevant degree|any graduate)\b/i.test(desc)

    // 6. Location / work mode / shift / salary
    const rawLoc = job.location || ''
    const isRemote = job.isRemote || job.workMode === 'REMOTE' || /\bremote\b|\bwork from home\b|\bwfh\b/i.test(`${rawLoc} ${desc}`)
    const isHybrid = job.workMode === 'HYBRID' || /\bhybrid\b/i.test(`${rawLoc} ${desc}`)
    const workMode: ParsedJobRequirements['location']['workMode'] = isRemote
        ? 'REMOTE'
        : isHybrid
        ? 'HYBRID'
        : rawLoc
        ? 'ON_SITE'
        : 'UNSPECIFIED'

    const cities = rawLoc
        .split(/[,/|]/)
        .map((c) => c.trim())
        .filter((c) => c && !/^(remote|hybrid|on[- ]?site|india|wfh)$/i.test(c))

    let shift: string | null = null
    if (/\bnight\s+shift\b/i.test(desc)) shift = 'NIGHT'
    else if (/\brotational\s+shift\b/i.test(desc)) shift = 'ROTATIONAL'
    else if (/\bday\s+shift\b|\bgeneral\s+shift\b/i.test(desc)) shift = 'DAY'

    const salaryMatch = desc.match(/(?:₹|inr|rs\.?|\$)\s*\d[\d,.]*(?:\s*(?:lpa|lakhs?|k|pm|per month|pa|per annum))?(?:\s*[-–to]+\s*(?:₹|inr|rs\.?|\$)?\s*\d[\d,.]*(?:\s*(?:lpa|lakhs?|k|pm|per month|pa|per annum))?)?/i)
    const salaryRange = job.salary?.trim() || salaryMatch?.[0] || null

    // 7. Keywords for full-text & contextual matching
    const keywordSet = new Set<string>()
    for (const s of mandatorySkillsMap.keys()) keywordSet.add(s)
    for (const s of preferredSkillsMap.keys()) keywordSet.add(s)
    for (const q of reqEduMap.keys()) keywordSet.add(q)
    for (const c of reqCertMap.keys()) keywordSet.add(c)
    for (const h of titleHits) keywordSet.add(h.entry.canonical)

    const confidenceOverall = Number(
        Math.min(
            0.98,
            0.45 +
                (mandatorySkillsMap.size > 0 ? 0.2 : 0) +
                (desc.length > 80 ? 0.15 : 0) +
                (experience.min !== null ? 0.1 : 0) +
                (reqEduMap.size > 0 ? 0.08 : 0)
        ).toFixed(2)
    )

    return {
        version: 1,
        jobTitle: title,
        domain: detectedDomain,
        seniorityLevel: inferSeniority(title, experience.min),
        responsibilities,
        mandatorySkills: Array.from(mandatorySkillsMap.values()),
        preferredSkills: Array.from(preferredSkillsMap.values()),
        optionalSkills: Array.from(optionalSkillsMap.values()),
        requiredEducation: Array.from(reqEduMap.values()),
        preferredEducation: Array.from(prefEduMap.values()),
        acceptsEquivalentEducation,
        mandatoryCertifications: Array.from(reqCertMap.values()),
        preferredCertifications: Array.from(prefCertMap.values()),
        languages: Array.from(langMap.values()),
        experience,
        location: {
            raw: rawLoc,
            cities,
            workMode,
            shift,
            employmentType: job.jobType || null,
            salaryRange,
        },
        keywords: Array.from(keywordSet),
        conflicts,
        confidenceOverall,
        parsedAt: new Date().toISOString(),
    }
}
