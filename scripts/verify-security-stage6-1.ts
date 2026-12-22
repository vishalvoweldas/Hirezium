import assert from 'assert'
import fs from 'fs'
import path from 'path'
import {
    signupSchema,
    loginSchema,
    jobSchema,
    recruiterRegisterSchema,
} from '../lib/validation'
import { newPasswordSchema } from '../lib/password-policy'

let passed = 0
function test(name: string, fn: () => void) {
    fn()
    console.log(`  PASS: ${name}`)
    passed++
}

function read(rel: string) {
    return fs.readFileSync(path.join(process.cwd(), rel), 'utf8')
}

console.log('Stage 6.1 Dependency Remediation Tests')

test('zod is upgraded to >= 4.6.6 (patched release)', () => {
    const pkg = JSON.parse(read('node_modules/zod/package.json'))
    const [maj, min, patch] = pkg.version.split('.').map(Number)
    const ok = maj > 4 || (maj === 4 && (min > 6 || (min === 6 && patch >= 6)))
    assert.strictEqual(ok, true, `Expected zod >= 4.6.6, got ${pkg.version}`)
})

test('No API route accesses deprecated Zod error.errors property', () => {
    const offenders: string[] = []
    const walk = (d: string) => {
        for (const e of fs.readdirSync(d, { withFileTypes: true })) {
            const full = path.join(d, e.name)
            if (e.isDirectory()) walk(full)
            else if (e.name.endsWith('.ts')) {
                const txt = fs.readFileSync(full, 'utf8')
                if (/\.error\.errors\b|(?<!\.)\berror\.errors\b/.test(txt)) {
                    offenders.push(full.replace(/\\/g, '/'))
                }
            }
        }
    }
    walk('app/api')
    assert.deepStrictEqual(offenders, [], `Found deprecated error.errors in: ${offenders.join(', ')}`)
})

test('Core Zod 4 schemas validate correctly and populate .issues', () => {
    assert.strictEqual(loginSchema.safeParse({ email: 'a@b.com', password: 'x' }).success, true)
    const badLogin = loginSchema.safeParse({ email: 'not-an-email', password: '' })
    assert.strictEqual(badLogin.success, false)
    assert.ok(Array.isArray(badLogin.error.issues) && badLogin.error.issues.length >= 1)

    assert.strictEqual(
        signupSchema.safeParse({
            email: 'u@example.com',
            password: 'correct horse battery staple',
            firstName: 'Ada',
            lastName: 'Lovelace',
        }).success,
        true
    )
    assert.strictEqual(
        signupSchema.safeParse({
            email: 'u@example.com',
            password: 'short',
            firstName: 'Ada',
            lastName: 'Lovelace',
        }).success,
        false
    )
    assert.strictEqual(newPasswordSchema.safeParse('password123').success, false)
    assert.strictEqual(
        recruiterRegisterSchema.safeParse({
            token: 'tok123',
            email: 'r@co.com',
            password: 'a very safe recruiter passphrase',
            companyName: 'Acme Corp',
        }).success,
        true
    )
    assert.strictEqual(
        jobSchema.safeParse({
            title: 'Engineer',
            description: 'A'.repeat(60),
            location: 'Remote',
            jobType: 'FULL_TIME',
            experience: '2-4 years',
            skills: ['TypeScript'],
        }).success,
        true
    )
})

test('email-health route invokes validateServerEnvironment()', () => {
    const src = read('app/api/admin/email-health/route.ts')
    assert.ok(src.includes('validateServerEnvironment()'))
    assert.ok(src.includes('envHealth'))
})

test('Top-level postcss is patched (>= 8.5.23) and next stays on 15.5.x', () => {
    const topPostcss = JSON.parse(read('node_modules/postcss/package.json'))
    const [maj, min, patch] = topPostcss.version.split('.').map(Number)
    assert.strictEqual(maj > 8 || (maj === 8 && (min > 5 || (min === 5 && patch >= 23))), true, `Unexpected postcss ${topPostcss.version}`)
    const nextPkg = JSON.parse(read('node_modules/next/package.json'))
    assert.ok(nextPkg.version.startsWith('15.5.'))
})

console.log(`\nALL ${passed}/${passed} STAGE 6.1 CHECKS PASSED.`)
