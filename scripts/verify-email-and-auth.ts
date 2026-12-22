import assert from 'node:assert/strict'
import { getAppUrl, getSmtpConfigStatus, sanitizeSmtpError } from '../lib/email-config'
import { classifyEmailError } from '../lib/email'
import {
    escapeHtml,
    buildApplicationReceivedTemplate,
    buildApplicationStatusTemplate,
    buildInterviewTemplate,
    buildPasswordResetTemplate,
    buildRecruiterInvitationTemplate,
    buildContactEnquiryAckTemplate,
    buildClientEnquiryConfirmationTemplate,
    buildBulkEmailTemplate,
    buildAdminTestEmailTemplate,
} from '../lib/email-templates'
import { calculateProfileCompletion, getProfileCompletionChecklist } from '../lib/utils'

function run() {
    // 1. HTML Escaping / XSS protection
    assert.equal(escapeHtml('<script>alert("xss")</script>'), '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;')

    // 2. SMTP Error Classification & Sanitization
    assert.deepEqual(classifyEmailError({ code: 'EAUTH', responseCode: 535 }), {
        errorClass: 'AUTH_ERROR',
        retryable: false,
    })
    assert.deepEqual(classifyEmailError({ code: 'ETIMEDOUT' }), {
        errorClass: 'CONNECTION_TIMEOUT',
        retryable: true,
    })
    assert.deepEqual(classifyEmailError({ responseCode: 421 }), {
        errorClass: 'RATE_LIMIT',
        retryable: true,
    })
    assert.deepEqual(classifyEmailError({ responseCode: 550 }), {
        errorClass: 'INVALID_RECIPIENT',
        retryable: false,
    })
    assert.equal(sanitizeSmtpError(new Error('AUTH PLAIN dXNlcjpwYXNz password=secret123')).includes('secret123'), false)

    // 3. App URL & Config
    const appUrl = getAppUrl()
    assert.ok(appUrl.startsWith('http://') || appUrl.startsWith('https://'))
    const smtpStatus = getSmtpConfigStatus()
    assert.ok(typeof smtpStatus.port === 'number')

    // 4. All Email Templates render HTML + plain-text alternatives
    const appRec = buildApplicationReceivedTemplate({
        candidateName: 'Aarav',
        jobTitle: 'Frontend Engineer',
        companyName: 'Acme Corp',
    })
    assert.ok(appRec.html.includes('Frontend Engineer') && appRec.text.includes('Acme Corp'))

    for (const st of ['REVIEWED', 'SHORTLISTED', 'STAGE_2', 'SELECTED', 'REJECTED']) {
        const tpl = buildApplicationStatusTemplate({
            candidateName: 'Aarav',
            jobTitle: 'Frontend Engineer',
            companyName: 'Acme Corp',
            status: st,
            currentStage: 2,
            totalStages: 4,
            notes: 'Great work',
        })
        assert.ok(tpl.subject.length > 0 && tpl.html.includes('Aarav') && tpl.text.includes('Great work'))
    }

    const ivTpl = buildInterviewTemplate({
        action: 'SCHEDULED',
        candidateName: 'Aarav',
        jobTitle: 'Frontend Engineer',
        companyName: 'Acme Corp',
        roundName: 'Technical Round 1',
        interviewDate: '2026-12-25',
        startTime: '10:00',
        endTime: '10:45',
        timeZone: 'Asia/Kolkata',
        mode: 'ONLINE',
        meetingLinkOrLocation: 'https://meet.google.com/abc',
    })
    assert.ok(ivTpl.html.includes('Technical Round 1') && ivTpl.text.includes('10:00'))

    const pwdTpl = buildPasswordResetTemplate('https://www.hirezium.com/auth/reset-password?token=abc')
    assert.ok(pwdTpl.html.includes('30 minutes') && pwdTpl.text.includes('token=abc'))

    const invTpl = buildRecruiterInvitationTemplate({
        invitationLink: 'https://www.hirezium.com/auth/recruiter-register?token=xyz',
        companyName: 'Acme Corp',
    })
    assert.ok(invTpl.html.includes('Acme Corp') && invTpl.text.includes('token=xyz'))

    const contactAck = buildContactEnquiryAckTemplate({
        name: 'Priya',
        referenceId: 'HZC-2026-123456',
        category: 'Support',
        supportEmail: 'support@hirezium.com',
    })
    assert.ok(contactAck.subject.includes('HZC-2026-123456'))

    const clientAck = buildClientEnquiryConfirmationTemplate({
        contactPerson: 'Vikram',
        referenceId: 'HZ-2026-654321',
        companyName: 'Acme Corp',
        roleCount: 2,
        supportEmail: 'support@hirezium.com',
    })
    assert.ok(clientAck.html.includes('HZ-2026-654321'))

    const bulkTpl = buildBulkEmailTemplate({
        subject: 'New Openings',
        bodyText: 'Hello candidate',
        unsubscribeUrl: 'https://www.hirezium.com/api/email/unsubscribe?token=t1',
    })
    assert.ok(bulkTpl.html.includes('Unsubscribe') && bulkTpl.text.includes('unsubscribe?token=t1'))

    const adminTestTpl = buildAdminTestEmailTemplate({
        appUrl: 'https://www.hirezium.com',
        timestamp: '2026-12-21T12:00:00Z',
    })

    // 4b. Audit ALL email templates for shared table-based logo + wordmark header with absolute HTTPS URL
    const allTemplates = [appRec, ivTpl, pwdTpl, invTpl, contactAck, clientAck, bulkTpl, adminTestTpl]
    for (const tpl of allTemplates) {
        assert.ok(
            /src="https:\/\/[^"]+\/icon-transparent\.png"/.test(tpl.html),
            `${tpl.templateId} must use an absolute HTTPS logo URL`
        )
        assert.ok(
            !/src="[^"]*localhost[^"]*"/.test(tpl.html),
            `${tpl.templateId} logo image must not use localhost URLs`
        )
        assert.ok(
            tpl.html.includes('width="34" height="34" alt="Hirezium Logo"'),
            `${tpl.templateId} must include explicit logo dimensions and alt text`
        )
        assert.ok(
            tpl.html.includes('role="presentation"') && tpl.html.includes('#B9F12F'),
            `${tpl.templateId} must use table-based header with lime-green border`
        )
    }

    // 5. Profile Completion & Fresher 0-year recognition
    const fresherProfile = {
        firstName: 'Aarav',
        lastName: 'Sharma',
        phone: '9876543210',
        resumeUrl: 'https://res.cloudinary.com/demo/resume.pdf',
        city: 'Hyderabad',
        state: 'Telangana',
        country: 'India',
        experience: 0,
        skills: ['React'],
        languages: [{ language: 'English', spokenProficiency: 'PROFESSIONAL' }],
        educations: [{ qualification: 'B.Tech', degree: 'CSE', institution: 'JNTU', graduationYear: 2025 }],
        preferredJobTitles: ['Frontend Developer'],
    }
    const checklist = getProfileCompletionChecklist(fresherProfile)
    assert.equal(checklist.every((i) => i.completed), true)
    assert.equal(calculateProfileCompletion(fresherProfile), 100)

    console.log('ALL UNIT VERIFICATIONS PASSED!')
}

run()
