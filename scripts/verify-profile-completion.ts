import assert from 'node:assert/strict'
import { getProfileCompletionChecklist, calculateProfileCompletion } from '../lib/utils'

// Scenario A: Fresher (experience = 0, no employment history)
const fresherProfile = {
    firstName: 'Ananya',
    lastName: 'Rao',
    phone: '+919876543210',
    country: 'India',
    state: 'Telangana',
    city: 'Hyderabad',
    experience: 0,
    educations: [{ qualification: 'Undergraduate', degree: 'B.Sc Nursing', graduationYear: 2025 }],
    resumeUrl: 'https://res.cloudinary.com/demo/raw/upload/resume.pdf',
    skills: ['Patient Care'],
    languages: [{ language: 'English', spokenProficiency: 'FLUENT' }],
    preferredJobTitles: ['Staff Nurse'],
}
const fresherChecklist = getProfileCompletionChecklist(fresherProfile)
assert.equal(fresherChecklist.find((i) => i.key === 'experience')?.completed, true)
assert.equal(calculateProfileCompletion(fresherProfile), 100)

// Scenario B: Experienced (experience = 2, missing employment history)
const expIncomplete = { ...fresherProfile, experience: 2, experiences: [] }
const expIncompleteChecklist = getProfileCompletionChecklist(expIncomplete)
assert.equal(expIncompleteChecklist.find((i) => i.key === 'experience')?.completed, false)
assert.ok(calculateProfileCompletion(expIncomplete) < 100)

// Scenario C: Experienced (experience = 2, complete employment info)
const expComplete = {
    ...fresherProfile,
    experience: 2,
    currentCompany: 'Apollo Hospital',
    currentRole: 'Staff Nurse',
    currentCtc: '4 LPA',
    noticePeriod: '30 days',
    experiences: [{ company: 'Apollo Hospital', jobTitle: 'Staff Nurse', startDate: '2024-01-01' }],
}
assert.equal(calculateProfileCompletion(expComplete), 100)

console.log('ALL PROFILE COMPLETION QA TESTS PASSED!')
