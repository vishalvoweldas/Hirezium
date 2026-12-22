import assert from 'node:assert/strict'
import { analyzeJobDescription } from '../lib/jd-analyzer'
import { computeEmploymentSummary, buildCandidateSearchVector } from '../lib/resume-intelligence'
import { evaluateCandidateHybrid, scoreCandidateForJob } from '../lib/job-matching'
import { compareTerms, findTermEvidenceInText } from '../lib/skill-taxonomy'

let passed = 0
function test(name: string, fn: () => void) {
    fn()
    passed++
    console.log(`  PASS: ${name}`)
}

console.log('Running Unified Job Matching Intelligence Verification Suite...\n')

const staffNurseJob = {
    id: 'job-nurse-1',
    title: 'Staff Nurse',
    description: `
Responsibilities:
- Deliver bedside patient care and vitals monitoring in general ward.
Required Qualifications:
- B.Sc Nursing mandatory.
- Valid State Nursing Council registration required.
Preferred:
- BLS certification is a plus.
- Telugu and English communication.
    `,
    location: 'Hyderabad',
    experience: '0-2 years',
    skills: ['Patient Care'],
    workMode: 'ON_SITE',
    jobType: 'FULL_TIME',
}

test('JD analyzer extracts mandatory vs preferred requirements and licences for Staff Nurse', () => {
    const jd = analyzeJobDescription(staffNurseJob)
    assert.equal(jd.domain, 'Healthcare')
    assert.ok(jd.mandatorySkills.some((s) => s.normalized === 'patient care'))
    assert.ok(jd.requiredEducation.some((q) => q.normalized === 'b.sc nursing'))
    assert.ok(jd.mandatoryCertifications.some((c) => c.normalized === 'nursing registration'))
    assert.ok(jd.preferredCertifications.some((c) => c.normalized === 'bls'))
    assert.equal(jd.experience.fresherEligible, true)
})

test('Staff Nurse JD finds B.Sc Nursing from resume text even when profile skills are empty', () => {
    const res = evaluateCandidateHybrid(staffNurseJob, {
        id: 'cand-nurse-resume',
        source: 'REGISTERED',
        email: 'nurse1@example.com',
        fullName: 'Ananya Rao',
        city: 'Hyderabad',
        location: 'Hyderabad',
        experience: 1,
        skills: [], // incomplete profile skills!
        resumeText: 'Completed B.Sc Nursing from Osmania University. 1 year experience in patient care and vital signs monitoring.',
    })
    assert.ok(res.matchedKeywords.includes('b.sc nursing'))
    assert.ok(res.matchedSkills.includes('Patient Care'))
    assert.ok(res.evidence.some((e) => e.source === 'RESUME' && e.term.toLowerCase().includes('nursing')))
    assert.equal(res.eligibilityStatus, 'POTENTIALLY_ELIGIBLE') // nursing registration requires verification
    assert.ok(res.score >= 70, `Expected >= 70, got ${res.score}`)
})

test('GNM does NOT satisfy mandatory B.Sc Nursing when equivalents are not accepted', () => {
    const res = evaluateCandidateHybrid(staffNurseJob, {
        id: 'cand-gnm',
        source: 'REGISTERED',
        email: 'gnm@example.com',
        fullName: 'Kiran Devi',
        city: 'Hyderabad',
        location: 'Hyderabad',
        experience: 1,
        skills: ['Patient Care'],
        educations: [{ qualification: 'Diploma', degree: 'GNM', institution: 'City Nursing School' }],
    })
    assert.equal(res.eligibilityStatus, 'NOT_ELIGIBLE')
    assert.ok(res.missingMandatory.includes('b.sc nursing'))
})

test('Negated mention ("no nursing experience") is ignored and does not create false positive', () => {
    const neg = findTermEvidenceInText('I have no nursing experience and worked in retail.', 'nursing')
    assert.equal(neg.found, true)
    assert.equal(neg.negated, true)

    const res = evaluateCandidateHybrid(staffNurseJob, {
        id: 'cand-neg',
        source: 'REGISTERED',
        email: 'retail@example.com',
        fullName: 'Ravi Kumar',
        city: 'Hyderabad',
        location: 'Hyderabad',
        experience: 1,
        skills: ['Retail Sales'],
        resumeText: 'Retail store executive. I have no nursing experience and no patient care background.',
    })
    assert.equal(res.matchedSkills.length, 0)
    assert.ok(res.score < 55, `Expected low score < 55, got ${res.score}`)
})

test('Synonym matching works across Software, HR, Finance, and Customer Support', () => {
    assert.equal(compareTerms('React', ['ReactJS']).matchType, 'SYNONYM')
    assert.equal(compareTerms('Recruitment', ['Talent Acquisition']).matchType, 'SYNONYM')
    assert.equal(compareTerms('Accounting', ['General Ledger']).matchType, 'SYNONYM')
    assert.equal(compareTerms('Customer Support', ['Voice Process']).matchType, 'SYNONYM')
})

test('Non-overlapping employment duration prevents double-counting and separates internships', () => {
    const emp = computeEmploymentSummary(
        [
            { jobTitle: 'Software Engineer', startDate: '2022-01-01', endDate: '2023-01-01' },
            { jobTitle: 'Freelance Developer', startDate: '2022-06-01', endDate: '2023-01-01' }, // overlaps
            { jobTitle: 'Software Intern', startDate: '2021-01-01', endDate: '2021-07-01' },
        ],
        null
    )
    assert.equal(emp.classification, 'EXPERIENCED')
    assert.ok(emp.fullTimeYears >= 0.95 && emp.fullTimeYears <= 1.1, `Expected ~1.0 yrs, got ${emp.fullTimeYears}`)
    assert.ok(emp.internshipYears >= 0.45 && emp.internshipYears <= 0.55, `Expected ~0.5 yrs, got ${emp.internshipYears}`)

    const internOnly = computeEmploymentSummary(
        [{ jobTitle: 'HR Intern', startDate: '2024-01-01', endDate: '2024-06-01' }],
        null
    )
    assert.equal(internOnly.isInternshipOnly, true)
    assert.equal(internOnly.classification, 'FRESHER')
})

test('Unknown experience is classified as UNKNOWN / POTENTIALLY_ELIGIBLE, never NOT_ELIGIBLE', () => {
    const job = {
        id: 'job-swe',
        title: 'Software Developer',
        description: 'Build APIs with Node.js and PostgreSQL.',
        location: 'Remote',
        experience: '2-4 years',
        skills: ['Node.js', 'SQL'],
        workMode: 'REMOTE',
    }
    const res = evaluateCandidateHybrid(job, {
        id: 'cand-unknown-exp',
        source: 'EXTERNAL',
        email: 'dev@example.com',
        fullName: 'Dev User',
        city: null,
        location: null,
        experience: null,
        skills: ['NodeJS', 'PostgreSQL'],
    })
    assert.equal(res.experienceClassification, 'UNKNOWN')
    assert.equal(res.locationMatched, true) // remote matches everyone
    assert.equal(res.eligibilityStatus, 'POTENTIALLY_ELIGIBLE')
    assert.ok(res.matchedSkills.includes('Node.js'))
    assert.ok(res.matchedSkills.includes('SQL'))
})

test('JD analyzer flags conflicting experience requirements', () => {
    const jd = analyzeJobDescription({
        title: 'Finance Analyst',
        description: 'Freshers are welcome to apply for this role.',
        experience: '3+ years',
        skills: ['Excel', 'Accounting'],
    })
    assert.ok(jd.conflicts.length >= 1)
})

test('Backward-compatible scoreCandidateForJob works and buildCandidateSearchVector aggregates all sources', () => {
    const vec = buildCandidateSearchVector({
        fullName: 'Meera Nair',
        skills: ['Tally'],
        educations: [{ degree: 'B.Com' }],
        experiences: [{ jobTitle: 'Accountant', company: 'FinCorp' }],
        resumeText: 'GST returns and bank reconciliation expert.',
    })
    assert.ok(vec.includes('Meera Nair'))
    assert.ok(vec.includes('B.Com'))
    assert.ok(vec.includes('GST returns'))

    const compat = scoreCandidateForJob(
        { id: 'j1', title: 'Accountant', location: 'Mumbai', experience: '1-3 years', skills: ['Tally', 'GST'] },
        { id: 'c1', source: 'REGISTERED', email: 'a@b.com', fullName: 'Meera Nair', city: 'Mumbai', location: 'Mumbai', experience: 2, skills: ['Tally Prime', 'GST Filing'] }
    )
    assert.ok(compat.score >= 85, `Expected >= 85, got ${compat.score}`)
})

test('Full real-world nursing resume regression fixture (no false recruitment, full resume evidence)', () => {
    const realisticNurseJD = {
        id: 'job-nurse-real',
        title: 'Staff Nurse',
        description: `
We are hiring a compassionate Staff Nurse for our Bengaluru hospital.
Required Qualifications:
- B.Sc Nursing mandatory.
- Patient Care, Patient Monitoring, Nursing Procedures, Hospital Operations, Healthcare Services.
- Freshers are welcome to apply.
        `,
        location: 'Bengaluru',
        experience: '0-2 years',
        skills: ['BSc Nursing', 'Staff Nurse', 'Hospital Operations', 'Healthcare Services', 'Nursing Procedures', 'Patient Care', 'Patient Monitoring'],
        workMode: 'ON_SITE',
        jobType: 'FULL_TIME',
    }

    const fullResumeText = `
PROFESSIONAL SUMMARY:
Dedicated and compassionate Registered Nurse (B.Sc Nursing) with comprehensive clinical training across medical-surgical, paediatric, psychiatric, obstetric-gynaecological and community health nursing settings.

AREA OF EXPERTISE:
- Patient Assessment & Clinical Monitoring
- Medical-Surgical & Critical Care Nursing
- Emergency Nursing & Life Support
- Paediatric & Neonatal Care
- Obstetric & Gynaecological Nursing
- Psychiatric & Mental Health Nursing
- Community & Public Health Nursing
- Medication Administration & IV Therapy
- Infection Prevention & Control
- Clinical Documentation
- Health Education & Patient Counselling
- Teamwork, Communication & Empathy

CLINICAL EXPERIENCE:
Clinical Intern — Medical-Surgical Nursing
2021–2025
Hospitals: Aster RV Hospital, Sanjay Institute of Trauma, BMRCI, Kidwai Memorial Institute of Oncology.
Responsibilities:
- Bedside nursing care.
- Patient monitoring.
- Wound care.
- Vital signs monitoring.
- Medication and chemotherapy assistance under supervision.
- Emergency response and trauma case management.
Additional clinical rotations:
- Child Health Nursing.
- Obstetrics and Gynaecology.
- Psychiatric Nursing.
- Community Health Nursing.

EDUCATION:
B.Sc Nursing
2021–2025
RV College of Nursing, Bengaluru.
Rajiv Gandhi University of Health Sciences.

CERTIFICATION:
Emergency Nursing and Life Support (ENLS).

LOCATION:
Bengaluru.
    `

    const jd = analyzeJobDescription(realisticNurseJD)
    // Must NEVER extract 'recruitment' from "We are hiring..."
    assert.ok(
        !jd.mandatorySkills.some((s) => s.normalized === 'recruitment'),
        'recruitment must NOT be extracted as a mandatory skill on a Staff Nurse JD'
    )

    const res = evaluateCandidateHybrid(realisticNurseJD, {
        id: 'cand-rn-real',
        source: 'REGISTERED',
        email: 'rn.bengaluru@example.com',
        fullName: 'Nurse Candidate',
        city: 'Bengaluru',
        location: 'Bengaluru',
        experience: 0,
        skills: [], // empty profile skills
        educations: [], // empty CandidateEducation
        resumeText: fullResumeText,
    })

    console.log(
        `    [REAL NURSE CASE] score=${res.score}% | elig=${res.eligibilityStatus} | edu=${res.dimensions.education.score}% | reqSkills=${res.dimensions.requiredSkills.score}% | domain=${res.dimensions.domainRole.score}% | expLabel="${res.experienceLabel}"`
    )
    console.log(`    [EVIDENCE COUNT] ${res.evidence.length} | matched=${res.matchedSkills.join(', ')}`)

    // Education MUST be recognized as 100% from resume even when CandidateEducation is empty
    assert.equal(res.dimensions.education.score, 100)
    assert.ok(res.matchedKeywords.includes('b.sc nursing'))
    assert.ok(res.evidence.some((e) => e.source === 'RESUME' && e.term.toLowerCase().includes('nursing')))
    // Experience MUST classify as fresher with clinical internship label
    assert.ok(res.experienceLabel.toLowerCase().includes('fresher'))
    assert.ok(res.experienceLabel.toLowerCase().includes('clinical internship'))
    // Title synonym: Staff Nurse JD matched via Registered Nurse in resume
    assert.ok(res.dimensions.domainRole.score >= 65)
    // Required skills & overall score should reflect genuine resume evidence
    assert.ok(res.dimensions.requiredSkills.score >= 85, `Expected reqSkills >= 85%, got ${res.dimensions.requiredSkills.score}%`)
    assert.equal(res.eligibilityStatus, 'ELIGIBLE')
    assert.ok(res.score >= 85, `Expected overall score >= 85%, got ${res.score}%`)
})

test('Unindexed uploaded resume is clearly flagged instead of reporting education missing', () => {
    const res = evaluateCandidateHybrid(staffNurseJob, {
        id: 'cand-unindexed',
        source: 'REGISTERED',
        email: 'unindexed@example.com',
        fullName: 'Unindexed Nurse',
        city: 'Hyderabad',
        location: 'Hyderabad',
        experience: 0,
        skills: [],
        resumeUrl: 'https://res.cloudinary.com/demo/raw/upload/resume.pdf',
        resumeText: null,
    })
    assert.ok(res.dimensions.education.reason.toLowerCase().includes('not yet indexed'))
})

console.log(`\nAll ${passed} unified job matching tests PASSED.`)
