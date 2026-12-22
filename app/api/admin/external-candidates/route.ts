import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireRole, AuthenticatedRequest } from '@/lib/middleware'
import { UserRole, ExternalCandidateStatus } from '@prisma/client'
import { z } from 'zod'

const updateExternalSchema = z.object({
    id: z.string().min(1),
    contactPermission: z.boolean().optional(),
    permissionBasis: z.string().max(200).optional().nullable(),
    unsubscribed: z.boolean().optional(),
    suppressedReason: z.string().max(300).optional().nullable(),
    city: z.string().max(120).optional().nullable(),
    experience: z.number().min(0).max(50).optional().nullable(),
    skills: z.array(z.string()).optional(),
})

// GET /api/admin/external-candidates - Admin-only paginated query of isolated ExternalCandidate records
async function getExternalCandidatesHandler(request: AuthenticatedRequest) {
    try {
        const { searchParams } = new URL(request.url)
        const search = searchParams.get('search')?.trim() || ''
        const status = searchParams.get('status')?.trim().toUpperCase() || 'ALL'
        const city = searchParams.get('city')?.trim() || ''
        const permission = searchParams.get('permission')?.trim().toUpperCase() || 'ALL'
        const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1)
        const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '25', 10) || 25))

        const where: any = {}
        if (status !== 'ALL' && Object.values(ExternalCandidateStatus).includes(status as any)) {
            where.status = status as ExternalCandidateStatus
        }
        if (city && city !== 'ALL') {
            where.OR = [
                { city: { contains: city, mode: 'insensitive' } },
                { location: { contains: city, mode: 'insensitive' } },
            ]
        }
        if (permission === 'PERMITTED') {
            where.contactPermission = true
            where.unsubscribed = false
        } else if (permission === 'UNSUBSCRIBED') {
            where.unsubscribed = true
        } else if (permission === 'NO_PERMISSION') {
            where.contactPermission = false
        }
        if (search) {
            where.AND = [
                {
                    OR: [
                        { email: { contains: search, mode: 'insensitive' } },
                        { fullName: { contains: search, mode: 'insensitive' } },
                        { firstName: { contains: search, mode: 'insensitive' } },
                        { lastName: { contains: search, mode: 'insensitive' } },
                        { phone: { contains: search, mode: 'insensitive' } },
                        { city: { contains: search, mode: 'insensitive' } },
                        { location: { contains: search, mode: 'insensitive' } },
                        { currentCompany: { contains: search, mode: 'insensitive' } },
                        { qualification: { contains: search, mode: 'insensitive' } },
                        { searchVectorText: { contains: search, mode: 'insensitive' } },
                    ],
                },
            ]
        }

        const [records, total, statusCountsRaw, batches, recentLogs] = await Promise.all([
            prisma.externalCandidate.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                skip: (page - 1) * limit,
                take: limit,
                include: {
                    importBatch: {
                        select: { id: true, fileName: true, source: true, createdAt: true },
                    },
                },
            }),
            prisma.externalCandidate.count({ where }),
            prisma.externalCandidate.groupBy({
                by: ['status'],
                _count: { _all: true },
            }),
            prisma.externalCandidateImportBatch.findMany({
                orderBy: { createdAt: 'desc' },
                take: 10,
            }),
            prisma.externalCandidateAuditLog.findMany({
                orderBy: { createdAt: 'desc' },
                take: 25,
                include: {
                    externalCandidate: {
                        select: { email: true, fullName: true },
                    },
                },
            }),
        ])

        const countsByStatus: Record<string, number> = {
            UNREGISTERED: 0,
            LINK_PENDING: 0,
            REGISTERED: 0,
        }
        for (const row of statusCountsRaw) {
            countsByStatus[row.status] = row._count._all
        }

        const totalPages = Math.max(1, Math.ceil(total / limit))
        return NextResponse.json({
            data: records,
            records,
            countsByStatus,
            batches,
            recentLogs,
            pagination: {
                page,
                limit,
                total,
                totalRecords: total,
                totalPages,
                hasNextPage: page < totalPages,
                hasPreviousPage: page > 1,
            },
        })
    } catch (error) {
        console.error('Get external candidates error:', error)
        return NextResponse.json({ error: 'Failed to fetch external candidates' }, { status: 500 })
    }
}

// PATCH /api/admin/external-candidates - Update contact permission, suppression, or profile metadata
async function updateExternalCandidateHandler(request: AuthenticatedRequest) {
    try {
        const body = await request.json()
        const data = updateExternalSchema.parse(body)

        const existing = await prisma.externalCandidate.findUnique({
            where: { id: data.id },
        })
        if (!existing) {
            return NextResponse.json({ error: 'External candidate not found' }, { status: 404 })
        }

        const updated = await prisma.$transaction(async (tx) => {
            const rec = await tx.externalCandidate.update({
                where: { id: data.id },
                data: {
                    ...(data.contactPermission !== undefined && { contactPermission: data.contactPermission }),
                    ...(data.permissionBasis !== undefined && { permissionBasis: data.permissionBasis }),
                    ...(data.unsubscribed !== undefined && {
                        unsubscribed: data.unsubscribed,
                        unsubscribedAt: data.unsubscribed ? new Date() : null,
                    }),
                    ...(data.suppressedReason !== undefined && { suppressedReason: data.suppressedReason }),
                    ...(data.city !== undefined && { city: data.city }),
                    ...(data.experience !== undefined && { experience: data.experience }),
                    ...(data.skills !== undefined && { skills: data.skills }),
                },
            })

            await tx.externalCandidateAuditLog.create({
                data: {
                    externalCandidateId: rec.id,
                    action:
                        data.unsubscribed === true
                            ? 'SUPPRESSED'
                            : data.contactPermission !== undefined
                                ? 'PERMISSION_UPDATED'
                                : 'UPDATED',
                    actorId: request.user!.userId,
                    actorRole: request.user!.role,
                    details: data,
                },
            })

            return rec
        })

        return NextResponse.json({ record: updated })
    } catch (error: any) {
        if (error.name === 'ZodError') {
            return NextResponse.json({ error: error.issues?.[0]?.message || 'Invalid input' }, { status: 400 })
        }
        console.error('Update external candidate error:', error)
        return NextResponse.json({ error: 'Failed to update external candidate' }, { status: 500 })
    }
}

export const GET = requireRole([UserRole.ADMIN])(getExternalCandidatesHandler)
export const PATCH = requireRole([UserRole.ADMIN])(updateExternalCandidateHandler)
