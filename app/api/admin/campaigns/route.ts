import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireRole, AuthenticatedRequest } from '@/lib/middleware'
import { UserRole, CampaignStatus, PaymentStatus } from '@prisma/client'

// GET /api/admin/campaigns - List all campaigns with analytics
async function getCampaignsHandler(request: AuthenticatedRequest) {
    try {
        const campaigns = await prisma.advertisingCampaign.findMany({
            include: {
                enquiry: {
                    select: { referenceId: true, contactPerson: true, phone: true },
                },
                exportHistories: {
                    orderBy: { createdAt: 'desc' },
                    take: 1,
                },
            },
            orderBy: { createdAt: 'desc' },
        })

        // Also fetch published jobs to map to campaigns
        const allJobs = await prisma.job.findMany({
            select: {
                id: true,
                title: true,
                isActive: true,
                _count: {
                    select: { applications: true },
                },
            },
        })

        const jobMap = new Map(allJobs.map((j) => [j.id, j]))

        // Augment campaigns with application counts and job details
        const augmentedCampaigns = campaigns.map((campaign) => {
            const linkedJobs = campaign.jobIds.map((id) => jobMap.get(id)).filter(Boolean)
            const totalApplications = linkedJobs.reduce((sum, j) => sum + (j?._count.applications || 0), 0)

            return {
                ...campaign,
                linkedJobs,
                totalApplications,
            }
        })

        // Global Campaign Analytics
        const totalCampaigns = campaigns.length
        const activeCampaigns = campaigns.filter((c) => c.status === CampaignStatus.ACTIVE).length
        const completedCampaigns = campaigns.filter((c) => c.status === CampaignStatus.COMPLETED).length
        const reportsDelivered = campaigns.filter((c) => c.reportDelivered).length

        const totalRevenue = campaigns
            .filter((c) => c.paymentStatus === PaymentStatus.PAID)
            .reduce((sum, c) => sum + Number(c.agreedCharges), 0)

        const pendingPaymentAmount = campaigns
            .filter((c) => c.paymentStatus === PaymentStatus.PENDING)
            .reduce((sum, c) => sum + Number(c.agreedCharges), 0)

        const totalApplicationsAll = allJobs.reduce((sum, j) => sum + j._count.applications, 0)

        // UTM Source breakdown across all applications
        const sourceCounts = await prisma.application.groupBy({
            by: ['utmSource'],
            _count: {
                id: true,
            },
        })

        const trafficSources = {
            instagram: 0,
            youtube: 0,
            linkedin: 0,
            direct_portal: 0,
            other: 0,
        }

        sourceCounts.forEach((s) => {
            const src = (s.utmSource || '').toLowerCase()
            const count = s._count.id
            if (src.includes('instagram') || src.includes('ig') || src.includes('reel')) {
                trafficSources.instagram += count
            } else if (src.includes('youtube') || src.includes('yt') || src.includes('short')) {
                trafficSources.youtube += count
            } else if (src.includes('linkedin')) {
                trafficSources.linkedin += count
            } else if (!src || src === 'portal' || src === 'website') {
                trafficSources.direct_portal += count
            } else {
                trafficSources.other += count
            }
        })

        return NextResponse.json({
            campaigns: augmentedCampaigns,
            availableJobs: allJobs.map((j) => ({ id: j.id, title: j.title, applications: j._count.applications })),
            analytics: {
                totalCampaigns,
                activeCampaigns,
                completedCampaigns,
                totalAdvertisedJobs: allJobs.length,
                totalApplicationsAll,
                totalRevenue,
                pendingPaymentAmount,
                reportsDelivered,
                trafficSources,
            },
        })
    } catch (error) {
        console.error('Get campaigns error:', error)
        return NextResponse.json(
            { error: 'Failed to fetch campaigns' },
            { status: 500 }
        )
    }
}

// POST /api/admin/campaigns - Create a new advertising campaign
async function createCampaignHandler(request: AuthenticatedRequest) {
    try {
        const body = await request.json()
        const {
            campaignName,
            clientEnquiryId,
            clientName,
            clientEmail,
            companyName,
            channels = ['Hirezium Job Portal'],
            startDate,
            endDate,
            agreedCharges = 0,
            paymentStatus = 'PENDING',
            paymentReference,
            instagramReelUrl,
            youtubeVideoUrl,
            linkedInPostUrl,
            jobIds = [],
            status = 'ACTIVE',
        } = body

        if (!campaignName || !clientName || !clientEmail || !companyName) {
            return NextResponse.json(
                { error: 'Campaign name, client name, client email, and company name are required.' },
                { status: 400 }
            )
        }

        const campaign = await prisma.advertisingCampaign.create({
            data: {
                campaignName: campaignName.trim(),
                clientEnquiryId: clientEnquiryId || null,
                clientName: clientName.trim(),
                clientEmail: clientEmail.trim().toLowerCase(),
                companyName: companyName.trim(),
                channels,
                startDate: startDate ? new Date(startDate) : null,
                endDate: endDate ? new Date(endDate) : null,
                agreedCharges: Number(agreedCharges) || 0,
                paymentStatus: (paymentStatus as PaymentStatus) || PaymentStatus.PENDING,
                paymentReference: paymentReference?.trim() || null,
                instagramReelUrl: instagramReelUrl?.trim() || null,
                youtubeVideoUrl: youtubeVideoUrl?.trim() || null,
                linkedInPostUrl: linkedInPostUrl?.trim() || null,
                jobIds: Array.isArray(jobIds) ? jobIds : [],
                status: (status as CampaignStatus) || CampaignStatus.ACTIVE,
            },
        })

        // If linked to an enquiry, update the enquiry status to CAMPAIGN_SCHEDULED or PROMOTION_IN_PROGRESS
        if (clientEnquiryId) {
            await prisma.clientEnquiry.update({
                where: { id: clientEnquiryId },
                data: { status: 'PROMOTION_IN_PROGRESS' },
            }).catch(() => {})
        }

        return NextResponse.json(
            { message: 'Campaign created successfully', campaign },
            { status: 201 }
        )
    } catch (error: any) {
        console.error('Create campaign error:', error)
        return NextResponse.json(
            { error: error.message || 'Failed to create campaign' },
            { status: 500 }
        )
    }
}

// PUT /api/admin/campaigns - Update campaign details
async function updateCampaignHandler(request: AuthenticatedRequest) {
    try {
        const body = await request.json()
        const {
            id,
            campaignName,
            status,
            channels,
            startDate,
            endDate,
            agreedCharges,
            paymentStatus,
            paymentReference,
            instagramReelUrl,
            youtubeVideoUrl,
            linkedInPostUrl,
            jobIds,
            reportDelivered,
            reportDeliveryNotes,
        } = body

        if (!id) {
            return NextResponse.json({ error: 'Campaign ID is required' }, { status: 400 })
        }

        const updateData: any = {}
        if (campaignName) updateData.campaignName = campaignName
        if (status) updateData.status = status as CampaignStatus
        if (channels) updateData.channels = channels
        if (startDate !== undefined) updateData.startDate = startDate ? new Date(startDate) : null
        if (endDate !== undefined) updateData.endDate = endDate ? new Date(endDate) : null
        if (agreedCharges !== undefined) updateData.agreedCharges = Number(agreedCharges) || 0
        if (paymentStatus) updateData.paymentStatus = paymentStatus as PaymentStatus
        if (paymentReference !== undefined) updateData.paymentReference = paymentReference
        if (instagramReelUrl !== undefined) updateData.instagramReelUrl = instagramReelUrl
        if (youtubeVideoUrl !== undefined) updateData.youtubeVideoUrl = youtubeVideoUrl
        if (linkedInPostUrl !== undefined) updateData.linkedInPostUrl = linkedInPostUrl
        if (jobIds !== undefined) updateData.jobIds = jobIds
        if (reportDelivered !== undefined) {
            updateData.reportDelivered = Boolean(reportDelivered)
            if (reportDelivered) {
                updateData.reportDeliveredAt = new Date()
            }
        }
        if (reportDeliveryNotes !== undefined) updateData.reportDeliveryNotes = reportDeliveryNotes

        const updated = await prisma.advertisingCampaign.update({
            where: { id },
            data: updateData,
        })

        return NextResponse.json({
            message: 'Campaign updated successfully',
            campaign: updated,
        })
    } catch (error: any) {
        console.error('Update campaign error:', error)
        return NextResponse.json(
            { error: error.message || 'Failed to update campaign' },
            { status: 500 }
        )
    }
}

export const GET = requireRole([UserRole.ADMIN])(getCampaignsHandler)
export const POST = requireRole([UserRole.ADMIN])(createCampaignHandler)
export const PUT = requireRole([UserRole.ADMIN])(updateCampaignHandler)
