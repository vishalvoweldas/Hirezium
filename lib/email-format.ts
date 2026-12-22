export function escapeHtml(input: string | number | null | undefined): string {
    if (input === null || input === undefined) return ''
    return String(input)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
}

export function extractPlaceholders(template: string): string[] {
    const matches = new Set<string>()
    const regex = /\{\{\s*([a-zA-Z0-9_ ]+?)\s*\}\}/g
    let match: RegExpExecArray | null
    while ((match = regex.exec(template || '')) !== null) {
        matches.add(match[1].trim())
    }
    return Array.from(matches)
}

export function findUnsupportedPlaceholders(
    template: string,
    extraAllowedKeys: string[] = []
): string[] {
    const allowed = new Set(
        [
            'name',
            'firstname',
            'lastname',
            'middlename',
            'email',
            'candidatename',
            'candidateemail',
            ...extraAllowedKeys,
        ].map((k) => k.toLowerCase().replace(/\s+/g, ''))
    )

    return extractPlaceholders(template).filter(
        (key) => !allowed.has(key.toLowerCase().replace(/\s+/g, ''))
    )
}

export function renderPersonalizedText(
    template: string,
    recipient: {
        name?: string
        firstName?: string
        middleName?: string
        lastName?: string
        email?: string
        extra?: Record<string, string>
        [key: string]: any
    },
    options: { allowGenericGreeting?: boolean } = {}
): string {
    const cleanName = (recipient.name || '').trim()
    const cleanEmail = (recipient.email || '').trim()
    const cleanFirst =
        (recipient.firstName || '').trim() ||
        (cleanName ? cleanName.split(/\s+/)[0] : '')
    const cleanLast =
        (recipient.lastName || '').trim() ||
        (cleanName && cleanName.split(/\s+/).length > 1
            ? cleanName.split(/\s+/).slice(1).join(' ')
            : '')
    const cleanMiddle = (recipient.middleName || '').trim()

    const fallbackName = options.allowGenericGreeting ? 'Candidate' : ''
    const resolvedName = cleanName || fallbackName
    const resolvedFirst = cleanFirst || fallbackName

    const map = new Map<string, string>()
    map.set('name', resolvedName)
    map.set('candidatename', resolvedName)
    map.set('firstname', resolvedFirst)
    map.set('middlename', cleanMiddle)
    map.set('lastname', cleanLast)
    map.set('email', cleanEmail)
    map.set('candidateemail', cleanEmail)

    const sources = [recipient.extra || {}, recipient]
    for (const src of sources) {
        for (const [k, v] of Object.entries(src)) {
            if (typeof v === 'string' || typeof v === 'number') {
                const normKey = k.toLowerCase().replace(/\s+/g, '')
                if (!map.has(normKey)) {
                    map.set(normKey, String(v).trim())
                }
            }
        }
    }

    return (template || '').replace(/\{\{\s*([a-zA-Z0-9_ ]+?)\s*\}\}/g, (full, rawKey) => {
        const normKey = String(rawKey).trim().toLowerCase().replace(/\s+/g, '')
        if (map.has(normKey)) {
            return map.get(normKey) ?? ''
        }
        return full
    })
}

export type CtaButtonStyle = 'primary' | 'secondary' | 'outline'
export type CtaButtonAlign = 'left' | 'center' | 'right'
export type CtaButtonSize = 'sm' | 'md' | 'lg'

export interface CtaButtonConfig {
    id?: string
    text: string
    url: string
    style: CtaButtonStyle
    align: CtaButtonAlign
    size: CtaButtonSize
}

export const CTA_PRESETS: Array<{ label: string; text: string; url: string; style: CtaButtonStyle }> = [
    { label: 'Apply Now', text: 'Apply Now', url: '{{applyUrl}}', style: 'primary' },
    { label: 'Create Account', text: 'Create Account', url: 'https://www.hirezium.com/auth/signup', style: 'primary' },
    { label: 'Register Now', text: 'Register Now', url: 'https://www.hirezium.com/auth/signup', style: 'primary' },
    { label: 'View Job', text: 'View Job', url: 'https://www.hirezium.com/jobs', style: 'secondary' },
    { label: 'Complete Your Profile', text: 'Complete Your Profile', url: 'https://www.hirezium.com/candidate/profile', style: 'secondary' },
    { label: 'Upload Resume', text: 'Upload Resume', url: 'https://www.hirezium.com/candidate/profile', style: 'outline' },
    { label: 'View Application Status', text: 'View Application Status', url: 'https://www.hirezium.com/candidate/applied', style: 'secondary' },
    { label: 'Contact Recruiter', text: 'Contact Recruiter', url: 'https://www.hirezium.com/contact-us', style: 'outline' },
    { label: 'Learn More', text: 'Learn More', url: 'https://www.hirezium.com', style: 'outline' },
    { label: 'Custom CTA', text: 'Take Action', url: 'https://www.hirezium.com', style: 'primary' },
]

/**
 * Strictly allows only http://, https:// URLs or unresolved {{variable}} templates.
 * Rejects javascript:, data:, vbscript:, file:, and malformed schemes.
 */
export function isSafeCtaUrl(url: string): boolean {
    const trimmed = (url || '').trim()
    if (!trimmed) return false
    if (/^\{\{\s*[a-zA-Z0-9_]+\s*\}\}$/.test(trimmed)) return true
    if (/^https?:\/\/[^\s<>"']+$/i.test(trimmed)) {
        try {
            const parsed = new URL(trimmed)
            return parsed.protocol === 'http:' || parsed.protocol === 'https:'
        } catch {
            return false
        }
    }
    return false
}

export function formatCtaDirective(cfg: CtaButtonConfig): string {
    const cleanText = (cfg.text || 'Learn More').replace(/"/g, "'").replace(/[\r\n\[\]]/g, '').trim()
    const cleanUrl = (cfg.url || '').replace(/"/g, '').replace(/[\r\n\[\]]/g, '').trim()
    const idPart = cfg.id ? `id="${cfg.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60)}" | ` : ''
    return `[[CTA: ${idPart}text="${cleanText}" | url="${cleanUrl}" | style="${cfg.style}" | align="${cfg.align}" | size="${cfg.size}"]]`
}

export function parseCtaDirective(line: string): CtaButtonConfig | null {
    const trimmed = (line || '').trim()
    const match = trimmed.match(/^\[\[CTA:\s*(.+)\]\]$/)
    if (!match) return null
    const inner = match[1]
    const getAttr = (name: string): string | null => {
        const re = new RegExp(`(?:^|[|\\s])${name}\\s*=\\s*"([^"]*)"`, 'i')
        const m = inner.match(re)
        return m ? m[1].trim() : null
    }
    const id = getAttr('id') || undefined
    const text = getAttr('text')
    const url = getAttr('url')
    if (!text || !url) return null
    const rawStyle = (getAttr('style') || 'primary').toLowerCase()
    const rawAlign = (getAttr('align') || 'center').toLowerCase()
    const rawSize = (getAttr('size') || 'md').toLowerCase()
    return {
        ...(id ? { id } : {}),
        text,
        url,
        style: rawStyle === 'secondary' || rawStyle === 'outline' ? rawStyle : 'primary',
        align: rawAlign === 'left' || rawAlign === 'right' ? rawAlign : 'center',
        size: rawSize === 'sm' || rawSize === 'lg' ? rawSize : 'md',
    }
}

/**
 * Generates email-client-compatible table-based HTML for a CTA button
 * (Gmail, Outlook, Apple Mail, and mobile responsive).
 */
export function renderCtaButtonHtml(cfg: CtaButtonConfig): string {
    if (!isSafeCtaUrl(cfg.url)) return ''

    const sizeStyles: Record<CtaButtonSize, { pad: string; font: string }> = {
        sm: { pad: '8px 18px', font: '13px' },
        md: { pad: '12px 26px', font: '14px' },
        lg: { pad: '15px 34px', font: '16px' },
    }
    const styleDefs: Record<CtaButtonStyle, { bg: string; color: string; border: string }> = {
        primary: { bg: '#B9F12F', color: '#061D29', border: '1px solid #B9F12F' },
        secondary: { bg: '#0B3048', color: '#FAF9F6', border: '1px solid #0B3048' },
        outline: { bg: 'transparent', color: '#0B3048', border: '2px solid #0B3048' },
    }

    const s = sizeStyles[cfg.size] || sizeStyles.md
    const c = styleDefs[cfg.style] || styleDefs.primary
    const align = cfg.align === 'left' || cfg.align === 'right' ? cfg.align : 'center'
    const safeText = escapeHtml(cfg.text)
    const safeUrl = escapeHtml(cfg.url)

    return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin: 18px 0;">
  <tr>
    <td align="${align}">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td align="center" bgcolor="${c.bg === 'transparent' ? '#FFFFFF' : c.bg}" style="background-color: ${c.bg}; border: ${c.border}; border-radius: 8px;">
            <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display: inline-block; padding: ${s.pad}; font-family: Arial, Helvetica, sans-serif; font-size: ${s.font}; font-weight: bold; color: ${c.color}; text-decoration: none; border-radius: 8px; line-height: 1.2;">${safeText}</a>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>`
}

/**
 * Safely converts plain text / lightweight Markdown (plus [[CTA: ...]] button directives)
 * into responsive email HTML. Escapes ALL raw HTML first to prevent XSS and HTML injection.
 */
export function renderBulkMessageHtml(
    rawText: string,
    options?: {
        wrapCtaUrl?: (url: string, meta: { ctaId: string; ctaLabel: string }) => string
    }
): string {
    let ctaCounter = 0
    const formatInline = (line: string): string => {
        let out = line.replace(
            /\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)/gi,
            (_m, label, url) =>
                `<a href="${url}" style="color: #0B3048; text-decoration: underline; font-weight: 500;" target="_blank" rel="noopener noreferrer">${label}</a>`
        )
        out = out.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
        out = out.replace(/\*([^*\n]+)\*/g, '<em>$1</em>')
        return out
    }

    const rawLines = (rawText || '').replace(/\r\n/g, '\n').split('\n')
    const blocks: string[] = []
    let i = 0

    while (i < rawLines.length) {
        const rawTrimmed = rawLines[i].trim()
        if (!rawTrimmed) {
            i++
            continue
        }

        // Check raw line for [[CTA: ...]] directive BEFORE HTML escaping quotes
        const cta = parseCtaDirective(rawTrimmed)
        if (cta) {
            ctaCounter++
            const resolvedCtaId = cta.id || `cta_${ctaCounter}`
            const finalUrl =
                options?.wrapCtaUrl && isSafeCtaUrl(cta.url)
                    ? options.wrapCtaUrl(cta.url, { ctaId: resolvedCtaId, ctaLabel: cta.text })
                    : cta.url
            const btnHtml = renderCtaButtonHtml({ ...cta, id: resolvedCtaId, url: finalUrl })
            if (btnHtml) blocks.push(btnHtml)
            i++
            continue
        }

        const trimmed = escapeHtml(rawTrimmed)

        if (/^[-*]\s+/.test(trimmed)) {
            const items: string[] = []
            while (i < rawLines.length && !parseCtaDirective(rawLines[i].trim()) && /^[-*]\s+/.test(rawLines[i].trim())) {
                items.push(`<li style="margin: 4px 0;">${formatInline(escapeHtml(rawLines[i].trim()).replace(/^[-*]\s+/, ''))}</li>`)
                i++
            }
            blocks.push(`<ul style="margin: 12px 0; padding-left: 20px;">${items.join('')}</ul>`)
            continue
        }

        if (/^\d+\.\s+/.test(trimmed)) {
            const items: string[] = []
            while (i < rawLines.length && !parseCtaDirective(rawLines[i].trim()) && /^\d+\.\s+/.test(rawLines[i].trim())) {
                items.push(`<li style="margin: 4px 0;">${formatInline(escapeHtml(rawLines[i].trim()).replace(/^\d+\.\s+/, ''))}</li>`)
                i++
            }
            blocks.push(`<ol style="margin: 12px 0; padding-left: 20px;">${items.join('')}</ol>`)
            continue
        }

        const pLines: string[] = []
        while (
            i < rawLines.length &&
            rawLines[i].trim() !== '' &&
            !parseCtaDirective(rawLines[i].trim()) &&
            !/^[-*]\s+/.test(rawLines[i].trim()) &&
            !/^\d+\.\s+/.test(rawLines[i].trim())
        ) {
            pLines.push(formatInline(escapeHtml(rawLines[i])))
            i++
        }
        blocks.push(`<p style="margin: 0 0 14px 0; line-height: 1.6;">${pLines.join('<br>')}</p>`)
    }

    return blocks.join('')
}
