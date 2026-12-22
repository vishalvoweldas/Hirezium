import assert from 'assert'
import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import http from 'http'
import { spawnSync } from 'child_process'
import { NextRequest } from 'next/server'
import { GET as cronGET } from '../app/api/cron/process-email-queue/route'
import { safeOutboundFetch } from '../lib/ssrf-guard'
import { generateToken } from '../lib/auth'
import { UserRole } from '@prisma/client'
import { checkRateLimit, buildRateLimitResponse } from '../lib/rate-limit'

function loadDotEnv() {
    const envPath = path.join(process.cwd(), '.env')
    if (!fs.existsSync(envPath)) return
    for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
        const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/)
        if (!m) continue
        const key = m[1]
        if (process.env[key] !== undefined) continue
        process.env[key] = m[2].trim().replace(/^['"]|['"]$/g, '')
    }
}

function runWorker(instanceLabel: string, namespace: string, limit: number, windowMs: number, count: number) {
    const workerPath = path.join(process.cwd(), 'scripts', `_stage65_rl_worker_${instanceLabel}.ts`)
    const code = `
        import { checkRateLimit } from '../lib/rate-limit';
        (async () => {
            const results = [];
            for (let i = 0; i < ${count}; i++) {
                results.push(await checkRateLimit('shared-client', {
                    namespace: ${JSON.stringify(namespace)},
                    limit: ${limit},
                    windowMs: ${windowMs},
                }));
            }
            console.log(JSON.stringify(results));
        })();
    `
    fs.writeFileSync(workerPath, code, 'utf8')
    try {
        const proc = spawnSync(
            process.platform === 'win32' ? 'npx.cmd' : 'npx',
            ['tsx', workerPath],
            {
                env: { ...process.env, NODE_ENV: 'production' },
                encoding: 'utf8',
                shell: process.platform === 'win32',
            }
        )
        if (proc.status !== 0) {
            throw new Error(`Instance ${instanceLabel} failed: ${proc.stderr || proc.stdout}`)
        }
        const lastLine = (proc.stdout || '').trim().split(/\r?\n/).pop() || '[]'
        return JSON.parse(lastLine) as Array<{ allowed: boolean; remaining: number; store: string; retryAfterSeconds: number }>
    } finally {
        fs.rmSync(workerPath, { force: true })
    }
}

async function run() {
    console.log('Stage 6.5 Final Security Gate Verification')
    loadDotEnv()

    let passed = 0
    const pass = (msg: string) => {
        console.log(`  PASS: ${msg}`)
        passed++
    }

    // 1. Fresh-process env failure checks
    const savedEnv = { ...process.env }
    try {
        ;(process.env as any).NODE_ENV = 'production'
        delete process.env.JWT_SECRET
        assert.throws(() =>
            generateToken({ userId: 'u', email: 'u@x.y', role: UserRole.CANDIDATE, tokenVersion: 0 })
        )
        pass('Missing JWT_SECRET in production throws fail-closed (no insecure default)')

        delete process.env.UPSTASH_REDIS_REST_URL
        delete process.env.UPSTASH_REDIS_REST_TOKEN
        delete process.env.RATE_LIMIT_ALLOW_MEMORY_FALLBACK
        const unavail = await checkRateLimit('u1', { namespace: 'stage65_no_redis', limit: 3, windowMs: 10_000 })
        assert.strictEqual(unavail.store, 'unavailable')
        assert.strictEqual(buildRateLimitResponse(unavail).status, 503)
        pass('Missing Upstash credentials in production return 503 (no memory fallback)')

        delete process.env.CRON_SECRET
        assert.strictEqual((await cronGET(new NextRequest('http://localhost/api/cron/process-email-queue'))).status, 401)
        pass('Missing CRON_SECRET rejects /api/cron/process-email-queue with 401')
    } finally {
        process.env = savedEnv
    }

    // 2. Cross-instance Upstash Redis verification (2 independent OS Node processes)
    const ns = `stage65_xinst_${crypto.randomBytes(6).toString('hex')}`
    const instA1 = runWorker('A1', ns, 4, 30_000, 2)
    const instB1 = runWorker('B1', ns, 4, 30_000, 2)
    const instA2 = runWorker('A2', ns, 4, 30_000, 1)

    assert.ok(instA1.every((r) => r.store === 'redis' && r.allowed))
    assert.strictEqual(instA1[0].remaining, 3)
    assert.strictEqual(instA1[1].remaining, 2)
    assert.ok(instB1.every((r) => r.store === 'redis' && r.allowed))
    assert.strictEqual(instB1[0].remaining, 1, 'Instance B must see Instance A counter state!')
    assert.strictEqual(instB1[1].remaining, 0)
    assert.strictEqual(instA2[0].store, 'redis')
    assert.strictEqual(instA2[0].allowed, false, 'Instance A must be blocked after B consumed remaining quota!')
    assert.ok(instA2[0].retryAfterSeconds > 0 && instA2[0].retryAfterSeconds <= 30)
    pass('Cross-instance Upstash Redis: Instance A & B share atomic counter, remaining, and TTL')

    // 3. Controlled local HTTP SSRF / redirect rejection test
    const localServer = http.createServer((_req, res) => {
        res.writeHead(302, { Location: 'http://127.0.0.1:80/secret' })
        res.end()
    })
    await new Promise<void>((resolve) => localServer.listen(0, '127.0.0.1', resolve))
    try {
        const addr = localServer.address() as { port: number }
        const blocked = await safeOutboundFetch(`http://127.0.0.1:${addr.port}/redirect`, {
            allowedHosts: ['res.cloudinary.com'],
        })
        assert.strictEqual(blocked.ok, false)
        pass('safeOutboundFetch rejects controlled local 127.0.0.1 redirect target')
    } finally {
        localServer.close()
    }

    // 4. Cron auth with live configured CRON_SECRET (no real email sent)
    const cronNoHeader = await cronGET(new NextRequest('http://localhost/api/cron/process-email-queue'))
    assert.strictEqual(cronNoHeader.status, 401)
    const cronBadHeader = await cronGET(
        new NextRequest('http://localhost/api/cron/process-email-queue', {
            headers: { authorization: 'Bearer wrong-cron-secret-value' },
        })
    )
    assert.strictEqual(cronBadHeader.status, 401)
    pass('Cron endpoint rejects missing and invalid CRON_SECRET (401) without touching queue')

    console.log(`\nALL ${passed}/${passed} STAGE 6.5 GATE CHECKS PASSED.`)
    process.exit(0)
}

run().catch((err) => {
    console.error('Stage 6.5 gate verification FAILED:', err)
    process.exit(1)
})
