import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireRole, requireAuth, AuthenticatedRequest, getTokenFromRequest } from '@/lib/middleware'
import { verifyToken } from '@/lib/auth'
import { jobSchema } from '@/lib/validation'
import { parseJobDeadlineEndOfDay, getEffectiveJobStatus } from '@/lib/job-status'
import { UserRole } from '@prisma/client'

// GET /api/jobs - List jobs with filters (public)
// GET /api/jobs?mine=true - List ALL jobs for the authenticated recruiter (no limit)
export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url)

        // Recruiter-scoped mode: return every job belonging to the calling recruiter
        if (searchParams.get('mine') === 'true') {
            const token = getTokenFromRequest(request)
            if (!token) {
                return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
            }
            const payload = verifyToken(token)
            if (!payload) {
                return NextResponse.json({ error: 'Unauthorized - Invalid token' }, { status: 401 })
            }

            const recruiterJobs = await prisma.job.findMany({
                where: { recruiterId: payload.userId },
                include: {
                    recruiter: {
                        select: {
                            id: true,
                            recruiterProfile: {
                                select: {
                                    companyName: true,
                                    companyWebsite: true,
                                    location: true,
                                },
                            },
                        },
                    },
                    _count: { select: { applications: true } },
                },
                orderBy: { createdAt: 'desc' },
            })

            return NextResponse.json({
                jobs: recruiterJobs.map((j) => ({
                    ...j,
                    applicantCount: j._count.applications,
                    effectiveStatus: getEffectiveJobStatus(j),
                })),
                pagination: {
                    page: 1,
                    limit: recruiterJobs.length,
                    total: recruiterJobs.length,
                    totalPages: 1,
                },
            })
        }

        const includeInactive = searchParams.get('includeInactive') === 'true'
        let isAdminRequest = false
        if (includeInactive) {
            const token = getTokenFromRequest(request)
            const payload = token ? verifyToken(token) : null
            if (payload && payload.role === UserRole.ADMIN) {
                isAdminRequest = true
            }
        }

        const keyword = searchParams.get('keyword') || ''
        const location = searchParams.get('location') || ''
        const jobType = searchParams.get('jobType') || ''
        const experience = searchParams.get('experience') || ''
        const skillsParam = searchParams.get('skills') || ''
        const sort = searchParams.get('sort') || 'newest'
        const isRemote = searchParams.get('isRemote') === 'true'
        const workMode = searchParams.get('workMode') || ''
        const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10))
        const maxLimit = isAdminRequest ? 1000 : 50
        const limit = Math.min(maxLimit, Math.max(1, parseInt(searchParams.get('limit') || '12', 10)))

        const skip = (page - 1) * limit
        const now = new Date()

        // Build filter conditions: public listings strictly hide closed, archived, and deadline-expired jobs
        const where: any = isAdminRequest
            ? {}
            : {
                isActive: true,
                archivedAt: null,
                OR: [{ deadline: null }, { deadline: { gte: now } }],
            }

        if (keyword) {
            where.AND = [
                ...(where.AND || []),
                {
                    OR: [
                        { title: { contains: keyword, mode: 'insensitive' } },
                        { description: { contains: keyword, mode: 'insensitive' } },
                    ],
                },
            ]
        }

        if (location) {
            where.location = { contains: location, mode: 'insensitive' }
        }

        if (jobType) {
            where.jobType = jobType
        }

        if (experience) {
            where.experience = { contains: experience, mode: 'insensitive' }
        }

        if (skillsParam) {
            const skillList = skillsParam.split(',').map((s) => s.trim()).filter(Boolean)
            if (skillList.length > 0) {
                where.skills = { hasSome: skillList }
            }
        }

        if (isRemote) {
            where.workMode = 'REMOTE'
        }

        if (workMode) {
            where.workMode = workMode
        }

        const orderBy = sort === 'oldest' ? { createdAt: 'asc' as const } : { createdAt: 'desc' as const }

        // Fetch jobs
        const [jobs, total] = await Promise.all([
            prisma.job.findMany({
                where,
                include: {
                    recruiter: {
                        select: {
                            id: true,
                            recruiterProfile: {
                                select: {
                                    companyName: true,
                                    companyWebsite: true,
                                    location: true,
                                },
                            },
                        },
                    },
                    _count: {
                        select: { applications: true },
                    },
                },
                orderBy,
                skip,
                take: limit,
            }),
            prisma.job.count({ where }),
        ])

        return NextResponse.json({
            jobs: jobs.map(job => ({
                ...job,
                applicantCount: job._count.applications,
                effectiveStatus: getEffectiveJobStatus(job, now),
            })),
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        })
    } catch (error) {
        console.error('Get jobs error:', error)
        return NextResponse.json(
            { error: 'Failed to fetch jobs' },
            { status: 500 }
        )
    }
}

// POST /api/jobs - Create job (Recruiter/Admin only)
async function createJobHandler(request: AuthenticatedRequest) {
    try {
        const body = await request.json()

        // Validate input
        const validatedData = jobSchema.parse(body)

        // Convert deadline string to Date object if provided
        const jobData: any = {
            ...validatedData,
            recruiterId: request.user!.userId,
        }

        // Handle deadline conversion (end-of-day UTC so selected date stays open all day)
        if (validatedData.deadline && validatedData.deadline.trim() !== '') {
            const parsedDeadline = parseJobDeadlineEndOfDay(validatedData.deadline)
            if (parsedDeadline) jobData.deadline = parsedDeadline
            else delete jobData.deadline
        } else {
            delete jobData.deadline // Remove if empty
        }

        // Create job
        const job = await prisma.job.create({
            data: jobData,
            include: {
                recruiter: {
                    select: {
                        id: true,
                        recruiterProfile: {
                            select: {
                                companyName: true,
                                companyWebsite: true,
                                location: true,
                            },
                        },
                    },
                },
            },
        })

        return NextResponse.json(
            {
                message: 'Job created successfully',
                job,
            },
            { status: 201 }
        )
    } catch (error: any) {
        console.error('Create job error:', error)
        console.error('Error details:', {
            name: error.name,
            message: error.message,
            stack: error.stack,
        })

        if (error.name === 'ZodError') {
            console.error('Zod validation errors:', error.issues)
            return NextResponse.json(
                { error: 'Invalid input', details: error.issues },
                { status: 400 }
            )
        }

        return NextResponse.json(
            {
                error: 'Failed to create job',
            },
            { status: 500 }
        )
    }
}

export const POST = requireRole([UserRole.RECRUITER, UserRole.ADMIN])(createJobHandler)
