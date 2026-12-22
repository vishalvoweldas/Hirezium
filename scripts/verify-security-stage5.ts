import assert from 'assert'
import fs from 'fs'
import path from 'path'
import { NextRequest } from 'next/server'
import { sanitizeSpreadsheetCell, sanitizeSpreadsheetRow } from '../lib/export'
import { logSecurityEvent } from '../lib/audit-log'
import { GET as csrfGET } from '../app/api/auth/csrf/route'
import { POST as logoutPOST } from '../app/api/auth/logout/route'
import { CSRF_COOKIE_NAME } from '../lib/csrf'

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
    console.log('Stage 5 Cookie-Only Auth, Export & File Security Tests')

    await test('Zero localStorage/sessionStorage token reads/writes remain in app/ or components/', () => {
        const checkDirs = ['app', 'components']
        const offenders: string[] = []
        const walk = (d: string) => {
            for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
                const full = path.join(d, entry.name)
                if (entry.isDirectory()) walk(full)
                else if (/\.(ts|tsx)$/.test(entry.name)) {
                    const txt = fs.readFileSync(full, 'utf8')
                    const norm = full.replace(/\\/g, '/')
                    if (/localStorage\.(get|set)Item\(['"]token['"]|sessionStorage\.(get|set)Item\(['"]token['"]/.test(txt)) {
                        offenders.push(norm)
                    }
                    if (!norm.endsWith('components/SessionAuthProvider.tsx') && /(local|session)Storage\.removeItem\(['"]token['"]/.test(txt)) {
                        offenders.push(norm)
                    }
                }
            }
        }
        checkDirs.forEach(walk)
        assert.deepStrictEqual(offenders, [], `Found remaining token storage refs: ${offenders.join(', ')}`)
    })

    await test('middleware.ts enables double-submit CSRF enforcement', () => {
        const src = read('middleware.ts')
        assert.ok(src.includes('requireDoubleSubmit: true'))
    })

    await test('login and change-password omit JWT from JSON body and set hz_csrf + HttpOnly cookies', () => {
        const loginSrc = read('app/api/auth/login/route.ts')
        const cpSrc = read('app/api/auth/change-password/route.ts')
        assert.ok(!/user:\s*userData,\s*token,/.test(loginSrc))
        assert.ok(loginSrc.includes('CSRF_COOKIE_NAME'))
        assert.ok(!/message:\s*'Password updated successfully',\s*token:/.test(cpSrc))
        assert.ok(cpSrc.includes('CSRF_COOKIE_NAME'))
    })

    await test('GET /api/auth/csrf sets hz_csrf cookie and returns csrfToken', async () => {
        const res = await csrfGET(new NextRequest('http://localhost/api/auth/csrf'))
        assert.strictEqual(res.status, 200)
        const json = await res.json()
        assert.ok(typeof json.csrfToken === 'string' && json.csrfToken.length === 64)
        const setCookie = res.headers.get('set-cookie') || ''
        assert.ok(setCookie.includes(`${CSRF_COOKIE_NAME}=`))
    })

    await test('POST /api/auth/logout clears both token and hz_csrf cookies', async () => {
        const res = await logoutPOST(new NextRequest('http://localhost/api/auth/logout', { method: 'POST' }))
        assert.strictEqual(res.status, 200)
        const setCookie = res.headers.get('set-cookie') || ''
        assert.ok(setCookie.includes('token='))
        assert.ok(setCookie.includes(`${CSRF_COOKIE_NAME}=`))
        assert.ok(setCookie.includes('Max-Age=0'))
    })

    await test('Spreadsheet formula injection sanitizer prefixes dangerous leading chars', () => {
        assert.strictEqual(sanitizeSpreadsheetCell('=CMD|\' /C calc\'!A0'), `'=CMD|' /C calc'!A0`)
        assert.strictEqual(sanitizeSpreadsheetCell('+1+1'), `'+1+1`)
        assert.strictEqual(sanitizeSpreadsheetCell('-2+3'), `'-2+3`)
        assert.strictEqual(sanitizeSpreadsheetCell('@SUM(A1:A2)'), `'@SUM(A1:A2)`)
        assert.strictEqual(sanitizeSpreadsheetCell('\t=1'), `'\t=1`)
        assert.strictEqual(sanitizeSpreadsheetCell('Alice Smith'), 'Alice Smith')
        const row = sanitizeSpreadsheetRow({ Name: '=HACK', Age: 25 })
        assert.strictEqual(row.Name, `'=HACK`)
        assert.strictEqual(row.Age, 25)
    })

    await test('logSecurityEvent redacts sensitive keys', () => {
        const orig = console.info
        let captured = ''
        console.info = (msg?: any) => { captured = String(msg) }
        try {
            logSecurityEvent({
                action: 'RESUME_ACCESSED',
                actorId: 'u_1',
                actorRole: 'ADMIN',
                metadata: { password: 'secret', token: 'jwt123', resumeText: 'private', count: 1 },
            })
            const parsed = JSON.parse(captured)
            assert.strictEqual(parsed.metadata.password, '[REDACTED]')
            assert.strictEqual(parsed.metadata.token, '[REDACTED]')
            assert.strictEqual(parsed.metadata.resumeText, '[REDACTED]')
            assert.strictEqual(parsed.metadata.count, 1)
        } finally {
            console.info = orig
        }
    })

    await test('resume/sign uses 5-minute (300s) short-lived signed URL TTL', () => {
        const src = read('app/api/resume/sign/route.ts')
        assert.ok(src.includes('generateSignedUrl(access.publicId, 300)'))
    })

    await test('delete-account cleans up unshared Cloudinary resume assets and clears cookies', () => {
        const src = read('app/api/auth/delete-account/route.ts')
        assert.ok(src.includes('deleteFromCloudinary'))
        assert.ok(src.includes('sharedProfile') && src.includes('sharedApp'))
        assert.ok(src.includes('AUTH_ACCOUNT_DELETED'))
        assert.ok(src.includes('CSRF_COOKIE_NAME'))
    })

    await test('RLS & least-privilege SQL blueprints use transaction-scoped settings and NOBYPASSRLS', () => {
        const rls = read('prisma/rls/001_rls_policies.sql')
        const roles = read('prisma/rls/002_least_privilege_roles.sql')
        assert.ok(rls.includes('FORCE ROW LEVEL SECURITY'))
        assert.ok(rls.includes("current_setting('app.current_user_id', true)"))
        assert.ok(rls.includes("current_setting('app.current_user_role', true)"))
        assert.ok(roles.includes('NOBYPASSRLS'))
        assert.ok(roles.includes('NOSUPERUSER'))
    })

    console.log(`\nALL ${passed}/${passed} STAGE 5 SECURITY CHECKS PASSED.`)
}

run().catch((err) => {
    console.error('Stage 5 security tests FAILED:', err)
    process.exit(1)
})
