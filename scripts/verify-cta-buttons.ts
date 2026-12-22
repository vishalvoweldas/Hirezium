import assert from 'node:assert/strict'
import {
    isSafeCtaUrl,
    formatCtaDirective,
    parseCtaDirective,
    renderBulkMessageHtml,
} from '../lib/email-format'

assert.equal(isSafeCtaUrl('https://www.hirezium.com/jobs'), true)
assert.equal(isSafeCtaUrl('http://www.hirezium.com/jobs'), true)
assert.equal(isSafeCtaUrl('{{applyUrl}}'), true)
assert.equal(isSafeCtaUrl('javascript:alert(1)'), false)
assert.equal(isSafeCtaUrl('data:text/html,<h1>x</h1>'), false)
assert.equal(isSafeCtaUrl('vbscript:msgbox(1)'), false)
assert.equal(isSafeCtaUrl('file:///etc/passwd'), false)

const d1 = formatCtaDirective({
    id: 'apply_now_1',
    text: 'Apply Now',
    url: 'https://www.hirezium.com/jobs/123',
    style: 'primary',
    align: 'center',
    size: 'lg',
})
const p1 = parseCtaDirective(d1)
assert.deepEqual(p1, {
    id: 'apply_now_1',
    text: 'Apply Now',
    url: 'https://www.hirezium.com/jobs/123',
    style: 'primary',
    align: 'center',
    size: 'lg',
})

const dBad = formatCtaDirective({
    text: 'Bad',
    url: 'javascript:alert(1)',
    style: 'primary',
    align: 'left',
    size: 'sm',
})
const d2 = formatCtaDirective({
    text: 'View Profile',
    url: 'https://www.hirezium.com/candidate/profile',
    style: 'outline',
    align: 'left',
    size: 'sm',
})

const html = renderBulkMessageHtml(`Hi {{name}},\n\n${d1}\n\n${dBad}\n\n${d2}`)
assert.ok(html.includes('<table role="presentation"'))
assert.ok(html.includes('#B9F12F'))
assert.ok(html.includes('Apply Now'))
assert.ok(html.includes('View Profile'))
assert.ok(!html.includes('javascript:'))
assert.ok(!html.includes('[[CTA:'))

const trackedHtml = renderBulkMessageHtml(`Hi\n\n${d1}\n\n${d2}`, {
    wrapCtaUrl: (url, meta) => `https://www.hirezium.com/api/email/track/click?cta=${encodeURIComponent(meta.ctaId)}&u=${encodeURIComponent(url)}`,
})
assert.ok(trackedHtml.includes('cta=apply_now_1'))
assert.ok(trackedHtml.includes('cta=cta_2'))

console.log('ALL CTA BUTTON TESTS PASSED!')
