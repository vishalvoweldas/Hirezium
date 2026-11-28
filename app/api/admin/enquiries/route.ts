import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireRole, AuthenticatedRequest } from '@/lib/middleware'
import { UserRole, EnquiryStatus } from '@prisma/client'

// GET /api/admin/enquiries - List client hiring enquiries (Admin only)
async function getEnquiriesHandler(request: AuthenticatedRequest) {
    try {
        const { searchParams } = new URL(request.url)
        const status = searchParams.get('status')

        const where: any = {}
        if (status && status !== 'ALL') {
            where.status = status as EnquiryStatus
        }

        const enquiries = await prisma.clientEnquiry.findMany({
            where,
            include: {
                jobRoles: true,
                campaigns: {
                    select: { id: true, campaignName: true, status: true },
                },
            },
            orderBy: { createdAt: 'desc' },
        })

        return NextResponse.json({ enquiries })
    } catch (error) {
        console.error('Get enquiries error:', error)
        return NextResponse.json(
            { error: 'Failed to fetch client enquiries' },
            { status: 500 }
        )
    }
}

// PUT /api/admin/enquiries - Update client enquiry status or quotation details
async function updateEnquiryHandler(request: AuthenticatedRequest) {
    try {
        const body = await request.json()
        const { id, status, notes, quotationAmount, quotationDetails } = body

        if (!id) {
            return NextResponse.json({ error: 'Enquiry ID is required' }, { status: 400 })
        }

        const updateData: any = {}
        if (status) updateData.status = status as EnquiryStatus
        if (notes !== undefined) updateData.notes = notes
        if (quotationAmount !== undefined) updateData.quotationAmount = quotationAmount ? Number(quotationAmount) : null
        if (quotationDetails !== undefined) updateData.quotationDetails = quotationDetails

        const updated = await prisma.clientEnquiry.update({
            where: { id },
            data: updateData,
            include: { jobRoles: true },
        })

        return NextResponse.json({
            message: 'Enquiry updated successfully',
            enquiry: updated,
        })
    } catch (error) {
        console.error('Update enquiry error:', error)
        return NextResponse.json(
            { error: 'Failed to update client enquiry' },
            { status: 500 }
        )
    }
}

export const GET = requireRole([UserRole.ADMIN])(getEnquiriesHandler)
export const PUT = requireRole([UserRole.ADMIN])(updateEnquiryHandler)
