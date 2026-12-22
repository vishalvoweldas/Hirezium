import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireRole } from '@/lib/middleware'
import { UserRole } from '@prisma/client'

export const dynamic = 'force-dynamic'

async function debugHandler() {
    if (process.env.NODE_ENV === 'production') {
        return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    try {
        const userCount = await prisma.user.count()
        const adminCount = await prisma.user.count({
            where: { role: UserRole.ADMIN },
        })

        return NextResponse.json({
            status: 'Database connected',
            totalUsers: userCount,
            adminCount,
        })
    } catch (error) {
        console.error('Debug endpoint error:', error)
        return NextResponse.json(
            { status: 'Database connection failed' },
            { status: 500 }
        )
    }
}

export const GET = requireRole([UserRole.ADMIN])(debugHandler)
