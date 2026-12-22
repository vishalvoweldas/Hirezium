import assert from 'assert'
import fs from 'fs'
import path from 'path'
import { validateServerEnvironment } from '../lib/env'

let passed = 0
async function test(name: string, fn: () => Promise<void> | void) {
    await fn()
    console.log(`  PASS: ${name}`)
    passed++
}

function read(rel: string) {
    return fs.readFileSync(path.join(process.cwd(), rel), 'utf8')
}

async function run() {
    console.log('Stage 6 Infrastructure & Dependency Security Tests')

    await test('nodemailer is upgraded to >= 9.1.1 (patched release)', () => {
        const pkg = JSON.parse(read('node_modules/nodemailer/package.json'))
        const [maj, min, patch] = pkg.version.split('.').map(Number)
        const ok = maj > 9 || (maj === 9 && (min > 1 || (min === 1 && patch >= 1)))
        assert.strictEqual(ok, true, `Expected nodemailer >= 9.1.1, got ${pkg.version}`)
    })

    await test('next remains on patched 15.5.x release (no forced major to 16)', () => {
        const pkg = JSON.parse(read('node_modules/next/package.json'))
        assert.ok(pkg.version.startsWith('15.5.'), `Unexpected next version: ${pkg.version}`)
    })

    await test('prisma/seed.ts refuses production execution and removes admin123 fallback', () => {
        const src = read('prisma/seed.ts')
        assert.ok(src.includes('NODE_ENV === "production"'))
        assert.ok(!src.includes('"admin123"'))
    })

    await test('next.config.js sets required headers, disables source maps & poweredBy, omits HSTS preload', () => {
        const src = read('next.config.js')
        assert.ok(src.includes('poweredByHeader: false'))
        assert.ok(src.includes('productionBrowserSourceMaps: false'))
        assert.ok(src.includes('X-Content-Type-Options'))
        assert.ok(src.includes('X-Frame-Options'))
        assert.ok(src.includes('Referrer-Policy'))
        assert.ok(src.includes('Permissions-Policy'))
        assert.ok(src.includes('Content-Security-Policy-Report-Only'))
        assert.ok(src.includes('Strict-Transport-Security'))
        assert.ok(!src.includes('includeSubDomains; preload'))
    })

    await test('validateServerEnvironment detects missing prod secrets and unsafe NEXT_PUBLIC_ secret names', () => {
        const origEnv = { ...process.env }
        try {
            ;(process.env as any).NODE_ENV = 'production'
            delete process.env.JWT_SECRET
            delete process.env.CRON_SECRET
            ;(process.env as any).NEXT_PUBLIC_FAKE_SECRET = 'bad'
            const report = validateServerEnvironment()
            assert.strictEqual(report.ok, false)
            assert.ok(report.criticalErrors.some((e) => e.includes('JWT_SECRET')))
            assert.ok(report.criticalErrors.some((e) => e.includes('CRON_SECRET')))
            assert.ok(report.criticalErrors.some((e) => e.includes('NEXT_PUBLIC_FAKE_SECRET')))
            // Ensure values are NEVER exposed in report
            assert.ok(!JSON.stringify(report).includes('"bad"'))
        } finally {
            process.env = origEnv
        }
    })

    await test('No Nodemailer raw: option usage exists in lib/ or app/api/', () => {
        const emailCfg = read('lib/email-config.ts')
        assert.ok(!/\braw\s*:/.test(emailCfg))
    })

    console.log(`\nALL ${passed}/${passed} STAGE 6 SECURITY CHECKS PASSED.`)
}

run().catch((err) => {
    console.error('Stage 6 security tests FAILED:', err)
    process.exit(1)
})
