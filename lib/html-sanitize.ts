/**
 * Strict allowlist HTML sanitizer for email preview / template fragments.
 * Compatible with both browser and Node.js server environments (zero external deps).
 */

const ALLOWED_TAGS = new Set([
    'p', 'br', 'div', 'span', 'strong', 'b', 'em', 'i', 'u',
    'ul', 'ol', 'li', 'a', 'table', 'tbody', 'thead', 'tr', 'td', 'th',
    'h1', 'h2', 'h3', 'h4', 'hr',
])

const ALLOWED_ATTRS = new Set([
    'href', 'target', 'rel', 'style', 'align', 'valign',
    'border', 'cellpadding', 'cellspacing', 'role', 'width', 'height',
    'bgcolor', 'class',
])

const DROP_WITH_CONTENT = /<(script|style|iframe|object|embed|svg|math|form|noscript|template)\b[^>]*>[\s\S]*?<\/\1>/gi

function isSafeHref(rawUrl: string): boolean {
    const cleaned = rawUrl
        .replace(/[\u0000-\u001F\u007F\s]+/g, '')
        .toLowerCase()
    if (!cleaned) return false
    if (cleaned.startsWith('#') || cleaned.startsWith('/')) return true
    if (cleaned.startsWith('https://') || cleaned.startsWith('http://')) return true
    if (cleaned.startsWith('mailto:') || cleaned.startsWith('tel:')) return true
    return false
}

function sanitizeStyleValue(style: string): string {
    if (/expression\s*\(|javascript:|vbscript:|@import|behavior\s*:|url\s*\(/i.test(style)) {
        return ''
    }
    return style
}

/**
 * Sanitizes an HTML fragment so only safe formatting/email-table tags and
 * vetted attributes remain. Strips all event handlers, scripts, and unsafe URLs.
 */
export function sanitizeEmailHtml(html: string): string {
    if (!html || typeof html !== 'string') return ''

    // 1. Remove dangerous container elements including their contents
    let cleaned = html.replace(DROP_WITH_CONTENT, '')

    // 2. Remove HTML comments (prevents conditional/IE parser tricks)
    cleaned = cleaned.replace(/<!--[\s\S]*?-->/g, '')

    // 3. Process remaining tags against strict allowlist
    cleaned = cleaned.replace(/<\/?([a-zA-Z0-9-]+)([^>]*)>/g, (full, rawTag: string, rawAttrs: string) => {
        const tag = rawTag.toLowerCase()
        const isClosing = full.startsWith('</')

        if (!ALLOWED_TAGS.has(tag)) {
            return ''
        }
        if (isClosing) {
            return `</${tag}>`
        }

        const safeAttrs: string[] = []
        const attrRegex = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g
        let match: RegExpExecArray | null

        while ((match = attrRegex.exec(rawAttrs || '')) !== null) {
            const attrName = match[1].toLowerCase()
            const attrVal = match[2] ?? match[3] ?? match[4] ?? ''

            // Never allow event handlers or srcdoc/formaction
            if (attrName.startsWith('on') || !ALLOWED_ATTRS.has(attrName)) {
                continue
            }

            if (attrName === 'href') {
                if (!isSafeHref(attrVal)) continue
                const escaped = attrVal.replace(/"/g, '&quot;')
                safeAttrs.push(`href="${escaped}"`)
                continue
            }

            if (attrName === 'style') {
                const safeStyle = sanitizeStyleValue(attrVal)
                if (!safeStyle) continue
                safeAttrs.push(`style="${safeStyle.replace(/"/g, '&quot;')}"`)
                continue
            }

            if (attrName === 'target') {
                if (attrVal === '_blank') {
                    safeAttrs.push('target="_blank"')
                    safeAttrs.push('rel="noopener noreferrer"')
                }
                continue
            }

            if (attrName === 'rel') {
                // Handled automatically when target="_blank"
                continue
            }

            safeAttrs.push(`${attrName}="${attrVal.replace(/"/g, '&quot;')}"`)
        }

        const selfClosing = tag === 'br' || tag === 'hr'
        const attrsStr = safeAttrs.length ? ` ${safeAttrs.join(' ')}` : ''
        return selfClosing ? `<${tag}${attrsStr} />` : `<${tag}${attrsStr}>`
    })

    return cleaned
}
