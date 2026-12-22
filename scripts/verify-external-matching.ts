import assert from 'node:assert/strict'
import { scoreCandidateForJob, parseJobExperienceRange } from '../lib/job-matching'

function run() {
    // 1. Experience range parsing
    assert.deepEqual(parseJobExperienceRange('0-2 years'), { min: 0, max: 2 })
    assert.deepEqual(parseJobExperienceRange('Fresher'), { min: 0, max: 1 })
    assert.deepEqual(parseJobExperienceRange('3+ years'), { min: 3, max: null })
    assert.deepEqual(parseJobExperienceRange('Not specified'), { min: null, max: null })

    const job = {
        id: 'job-1',
        title: 'Frontend Engineer',
        location: 'Hyderabad',
        experience: '1-3 years',
        skills: ['React', 'TypeScript', 'CSS'],
        workMode: 'HYBRID',
    }

    // 2. Registered perfect match
    const regMatch = scoreCandidateForJob(job, {
        id: 'u1',
        source: 'REGISTERED',
        email: 'reg@example.com',
        fullName: 'Aarav Sharma',
        city: 'Hyderabad',
        location: 'Hyderabad, Telangana',
        experience: 2,
        skills: ['react', 'typescript', 'css'],
    })
    assert.equal(regMatch.source, 'REGISTERED')
    assert.ok(regMatch.score >= 85, `Expected excellent match >= 85, got ${regMatch.score}`)
    assert.equal(regMatch.locationMatched, true)
    assert.equal(regMatch.experienceMatched, true)

    // 3. External partial match with null experience (must NOT be classified as fresher)
    const extMatch = scoreCandidateForJob(job, {
        id: 'e1',
        source: 'EXTERNAL',
        email: 'ext@example.com',
        fullName: 'Priya Nair',
        city: 'Bangalore',
        location: 'Bangalore',
        experience: null,
        skills: ['React'],
        externalStatus: 'UNREGISTERED',
        contactPermission: true,
        unsubscribed: false,
    })
    assert.equal(extMatch.source, 'EXTERNAL')
    assert.equal(extMatch.externalStatus, 'UNREGISTERED')
    assert.equal(extMatch.experienceLabel, 'Not Specified')
    assert.equal(extMatch.experienceMatched, false)
    assert.equal(extMatch.locationMatched, false)
    assert.equal(extMatch.matchedSkills.length, 1)
    assert.ok(extMatch.score < regMatch.score, `Expected partial match < ${regMatch.score}, got ${extMatch.score}`)
    assert.equal(extMatch.eligibilityStatus, 'POTENTIALLY_ELIGIBLE')

    // 4. Remote job matches any city
    const remoteMatch = scoreCandidateForJob(
        { ...job, workMode: 'REMOTE', location: 'Remote' },
        {
            id: 'e2',
            source: 'EXTERNAL',
            email: 'rem@example.com',
            fullName: 'Rohan',
            city: 'Chennai',
            location: 'Chennai',
            experience: 0,
            skills: [],
        }
    )
    assert.equal(remoteMatch.locationMatched, true)
    assert.equal(remoteMatch.experienceLabel, 'Fresher (0 yrs)')

    console.log('ALL UNIFIED JOB MATCHING TESTS PASSED!')
}

run()
