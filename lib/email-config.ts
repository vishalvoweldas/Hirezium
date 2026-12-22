import nodemailer from 'nodemailer'

export interface SmtpConfigStatus {
    isConfigured: boolean
    host: string | undefined
    port: number
    secure: boolean
    userConfigured: boolean
    passwordConfigured: boolean
    from: string
    replyTo: string
    adminNotificationEmail: string
    appUrl: string
    missingVars: string[]
    warnings: string[]
}

export function getAppUrl(): string {
    const envUrl = process.env.NEXT_PUBLIC_APP_URL?.trim()
    if (envUrl) {
        return envUrl.replace(/\/+$/, '')
    }
    if (process.env.NODE_ENV === 'production') {
        console.warn('[Hirezium Email] NEXT_PUBLIC_APP_URL is not set in production; falling back to https://www.hirezium.com')
        return 'https://www.hirezium.com'
    }
    return 'http://localhost:3000'
}

export function getSmtpConfigStatus(): SmtpConfigStatus {
    const host = process.env.EMAIL_HOST?.trim()
    const portRaw = process.env.EMAIL_PORT?.trim() || '587'
    const port = parseInt(portRaw, 10) || 587

    let secure: boolean
    if (process.env.EMAIL_SECURE !== undefined && process.env.EMAIL_SECURE !== '') {
        secure = process.env.EMAIL_SECURE.trim().toLowerCase() === 'true'
    } else {
        secure = port === 465
    }

    const user = process.env.EMAIL_USER?.trim()
    const pass = process.env.EMAIL_PASSWORD
    const from =
        process.env.EMAIL_FROM?.trim() ||
        (user ? `"Hirezium" <${user}>` : '"Hirezium" <noreply@hirezium.com>')
    const replyTo =
        process.env.EMAIL_REPLY_TO?.trim() ||
        user ||
        'support@hirezium.com'
    const adminNotificationEmail =
        process.env.ADMIN_NOTIFICATION_EMAIL?.trim() ||
        user ||
        'support@hirezium.com'

    const missingVars: string[] = []
    if (!host) missingVars.push('EMAIL_HOST')
    if (!user) missingVars.push('EMAIL_USER')
    if (!pass) missingVars.push('EMAIL_PASSWORD')

    const warnings: string[] = []
    if (port === 465 && !secure) {
        warnings.push('Port 465 typically requires EMAIL_SECURE=true (implicit TLS).')
    }
    if (port === 587 && secure) {
        warnings.push('Port 587 typically uses STARTTLS (EMAIL_SECURE=false).')
    }
    if (!process.env.NEXT_PUBLIC_APP_URL) {
        warnings.push('NEXT_PUBLIC_APP_URL is not set.')
    }
    if (host?.includes('gmail.com') && user && !from.toLowerCase().includes(user.toLowerCase())) {
        warnings.push('Gmail SMTP may rewrite or reject EMAIL_FROM if it does not match EMAIL_USER or a verified alias.')
    }

    return {
        isConfigured: missingVars.length === 0,
        host,
        port,
        secure,
        userConfigured: Boolean(user),
        passwordConfigured: Boolean(pass),
        from,
        replyTo,
        adminNotificationEmail,
        appUrl: getAppUrl(),
        missingVars,
        warnings,
    }
}

type EmailTransporter = ReturnType<typeof nodemailer.createTransport>

let cachedTransporter: EmailTransporter | null = null
let cachedKey = ''

export function getEmailTransporter(): EmailTransporter {
    const config = getSmtpConfigStatus()
    const key = `${config.host}|${config.port}|${config.secure}|${process.env.EMAIL_USER || ''}`

    if (cachedTransporter && cachedKey === key) {
        return cachedTransporter
    }

    cachedTransporter = nodemailer.createTransport({
        host: config.host,
        port: config.port,
        secure: config.secure,
        pool: true,
        maxConnections: 3,
        maxMessages: 50,
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 20000,
        tls: {
            minVersion: 'TLSv1.2',
        },
        auth: config.userConfigured && config.passwordConfigured
            ? {
                user: process.env.EMAIL_USER!.trim(),
                pass: process.env.EMAIL_PASSWORD!,
            }
            : undefined,
    })

    cachedKey = key
    return cachedTransporter
}

export async function verifySmtpConnection(): Promise<{
    ok: boolean
    error?: string
    config: SmtpConfigStatus
}> {
    const config = getSmtpConfigStatus()
    if (!config.isConfigured) {
        return {
            ok: false,
            error: `Missing required SMTP configuration: ${config.missingVars.join(', ')}`,
            config,
        }
    }

    try {
        const transporter = getEmailTransporter()
        await transporter.verify()
        return { ok: true, config }
    } catch (error: any) {
        return {
            ok: false,
            error: sanitizeSmtpError(error),
            config,
        }
    }
}

export function sanitizeSmtpError(error: any): string {
    if (!error) return 'Unknown SMTP error'
    const msg = String(error.message || error)
    // Strip any accidental credential or base64 auth strings
    return msg
        .replace(/AUTH\s+\S+/gi, 'AUTH [REDACTED]')
        .replace(/pass(word)?=[^\s&]+/gi, 'pass=[REDACTED]')
        .slice(0, 500)
}
