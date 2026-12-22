import assert from 'node:assert/strict'
import zlib from 'zlib'
import { analyzeJobDescription } from '../lib/jd-analyzer'
import { extractResumeTextWithStatus } from '../lib/resume-intelligence'
import { evaluateCandidateHybrid, type MatchCandidateInput } from '../lib/job-matching'

/**
 * Helper to create a minimal valid uncompressed-or-deflated single-entry ZIP (DOCX) buffer
 * containing `word/document.xml` for verifying our zero-dependency DOCX parser.
 */
function buildMinimalDocxBuffer(text: string): Buffer {
    const xml = `<w:document><w:body><w:p><w:r><w:t>${text}</w:t></w:r></w:p></w:body></w:document>`
    const name = Buffer.from('word/document.xml', 'utf8')
    const raw = Buffer.from(xml, 'utf8')
    const compressed = zlib.deflateRawSync(raw)
    const header = Buffer.alloc(30)
    header.writeUInt32LE(0x04034b50, 0) // local file header sig
    header.writeUInt16LE(20, 4)
    header.writeUInt16LE(0, 6)
    header.writeUInt16LE(8, 8) // deflate
    header.writeUInt32LE(compressed.length, 18)
    header.writeUInt32LE(raw.length, 22)
    header.writeUInt16LE(name.length, 26)
    header.writeUInt16LE(0, 28)
    return Buffer.concat([header, name, compressed])
}

async function run() {
    console.log('=== 1. Resume Format Support Tests ===')
    const txtRes = await extractResumeTextWithStatus(
        Buffer.from('B.Sc Nursing graduate with 1 year patient care experience in Hyderabad.'),
        'text/plain',
        'resume.txt'
    )
    assert.equal(txtRes.status, 'INDEXED')
    assert.ok(txtRes.text.includes('B.Sc Nursing'))
    console.log(`  PASS: TXT -> ${txtRes.status} (${txtRes.charCount} chars)`)

    const docxBuf = buildMinimalDocxBuffer('Full Stack Developer skilled in React, TypeScript, Node.js, and PostgreSQL.')
    const docxRes = await extractResumeTextWithStatus(
        docxBuf,
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'resume.docx'
    )
    assert.equal(docxRes.status, 'INDEXED')
    assert.ok(docxRes.text.includes('React'))
    console.log(`  PASS: DOCX -> ${docxRes.status} (${docxRes.charCount} chars)`)

    const docRes = await extractResumeTextWithStatus(Buffer.from([0xd0, 0xcf, 0x11, 0xe0]), 'application/msword', 'old.doc')
    assert.equal(docRes.status, 'UNSUPPORTED_FORMAT')
    console.log(`  PASS: DOC -> ${docRes.status}`)

    const emptyRes = await extractResumeTextWithStatus(Buffer.alloc(0), 'application/pdf', 'empty.pdf')
    assert.equal(emptyRes.status, 'EMPTY')
    console.log(`  PASS: Empty buffer -> ${emptyRes.status}`)

    console.log('\n=== 2. Multi-Industry JD Analysis Benchmark (8 Industries) ===')
    const jdFixtures = [
        { industry: 'Healthcare', title: 'Staff Nurse', description: 'Required:\nB.Sc Nursing and valid State Nursing Council registration.\nPreferred:\nBLS certification.', experience: '0-2 years', skills: ['Patient Care'], location: 'Hyderabad' },
        { industry: 'Software', title: 'Backend Engineer', description: 'Required:\nNode.js, PostgreSQL, REST API.\nPreferred:\nDocker, Kubernetes.', experience: '2-5 years', skills: ['Node.js', 'SQL'], location: 'Remote' },
        { industry: 'AI/ML', title: 'ML Engineer', description: 'Required:\nPython, Machine Learning.\nPreferred:\nAWS, NLP.', experience: '2+ years', skills: ['Python', 'Machine Learning'], location: 'Bangalore' },
        { industry: 'HR', title: 'HR Executive', description: 'Required:\nEnd-to-end recruitment and payroll compliance.\nPreferred:\nMBA.', experience: '1-3 years', skills: ['Recruitment'], location: 'Pune' },
        { industry: 'Finance', title: 'Accountant', description: 'Required:\nTally, GST filing, B.Com.\nPreferred:\nAdvanced Excel.', experience: '1-4 years', skills: ['Accounting', 'Tally'], location: 'Mumbai' },
        { industry: 'Banking', title: 'Fraud Analyst', description: 'Required:\nKYC, AML, transaction monitoring.\nNight shift role.', experience: '0-2 years', skills: ['KYC'], location: 'Hyderabad' },
        { industry: 'Customer Support', title: 'Support Associate', description: 'Required:\nVoice process, English communication.\nFreshers welcome.', experience: 'Fresher', skills: ['Customer Support'], location: 'Chennai' },
        { industry: 'Sales', title: 'Business Development Executive', description: 'Required:\nB2B sales, CRM.\nPreferred:\nLead generation.', experience: '1-3 years', skills: ['Sales'], location: 'Delhi' },
    ]
    for (const fx of jdFixtures) {
        const parsed = analyzeJobDescription(fx)
        assert.ok(parsed.mandatorySkills.length > 0, `${fx.industry}: expected mandatory skills`)
        assert.ok(parsed.confidenceOverall >= 0.65, `${fx.industry}: expected confidence >= 0.65`)
        console.log(`  PASS: ${fx.industry.padEnd(16)} | domain=${String(parsed.domain).padEnd(23)} | mandatory=${parsed.mandatorySkills.length} pref=${parsed.preferredSkills.length} edu=${parsed.requiredEducation.length} conf=${parsed.confidenceOverall}`)
    }

    console.log('\n=== 3. Controlled Matching Quality Benchmark ===')
    const nurseJob = {
        id: 'bench-nurse',
        title: 'Staff Nurse',
        description: 'Required:\nB.Sc Nursing mandatory. Valid State Nursing Council registration.\nPreferred:\nBLS, Telugu.',
        location: 'Hyderabad',
        experience: '0-2 years',
        skills: ['Patient Care'],
        workMode: 'ON_SITE',
    }
    const labeled: Array<{ c: MatchCandidateInput; expectedRelevant: boolean; expectedEligibility: string; label: string }> = [
        {
            label: 'Strong verified profile+cert match',
            expectedRelevant: true,
            expectedEligibility: 'ELIGIBLE',
            c: { id: '1', source: 'REGISTERED', email: '1@x.com', fullName: 'S1', city: 'Hyderabad', location: 'Hyderabad', experience: 1, skills: ['Patient Care'], educations: [{ degree: 'B.Sc Nursing' }], certifications: [{ name: 'State Nursing Council Registration' }, { name: 'BLS' }], languages: [{ language: 'Telugu' }] },
        },
        {
            label: 'Resume-only B.Sc Nursing (missing reg)',
            expectedRelevant: true,
            expectedEligibility: 'POTENTIALLY_ELIGIBLE',
            c: { id: '2', source: 'REGISTERED', email: '2@x.com', fullName: 'S2', city: 'Hyderabad', location: 'Hyderabad', experience: 1, skills: [], resumeText: 'B.Sc Nursing. 1 year patient care and vitals monitoring.' },
        },
        {
            label: 'Skills in work responsibilities only',
            expectedRelevant: true,
            expectedEligibility: 'POTENTIALLY_ELIGIBLE',
            c: { id: '3', source: 'REGISTERED', email: '3@x.com', fullName: 'S3', city: 'Hyderabad', location: 'Hyderabad', experience: 2, skills: [], educations: [{ degree: 'B.Sc Nursing' }], experiences: [{ jobTitle: 'Ward Nurse', startDate: '2023-01-01', endDate: '2025-01-01', description: 'Bedside patient care and medication administration.' }] },
        },
        {
            label: 'Fresher B.Sc Nursing + internship',
            expectedRelevant: true,
            expectedEligibility: 'POTENTIALLY_ELIGIBLE',
            c: { id: '4', source: 'REGISTERED', email: '4@x.com', fullName: 'S4', city: 'Hyderabad', location: 'Hyderabad', experience: 0, skills: ['Patient Care'], educations: [{ degree: 'B.Sc Nursing' }], experiences: [{ jobTitle: 'Nursing Intern', startDate: '2024-01-01', endDate: '2024-06-01' }] },
        },
        {
            label: 'GNM (non-equivalent to B.Sc Nursing)',
            expectedRelevant: false,
            expectedEligibility: 'NOT_ELIGIBLE',
            c: { id: '5', source: 'REGISTERED', email: '5@x.com', fullName: 'S5', city: 'Hyderabad', location: 'Hyderabad', experience: 2, skills: ['Patient Care'], educations: [{ degree: 'GNM' }] },
        },
        {
            label: 'Negated nursing mention',
            expectedRelevant: false,
            expectedEligibility: 'POTENTIALLY_ELIGIBLE',
            c: { id: '6', source: 'REGISTERED', email: '6@x.com', fullName: 'S6', city: 'Hyderabad', location: 'Hyderabad', experience: 2, skills: ['Sales'], resumeText: 'No nursing experience, worked in retail sales.' },
        },
        {
            label: 'Unrelated software dev',
            expectedRelevant: false,
            expectedEligibility: 'NOT_ELIGIBLE',
            c: { id: '7', source: 'REGISTERED', email: '7@x.com', fullName: 'S7', city: 'Bangalore', location: 'Bangalore', experience: 3, skills: ['React', 'Node.js'], educations: [{ degree: 'B.Tech' }] },
        },
        {
            label: 'Missing experience + missing education',
            expectedRelevant: false,
            expectedEligibility: 'POTENTIALLY_ELIGIBLE',
            c: { id: '8', source: 'EXTERNAL', email: '8@x.com', fullName: 'S8', city: null, location: null, experience: null, skills: [] },
        },
    ]

    const evaluated = labeled.map((item) => ({
        ...item,
        res: evaluateCandidateHybrid(nurseJob, item.c),
    }))
    const ranked = [...evaluated].sort((a, b) => {
        const rank = { ELIGIBLE: 0, POTENTIALLY_ELIGIBLE: 1, NOT_ELIGIBLE: 2 }
        const diff = rank[a.res.eligibilityStatus] - rank[b.res.eligibilityStatus]
        return diff !== 0 ? diff : b.res.score - a.res.score
    })

    const top5 = ranked.slice(0, 5)
    const relevantInTop5 = top5.filter((x) => x.expectedRelevant).length
    const totalRelevant = labeled.filter((x) => x.expectedRelevant).length
    const precisionAt5 = Number((relevantInTop5 / 5).toFixed(2))
    const recallAt5 = Number((relevantInTop5 / totalRelevant).toFixed(2))
    const eligCorrect = evaluated.filter((x) => x.res.eligibilityStatus === x.expectedEligibility).length
    const eligAccuracy = Number((eligCorrect / labeled.length).toFixed(2))

    console.log(`  Precision@5:          ${precisionAt5} (${relevantInTop5}/5)`)
    console.log(`  Recall@5:             ${recallAt5} (${relevantInTop5}/${totalRelevant})`)
    console.log(`  Eligibility Accuracy: ${eligAccuracy} (${eligCorrect}/${labeled.length})`)
    for (const r of ranked) {
        console.log(`    [${r.res.eligibilityStatus.padEnd(20)}] score=${String(r.res.score).padStart(3)}% | rel=${r.expectedRelevant ? 'Y' : 'N'} | ${r.label}`)
    }
    assert.ok(precisionAt5 >= 0.8, `Expected Precision@5 >= 0.8, got ${precisionAt5}`)
    assert.ok(recallAt5 >= 0.9, `Expected Recall@5 >= 0.9, got ${recallAt5}`)
    assert.equal(eligAccuracy, 1, 'Expected 100% eligibility accuracy on controlled fixture')

    console.log('\n=== 4. In-Process Engine Performance Benchmark ===')
    const parsedNurseJD = analyzeJobDescription(nurseJob)
    for (const count of [1000, 10000]) {
        const pool: MatchCandidateInput[] = Array.from({ length: count }, (_, i) => ({
            id: `p-${i}`,
            source: i % 2 === 0 ? 'REGISTERED' : 'EXTERNAL',
            email: `p${i}@example.com`,
            fullName: `Candidate ${i}`,
            city: i % 3 === 0 ? 'Hyderabad' : 'Bangalore',
            location: i % 3 === 0 ? 'Hyderabad' : 'Bangalore',
            experience: i % 5,
            skills: i % 4 === 0 ? ['Patient Care', 'BLS'] : ['Excel', 'Sales'],
            educations: i % 4 === 0 ? [{ degree: 'B.Sc Nursing' }] : [{ degree: 'B.Com' }],
        }))
        const memBefore = process.memoryUsage().heapUsed
        const t0 = performance.now()
        const scored = pool.map((c) => evaluateCandidateHybrid(nurseJob, c, { parsedJD: parsedNurseJD }))
        scored.sort((a, b) => b.score - a.score)
        const elapsedMs = Math.round(performance.now() - t0)
        const memDeltaMb = ((process.memoryUsage().heapUsed - memBefore) / (1024 * 1024)).toFixed(1)
        console.log(`  In-memory eval+sort ${String(count).padStart(6)} candidates: ${elapsedMs} ms | heap delta: ${memDeltaMb} MB`)
    }
    console.log('  Note: Live Postgres/Neon query latency for 100k records requires a dedicated seeded staging DB.')
    console.log('\nALL BENCHMARKS & HARDENING CHECKS PASSED.')
}

run().catch((err) => {
    console.error('Benchmark failed:', err)
    process.exit(1)
})
