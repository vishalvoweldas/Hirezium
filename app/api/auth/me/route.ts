import { NextResponse } from 'next/server'
import { requireAuth, AuthenticatedRequest } from '@/lib/middleware'
import { prisma } from '@/lib/prisma'

async function handler(request: AuthenticatedRequest) {
    try {
        const user = await prisma.user.findUnique({
            where: { id: request.user!.userId },
            include: {
                candidateProfile: {
                    include: {
                        languages: true,
                        educations: true,
                        experiences: true,
                        certifications: true,
                    },
                },
                recruiterProfile: true,
            },
        })

        if (!user) {
            return NextResponse.json(
                { error: 'User not found' },
                { status: 404 }
            )
        }

        return NextResponse.json({
            user: {
                id: user.id,
                email: user.email,
                role: user.role,
                approvalStatus: user.approvalStatus,
                emailNotifications: user.emailNotifications,
                jobAlerts: user.jobAlerts,
                marketingOptOut: user.marketingOptOut,
                profile: user.candidateProfile || user.recruiterProfile,
            },
        })
    } catch (error) {
        console.error('Get user error:', error)
        return NextResponse.json(
            { error: 'Failed to fetch user' },
            { status: 500 }
        )
    }
}

export const GET = requireAuth(handler)
