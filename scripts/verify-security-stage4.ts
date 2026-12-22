import assert from 'assert'
import fs from 'fs'
import path from 'path'
import { NextRequest } from 'next/server'
import {
    validateCsrfAndOrigin,
    buildCorsHeaders,
    handleCorsPreflight,
    safeTokenEqual,
} from '../lib/csrf'
import { sanitizeEmailHtml } from '../lib/html-sanitize'
import { isSafeCtaUrl } from '../lib/email-format'
import { validateUploadedFile, generateSafeStorageFilename } from '../lib/file-validation'
import { validateOutboundUrl, isBlockedIpAddress } from '../lib/ssrf-guard'

let passed = 0
async function test(name: string, fn: () => Promise<void> | void) {
    await fn()
    console.log(`  PASS: ${name}`)
    passed++
}

function makeReq(url: string, opts: { method?: string; headers?: Record<string, string>; cookie?: string } = {}) {
    const headers: Record<string, string> = { ...(opts.headers || {}) }
    if (opts.cookie) headers['cookie'] = opts.cookie
    return new NextRequest(url, { method: opts.method || 'GET', headers })
}

async function run() {
    console.log('Stage 4 API & Input Security Tests')
    process.env.NEXT_PUBLIC_APP_URL = 'https://www.hirezium.com'

    // --- 1. CSRF & Origin Validation ---
    await test('CSRF rejects cross-origin POST with disallowed Origin', () => {
        const res = validateCsrfAndOrigin(makeReq('https://www.hirezium.com/api/jobs', {
            method: 'POST',
            headers: { origin: 'https://evil.example' },
            cookie: 'token=abc',
        }))
        assert.strictEqual(res.ok, false)
    })
    await test('CSRF rejects "null" Origin on POST', () => {
        const res = validateCsrfAndOrigin(makeReq('https://www.hirezium.com/api/jobs', {
            method: 'POST',
            headers: { origin: 'null' },
            cookie: 'token=abc',
        }))
        assert.strictEqual(res.ok, false)
    })
    await test('CSRF rejects cross-origin POST with disallowed Referer when Origin missing', () => {
        const res = validateCsrfAndOrigin(makeReq('https://www.hirezium.com/api/jobs', {
            method: 'POST',
            headers: { referer: 'https://attacker.example/form' },
            cookie: 'token=abc',
        }))
        assert.strictEqual(res.ok, false)
    })
    await test('CSRF rejects cookie-only POST missing both Origin and Referer', () => {
        const res = validateCsrfAndOrigin(makeReq('https://www.hirezium.com/api/jobs', {
            method: 'POST',
            cookie: 'token=abc',
        }))
        assert.strictEqual(res.ok, false)
    })
    await test('CSRF allows legitimate same-origin POST', () => {
        const res = validateCsrfAndOrigin(makeReq('https://www.hirezium.com/api/jobs', {
            method: 'POST',
            headers: { origin: 'https://www.hirezium.com' },
            cookie: 'token=abc',
        }))
        assert.strictEqual(res.ok, true)
    })
    await test('CSRF allows apex hirezium.com twin origin', () => {
        const res = validateCsrfAndOrigin(makeReq('https://www.hirezium.com/api/contact', {
            method: 'POST',
            headers: { origin: 'https://hirezium.com' },
        }))
        assert.strictEqual(res.ok, true)
    })
    await test('CSRF exempts /api/cron/* machine-to-machine routes', () => {
        const res = validateCsrfAndOrigin(makeReq('https://www.hirezium.com/api/cron/process-email-queue', {
            method: 'POST',
            headers: { origin: 'https://scheduler.internal' },
        }))
        assert.strictEqual(res.ok, true)
    })
    await test('Double-submit CSRF helper enforces matching token when enabled', () => {
        const missing = validateCsrfAndOrigin(
            makeReq('https://www.hirezium.com/api/jobs', {
                method: 'POST',
                headers: { origin: 'https://www.hirezium.com' },
                cookie: 'token=abc; hz_csrf=secret123',
            }),
            { requireDoubleSubmit: true }
        )
        assert.strictEqual(missing.ok, false)
        const match = validateCsrfAndOrigin(
            makeReq('https://www.hirezium.com/api/jobs', {
                method: 'POST',
                headers: { origin: 'https://www.hirezium.com', 'x-csrf-token': 'secret123' },
                cookie: 'token=abc; hz_csrf=secret123',
            }),
            { requireDoubleSubmit: true }
        )
        assert.strictEqual(match.ok, true)
        assert.strictEqual(safeTokenEqual('abc', 'abcd'), false)
    })

    // --- 2. Strict CORS ---
    await test('CORS allows approved origin with credentials and rejects unapproved origin', () => {
        const allowedHeaders = buildCorsHeaders(makeReq('https://www.hirezium.com/api/jobs', {
            headers: { origin: 'https://www.hirezium.com' },
        }))
        assert.strictEqual(allowedHeaders['Access-Control-Allow-Origin'], 'https://www.hirezium.com')
        assert.strictEqual(allowedHeaders['Access-Control-Allow-Credentials'], 'true')

        const deniedHeaders = buildCorsHeaders(makeReq('https://www.hirezium.com/api/jobs', {
            headers: { origin: 'https://evil.example' },
        }))
        assert.strictEqual(deniedHeaders['Access-Control-Allow-Origin'], undefined)

        const preflightOk = handleCorsPreflight(makeReq('https://www.hirezium.com/api/jobs', {
            method: 'OPTIONS',
            headers: { origin: 'https://www.hirezium.com' },
        }))
        assert.strictEqual(preflightOk.status, 204)

        const preflightBad = handleCorsPreflight(makeReq('https://www.hirezium.com/api/jobs', {
            method: 'OPTIONS',
            headers: { origin: 'https://evil.example' },
        }))
        assert.strictEqual(preflightBad.status, 403)
    })

    // --- 3. XSS Prevention ---
    await test('sanitizeEmailHtml strips scripts, iframes, svgs, event handlers, and javascript: URLs', () => {
        const dirty = `<p onclick="alert(1)">Hello</p><script>alert(2)</script><iframe src="https://evil.com"></iframe><svg onload="alert(3)"></svg><a href="javascript:alert(4)" target="_blank">Click</a><a href="data:text/html,<script>1</script>">Bad</a><div style="background:url(javascript:alert(5))">Styled</div>`
        const clean = sanitizeEmailHtml(dirty)
        assert.ok(!clean.includes('<script'))
        assert.ok(!clean.includes('<iframe'))
        assert.ok(!clean.includes('<svg'))
        assert.ok(!clean.toLowerCase().includes('onclick'))
        assert.ok(!clean.toLowerCase().includes('onload'))
        assert.ok(!clean.toLowerCase().includes('javascript:'))
        assert.ok(!clean.toLowerCase().includes('data:'))
        assert.ok(clean.includes('<p>Hello</p>'))
        assert.ok(clean.includes('rel="noopener noreferrer"'))
    })
    await test('isSafeCtaUrl rejects javascript:, data:, and vbscript: URLs', () => {
        assert.strictEqual(isSafeCtaUrl('https://www.hirezium.com/jobs'), true)
        assert.strictEqual(isSafeCtaUrl('{{applyUrl}}'), true)
        assert.strictEqual(isSafeCtaUrl('javascript:alert(1)'), false)
        assert.strictEqual(isSafeCtaUrl('data:text/html,hi'), false)
        assert.strictEqual(isSafeCtaUrl('vbscript:msgbox(1)'), false)
    })

    // --- 4. File Upload Validation ---
    await test('Accepts genuine PDF, DOCX, and CSV magic bytes', () => {
        const pdf = Buffer.from('%PDF-1.7\nhello')
        assert.strictEqual(validateUploadedFile(pdf, 'resume.pdf', 'application/pdf', { allowedExtensions: ['pdf'], maxBytes: 1024 * 1024 }).ok, true)
        const docx = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00])
        assert.strictEqual(validateUploadedFile(docx, 'resume.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', { allowedExtensions: ['docx'], maxBytes: 1024 * 1024 }).ok, true)
        const csv = Buffer.from('name,email\nAlice,a@example.com\n')
        assert.strictEqual(validateUploadedFile(csv, 'list.csv', 'text/csv', { allowedExtensions: ['csv'], maxBytes: 1024 * 1024 }).ok, true)
    })
    await test('Rejects executable disguised as .pdf, mismatched MIME, path traversal, disallowed ext, and oversized file', () => {
        const exe = Buffer.from([0x4d, 0x5a, 0x90, 0x00])
        assert.strictEqual(validateUploadedFile(exe, 'resume.pdf', 'application/pdf', { allowedExtensions: ['pdf'], maxBytes: 1024 * 1024 }).ok, false)
        const htmlCsv = Buffer.from('<!DOCTYPE html><script>alert(1)</script>')
        assert.strictEqual(validateUploadedFile(htmlCsv, 'list.csv', 'text/csv', { allowedExtensions: ['csv'], maxBytes: 1024 * 1024 }).ok, false)
        const pdf = Buffer.from('%PDF-1.7\nok')
        assert.strictEqual(validateUploadedFile(pdf, '../../etc/passwd.pdf', 'application/pdf', { allowedExtensions: ['pdf'], maxBytes: 1024 }).ok, false)
        assert.strictEqual(validateUploadedFile(pdf, 'resume.exe', 'application/pdf', { allowedExtensions: ['pdf'], maxBytes: 1024 }).ok, false)
        assert.strictEqual(validateUploadedFile(pdf, 'resume.pdf', 'image/png', { allowedExtensions: ['pdf'], maxBytes: 1024 }).ok, false)
        assert.strictEqual(validateUploadedFile(Buffer.alloc(2048, 0x25), 'big.pdf', 'application/pdf', { allowedExtensions: ['pdf'], maxBytes: 1024 }).ok, false)
        const randName = generateSafeStorageFilename('pdf')
        assert.ok(/^\d+_[a-f0-9]{24}\.pdf$/.test(randName))
    })

    // --- 5. SSRF Prevention ---
    await test('Blocks loopback, private, link-local, metadata, and IPv6 reserved IPs', () => {
        for (const ip of ['127.0.0.1', '10.0.0.1', '172.16.5.4', '192.168.1.10', '169.254.169.254', '0.0.0.0', '::1', 'fe80::1', 'fc00::1', '::ffff:127.0.0.1']) {
            assert.strictEqual(isBlockedIpAddress(ip), true, `Expected ${ip} to be blocked`)
        }
        assert.strictEqual(isBlockedIpAddress('93.184.216.34'), false)
    })
    await test('validateOutboundUrl blocks http://, localhost, metadata, and non-allowlisted hosts', async () => {
        assert.strictEqual((await validateOutboundUrl('http://res.cloudinary.com/a/b', { allowedHosts: ['res.cloudinary.com'] })).ok, false)
        assert.strictEqual((await validateOutboundUrl('https://localhost/admin', { skipDnsLookup: true })).ok, false)
        assert.strictEqual((await validateOutboundUrl('https://169.254.169.254/latest/meta-data', { skipDnsLookup: true })).ok, false)
        assert.strictEqual((await validateOutboundUrl('https://evil.example/file.pdf', { allowedHosts: ['res.cloudinary.com'], skipDnsLookup: true })).ok, false)
        assert.strictEqual((await validateOutboundUrl('https://res.cloudinary.com/demo/raw/upload/a.pdf', { allowedHosts: ['res.cloudinary.com'], skipDnsLookup: true })).ok, true)
    })

    // --- 6. Upstash atomic transaction check ---
    await test('Rate limiter uses atomic Upstash /multi-exec transaction endpoint', () => {
        const src = fs.readFileSync(path.join(process.cwd(), 'lib/rate-limit.ts'), 'utf8')
        assert.ok(src.includes('/multi-exec'), 'Must use /multi-exec for atomic INCR + EXPIRE NX')
        assert.ok(!src.includes('/pipeline'), 'Must not rely on non-transactional /pipeline')
    })

    console.log(`\nALL ${passed}/${passed} STAGE 4 SECURITY TESTS PASSED.`)
}

run().catch((err) => {
    console.error('Stage 4 security tests FAILED:', err)
    process.exit(1)
})
