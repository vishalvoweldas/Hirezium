import assert from 'node:assert/strict'
import { evaluateEligibilityState } from '../lib/recipient-eligibility'
import { signTrackingToken, verifyTrackingToken, sanitizeInternalPath, createRecipientKey } from '../lib/tracking-token'

function run() {
    // P0: Recipient Eligibility Enforcement
    assert.deepEqual(
        evaluateEligibilityState({
            email: 'invalid-email',
        }).eligible,
        false
    )

    // Registered user opted out -> BLOCKED for marketing, ALLOWED for transactional
    assert.equal(
        evaluateEligibilityState({
            email: 'u@example.com',
            user: { id: 'u1', marketingOptOut: true, unsubscribeToken: 'tok1' },
            isTransactional: false,
        }).reason,
        'USER_OPTED_OUT'
    )
    assert.equal(
        evaluateEligibilityState({
            email: 'u@example.com',
            user: { id: 'u1', marketingOptOut: true, unsubscribeToken: 'tok1' },
            isTransactional: true,
        }).eligible,
        true
    )

    // External candidate unsubscribed -> BLOCKED
    assert.equal(
        evaluateEligibilityState({
            email: 'ext@example.com',
            external: { id: 'e1', contactPermission: true, unsubscribed: true, unsubscribeToken: 'tok2' },
            isTransactional: false,
        }).reason,
        'EXTERNAL_UNSUBSCRIBED'
    )

    // External candidate WITHOUT contactPermission -> BLOCKED (never assume consent)
    assert.equal(
        evaluateEligibilityState({
            email: 'ext2@example.com',
            external: { id: 'e2', contactPermission: false, unsubscribed: false, unsubscribeToken: 'tok3' },
            isTransactional: false,
        }).reason,
        'NO_CONTACT_PERMISSION'
    )

    // External candidate WITH contactPermission && NOT unsubscribed -> ELIGIBLE
    assert.equal(
        evaluateEligibilityState({
            email: 'ext3@example.com',
            external: { id: 'e3', contactPermission: true, unsubscribed: false, unsubscribeToken: 'tok4' },
            isTransactional: false,
        }).eligible,
        true
    )

    // Cross-record suppression: registered user active, but linked external record unsubscribed -> BLOCKED
    assert.equal(
        evaluateEligibilityState({
            email: 'both@example.com',
            user: { id: 'u2', marketingOptOut: false },
            external: { id: 'e4', contactPermission: true, unsubscribed: true },
            isTransactional: false,
        }).reason,
        'EXTERNAL_UNSUBSCRIBED'
    )

    // P1: HMAC Tracking Token Signing & Tamper Resistance
    const tok = signTrackingToken({
        c: 'camp_123',
        j: 'job_456',
        r: createRecipientKey('Aarav@Example.com'),
        t: 'APPLY',
        u: '/jobs/job_456',
    })
    const verified = verifyTrackingToken(tok)
    assert.ok(verified)
    assert.equal(verified!.c, 'camp_123')
    assert.equal(verified!.j, 'job_456')
    assert.equal(verified!.t, 'APPLY')

    // Tampered token rejected
    assert.equal(verifyTrackingToken(`${tok}x`), null)
    assert.equal(verifyTrackingToken('not.a.valid.token'), null)

    // Open-redirect protection
    assert.equal(sanitizeInternalPath('/jobs/abc'), '/jobs/abc')
    assert.equal(sanitizeInternalPath('https://evil.example.com'), '/jobs')
    assert.equal(sanitizeInternalPath('//evil.example.com'), '/jobs')

    // Recipient key does not expose raw email
    const key = createRecipientKey('secret.person@example.com')
    assert.equal(key.length, 16)
    assert.ok(!key.includes('secret'))

    console.log('ALL INTELLIGENCE PHASE UNIT TESTS PASSED!')
}

run()
