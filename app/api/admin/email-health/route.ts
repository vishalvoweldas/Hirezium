import { NextResponse } from 'next/server'
import { requireRole, AuthenticatedRequest } from '@/lib/middleware'
import { UserRole } from '@prisma/client'
import { verifySmtpConnection, getSmtpConfigStatus } from '@/lib/email-config'
import { queueAndSendEmail } from '@/lib/email'
import { buildAdminTestEmailTemplate } from '@/lib/email-templates'
import { validateServerEnvironment } from '@/lib/env'
import { z } from 'zod'

const testEmailSchema = z.object({
    to: z.string().email('Valid recipient email is required'),
})

// GET /api/admin/email-health - Verify SMTP configuration and connection (Admin only)
async function getEmailHealthHandler(_request: AuthenticatedRequest) {
    try {
        const result = await verifySmtpConnection()
        const envReport = validateServerEnvironment()
        return NextResponse.json({
            ok: result.ok,
            error: result.error || null,
            envHealth: {
                ok: envReport.ok,
                environment: envReport.environment,
                criticalErrorCount: envReport.criticalErrors.length,
                warningCount: envReport.warnings.length,
                criticalErrors: envReport.criticalErrors,
                warnings: envReport.warnings,
            },
            config: {
                isConfigured: result.config.isConfigured,
                host: result.config.host || null,
                port: result.config.port,
                secure: result.config.secure,
                userConfigured: result.config.userConfigured,
                passwordConfigured: result.config.passwordConfigured,
                from: result.config.from,
                replyTo: result.config.replyTo,
                adminNotificationEmail: result.config.adminNotificationEmail,
                appUrl: result.config.appUrl,
                missingVars: result.config.missingVars,
                warnings: result.config.warnings,
            },
        })
    } catch (error: any) {
        return NextResponse.json(
            { ok: false, error: 'Failed to verify SMTP health' },
            { status: 500 }
        )
    }
}

// POST /api/admin/email-health - Send a controlled test email (Admin only)
async function sendTestEmailHandler(request: AuthenticatedRequest) {
    try {
        const body = await request.json()
        const { to } = testEmailSchema.parse(body)
        const config = getSmtpConfigStatus()

        const tpl = buildAdminTestEmailTemplate({
            appUrl: config.appUrl,
            timestamp: new Date().toISOString(),
        })

        const dispatch = await queueAndSendEmail({
            eventType: 'ADMIN_TEST_EMAIL',
            recipient: to,
            subject: tpl.subject,
            templateId: tpl.templateId,
            html: tpl.html,
            text: tpl.text,
            isTransactional: true,
        })

        return NextResponse.json({
            success: dispatch.accepted,
            notificationId: dispatch.notificationId,
            status: dispatch.status,
            providerMessageId: dispatch.providerMessageId || null,
            error: dispatch.error || null,
            errorClass: dispatch.errorClass || null,
        }, { status: dispatch.accepted ? 200 : 502 })
    } catch (error: any) {
        if (error.name === 'ZodError') {
            return NextResponse.json({ error: error.issues?.[0]?.message || 'Invalid email' }, { status: 400 })
        }
        return NextResponse.json({ error: 'Failed to send test email' }, { status: 500 })
    }
}

export const GET = requireRole([UserRole.ADMIN])(getEmailHealthHandler)
export const POST = requireRole([UserRole.ADMIN])(sendTestEmailHandler)
