import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireRole, AuthenticatedRequest } from '@/lib/middleware'
import { UserRole } from '@prisma/client'

// GET /api/admin/reports/preview - Preview applicants for report generation
async function previewReportHandler(request: AuthenticatedRequest) {
    try {
        const { searchParams } = new URL(request.url)
        const campaignId = searchParams.get('campaignId')
        const jobId = searchParams.get('jobId')
        const startDate = searchParams.get('startDate')
        const endDate = searchParams.get('endDate')

        let targetJobIds: string[] = []

        if (jobId) {
            targetJobIds = [jobId]
        } else if (campaignId) {
            const campaign = await prisma.advertisingCampaign.findUnique({
                where: { id: campaignId },
                select: { jobIds: true },
            })
            if (campaign && campaign.jobIds.length > 0) {
                targetJobIds = campaign.jobIds
            }
        }

        const where: any = {}
        if (targetJobIds.length > 0) {
            where.jobId = { in: targetJobIds }
        }

        if (startDate || endDate) {
            where.appliedAt = {}
            if (startDate) where.appliedAt.gte = new Date(startDate)
            if (endDate) where.appliedAt.lte = new Date(endDate)
        }

        const applications = await prisma.application.findMany({
            where,
            include: {
                candidate: {
                    include: {
                        candidateProfile: true,
                    },
                },
                job: {
                    select: {
                        id: true,
                        title: true,
                    },
                },
            },
            orderBy: { appliedAt: 'desc' },
        })

        const formatted = applications.map((app, index) => {
            const profile = app.candidate.candidateProfile
            const fullName = [profile?.firstName, profile?.lastName].filter(Boolean).join(' ') || app.candidate.email.split('@')[0]

            return {
                sNo: index + 1,
                applicationId: app.id,
                fullName,
                email: app.candidate.email,
                phone: profile?.phone || 'N/A',
                location: profile?.location || 'N/A',
                qualification: 'Graduate',
                experience: profile?.experience ? `${profile.experience} years` : 'N/A',
                currentCompany: profile?.currentCompany || 'N/A',
                currentRole: profile?.currentRole || 'N/A',
                currentCtc: profile?.currentCtc || 'N/A',
                expectedCtc: profile?.expectedCtc || 'N/A',
                noticePeriod: profile?.noticePeriod || 'N/A',
                skills: profile?.skills?.join(', ') || 'N/A',
                appliedJobTitle: app.job.title,
                applicationDate: app.appliedAt.toISOString().split('T')[0],
                source: app.utmSource || 'Portal',
                resumeUrl: app.resumeUrl || profile?.resumeUrl || 'N/A',
                status: app.status,
            }
        })

        return NextResponse.json({
            count: formatted.length,
            applicants: formatted,
        })
    } catch (error) {
        console.error('Preview report error:', error)
        return NextResponse.json(
            { error: 'Failed to preview applicant report' },
            { status: 500 }
        )
    }
}

export const GET = requireRole([UserRole.ADMIN])(previewReportHandler)
