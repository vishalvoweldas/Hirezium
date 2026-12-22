import assert from 'assert'
import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import { register } from '../instrumentation'
import { validateServerEnvironment } from '../lib/env'
import { verifySmtpConnection } from '../lib/email-config'
import { checkRateLimit, buildRateLimitResponse } from '../lib/rate-limit'
import { isBlockedIpAddress, validateOutboundUrl } from '../lib/ssrf-guard'

function loadDotEnv() {
    const envPath = path.join(process.cwd(), '.env')
    if (!fs.existsSync(envPath)) return
    for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
        const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/)
        if (!m) continue
        const key = m[1]
        if (process.env[key] !== undefined) continue
        const val = m[2].trim().replace(/^['"]|['"]$/g, '')
        process.env[key] = val
    }
}

async function run() {
    console.log('Stage 6.4 Live Staging Validation')
    loadDotEnv()

    let passed = 0
    const pass = (msg: string) => {
        console.log(`  PASS: ${msg}`)
        passed++
    }

    // 1. Live Upstash Redis /multi-exec concurrency, TTL, key isolation & fail-closed
    const nonce = crypto.randomBytes(6).toString('hex')
    const ns = `stage64_${nonce}`
    const rule = { namespace: ns, limit: 3, windowMs: 15_000 }

    const burst = await Promise.all([
        checkRateLimit('burst-user', rule),
        checkRateLimit('burst-user', rule),
        checkRateLimit('burst-user', rule),
        checkRateLimit('burst-user', rule),
        checkRateLimit('burst-user', rule),
    ])
    const redisUsed = burst.every((b) => b.store === 'redis')
    const allowedCount = burst.filter((b) => b.allowed).length
    const blockedCount = burst.filter((b) => !b.allowed).length
    console.log(`  INFO: Upstash burst -> store=${burst[0].store}, allowed=${allowedCount}, blocked=${blockedCount}, retryAfter=${burst[0].retryAfterSeconds}s`)
    assert.strictEqual(redisUsed, true, 'Expected ALL requests to use live Upstash Redis store')
    assert.strictEqual(allowedCount, 3, `Expected exactly 3 allowed in concurrent burst, got ${allowedCount}`)
    assert.strictEqual(blockedCount, 2, `Expected exactly 2 blocked in concurrent burst, got ${blockedCount}`)
    assert.ok(burst[0].retryAfterSeconds > 0 && burst[0].retryAfterSeconds <= 15, 'Expected valid TTL <= 15s')
    pass('Live Upstash Redis /multi-exec enforces atomic limit under 5x concurrent burst with valid TTL')

    const isolated = await checkRateLimit('different-user', rule)
    assert.strictEqual(isolated.store, 'redis')
    assert.strictEqual(isolated.allowed, true)
    assert.strictEqual(isolated.remaining, 2)
    pass('Live Upstash Redis isolates independent identifiers cleanly')

    // Bad credentials fail-closed check in production mode
    const savedEnv = { ...process.env }
    try {
        ;(process.env as any).NODE_ENV = 'production'
        process.env.UPSTASH_REDIS_REST_TOKEN = 'invalid-token-for-fail-closed-test'
        delete process.env.RATE_LIMIT_ALLOW_MEMORY_FALLBACK
        const badCredRes = await checkRateLimit('fail-closed-user', { namespace: `${ns}_bad`, limit: 5, windowMs: 15_000 })
        assert.strictEqual(badCredRes.allowed, false)
        assert.strictEqual(badCredRes.store, 'unavailable')
        assert.strictEqual(buildRateLimitResponse(badCredRes).status, 503)
        pass('Invalid Upstash credentials fail closed (503) in production')
    } finally {
        process.env = savedEnv
    }

    // 2. Live Nodemailer 10.6.11 SMTP handshake (0 emails sent)
    const smtp = await verifySmtpConnection()
    console.log(
        `  INFO: SMTP verify() -> ok=${smtp.ok} host=${smtp.config.host || 'unset'} port=${smtp.config.port} secure=${smtp.config.secure}` +
        (smtp.error ? ` err=${smtp.error.slice(0, 120)}` : '')
    )
    assert.strictEqual(smtp.ok, true, `SMTP verify() failed: ${smtp.error || 'unknown'}`)
    pass('Live Nodemailer 10.6.11 SMTP verify() handshake succeeded (0 emails sent)')

    // 3. Isolated startup env validation (missing critical secrets)
    const saved2 = { ...process.env }
    let loggedErrors = 0
    const origErr = console.error
    console.error = () => { loggedErrors++ }
    try {
        ;(process.env as any).NODE_ENV = 'production'
        ;(process.env as any).NEXT_RUNTIME = 'nodejs'
        delete process.env.JWT_SECRET
        delete process.env.DATABASE_URL
        delete process.env.CRON_SECRET
        await register()
        assert.ok(loggedErrors >= 1)
        const rep = validateServerEnvironment()
        assert.strictEqual(rep.ok, false)
        assert.ok(rep.criticalErrors.some((e) => e.includes('JWT_SECRET')))
        assert.ok(rep.criticalErrors.some((e) => e.includes('DATABASE_URL')))
        assert.ok(rep.criticalErrors.some((e) => e.includes('CRON_SECRET')))
        assert.ok(!JSON.stringify(rep).includes(saved2.EMAIL_PASSWORD || '__never__'))
        pass('Startup env validation catches missing critical secrets with zero value leakage')
    } finally {
        console.error = origErr
        process.env = saved2
    }

    // 4. SSRF guard verification
    for (const ip of ['127.0.0.1', '10.0.0.1', '172.16.0.1', '192.168.0.1', '169.254.169.254', '::1', 'fe80::1', 'fc00::1', '::ffff:127.0.0.1']) {
        assert.strictEqual(isBlockedIpAddress(ip), true, `Expected ${ip} blocked`)
    }
    assert.strictEqual((await validateOutboundUrl('http://res.cloudinary.com/test', { allowedHosts: ['res.cloudinary.com'], skipDnsLookup: true })).ok, false)
    assert.strictEqual((await validateOutboundUrl('https://169.254.169.254/latest/meta-data', { skipDnsLookup: true })).ok, false)
    pass('SSRF guards block loopback, RFC1918, link-local, metadata, IPv6, and HTTP')

    // 5. RATE_LIMIT_ALLOW_MEMORY_FALLBACK default off
    const allowMem = process.env.RATE_LIMIT_ALLOW_MEMORY_FALLBACK?.trim().toLowerCase() === 'true'
    assert.strictEqual(allowMem, false)
    pass('RATE_LIMIT_ALLOW_MEMORY_FALLBACK is disabled by default')

    console.log(`\nALL ${passed}/${passed} STAGE 6.4 LIVE STAGING CHECKS PASSED.`)
    process.exit(0)
}

run().catch((err) => {
    console.error('Stage 6.4 live validation FAILED:', err)
    process.exit(1)
})
