import assert from 'assert'
import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'
import { NextRequest } from 'next/server'
import { UserRole } from '@prisma/client'
import { prisma } from '../lib/prisma'
import { generateToken, hashPassword, comparePassword } from '../lib/auth'
import { validatePasswordPolicy } from '../lib/password-policy'
import {
    checkRateLimit,
    buildRateLimitResponse,
    _resetMemoryRateLimitStoreForTests,
} from '../lib/rate-limit'
import { GET as resumeSignGET } from '../app/api/resume/sign/route'
import { GET as resumeViewGET } from '../app/api/resume/view/route'
import { DELETE as deleteAccountDELETE } from '../app/api/auth/delete-account/route'
import { GET as cronGET } from '../app/api/cron/process-email-queue/route'

const TEST_SECRET = 'stage3-test-jwt-secret-at-least-32-bytes-long!'
process.env.JWT_SECRET = TEST_SECRET
// Isolate unit test suite from live staging/production Upstash Redis quotas
delete process.env.UPSTASH_REDIS_REST_URL
delete process.env.UPSTASH_REDIS_REST_TOKEN
delete process.env.RATE_LIMIT_ALLOW_MEMORY_FALLBACK

// Synthetic test fixture IDs & resume publicIds (never touches production DB)
const USERS = {
    admin: { id: 'u_admin', email: 'admin@test.local', role: UserRole.ADMIN, tokenVersion: 2 },
    recruiterA: { id: 'u_rec_a', email: 'reca@test.local', role: UserRole.RECRUITER, tokenVersion: 1 },
    recruiterB: { id: 'u_rec_b', email: 'recb@test.local', role: UserRole.RECRUITER, tokenVersion: 1 },
    candOwn: { id: 'u_cand_1', email: 'c1@test.local', role: UserRole.CANDIDATE, tokenVersion: 3 },
    candOther: { id: 'u_cand_2', email: 'c2@test.local', role: UserRole.CANDIDATE, tokenVersion: 1 },
}

const RESUMES = {
    cand1AppliedToRecA: 'hirezium/resumes/100_cand1_applied.pdf',
    cand2Unapplied: 'hirezium/resumes/200_cand2_unapplied.pdf',
    externalOnly: 'hirezium/resumes/300_external_only.pdf',
}

let lastDeletedUserId: string | null = null
let cand1Hash = ''

// Save original Prisma methods to restore cleanly
const origUserFindUnique = prisma.user.findUnique
const origUserDelete = prisma.user.delete
const origProfileFindFirst = prisma.candidateProfile.findFirst
const origAppFindFirst = prisma.application.findFirst
const origScanFindUnique = prisma.fileScanRecord.findUnique

function matchesResume(target: string, expected: string): boolean {
    return target === expected
}

function installPrismaStubs() {
    ;(prisma.fileScanRecord as any).findUnique = async () => ({
        id: 'fsr_test_clean',
        status: 'CLEAN',
        sha256Checksum: '0'.repeat(64),
    })

    ;(prisma.user as any).findUnique = async ({ where, select }: any) => {
        const u = Object.values(USERS).find((x) => x.id === where?.id)
        if (!u) return null
        if (select?.password) {
            return { id: u.id, password: cand1Hash, tokenVersion: u.tokenVersion }
        }
        return { tokenVersion: u.tokenVersion }
    }

    ;(prisma.user as any).delete = async ({ where }: any) => {
        lastDeletedUserId = where?.id ?? null
        return { id: where?.id }
    }

    ;(prisma.candidateProfile as any).findFirst = async ({ where }: any) => {
        const userId = where?.userId
        const orList: any[] = where?.OR || []
        const asksForCand1 = orList.some(
            (c) =>
                matchesResume(c?.resumePublicId, RESUMES.cand1AppliedToRecA) ||
                matchesResume(c?.resumeUrl?.contains, RESUMES.cand1AppliedToRecA)
        )
        const asksForCand2 = orList.some(
            (c) =>
                matchesResume(c?.resumePublicId, RESUMES.cand2Unapplied) ||
                matchesResume(c?.resumeUrl?.contains, RESUMES.cand2Unapplied)
        )
        if (userId === USERS.candOwn.id && asksForCand1) return { id: 'cp_1' }
        if (userId === USERS.candOther.id && asksForCand2) return { id: 'cp_2' }
        // Even if called without userId, external resumes do not exist in CandidateProfile
        if (!userId && (asksForCand1 || asksForCand2)) return { id: 'cp_any' }
        return null
    }

    ;(prisma.application as any).findFirst = async ({ where }: any) => {
        const recruiterId = where?.job?.recruiterId
        const candidateId = where?.candidateId
        const orList: any[] = where?.OR || []
        const mentionsCand1 = orList.some(
            (c) =>
                matchesResume(c?.resumePublicId, RESUMES.cand1AppliedToRecA) ||
                matchesResume(c?.resumeUrl?.contains, RESUMES.cand1AppliedToRecA)
        )
        // Recruiter A owns the job that Candidate 1 applied to
        if (recruiterId === USERS.recruiterA.id && mentionsCand1) return { id: 'app_1' }
        // Candidate 1 owns their own application
        if (candidateId === USERS.candOwn.id && mentionsCand1) return { id: 'app_1' }
        return null
    }
}

function restorePrismaStubs() {
    ;(prisma.user as any).findUnique = origUserFindUnique
    ;(prisma.user as any).delete = origUserDelete
    ;(prisma.candidateProfile as any).findFirst = origProfileFindFirst
    ;(prisma.application as any).findFirst = origAppFindFirst
    ;(prisma.fileScanRecord as any).findUnique = origScanFindUnique
}

function makeAuthReq(url: string, token?: string, init?: { method?: string; body?: any }): NextRequest {
    const headers: Record<string, string> = {}
    if (token) headers['authorization'] = `Bearer ${token}`
    if (init?.body !== undefined) headers['content-type'] = 'application/json'
    return new NextRequest(url, {
        method: init?.method || 'GET',
        headers,
        body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
    })
}

async function run() {
    console.log('Stage 3 Auth & Authorization Integration Tests')
    cand1Hash = await bcrypt.hash('legacy6', 4)
    installPrismaStubs()

    let passed = 0
    async function test(name: string, fn: () => Promise<void> | void) {
        await fn()
        console.log(`  PASS: ${name}`)
        passed++
    }

    try {
        const adminToken = generateToken({ userId: USERS.admin.id, email: USERS.admin.email, role: USERS.admin.role, tokenVersion: USERS.admin.tokenVersion })
        const recAToken = generateToken({ userId: USERS.recruiterA.id, email: USERS.recruiterA.email, role: USERS.recruiterA.role, tokenVersion: USERS.recruiterA.tokenVersion })
        const recBToken = generateToken({ userId: USERS.recruiterB.id, email: USERS.recruiterB.email, role: USERS.recruiterB.role, tokenVersion: USERS.recruiterB.tokenVersion })
        const cand1Token = generateToken({ userId: USERS.candOwn.id, email: USERS.candOwn.email, role: USERS.candOwn.role, tokenVersion: USERS.candOwn.tokenVersion })
        const staleToken = generateToken({ userId: USERS.candOwn.id, email: USERS.candOwn.email, role: USERS.candOwn.role, tokenVersion: USERS.candOwn.tokenVersion - 1 })
        const legacyTokenNoVersion = jwt.sign(
            { userId: USERS.candOwn.id, email: USERS.candOwn.email, role: USERS.candOwn.role },
            TEST_SECRET,
            { algorithm: 'HS256', expiresIn: '1h' }
        )

        // --- 1. tokenVersion enforcement ---
        await test('generateToken throws if tokenVersion is omitted', () => {
            assert.throws(() =>
                generateToken({ userId: 'x', email: 'x@y.z', role: UserRole.CANDIDATE } as any)
            )
        })
        await test('Unauthenticated /api/resume/view returns 401', async () => {
            const res = await resumeViewGET(makeAuthReq(`http://localhost/api/resume/view?publicId=${encodeURIComponent(RESUMES.cand1AppliedToRecA)}`))
            assert.strictEqual(res.status, 401)
        })
        await test('Legacy token without tokenVersion returns 401', async () => {
            const res = await resumeSignGET(makeAuthReq(`http://localhost/api/resume/sign?publicId=${encodeURIComponent(RESUMES.cand1AppliedToRecA)}`, legacyTokenNoVersion))
            assert.strictEqual(res.status, 401)
        })
        await test('Revoked tokenVersion mismatch returns 401', async () => {
            const res = await resumeSignGET(makeAuthReq(`http://localhost/api/resume/sign?publicId=${encodeURIComponent(RESUMES.cand1AppliedToRecA)}`, staleToken))
            assert.strictEqual(res.status, 401)
        })

        // --- 2. Route-level Resume Access Matrix (/api/resume/sign) ---
        await test('Candidate can access OWN resume', async () => {
            const res = await resumeSignGET(makeAuthReq(`http://localhost/api/resume/sign?publicId=${encodeURIComponent(RESUMES.cand1AppliedToRecA)}`, cand1Token))
            assert.strictEqual(res.status, 200)
        })
        await test('Candidate CANNOT access another candidate resume (403)', async () => {
            const res = await resumeSignGET(makeAuthReq(`http://localhost/api/resume/sign?publicId=${encodeURIComponent(RESUMES.cand2Unapplied)}`, cand1Token))
            assert.strictEqual(res.status, 403)
        })
        await test('Candidate CANNOT access external candidate resume (403)', async () => {
            const res = await resumeSignGET(makeAuthReq(`http://localhost/api/resume/sign?publicId=${encodeURIComponent(RESUMES.externalOnly)}`, cand1Token))
            assert.strictEqual(res.status, 403)
        })
        await test('Recruiter A CAN access applicant resume for own job', async () => {
            const res = await resumeSignGET(makeAuthReq(`http://localhost/api/resume/sign?publicId=${encodeURIComponent(RESUMES.cand1AppliedToRecA)}`, recAToken))
            assert.strictEqual(res.status, 200)
        })
        await test('Recruiter B CANNOT access Recruiter A applicant resume (403)', async () => {
            const res = await resumeSignGET(makeAuthReq(`http://localhost/api/resume/sign?publicId=${encodeURIComponent(RESUMES.cand1AppliedToRecA)}`, recBToken))
            assert.strictEqual(res.status, 403)
        })
        await test('Recruiter A CANNOT access arbitrary unapplied registered candidate resume (403)', async () => {
            const res = await resumeSignGET(makeAuthReq(`http://localhost/api/resume/sign?publicId=${encodeURIComponent(RESUMES.cand2Unapplied)}`, recAToken))
            assert.strictEqual(res.status, 403)
        })
        await test('Recruiter A CANNOT access external candidate resume (403)', async () => {
            const res = await resumeSignGET(makeAuthReq(`http://localhost/api/resume/sign?publicId=${encodeURIComponent(RESUMES.externalOnly)}`, recAToken))
            assert.strictEqual(res.status, 403)
        })
        await test('Admin CAN access external candidate resume', async () => {
            const res = await resumeSignGET(makeAuthReq(`http://localhost/api/resume/sign?publicId=${encodeURIComponent(RESUMES.externalOnly)}`, adminToken))
            assert.strictEqual(res.status, 200)
        })
        await test('Path traversal / arbitrary URL rejected with 400', async () => {
            const res1 = await resumeViewGET(makeAuthReq(`http://localhost/api/resume/view?url=${encodeURIComponent('http://169.254.169.254/latest/meta-data')}`, adminToken))
            assert.strictEqual(res1.status, 400)
            const res2 = await resumeViewGET(makeAuthReq(`http://localhost/api/resume/view?publicId=${encodeURIComponent('hirezium/resumes/../../etc/passwd')}`, adminToken))
            assert.strictEqual(res2.status, 400)
        })

        // --- 3. Password policy (NIST SP 800-63B-4: 15-char min) & bcryptjs truncation guard ---
        await test('Rejects passwords under 15 chars (incl. 14 chars)', () => {
            assert.strictEqual(validatePasswordPolicy('short9').valid, false)
            assert.strictEqual(validatePasswordPolicy('12345678901234').valid, false)
        })
        await test('Accepts simple lowercase passphrase >=15 chars (no forced digits/symbols)', () => {
            assert.strictEqual(validatePasswordPolicy('a quiet morning').valid, true)
            assert.strictEqual(validatePasswordPolicy('correct horse battery staple').valid, true)
        })
        await test('Rejects common / repeated passwords', () => {
            assert.strictEqual(validatePasswordPolicy('password123').valid, false)
            assert.strictEqual(validatePasswordPolicy('aaaaaaaaaaaaaaa').valid, false)
        })
        await test('Rejects passwords exceeding 72 UTF-8 bytes (multi-byte safe)', async () => {
            assert.strictEqual(validatePasswordPolicy('a'.repeat(73)).valid, false)
            assert.strictEqual(validatePasswordPolicy('🔐'.repeat(19)).valid, false) // 76 bytes
            await assert.rejects(() => hashPassword('a'.repeat(73)))
        })
        await test('Legacy 6-char bcrypt hash still verifies via comparePassword', async () => {
            assert.strictEqual(await comparePassword('legacy6', cand1Hash), true)
            assert.strictEqual(await comparePassword('wrongpw', cand1Hash), false)
        })

        // --- 4. Rate limiter ---
        await test('Rate limiter enforces limit and emits 429 headers', async () => {
            _resetMemoryRateLimitStoreForTests()
            const rule = { namespace: 'test:rl', limit: 2, windowMs: 60_000 }
            assert.strictEqual((await checkRateLimit('ip-1', rule)).allowed, true)
            assert.strictEqual((await checkRateLimit('ip-1', rule)).allowed, true)
            const blocked = await checkRateLimit('ip-1', rule)
            assert.strictEqual(blocked.allowed, false)
            const resp = buildRateLimitResponse(blocked)
            assert.strictEqual(resp.status, 429)
            assert.ok(Number(resp.headers.get('retry-after')) > 0)
            assert.strictEqual(resp.headers.get('x-ratelimit-limit'), '2')
            assert.strictEqual(resp.headers.get('x-ratelimit-remaining'), '0')
        })

        // --- 5. Account deletion reauthentication ---
        await test('DELETE /api/auth/delete-account rejects missing password (400)', async () => {
            _resetMemoryRateLimitStoreForTests()
            const res = await deleteAccountDELETE(makeAuthReq('http://localhost/api/auth/delete-account', cand1Token, { method: 'DELETE', body: {} }))
            assert.strictEqual(res.status, 400)
        })
        await test('DELETE /api/auth/delete-account rejects wrong password (403)', async () => {
            const res = await deleteAccountDELETE(makeAuthReq('http://localhost/api/auth/delete-account', cand1Token, { method: 'DELETE', body: { password: 'wrong' } }))
            assert.strictEqual(res.status, 403)
            assert.strictEqual(lastDeletedUserId, null)
        })
        await test('DELETE /api/auth/delete-account deletes ONLY caller even if body specifies another userId', async () => {
            const res = await deleteAccountDELETE(
                makeAuthReq('http://localhost/api/auth/delete-account', cand1Token, {
                    method: 'DELETE',
                    body: { password: 'legacy6', userId: USERS.admin.id },
                })
            )
            assert.strictEqual(res.status, 200)
            assert.strictEqual(lastDeletedUserId, USERS.candOwn.id)
        })

        // --- 6. Constant-time cron secret verification ---
        await test('Cron endpoint rejects missing secret, wrong secret, and unequal length (401)', async () => {
            delete process.env.CRON_SECRET
            assert.strictEqual((await cronGET(makeAuthReq('http://localhost/api/cron/process-email-queue'))).status, 401)
            process.env.CRON_SECRET = 'super-secret-cron-value-123456'
            assert.strictEqual((await cronGET(makeAuthReq('http://localhost/api/cron/process-email-queue', 'short'))).status, 401)
            assert.strictEqual((await cronGET(makeAuthReq('http://localhost/api/cron/process-email-queue', 'super-secret-cron-value-999999'))).status, 401)
        })

        console.log(`\nALL ${passed}/${passed} STAGE 3 AUTH/AUTHZ INTEGRATION TESTS PASSED.`)
    } finally {
        restorePrismaStubs()
    }
}

run().catch((err) => {
    console.error('Stage 3 test suite FAILED:', err)
    process.exit(1)
})
