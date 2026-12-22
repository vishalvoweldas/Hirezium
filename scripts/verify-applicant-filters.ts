import assert from 'node:assert/strict'
import {
    buildExperienceFilter,
    buildCandidateTypeFilter,
    buildUniqueLocations,
    extractCandidateCityLabel,
} from '../lib/applicant-filters'

function run() {
    // 1. Experience range boundaries (non-overlapping, never classifies null as 0)
    assert.deepEqual(buildExperienceFilter('0'), { equals: 0 })
    assert.deepEqual(buildExperienceFilter('0-1'), { gt: 0, lte: 1 })
    assert.deepEqual(buildExperienceFilter('1-2'), { gt: 1, lte: 2 })
    assert.deepEqual(buildExperienceFilter('2-3'), { gt: 2, lte: 3 })
    assert.deepEqual(buildExperienceFilter('3-5'), { gt: 3, lte: 5 })
    assert.deepEqual(buildExperienceFilter('5+'), { gt: 5 })
    assert.deepEqual(buildExperienceFilter('UNSPECIFIED'), { equals: null })
    assert.equal(buildExperienceFilter('ALL'), null)
    assert.equal(buildExperienceFilter(''), null)

    // 2. Candidate Type filter
    assert.deepEqual(buildCandidateTypeFilter('FRESHER'), { equals: 0 })
    assert.deepEqual(buildCandidateTypeFilter('EXPERIENCED'), { gt: 0 })
    assert.equal(buildCandidateTypeFilter('ALL'), null)

    // 3. Unique location extraction & case-insensitive deduplication
    const { locations, hasUnspecified } = buildUniqueLocations([
        { city: 'Hyderabad', location: 'Hyderabad, Telangana, India' },
        { city: null, location: 'hyderabad, India' },
        { city: 'Bangalore', location: null },
        { city: null, location: 'Chennai, Tamil Nadu' },
        { city: '', location: '' },
        null,
    ])
    assert.deepEqual(locations, ['Bangalore', 'Chennai', 'Hyderabad'])
    assert.equal(hasUnspecified, true)

    assert.equal(extractCandidateCityLabel({ city: 'Pune', location: 'Mumbai' }), 'Pune')
    assert.equal(extractCandidateCityLabel({ city: null, location: 'Kochi, Kerala, India' }), 'Kochi')
    assert.equal(extractCandidateCityLabel(null), null)

    console.log('ALL APPLICANT FILTER UNIT TESTS PASSED!')
}

run()
