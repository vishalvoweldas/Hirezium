import assert from 'node:assert/strict'
import {
    signTrackingToken,
    verifyTrackingToken,
    sanitizeInternalPath,
    createRecipientKey,
} from '../lib/tracking-token'

let passed = 0

function test(name: string, fn: () => void) {
    fn()
    passed++
    console.log(`  PASS: ${name}`)
}

console.log('Running Campaign Attribution Verification Tests...\n')

const originalNodeEnv = process.env.NODE_ENV
const originalTrackingSecret = process.env.TRACKING_SECRET
const originalJwtSecret = process.env.JWT_SECRET

try {
    process.env.TRACKING_SECRET = 'unit-test-tracking-secret-32-chars-min!!'
    delete process.env.JWT_SECRET

    const rk = createRecipientKey('  Candidate.One@Example.COM ')

    test('createRecipientKey is opaque, normalized, and deterministic', () => {
        const rk2 = createRecipientKey('candidate.one@example.com')
        assert.equal(rk, rk2)
        assert.equal(rk.length, 16)
        assert.match(rk, /^[a-f0-9]{16}$/)
        assert.ok(!rk.includes('candidate'))
    })

    test('Valid signed ATTR token verifies with expectedPurposes', () => {
        const token = signTrackingToken({
            c: 'camp_123',
            j: 'job_456',
            r: rk,
            t: 'ATTR',
            s: 'email_campaign',
        })
        const verified = verifyTrackingToken(token, { expectedPurposes: ['ATTR'] })
        assert.ok(verified)
        assert.equal(verified.c, 'camp_123')
        assert.equal(verified.j, 'job_456')
        assert.equal(verified.r, rk)
        assert.equal(verified.t, 'ATTR')
        assert.equal(verified.s, 'email_campaign')
        assert.equal(typeof verified.iat, 'number')
        assert.equal(typeof verified.exp, 'number')
        assert.ok((verified.exp as number) > (verified.iat as number))
    })

    test('Invalid signature is rejected', () => {
        const token = signTrackingToken({ c: 'camp_123', r: rk, t: 'ATTR' })
        const [encoded, sig] = token.split('.')
        const flipped = sig[0] === 'a' ? 'b' : 'a'
        const badToken = `${encoded}.${flipped}${sig.slice(1)}`
        assert.equal(verifyTrackingToken(badToken, { expectedPurposes: ['ATTR'] }), null)
    })

    test('Tampered campaignId payload is rejected', () => {
        const token = signTrackingToken({ c: 'camp_123', r: rk, t: 'ATTR' })
        const [, sig] = token.split('.')
        const forgedEncoded = Buffer.from(
            JSON.stringify({ c: 'camp_HACKED', r: rk, t: 'ATTR', iat: 1000, exp: 9999999999 }),
            'utf8'
        ).toString('base64url')
        assert.equal(verifyTrackingToken(`${forgedEncoded}.${sig}`, { expectedPurposes: ['ATTR'] }), null)
    })

    test('Expired token is rejected', () => {
        const past = Math.floor(Date.now() / 1000) - 60
        const token = signTrackingToken({
            c: 'camp_123',
            r: rk,
            t: 'ATTR',
            iat: past - 60,
            exp: past,
        })
        assert.equal(verifyTrackingToken(token, { expectedPurposes: ['ATTR'] }), null)
    })

    test('Wrong token purpose is rejected (prevents purpose confusion)', () => {
        const openToken = signTrackingToken({ c: 'camp_123', r: rk, t: 'OPEN' })
        const applyToken = signTrackingToken({ c: 'camp_123', j: 'job_1', r: rk, t: 'APPLY' })
        const attrToken = signTrackingToken({ c: 'camp_123', j: 'job_1', r: rk, t: 'ATTR' })

        assert.equal(verifyTrackingToken(openToken, { expectedPurposes: ['ATTR'] }), null)
        assert.equal(verifyTrackingToken(applyToken, { expectedPurposes: ['ATTR'] }), null)
        assert.equal(verifyTrackingToken(attrToken, { expectedPurposes: ['OPEN'] }), null)
        assert.equal(verifyTrackingToken(openToken, { expectedPurposes: ['APPLY', 'LINK'] }), null)
        assert.ok(verifyTrackingToken(applyToken, { expectedPurposes: ['APPLY', 'LINK'] }))
        assert.ok(verifyTrackingToken(openToken, { expectedPurposes: ['OPEN'] }))
    })

    test('Malformed tokens are rejected', () => {
        assert.equal(verifyTrackingToken(''), null)
        assert.equal(verifyTrackingToken('onlyonepart'), null)
        assert.equal(verifyTrackingToken('a.b.c'), null)
        assert.equal(verifyTrackingToken('notbase64.sig'), null)
    })

    test('Missing secret in production throws on sign and rejects on verify', () => {
        const validToken = signTrackingToken({ c: 'camp_123', r: rk, t: 'ATTR' })
        delete process.env.TRACKING_SECRET
        delete process.env.JWT_SECRET
        Object.assign(process.env, { NODE_ENV: 'production' })

        assert.throws(() => signTrackingToken({ c: 'camp_123', r: rk, t: 'ATTR' }))
        assert.equal(verifyTrackingToken(validToken, { expectedPurposes: ['ATTR'] }), null)

        // restore
        Object.assign(process.env, { NODE_ENV: originalNodeEnv })
        process.env.TRACKING_SECRET = 'unit-test-tracking-secret-32-chars-min!!'
    })

    test('sanitizeInternalPath blocks open redirects and preserves valid relative paths', () => {
        assert.equal(sanitizeInternalPath('https://evil.example/phish'), '/jobs')
        assert.equal(sanitizeInternalPath('http://evil.example/phish'), '/jobs')
        assert.equal(sanitizeInternalPath('//evil.example/phish'), '/jobs')
        assert.equal(sanitizeInternalPath('javascript:alert(1)'), '/jobs')
        assert.equal(sanitizeInternalPath('jobs/123'), '/jobs')
        assert.equal(sanitizeInternalPath('/jobs/abc-123?utm_source=email'), '/jobs/abc-123?utm_source=email')
        assert.equal(sanitizeInternalPath(null, '/fallback'), '/fallback')
    })

    test('Campaign analytics separates total vs unique events and handles empty campaigns', () => {
        const events = [
            { campaignId: 'c1', eventType: 'OPEN', recipientKey: 'r1' },
            { campaignId: 'c1', eventType: 'OPEN', recipientKey: 'r1' },
            { campaignId: 'c1', eventType: 'OPEN', recipientKey: 'r2' },
            { campaignId: 'c1', eventType: 'CLICK', recipientKey: 'r1' },
            { campaignId: 'c1', eventType: 'CLICK', recipientKey: 'r1' },
            { campaignId: 'c1', eventType: 'APPLY_CLICK', recipientKey: 'r1' },
            { campaignId: 'c1', eventType: 'APPLY_CLICK', recipientKey: 'r1' },
            { campaignId: 'c2', eventType: 'OPEN', recipientKey: 'r9' },
        ]

        const aggregate = (campaignId: string, sentCount: number, attributedApplications: number) => {
            const scoped = events.filter((e) => e.campaignId === campaignId)
            const opens = scoped.filter((e) => e.eventType === 'OPEN')
            const clicks = scoped.filter((e) => e.eventType === 'CLICK')
            const applyClicks = scoped.filter((e) => e.eventType === 'APPLY_CLICK')
            return {
                totalOpens: opens.length,
                uniqueOpens: new Set(opens.map((e) => e.recipientKey)).size,
                totalClicks: clicks.length,
                uniqueClicks: new Set(clicks.map((e) => e.recipientKey)).size,
                applyClicks: applyClicks.length,
                uniqueApplyClicks: new Set(applyClicks.map((e) => e.recipientKey)).size,
                attributedApplications,
                conversionRate:
                    sentCount > 0 ? Number(((attributedApplications / sentCount) * 100).toFixed(2)) : 0,
            }
        }

        const c1 = aggregate('c1', 4, 1)
        assert.equal(c1.totalOpens, 3)
        assert.equal(c1.uniqueOpens, 2)
        assert.equal(c1.totalClicks, 2)
        assert.equal(c1.uniqueClicks, 1)
        assert.equal(c1.applyClicks, 2)
        assert.equal(c1.uniqueApplyClicks, 1)
        assert.equal(c1.conversionRate, 25)

        const c2 = aggregate('c2', 10, 0)
        assert.equal(c2.totalOpens, 1)
        assert.equal(c2.uniqueOpens, 1)
        assert.equal(c2.conversionRate, 0)

        const empty = aggregate('c_empty', 0, 0)
        assert.equal(empty.totalOpens, 0)
        assert.equal(empty.uniqueOpens, 0)
        assert.equal(empty.conversionRate, 0)
    })

    console.log(`\nAll ${passed} campaign attribution verification tests PASSED.`)
} finally {
    Object.assign(process.env, { NODE_ENV: originalNodeEnv })
    if (originalTrackingSecret !== undefined) process.env.TRACKING_SECRET = originalTrackingSecret
    else delete process.env.TRACKING_SECRET
    if (originalJwtSecret !== undefined) process.env.JWT_SECRET = originalJwtSecret
    else delete process.env.JWT_SECRET
}
