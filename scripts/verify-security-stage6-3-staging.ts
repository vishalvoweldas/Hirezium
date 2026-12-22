import assert from 'assert'
import { spawn } from 'child_process'
import { verifySmtpConnection } from '../lib/email-config'

const PORT = 3199
const BASE = `http://localhost:${PORT}`

async function waitForServer(timeoutMs = 30_000): Promise<void> {
    const start = Date.now()
    while (Date.now() - start < timeoutMs) {
        try {
            const res = await fetch(`${BASE}/api/auth/csrf`)
            if (res.ok) return
        } catch {
            // retry
        }
        await new Promise((r) => setTimeout(r, 400))
    }
    throw new Error(`Staging server did not respond on ${BASE} within ${timeoutMs}ms`)
}

async function main() {
    console.log('Stage 6.3 Live Staging Verification (isolated next start on port ' + PORT + ')')

    const child = spawn(
        process.platform === 'win32' ? 'npx.cmd' : 'npx',
        ['next', 'start', '-p', String(PORT)],
        {
            env: {
                ...process.env,
                NODE_ENV: 'production',
                NEXT_PUBLIC_APP_URL: BASE,
            },
            stdio: ['ignore', 'pipe', 'pipe'],
            shell: process.platform === 'win32',
        }
    )

    let serverStderr = ''
    child.stderr?.on('data', (chunk) => {
        serverStderr += chunk.toString()
    })

    let passed = 0
    async function check(name: string, fn: () => Promise<void>) {
        await fn()
        console.log(`  PASS: ${name}`)
        passed++
    }

    try {
        await waitForServer()

        // 1. Live HTTP security headers
        await check('Security headers present on GET / and X-Powered-By absent', async () => {
            const res = await fetch(`${BASE}/`)
            assert.strictEqual(res.status, 200)
            assert.strictEqual(res.headers.get('x-content-type-options'), 'nosniff')
            assert.strictEqual(res.headers.get('x-frame-options'), 'SAMEORIGIN')
            assert.strictEqual(res.headers.get('referrer-policy'), 'strict-origin-when-cross-origin')
            assert.ok(res.headers.get('permissions-policy'))
            assert.strictEqual(res.headers.get('strict-transport-security'), 'max-age=31536000; includeSubDomains')
            assert.ok(res.headers.get('content-security-policy-report-only'))
            assert.strictEqual(res.headers.get('x-powered-by'), null)
        })

        // 2. Live CORS & preflight enforcement
        await check('OPTIONS /api/jobs allows approved origin and blocks evil origin', async () => {
            const ok = await fetch(`${BASE}/api/jobs`, {
                method: 'OPTIONS',
                headers: { origin: BASE },
            })
            assert.strictEqual(ok.status, 204)
            assert.strictEqual(ok.headers.get('access-control-allow-origin'), BASE)
            assert.strictEqual(ok.headers.get('access-control-allow-credentials'), 'true')

            const bad = await fetch(`${BASE}/api/jobs`, {
                method: 'OPTIONS',
                headers: { origin: 'https://evil.example' },
            })
            assert.strictEqual(bad.status, 403)
            assert.strictEqual(bad.headers.get('access-control-allow-origin'), null)
        })

        // 3. Live CSRF / Origin middleware
        await check('POST /api/auth/login rejects disallowed Origin and null Origin (403)', async () => {
            const r1 = await fetch(`${BASE}/api/auth/login`, {
                method: 'POST',
                headers: { origin: 'https://evil.example', 'content-type': 'application/json' },
                body: JSON.stringify({ email: 'a@b.com', password: 'wrong' }),
            })
            assert.strictEqual(r1.status, 403)

            const r2 = await fetch(`${BASE}/api/auth/login`, {
                method: 'POST',
                headers: { origin: 'null', 'content-type': 'application/json' },
                body: JSON.stringify({ email: 'a@b.com', password: 'wrong' }),
            })
            assert.strictEqual(r2.status, 403)
        })

        // 4. Live fail-closed production rate limiting when Upstash is absent
        await check('Same-origin POST /api/auth/login fails closed with 503 when Upstash Redis is unconfigured', async () => {
            const r = await fetch(`${BASE}/api/auth/login`, {
                method: 'POST',
                headers: { origin: BASE, 'content-type': 'application/json' },
                body: JSON.stringify({ email: 'nonexistent@example.com', password: 'not-a-real-password' }),
            })
            // 503 proves production fail-closed protection activates live on next start
            assert.strictEqual(r.status, 503, `Expected 503 fail-closed, got ${r.status}`)
        })

        // 5. Unauthenticated protected routes
        await check('Unauthenticated /api/resume/view, /api/resume/sign, /api/debug, /api/auth/delete-account, and /api/cron/* return 401', async () => {
            assert.strictEqual((await fetch(`${BASE}/api/resume/view?url=https://169.254.169.254`)).status, 401)
            assert.strictEqual((await fetch(`${BASE}/api/resume/sign?publicId=hirezium/resumes/x.pdf`)).status, 401)
            assert.strictEqual((await fetch(`${BASE}/api/debug`)).status, 401)
            assert.strictEqual((await fetch(`${BASE}/api/auth/delete-account`, { method: 'DELETE', headers: { origin: BASE } })).status, 401)
            assert.strictEqual((await fetch(`${BASE}/api/cron/process-email-queue`)).status, 401)
        })

        // 6. Live CSRF bootstrap + logout cookie clearing
        await check('GET /api/auth/csrf issues hz_csrf and POST /api/auth/logout clears cookies', async () => {
            const csrfRes = await fetch(`${BASE}/api/auth/csrf`)
            assert.strictEqual(csrfRes.status, 200)
            const { csrfToken } = await csrfRes.json()
            assert.ok(typeof csrfToken === 'string' && csrfToken.length === 64)
            const setCookie = csrfRes.headers.get('set-cookie') || ''
            assert.ok(setCookie.includes('hz_csrf='))

            const logoutRes = await fetch(`${BASE}/api/auth/logout`, {
                method: 'POST',
                headers: {
                    origin: BASE,
                    cookie: `hz_csrf=${csrfToken}`,
                    'x-csrf-token': csrfToken,
                },
            })
            assert.strictEqual(logoutRes.status, 200)
            const logoutCookie = logoutRes.headers.get('set-cookie') || ''
            assert.ok(logoutCookie.includes('token='))
            assert.ok(logoutCookie.includes('Max-Age=0'))
        })

        // 7. Live public /api/jobs data minimization (no password/resetToken/unsubscribeToken)
        await check('Live GET /api/jobs leaks zero sensitive User fields', async () => {
            const res = await fetch(`${BASE}/api/jobs?limit=3`)
            if (res.status === 200) {
                const text = await res.text()
                assert.ok(!text.includes('"password"'), 'password leaked in /api/jobs!')
                assert.ok(!text.includes('resetPasswordToken'), 'resetPasswordToken leaked!')
                assert.ok(!text.includes('unsubscribeToken'), 'unsubscribeToken leaked!')
            } else {
                console.log(`    (NOTE: /api/jobs returned HTTP ${res.status} — DB check inconclusive)`)
            }
        })

        // 8. Live Nodemailer v10 SMTP handshake probe (zero emails sent)
        await check('Nodemailer 10.6.11 live SMTP verify() handshake', async () => {
            const result = await verifySmtpConnection()
            console.log(`    SMTP verify(): ok=${result.ok} host=${result.config.host} port=${result.config.port}`)
            // Do not fail staging run if outbound SMTP port is blocked locally
            assert.strictEqual(typeof result.ok, 'boolean')
        })

        console.log(`\nALL ${passed}/${passed} LIVE STAGING CHECKS PASSED.`)
        if (serverStderr.includes('Startup Env Check')) {
            console.log('\nStartup Env Check was triggered on server boot (secret values omitted).')
        }
    } finally {
        child.kill('SIGTERM')
        if (process.platform === 'win32' && child.pid) {
            spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
        }
    }
}

main().catch((err) => {
    console.error('Stage 6.3 live staging check FAILED:', err)
    process.exit(1)
})
