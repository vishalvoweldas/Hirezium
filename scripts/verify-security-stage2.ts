import assert from 'assert'
import fs from 'fs'
import path from 'path'
import { isValidResumePublicId } from '../lib/resume-access'
import { generateToken, verifyToken } from '../lib/auth'
import { UserRole } from '@prisma/client'

function read(rel: string): string {
    return fs.readFileSync(path.join(process.cwd(), rel), 'utf8')
}

let passed = 0
function test(name: string, fn: () => void) {
    fn()
    console.log(`  PASS: ${name}`)
    passed++
}

console.log('Stage 2 P0 Security Regression Tests')

// 1. Resume publicId validation
test('Accepts valid hirezium/resumes publicId', () => {
    assert.strictEqual(isValidResumePublicId('hirezium/resumes/123_john_doe.pdf'), true)
})
test('Accepts legacy hireflow/resumes publicId', () => {
    assert.strictEqual(isValidResumePublicId('hireflow/resumes/456_jane.docx'), true)
})
test('Rejects path traversal in publicId', () => {
    assert.strictEqual(isValidResumePublicId('hirezium/resumes/../../secret.env'), false)
    assert.strictEqual(isValidResumePublicId('hirezium/resumes\\..\\secret'), false)
})
test('Rejects non-resume folders and arbitrary URLs', () => {
    assert.strictEqual(isValidResumePublicId('other/folder/file.pdf'), false)
    assert.strictEqual(isValidResumePublicId('https://evil.example/ssrf'), false)
    assert.strictEqual(isValidResumePublicId(''), false)
})

// 2. JWT algorithm pinning & tamper rejection
test('JWT signs and verifies with HS256', () => {
    const token = generateToken({
        userId: 'u_test_1',
        email: 'test@example.com',
        role: UserRole.CANDIDATE,
        tokenVersion: 1,
    })
    const payload = verifyToken(token)
    assert.ok(payload)
    assert.strictEqual(payload!.userId, 'u_test_1')
    assert.strictEqual(payload!.role, UserRole.CANDIDATE)
})
test('JWT rejects alg:none forged token', () => {
    const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url')
    const body = Buffer.from(JSON.stringify({ userId: 'admin', email: 'a@b.c', role: 'ADMIN' })).toString('base64url')
    assert.strictEqual(verifyToken(`${header}.${body}.`), null)
})
test('JWT rejects tampered payload', () => {
    const token = generateToken({
        userId: 'u_test_1',
        email: 'test@example.com',
        role: UserRole.CANDIDATE,
        tokenVersion: 1,
    })
    const parts = token.split('.')
    const forgedBody = Buffer.from(JSON.stringify({ userId: 'u_test_1', email: 'test@example.com', role: 'ADMIN' })).toString('base64url')
    assert.strictEqual(verifyToken(`${parts[0]}.${forgedBody}.${parts[2]}`), null)
})

// 3. Static enforcement checks on patched P0 routes
test('resume/view enforces auth, no wildcard CORS, no arbitrary http SSRF', () => {
    const src = read('app/api/resume/view/route.ts')
    assert.ok(src.includes('requireAuth('), 'Must wrap handler in requireAuth')
    assert.ok(src.includes('canUserAccessResume'), 'Must check ownership/role')
    assert.ok(!src.includes('Access-Control-Allow-Origin'), 'Must not set wildcard CORS')
    assert.ok(!src.includes("startsWith('http')"), 'Must not fetch arbitrary http URLs')
    assert.ok(src.includes('X-Content-Type-Options'), 'Must set nosniff header')
})
test('resume/sign enforces auth and ownership', () => {
    const src = read('app/api/resume/sign/route.ts')
    assert.ok(src.includes('requireAuth('), 'Must wrap handler in requireAuth')
    assert.ok(src.includes('canUserAccessResume'), 'Must check ownership/role')
})
test('debug route disabled in production and admin-gated', () => {
    const src = read('app/api/debug/route.ts')
    assert.ok(src.includes("NODE_ENV === 'production'"), 'Must check NODE_ENV')
    assert.ok(src.includes('requireRole([UserRole.ADMIN])'), 'Must require ADMIN role')
    assert.ok(!src.includes('error.message'), 'Must not leak error.message')
})
test('lib/auth.ts has no prod hardcoded fallback secret and pins HS256', () => {
    const src = read('lib/auth.ts')
    assert.ok(!src.includes('your-secret-key-change-in-production'), 'Must remove old hardcoded fallback')
    assert.ok(src.includes("algorithms: ['HS256']"), 'Must pin HS256 on verify')
})
test('jobs and saved-jobs routes do not include raw recruiter user object', () => {
    for (const file of ['app/api/jobs/route.ts', 'app/api/jobs/[id]/route.ts', 'app/api/saved-jobs/route.ts']) {
        const src = read(file)
        assert.ok(!/recruiter:\s*\{\s*include:\s*\{\s*recruiterProfile:\s*true/.test(src), `${file} still has raw recruiter include`)
    }
})

console.log(`\nALL ${passed}/${passed} STAGE 2 SECURITY CHECKS PASSED.`)
