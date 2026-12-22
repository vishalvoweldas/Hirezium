import { NextResponse } from 'next/server'
import { requireAuth, AuthenticatedRequest } from '@/lib/middleware'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'

const settingsSchema = z.object({
    emailNotifications: z.boolean().optional(),
    jobAlerts: z.boolean().optional(),
    marketingOptOut: z.boolean().optional(),
})

async function getSettingsHandler(request: AuthenticatedRequest) {
    try {
        const user = await prisma.user.findUnique({
            where: { id: request.user!.userId },
            select: {
                emailNotifications: true,
                jobAlerts: true,
                marketingOptOut: true,
            },
        })

        if (!user) {
            return NextResponse.json({ error: 'User not found' }, { status: 404 })
        }

        return NextResponse.json({ settings: user })
    } catch (error) {
        console.error('Get candidate settings error:', error)
        return NextResponse.json({ error: 'Failed to fetch settings' }, { status: 500 })
    }
}

async function updateSettingsHandler(request: AuthenticatedRequest) {
    try {
        const body = await request.json()
        const parsed = settingsSchema.safeParse(body)
        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.issues[0]?.message || 'Invalid settings' },
                { status: 400 }
            )
        }

        const updated = await prisma.user.update({
            where: { id: request.user!.userId },
            data: {
                ...(parsed.data.emailNotifications !== undefined && {
                    emailNotifications: parsed.data.emailNotifications,
                }),
                ...(parsed.data.jobAlerts !== undefined && {
                    jobAlerts: parsed.data.jobAlerts,
                }),
                ...(parsed.data.marketingOptOut !== undefined && {
                    marketingOptOut: parsed.data.marketingOptOut,
                }),
            },
            select: {
                emailNotifications: true,
                jobAlerts: true,
                marketingOptOut: true,
            },
        })

        return NextResponse.json({
            message: 'Notification preferences saved',
            settings: updated,
        })
    } catch (error) {
        console.error('Update candidate settings error:', error)
        return NextResponse.json({ error: 'Failed to save settings' }, { status: 500 })
    }
}

export const GET = requireAuth(getSettingsHandler)
export const PUT = requireAuth(updateSettingsHandler)
