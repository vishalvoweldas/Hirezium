import { NextResponse } from 'next/server'
import { requireRole, AuthenticatedRequest } from '@/lib/middleware'
import { prisma } from '@/lib/prisma'
import { UserRole, LanguageProficiency } from '@prisma/client'
import { calculateProfileCompletion, getProfileCompletionChecklist } from '@/lib/utils'
import { z } from 'zod'

const languageInputSchema = z.object({
    language: z.string().trim().min(1, 'Language name is required'),
    spokenProficiency: z.nativeEnum(LanguageProficiency),
    readingProficiency: z.nativeEnum(LanguageProficiency).optional().nullable(),
    writingProficiency: z.nativeEnum(LanguageProficiency).optional().nullable(),
})

const educationInputSchema = z.object({
    qualification: z.string().trim().min(1, 'Qualification is required'),
    degree: z.string().trim().min(1, 'Degree or course is required'),
    specialization: z.string().optional().nullable(),
    institution: z.string().trim().min(1, 'Institution is required'),
    graduationYear: z.number().int().min(1950).max(2035).optional().nullable(),
    isPursuing: z.boolean().default(false),
})

const experienceInputSchema = z.object({
    company: z.string().trim().min(1, 'Company is required'),
    jobTitle: z.string().trim().min(1, 'Job title is required'),
    startDate: z.string().min(1, 'Start date is required'),
    endDate: z.string().optional().nullable(),
    isCurrent: z.boolean().default(false),
    description: z.string().optional().nullable(),
})

const certificationInputSchema = z.object({
    name: z.string().trim().min(1, 'Certification name is required'),
    issuer: z.string().optional().nullable(),
    issueDate: z.string().optional().nullable(),
    credentialUrl: z.string().url('Invalid URL').optional().or(z.literal('')).nullable(),
})

const structuredProfileSchema = z.object({
    firstName: z.string().trim().min(1, 'First name is required').optional(),
    lastName: z.string().trim().min(1, 'Last name is required').optional(),
    phone: z.string().trim().optional().nullable(),
    profilePhotoUrl: z.string().url().optional().or(z.literal('')).nullable(),
    profilePhotoPublicId: z.string().optional().nullable(),
    addressLine1: z.string().optional().nullable(),
    addressLine2: z.string().optional().nullable(),
    area: z.string().optional().nullable(),
    city: z.string().optional().nullable(),
    state: z.string().optional().nullable(),
    country: z.string().optional().nullable(),
    postalCode: z.string().optional().nullable(),
    location: z.string().optional().nullable(),
    experience: z.number().min(0).max(50).optional().nullable(),
    bio: z.string().max(1000).optional().nullable(),
    skills: z.array(z.string()).optional(),
    softSkills: z.array(z.string()).optional(),
    resumeUrl: z.string().url().optional().or(z.literal('')).nullable(),
    resumePublicId: z.string().optional().nullable(),
    currentCompany: z.string().optional().nullable(),
    currentRole: z.string().optional().nullable(),
    noticePeriod: z.string().optional().nullable(),
    currentCtc: z.string().optional().nullable(),
    expectedCtc: z.string().optional().nullable(),
    preferredJobTitles: z.array(z.string()).optional(),
    preferredIndustries: z.array(z.string()).optional(),
    preferredLocations: z.array(z.string()).optional(),
    preferredWorkModes: z.array(z.string()).optional(),
    preferredJobTypes: z.array(z.string()).optional(),
    willingToRelocate: z.boolean().optional(),
    linkedinUrl: z.string().url('Invalid LinkedIn URL').optional().or(z.literal('')).nullable(),
    portfolioUrl: z.string().url('Invalid Portfolio URL').optional().or(z.literal('')).nullable(),
    languages: z.array(languageInputSchema).optional(),
    educations: z.array(educationInputSchema).optional(),
    experiences: z.array(experienceInputSchema).optional(),
    certifications: z.array(certificationInputSchema).optional(),
})

function sameStringList(a: Array<Record<string, any>>, b: Array<Record<string, any>>, keys: string[]): boolean {
    if (a.length !== b.length) return false
    const norm = (row: Record<string, any>) =>
        keys
            .map((k) => {
                const v = row[k]
                if (v instanceof Date) return v.toISOString().slice(0, 10)
                if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10)
                return v === null || v === undefined ? '' : String(v).trim()
            })
            .join('|')
    const sortedA = a.map(norm).sort()
    const sortedB = b.map(norm).sort()
    return sortedA.every((val, idx) => val === sortedB[idx])
}

async function getProfileHandler(request: AuthenticatedRequest) {
    const start = Date.now()
    try {
        const user = await prisma.user.findUnique({
            where: { id: request.user!.userId },
            select: {
                id: true,
                email: true,
                candidateProfile: {
                    include: {
                        languages: { orderBy: { createdAt: 'asc' } },
                        educations: { orderBy: { graduationYear: 'desc' } },
                        experiences: { orderBy: { startDate: 'desc' } },
                        certifications: { orderBy: { createdAt: 'desc' } },
                    },
                },
            },
        })

        if (!user || !user.candidateProfile) {
            return NextResponse.json({ error: 'Profile not found' }, { status: 404 })
        }

        const checklist = getProfileCompletionChecklist(user.candidateProfile)
        const completion = calculateProfileCompletion(user.candidateProfile)

        return NextResponse.json(
            {
                email: user.email,
                profile: user.candidateProfile,
                completion,
                checklist,
            },
            {
                headers: { 'X-Response-Time-Ms': String(Date.now() - start) },
            }
        )
    } catch (error) {
        console.error('Get candidate profile error:', error)
        return NextResponse.json({ error: 'Failed to fetch profile' }, { status: 500 })
    }
}

async function updateProfileHandler(request: AuthenticatedRequest) {
    const totalStart = Date.now()
    try {
        // 1. Validate & normalize input completely BEFORE opening any DB transaction
        const body = await request.json()
        const data = structuredProfileSchema.parse(body)
        const userId = request.user!.userId

        if (data.languages) {
            const seen = new Set<string>()
            for (const lang of data.languages) {
                const key = lang.language.trim().toLowerCase()
                if (seen.has(key)) {
                    return NextResponse.json(
                        { error: `Duplicate language entry: ${lang.language}` },
                        { status: 400 }
                    )
                }
                seen.add(key)
            }
        }

        // 2. Single pre-transaction read INCLUDING existing child collections for diffing
        const existing = await prisma.candidateProfile.findUnique({
            where: { userId },
            include: {
                languages: true,
                educations: true,
                experiences: true,
                certifications: true,
            },
        })
        if (!existing) {
            return NextResponse.json({ error: 'Profile not found' }, { status: 404 })
        }

        // 3. Prepare normalized scalar fields & child diffs in memory
        const city = data.city !== undefined ? data.city?.trim() || null : existing.city
        const state = data.state !== undefined ? data.state?.trim() || null : existing.state
        const country = data.country !== undefined ? data.country?.trim() || null : existing.country
        const computedLocation = [city, state, country].filter(Boolean).join(', ')

        const nextLanguages = data.languages !== undefined
            ? data.languages.map((l) => ({
                candidateProfileId: existing.id,
                language: l.language.trim(),
                spokenProficiency: l.spokenProficiency,
                readingProficiency: l.readingProficiency || null,
                writingProficiency: l.writingProficiency || null,
            }))
            : null

        const nextEducations = data.educations !== undefined
            ? data.educations.map((e) => ({
                candidateProfileId: existing.id,
                qualification: e.qualification.trim(),
                degree: e.degree.trim(),
                specialization: e.specialization?.trim() || null,
                institution: e.institution.trim(),
                graduationYear: e.graduationYear || null,
                isPursuing: e.isPursuing,
            }))
            : null

        const nextExperiences = data.experiences !== undefined
            ? data.experiences.map((ex) => ({
                candidateProfileId: existing.id,
                company: ex.company.trim(),
                jobTitle: ex.jobTitle.trim(),
                startDate: new Date(ex.startDate),
                endDate: ex.isCurrent || !ex.endDate ? null : new Date(ex.endDate),
                isCurrent: ex.isCurrent,
                description: ex.description?.trim() || null,
            }))
            : null

        const nextCertifications = data.certifications !== undefined
            ? data.certifications.map((c) => ({
                candidateProfileId: existing.id,
                name: c.name.trim(),
                issuer: c.issuer?.trim() || null,
                issueDate: c.issueDate ? new Date(c.issueDate) : null,
                credentialUrl: c.credentialUrl || null,
            }))
            : null

        // Determine ONLY which child tables actually changed (avoids pointless delete+reinsert)
        const languagesChanged =
            nextLanguages !== null &&
            !sameStringList(existing.languages, nextLanguages, [
                'language',
                'spokenProficiency',
                'readingProficiency',
                'writingProficiency',
            ])

        const educationsChanged =
            nextEducations !== null &&
            !sameStringList(existing.educations, nextEducations, [
                'qualification',
                'degree',
                'specialization',
                'institution',
                'graduationYear',
                'isPursuing',
            ])

        const experiencesChanged =
            nextExperiences !== null &&
            !sameStringList(existing.experiences, nextExperiences, [
                'company',
                'jobTitle',
                'startDate',
                'endDate',
                'isCurrent',
                'description',
            ])

        const certificationsChanged =
            nextCertifications !== null &&
            !sameStringList(existing.certifications, nextCertifications, [
                'name',
                'issuer',
                'issueDate',
                'credentialUrl',
            ])

        const scalarData = {
            ...(data.firstName !== undefined && { firstName: data.firstName }),
            ...(data.lastName !== undefined && { lastName: data.lastName }),
            ...(data.phone !== undefined && { phone: data.phone || null }),
            ...(data.profilePhotoUrl !== undefined && { profilePhotoUrl: data.profilePhotoUrl || null }),
            ...(data.profilePhotoPublicId !== undefined && { profilePhotoPublicId: data.profilePhotoPublicId || null }),
            ...(data.addressLine1 !== undefined && { addressLine1: data.addressLine1?.trim() || null }),
            ...(data.addressLine2 !== undefined && { addressLine2: data.addressLine2?.trim() || null }),
            ...(data.area !== undefined && { area: data.area?.trim() || null }),
            ...(data.city !== undefined && { city }),
            ...(data.state !== undefined && { state }),
            ...(data.country !== undefined && { country }),
            ...(data.postalCode !== undefined && { postalCode: data.postalCode?.trim() || null }),
            location:
                data.location !== undefined
                    ? data.location?.trim() || computedLocation || existing.location
                    : computedLocation || existing.location,
            ...(data.experience !== undefined && { experience: data.experience }),
            ...(data.bio !== undefined && { bio: data.bio?.trim() || null }),
            ...(data.skills !== undefined && { skills: data.skills }),
            ...(data.softSkills !== undefined && { softSkills: data.softSkills }),
            ...(data.resumeUrl !== undefined && { resumeUrl: data.resumeUrl || null }),
            ...(data.resumePublicId !== undefined && { resumePublicId: data.resumePublicId || null }),
            ...(data.currentCompany !== undefined && { currentCompany: data.currentCompany?.trim() || null }),
            ...(data.currentRole !== undefined && { currentRole: data.currentRole?.trim() || null }),
            ...(data.noticePeriod !== undefined && { noticePeriod: data.noticePeriod?.trim() || null }),
            ...(data.currentCtc !== undefined && { currentCtc: data.currentCtc?.trim() || null }),
            ...(data.expectedCtc !== undefined && { expectedCtc: data.expectedCtc?.trim() || null }),
            ...(data.preferredJobTitles !== undefined && { preferredJobTitles: data.preferredJobTitles }),
            ...(data.preferredIndustries !== undefined && { preferredIndustries: data.preferredIndustries }),
            ...(data.preferredLocations !== undefined && { preferredLocations: data.preferredLocations }),
            ...(data.preferredWorkModes !== undefined && { preferredWorkModes: data.preferredWorkModes }),
            ...(data.preferredJobTypes !== undefined && { preferredJobTypes: data.preferredJobTypes }),
            ...(data.willingToRelocate !== undefined && { willingToRelocate: data.willingToRelocate }),
            ...(data.linkedinUrl !== undefined && { linkedinUrl: data.linkedinUrl || null }),
            ...(data.portfolioUrl !== undefined && { portfolioUrl: data.portfolioUrl || null }),
        }

        // Pre-compute completion in memory — eliminates 2 redundant DB queries inside transaction!
        const candidateForCompletion = {
            ...existing,
            ...scalarData,
            languages: languagesChanged ? nextLanguages! : existing.languages,
            educations: educationsChanged ? nextEducations! : existing.educations,
            experiences: experiencesChanged ? nextExperiences! : existing.experiences,
            certifications: certificationsChanged ? nextCertifications! : existing.certifications,
        }
        const completion = calculateProfileCompletion(candidateForCompletion)
        const checklist = getProfileCompletionChecklist(candidateForCompletion)

        // Count how many DB statements we will execute inside the transaction
        let txQueryCount = 1 // candidateProfile.update
        const txStart = Date.now()

        // 4. Short, atomic, batched interactive transaction with explicit timeout safeguard
        const updatedProfile = await prisma.$transaction(
            async (tx) => {
                if (languagesChanged && nextLanguages) {
                    await tx.candidateLanguage.deleteMany({ where: { candidateProfileId: existing.id } })
                    txQueryCount++
                    if (nextLanguages.length > 0) {
                        await tx.candidateLanguage.createMany({ data: nextLanguages })
                        txQueryCount++
                    }
                }

                if (educationsChanged && nextEducations) {
                    await tx.candidateEducation.deleteMany({ where: { candidateProfileId: existing.id } })
                    txQueryCount++
                    if (nextEducations.length > 0) {
                        await tx.candidateEducation.createMany({ data: nextEducations })
                        txQueryCount++
                    }
                }

                if (experiencesChanged && nextExperiences) {
                    await tx.candidateExperience.deleteMany({ where: { candidateProfileId: existing.id } })
                    txQueryCount++
                    if (nextExperiences.length > 0) {
                        await tx.candidateExperience.createMany({ data: nextExperiences })
                        txQueryCount++
                    }
                }

                if (certificationsChanged && nextCertifications) {
                    await tx.candidateCertification.deleteMany({ where: { candidateProfileId: existing.id } })
                    txQueryCount++
                    if (nextCertifications.length > 0) {
                        await tx.candidateCertification.createMany({ data: nextCertifications })
                        txQueryCount++
                    }
                }

                // Single profile update with pre-computed completion; return updated relations only if changed
                return tx.candidateProfile.update({
                    where: { id: existing.id },
                    data: {
                        ...scalarData,
                        profileCompletion: completion,
                    },
                    include: {
                        languages: { orderBy: { createdAt: 'asc' } },
                        educations: { orderBy: { graduationYear: 'desc' } },
                        experiences: { orderBy: { startDate: 'desc' } },
                        certifications: { orderBy: { createdAt: 'desc' } },
                    },
                })
            },
            {
                maxWait: 10000,
                timeout: 20000,
            }
        )

        const txDurationMs = Date.now() - txStart
        const totalDurationMs = Date.now() - totalStart
        console.info(
            `[CandidateProfile PUT] userId=${userId} txQueries=${txQueryCount} txMs=${txDurationMs} totalMs=${totalDurationMs} changed=${JSON.stringify({
                languagesChanged,
                educationsChanged,
                experiencesChanged,
                certificationsChanged,
            })}`
        )

        return NextResponse.json(
            {
                message: 'Profile saved successfully',
                profile: updatedProfile,
                completion: updatedProfile.profileCompletion,
                checklist,
            },
            {
                headers: {
                    'X-Response-Time-Ms': String(totalDurationMs),
                    'X-Tx-Duration-Ms': String(txDurationMs),
                    'X-Tx-Query-Count': String(txQueryCount),
                },
            }
        )
    } catch (error: any) {
        console.error('Update candidate profile error:', error)
        if (error.name === 'ZodError') {
            return NextResponse.json(
                { error: error.issues?.[0]?.message || 'Invalid profile data', details: error.issues },
                { status: 400 }
            )
        }
        if (error.code === 'P2028' || error.code === 'P2024') {
            return NextResponse.json(
                {
                    error: 'Saving your profile took longer than expected due to a temporary database delay. Your changes and uploaded resume are still preserved—please tap Save to retry.',
                    code: error.code,
                },
                { status: 503 }
            )
        }
        return NextResponse.json(
            { error: 'Failed to update profile. Please try again.' },
            { status: 500 }
        )
    }
}

export const GET = requireRole([UserRole.CANDIDATE, UserRole.ADMIN])(getProfileHandler)
export const PUT = requireRole([UserRole.CANDIDATE, UserRole.ADMIN])(updateProfileHandler)
