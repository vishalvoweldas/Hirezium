import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireRole, AuthenticatedRequest } from '@/lib/middleware'
import { UserRole } from '@prisma/client'

export const dynamic = 'force-dynamic'

const VALID_VERDICTS = new Set([
    'RELEVANT',
    'NOT_RELEVANT',
    'WRONG_QUALIFICATION',
    'WRONG_EXPERIENCE',
    'WRONG_SKILL',
    'LOCATION_MISMATCH',
    'OTHER',
])

// POST /api/admin/matching/feedback - Upsert recruiter/admin feedback on a match result (idempotent per reviewer/job/candidate)
async function postFeedbackHandler(request: AuthenticatedRequest) {
    try {
        const body = await request.json()
        const jobId = String(body.jobId || '').trim()
        const candidateSource = String(body.candidateSource || '').toUpperCase().trim()
        const candidateId = String(body.candidateId || '').trim()
        const verdict = String(body.verdict || '').toUpperCase().trim()
        const note = body.note ? String(body.note).trim().slice(0, 500) : null
        const matchScore = typeof body.matchScore === 'number' ? Math.max(0, Math.min(100, Math.round(body.matchScore))) : null
        const eligibility = body.eligibility ? String(body.eligibility).trim() : null

        if (!jobId || !candidateId || !['REGISTERED', 'EXTERNAL'].includes(candidateSource)) {
            return NextResponse.json({ error: 'Invalid jobId, candidateId, or candidateSource' }, { status: 400 })
        }
        if (!VALID_VERDICTS.has(verdict)) {
            return NextResponse.json({ error: 'Invalid feedback verdict' }, { status: 400 })
        }

        const job = await prisma.job.findUnique({
            where: { id: jobId },
            select: { id: true, recruiterId: true },
        })
        if (!job) {
            return NextResponse.json({ error: 'Job not found' }, { status: 404 })
        }

        const isAdmin = request.user!.role === UserRole.ADMIN
        if (!isAdmin && job.recruiterId !== request.user!.userId) {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
        }

        const feedback = await prisma.matchingFeedback.upsert({
            where: {
                jobId_candidateSource_candidateId_reviewerId: {
                    jobId,
                    candidateSource,
                    candidateId,
                    reviewerId: request.user!.userId,
                },
            },
            update: {
                verdict,
                note,
                matchScore,
                eligibility,
                reviewerRole: request.user!.role,
            },
            create: {
                jobId,
                candidateSource,
                candidateId,
                reviewerId: request.user!.userId,
                reviewerRole: request.user!.role,
                verdict,
                note,
                matchScore,
                eligibility,
            },
        })

        return NextResponse.json({ feedback, message: 'Feedback saved' })
    } catch (error) {
        console.error('Save matching feedback error:', error)
        return NextResponse.json({ error: 'Failed to save feedback' }, { status: 500 })
    }
}

// GET /api/admin/matching/feedback?jobId=... - Retrieve feedback for a job
async function getFeedbackHandler(request: AuthenticatedRequest) {
    try {
        const { searchParams } = new URL(request.url)
        const jobId = searchParams.get('jobId')?.trim()
        if (!jobId) {
            return NextResponse.json({ error: 'jobId is required' }, { status: 400 })
        }

        const job = await prisma.job.findUnique({
            where: { id: jobId },
            select: { id: true, recruiterId: true },
        })
        if (!job) {
            return NextResponse.json({ error: 'Job not found' }, { status: 404 })
        }
        const isAdmin = request.user!.role === UserRole.ADMIN
        if (!isAdmin && job.recruiterId !== request.user!.userId) {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
        }

        const items = await prisma.matchingFeedback.findMany({
            where: { jobId },
            orderBy: { updatedAt: 'desc' },
            take: 200,
        })

        return NextResponse.json({ feedback: items })
    } catch (error) {
        console.error('Get matching feedback error:', error)
        return NextResponse.json({ error: 'Failed to load feedback' }, { status: 500 })
    }
}

export const POST = requireRole([UserRole.ADMIN, UserRole.RECRUITER])(postFeedbackHandler)
export const GET = requireRole([UserRole.ADMIN, UserRole.RECRUITER])(getFeedbackHandler)
