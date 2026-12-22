import assert from 'assert'
import crypto from 'crypto'
import { NextRequest } from 'next/server'
import { UserRole } from '@prisma/client'
import {
    encryptMfaSecret,
    decryptMfaSecret,
    generateTotpSecret,
    computeTotp,
    verifyTotp,
    buildOtpauthUri,
    generateRecoveryCodes,
    hashRecoveryCode,
    MFA_CHALLENGE_COOKIE,
    TOTP_PERIOD_SECONDS,
} from '../lib/mfa'
import { requireAuth } from '../lib/middleware'
import { prisma } from '../lib/prisma'
import { POST as mfaVerifyPOST } from '../app/api/auth/mfa/verify/route'
import { POST as mfaDisablePOST } from '../app/api/auth/mfa/disable/route'
import { hashPassword, generateToken } from '../lib/auth'

process.env.JWT_SECRET = 'stage72-mfa-test-jwt-secret-min-32-bytes!'
process.env.MFA_ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex')
process.env.MFA_ENFORCE_ADMIN = 'true'

let passed = 0
async function test(name: string, fn: () => Promise<void> | void) {
    await fn()
    console.log(`  PASS: ${name}`)
    passed++
}

async function run() {
    console.log('Stage 7.2 Admin MFA Security Tests')

    await test('AES-256-GCM encrypts/decrypts TOTP secret and rejects tampering', () => {
        const secret = generateTotpSecret()
        const enc = encryptMfaSecret(secret)
        assert.ok(enc.startsWith('v1:'))
        assert.ok(!enc.includes(secret))
        assert.strictEqual(decryptMfaSecret(enc), secret)
        const parts = enc.split(':')
        const lastByte = parseInt(parts[3].slice(-2), 16)
        const flipped = (lastByte ^ 0xff).toString(16).padStart(2, '0')
        const tampered = `${parts[0]}:${parts[1]}:${parts[2]}:${parts[3].slice(0, -2)}${flipped}`
        assert.throws(() => decryptMfaSecret(tampered))
    })

    await test('Refuses missing or wrong-length MFA_ENCRYPTION_KEY (no JWT_SECRET fallback)', () => {
        const orig = process.env.MFA_ENCRYPTION_KEY
        try {
            delete process.env.MFA_ENCRYPTION_KEY
            assert.throws(() => encryptMfaSecret('JBSWY3DPEHPK3PXP'))
            process.env.MFA_ENCRYPTION_KEY = 'too-short'
            assert.throws(() => encryptMfaSecret('JBSWY3DPEHPK3PXP'))
        } finally {
            process.env.MFA_ENCRYPTION_KEY = orig
        }
    })

    await test('RFC 6238 TOTP verifies valid code and strictly prevents replay of same step', () => {
        const secret = generateTotpSecret()
        const nowMs = 1_700_000_000_000
        const step = Math.floor(nowMs / 1000 / TOTP_PERIOD_SECONDS)
        const code = computeTotp(secret, step)
        const first = verifyTotp(secret, code, null, nowMs)
        assert.strictEqual(first.valid, true)
        assert.strictEqual(first.matchedStep, step)

        // Same step MUST be rejected (replay attack)
        const replay = verifyTotp(secret, code, step, nowMs)
        assert.strictEqual(replay.valid, false)

        // Wrong code rejected
        assert.strictEqual(verifyTotp(secret, code === '000000' ? '111111' : '000000', null, nowMs).valid, false)
    })

    await test('buildOtpauthUri includes Hirezium issuer and SHA1/6-digit params', () => {
        const uri = buildOtpauthUri({ secret: 'JBSWY3DPEHPK3PXP', accountEmail: 'admin@hirezium.com' })
        assert.ok(uri.startsWith('otpauth://totp/'))
        assert.ok(uri.includes('issuer=Hirezium'))
        assert.ok(uri.includes('digits=6'))
    })

    await test('generateRecoveryCodes produces 10 unique codes with deterministic normalized hashes', () => {
        const codes = generateRecoveryCodes(10)
        assert.strictEqual(codes.length, 10)
        assert.strictEqual(new Set(codes).size, 10)
        assert.strictEqual(hashRecoveryCode(codes[0]), hashRecoveryCode(codes[0].toLowerCase().replace('-', '')))
    })

    await test('Challenge-only cookie cannot access requireAuth-protected endpoints (401)', async () => {
        const protectedRoute = requireAuth(async () => new Response('secret') as any)
        const req = new NextRequest('http://localhost/api/admin/candidates', {
            headers: { cookie: `${MFA_CHALLENGE_COOKIE}=fake-challenge-token` },
        })
        const res = await protectedRoute(req)
        assert.strictEqual(res.status, 401)
    })

    await test('POST /api/auth/mfa/verify rejects missing challenge cookie (401)', async () => {
        const req = new NextRequest('http://localhost/api/auth/mfa/verify', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ code: '123456' }),
        })
        assert.strictEqual((await mfaVerifyPOST(req)).status, 401)
    })

    await test('POST /api/auth/mfa/disable blocks disabling when MFA_ENFORCE_ADMIN=true (403)', async () => {
        const origFind = prisma.user.findUnique
        ;(prisma.user as any).findUnique = async () => ({ tokenVersion: 1 })
        try {
            const token = generateToken({ userId: 'u_admin', email: 'a@b.c', role: UserRole.ADMIN, tokenVersion: 1 })
            const req = new NextRequest('http://localhost/api/auth/mfa/disable', {
                method: 'POST',
                headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
                body: JSON.stringify({ password: await hashPassword('a very secure passphrase'), code: '123456' }),
            })
            assert.strictEqual((await mfaDisablePOST(req)).status, 403)
        } finally {
            ;(prisma.user as any).findUnique = origFind
        }
    })

    console.log(`\nALL ${passed}/${passed} STAGE 7.2 MFA CHECKS PASSED.`)
}

run().catch((err) => {
    console.error('Stage 7.2 MFA tests FAILED:', err)
    process.exit(1)
})
