import { NextResponse } from 'next/server'
import { requireAuth, AuthenticatedRequest } from '@/lib/middleware'
import { prisma } from '@/lib/prisma'
import { comparePassword } from '@/lib/auth'
import { getClientIp, enforceRateLimits, buildRateLimitResponse } from '@/lib/rate-limit'
import { deleteFromCloudinary, extractCloudinaryPublicId } from '@/lib/cloudinary'
import { isValidResumePublicId } from '@/lib/resume-access'
import { CSRF_COOKIE_NAME, getAuthCookieOptions, getCsrfCookieOptions } from '@/lib/csrf'
import { logSecurityEvent } from '@/lib/audit-log'
import { z } from 'zod'

const deleteAccountSchema = z.object({
    password: z.string().min(1, 'Current password is required to delete your account.'),
})

/**
 * DELETE /api/auth/delete-account
 * Requires password reauthentication and deletes ONLY the authenticated caller's own account.
 * Also removes private Cloudinary resume objects owned exclusively by this user.
 * Clears auth and CSRF cookies upon deletion.
 */
async function deleteAccountHandler(request: AuthenticatedRequest) {
    try {
        const userId = request.user!.userId
        const userRole = request.user!.role
        const clientIp = getClientIp(request)

        const limit = await enforceRateLimits([
            {
                identifier: `${clientIp}:${userId}`,
                rule: { namespace: 'auth:delete:user', limit: 5, windowMs: 15 * 60 * 1000 },
            },
        ])
        if (!limit.allowed) {
            return buildRateLimitResponse(
                limit,
                'Too many account deletion attempts. Please wait a few minutes and try again.'
            )
        }

        const body = await request.json().catch(() => null)
        const parsed = deleteAccountSchema.safeParse(body)
        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.issues[0]?.message || 'Current password is required to delete your account.' },
                { status: 400 }
            )
        }

        // Verify caller exists (never accept a target userId from the request body)
        const user = await prisma.user.findUnique({
            where: { id: userId },
            select: {
                id: true,
                password: true,
                candidateProfile: {
                    select: { resumePublicId: true, resumeUrl: true },
                },
                applications: {
                    select: { resumePublicId: true, resumeUrl: true },
                },
            },
        })

        if (!user) {
            return NextResponse.json({ error: 'User not found' }, { status: 404 })
        }

        const isPasswordValid = await comparePassword(parsed.data.password, user.password)
        if (!isPasswordValid) {
            return NextResponse.json(
                { error: 'Incorrect password. Account was not deleted.' },
                { status: 403 }
            )
        }

        // Collect unique Cloudinary resume publicIds owned by this user
        const candidateResumeIds = new Set<string>()
        const maybeAdd = (val?: string | null) => {
            const extracted = extractCloudinaryPublicId(val)
            if (extracted && isValidResumePublicId(extracted.publicId)) {
                candidateResumeIds.add(extracted.publicId)
            }
        }
        maybeAdd(user.candidateProfile?.resumePublicId)
        maybeAdd(user.candidateProfile?.resumeUrl)
        for (const app of user.applications || []) {
            maybeAdd(app.resumePublicId)
            maybeAdd(app.resumeUrl)
        }

        // Delete user - related DB records cascade per Prisma schema
        await prisma.user.delete({
            where: { id: user.id },
        })

        // Best-effort cleanup of private Cloudinary resume objects owned exclusively by this user
        let deletedAssets = 0
        for (const publicId of candidateResumeIds) {
            try {
                const sharedProfile = await prisma.candidateProfile.findFirst({
                    where: { OR: [{ resumePublicId: publicId }, { resumeUrl: { contains: publicId } }] },
                    select: { id: true },
                })
                const sharedApp = await prisma.application.findFirst({
                    where: { OR: [{ resumePublicId: publicId }, { resumeUrl: { contains: publicId } }] },
                    select: { id: true },
                })
                if (!sharedProfile && !sharedApp) {
                    await deleteFromCloudinary(publicId)
                    deletedAssets++
                }
            } catch (assetErr) {
                console.warn('Cloudinary cleanup skipped for asset during account deletion:', assetErr instanceof Error ? assetErr.message : 'unknown')
            }
        }

        logSecurityEvent({
            action: 'AUTH_ACCOUNT_DELETED',
            actorId: userId,
            actorRole: userRole,
            targetType: 'User',
            targetId: userId,
            metadata: { deletedResumeAssets: deletedAssets },
        })

        const response = NextResponse.json({ message: 'Account deleted successfully' })
        response.cookies.set('token', '', getAuthCookieOptions(0))
        response.cookies.set(CSRF_COOKIE_NAME, '', { ...getCsrfCookieOptions(), maxAge: 0 })
        return response
    } catch (error) {
        console.error('Delete account error:', error)
        return NextResponse.json({ error: 'Failed to delete account' }, { status: 500 })
    }
}

export const DELETE = requireAuth(deleteAccountHandler)
