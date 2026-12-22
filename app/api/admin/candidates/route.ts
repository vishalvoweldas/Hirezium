import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireRole, AuthenticatedRequest } from '@/lib/middleware'
import { UserRole, LanguageProficiency } from '@prisma/client'

// GET /api/admin/candidates - List all candidates with filters (Admin only)
async function getCandidatesHandler(request: AuthenticatedRequest) {
    try {
        const { searchParams } = new URL(request.url)
        const location = searchParams.get('location')
        const minExp = searchParams.get('minExperience')
        const maxExp = searchParams.get('maxExperience')
        const search = searchParams.get('search') // name or email
        const language = searchParams.get('language')
        const proficiency = searchParams.get('proficiency')

        const where: any = {
            role: UserRole.CANDIDATE,
        }

        const profileWhere: any = {}

        if (location) {
            profileWhere.OR = [
                { location: { contains: location, mode: 'insensitive' } },
                { city: { contains: location, mode: 'insensitive' } },
                { state: { contains: location, mode: 'insensitive' } },
                { country: { contains: location, mode: 'insensitive' } },
            ]
        }

        if (minExp || maxExp) {
            profileWhere.experience = {}
            if (minExp) profileWhere.experience.gte = parseFloat(minExp)
            if (maxExp) profileWhere.experience.lte = parseFloat(maxExp)
        }

        if (language) {
            const langFilter: any = {
                language: { contains: language.trim(), mode: 'insensitive' },
            }
            if (proficiency && Object.values(LanguageProficiency).includes(proficiency as LanguageProficiency)) {
                langFilter.spokenProficiency = proficiency as LanguageProficiency
            }
            profileWhere.languages = { some: langFilter }
        }

        if (Object.keys(profileWhere).length > 0) {
            where.candidateProfile = profileWhere
        }

        if (search) {
            where.OR = [
                { email: { contains: search, mode: 'insensitive' } },
                {
                    candidateProfile: {
                        OR: [
                            { firstName: { contains: search, mode: 'insensitive' } },
                            { lastName: { contains: search, mode: 'insensitive' } },
                        ],
                    },
                },
            ]
        }

        const candidates = await prisma.user.findMany({
            where,
            select: {
                id: true,
                email: true,
                role: true,
                approvalStatus: true,
                createdAt: true,
                candidateProfile: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        phone: true,
                        location: true,
                        city: true,
                        state: true,
                        country: true,
                        experience: true,
                        skills: true,
                        softSkills: true,
                        resumeUrl: true,
                        resumePublicId: true,
                        bio: true,
                        currentCompany: true,
                        currentRole: true,
                        noticePeriod: true,
                        expectedCtc: true,
                        preferredJobTitles: true,
                        preferredWorkModes: true,
                        preferredLocations: true,
                        willingToRelocate: true,
                        linkedinUrl: true,
                        portfolioUrl: true,
                        profileCompletion: true,
                        languages: true,
                        educations: true,
                        experiences: true,
                        certifications: true,
                    },
                },
            },
            orderBy: { createdAt: 'desc' },
        })

        return NextResponse.json({ candidates })
    } catch (error) {
        console.error('Get candidates error:', error)
        return NextResponse.json(
            { error: 'Failed to fetch candidates' },
            { status: 500 }
        )
    }
}

export const GET = requireRole([UserRole.ADMIN])(getCandidatesHandler)
