import assert from 'node:assert/strict'
import {
    normalizeExperienceToMonths,
    matchesExperienceBucket,
    pickMetadataField,
} from '../lib/experience-normalizer'

let passed = 0
function test(name: string, fn: () => void) {
    fn()
    passed++
    console.log(`  PASS: ${name}`)
}

console.log('Running External Experience Normalization & Bucket Tests...\n')

test('Normalizes all reported real-world experience strings accurately', () => {
    assert.equal(normalizeExperienceToMonths('24Months').months, 24)
    assert.equal(normalizeExperienceToMonths('14months').months, 14)
    assert.equal(normalizeExperienceToMonths('16 months').months, 16)
    assert.equal(normalizeExperienceToMonths('3.8Years').months, 46)
    assert.equal(normalizeExperienceToMonths('1yr').months, 12)
    assert.equal(normalizeExperienceToMonths('2 years').months, 24)
    assert.equal(normalizeExperienceToMonths('1 year 6 months').months, 18)
    assert.equal(normalizeExperienceToMonths('Fresher').months, 0)
    assert.equal(normalizeExperienceToMonths('Fresher').classification, 'FRESHER')
    assert.equal(normalizeExperienceToMonths('Exp').months, null)
    assert.equal(normalizeExperienceToMonths('Exp').classification, 'UNKNOWN')
    assert.equal(normalizeExperienceToMonths(null).months, null)
    assert.equal(normalizeExperienceToMonths('').months, null)
    assert.equal(normalizeExperienceToMonths('N/A').months, null)
})

test('Inclusive experience bucket boundaries work and exclude unknown', () => {
    assert.equal(matchesExperienceBucket(0, 'FRESHER'), true)
    assert.equal(matchesExperienceBucket(14, '1_2Y'), true)
    assert.equal(matchesExperienceBucket(16, '1_2Y'), true)
    assert.equal(matchesExperienceBucket(24, '1_2Y'), true)
    assert.equal(matchesExperienceBucket(24, '2_3Y'), true)
    assert.equal(matchesExperienceBucket(6, '6_12M'), true)
    assert.equal(matchesExperienceBucket(46, '3_5Y'), true)
    assert.equal(matchesExperienceBucket(60, '5Y_PLUS'), true)
    assert.equal(matchesExperienceBucket(null, '1_2Y'), false)
    assert.equal(matchesExperienceBucket(null, 'FRESHER'), false)
    assert.equal(matchesExperienceBucket(null, 'ALL'), true)
})

test('pickMetadataField extracts columns from real Excel header names', () => {
    const meta = {
        'Phone Number': '9876543210',
        'Highest Qualification / Education': 'B.Com',
        'Last Organization': 'Genpact',
        'Notice Period': 'Immediate',
        'Year of Experience': '24Months',
    }
    assert.equal(pickMetadataField(meta, [/\bphone\b/]), '9876543210')
    assert.equal(pickMetadataField(meta, [/\bhighest\s+qual/]), 'B.Com')
    assert.equal(pickMetadataField(meta, [/\blast\s+org/]), 'Genpact')
    assert.equal(pickMetadataField(meta, [/\bnotice\s*period\b/]), 'Immediate')
    assert.equal(pickMetadataField(meta, [/\byears?\s+of\s+exp/]), '24Months')
})

console.log(`\nAll ${passed} external experience & normalization tests PASSED.`)
