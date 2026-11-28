import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireRole, AuthenticatedRequest } from '@/lib/middleware'
import { UserRole } from '@prisma/client'
import { generateExcel, generatePDF } from '@/lib/export'

// Core handler for candidate export
async function handleCandidateExport(
    format: string,
    params: {
        candidateIds?: string[]
        location?: string | null
        minExp?: string | null
        maxExp?: string | null
        search?: string | null
    }
) {
    const where: any = {
        role: UserRole.CANDIDATE,
    }

    // Direct ID filtering if supplied (from client filtered list)
    if (params.candidateIds && Array.isArray(params.candidateIds) && params.candidateIds.length > 0) {
        where.id = { in: params.candidateIds }
    } else {
        // Query param based filtering
        const profileWhere: any = {}

        if (params.location && params.location.trim()) {
            profileWhere.location = { contains: params.location.trim(), mode: 'insensitive' }
        }

        if (params.minExp) {
            if (!profileWhere.experience) profileWhere.experience = {}
            profileWhere.experience.gte = parseFloat(params.minExp)
        }

        if (params.maxExp) {
            if (!profileWhere.experience) profileWhere.experience = {}
            profileWhere.experience.lte = parseFloat(params.maxExp)
        }

        if (Object.keys(profileWhere).length > 0) {
            where.candidateProfile = profileWhere
        }

        if (params.search && params.search.trim()) {
            const q = params.search.trim()
            where.OR = [
                { email: { contains: q, mode: 'insensitive' } },
                { candidateProfile: { firstName: { contains: q, mode: 'insensitive' } } },
                { candidateProfile: { lastName: { contains: q, mode: 'insensitive' } } },
            ]
        }
    }

    const candidates = await prisma.user.findMany({
        where,
        include: {
            candidateProfile: true,
        },
        orderBy: { createdAt: 'desc' },
    })

    // Transform data for export
    const exportData = candidates.map(user => {
        const profile = user.candidateProfile
        return {
            Name: profile ? `${profile.firstName} ${profile.lastName}`.trim() : 'N/A',
            Email: user.email,
            Phone: profile?.phone || 'N/A',
            Location: profile?.location || 'N/A',
            Experience: profile?.experience ? `${profile.experience} years` : 'Fresh / N/A',
            'Current Role': profile?.currentRole || 'N/A',
            'Current Company': profile?.currentCompany || 'N/A',
            'Notice Period': profile?.noticePeriod || 'N/A',
            'Current CTC': profile?.currentCtc || 'N/A',
            'Expected CTC': profile?.expectedCtc || 'N/A',
            Skills: profile?.skills?.join(', ') || 'N/A',
            Bio: profile?.bio || 'N/A',
            'Profile Completion': `${profile?.profileCompletion || 0}%`,
            'Joined At': new Date(user.createdAt).toLocaleString(),
        }
    })

    let buffer: Buffer
    let contentType: string
    let filename: string

    if (format === 'pdf') {
        buffer = generatePDF(exportData, 'Filtered Candidates')
        contentType = 'application/pdf'
        filename = `candidates-filtered_${new Date().toISOString().split('T')[0]}.pdf`
    } else {
        buffer = generateExcel(exportData)
        contentType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        filename = `candidates-filtered_${new Date().toISOString().split('T')[0]}.xlsx`
    }

    return new NextResponse(buffer as any, {
        headers: {
            'Content-Type': contentType,
            'Content-Disposition': `attachment; filename="${filename}"`,
        },
    })
}

// GET /api/admin/export/candidates - Export candidates via URL query params
async function getExportHandler(request: AuthenticatedRequest) {
    try {
        const { searchParams } = new URL(request.url)
        const format = searchParams.get('format') || 'excel'
        const location = searchParams.get('location')
        const minExp = searchParams.get('minExperience')
        const maxExp = searchParams.get('maxExperience')
        const search = searchParams.get('search')

        return await handleCandidateExport(format, { location, minExp, maxExp, search })
    } catch (error) {
        console.error('Export candidates GET error:', error)
        return NextResponse.json(
            { error: 'Failed to export candidates' },
            { status: 500 }
        )
    }
}

// POST /api/admin/export/candidates - Export candidates via body (e.g. selected candidate IDs or applied filters)
async function postExportHandler(request: AuthenticatedRequest) {
    try {
        const body = await request.json()
        const { format = 'excel', candidateIds, location, minExperience, maxExperience, search } = body

        return await handleCandidateExport(format, {
            candidateIds,
            location,
            minExp: minExperience,
            maxExp: maxExperience,
            search,
        })
    } catch (error) {
        console.error('Export candidates POST error:', error)
        return NextResponse.json(
            { error: 'Failed to export candidates' },
            { status: 500 }
        )
    }
}

export const GET = requireRole([UserRole.ADMIN])(getExportHandler)
export const POST = requireRole([UserRole.ADMIN])(postExportHandler)
