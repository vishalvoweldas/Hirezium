/**
 * Structured Education Dropdown Options for Hirezium Candidate Profile.
 * Dynamically filters Degree / Course options by Qualification category
 * and generates Graduation Years extending automatically with the current year.
 */

export const QUALIFICATION_CATEGORIES = [
    '10th / SSC',
    '12th / Intermediate',
    'Diploma',
    'Undergraduate',
    'Postgraduate',
    'Doctorate',
    'Professional Qualification',
    'Other',
] as const

export const DEGREES_BY_QUALIFICATION: Record<string, string[]> = {
    '10th / SSC': ['CBSE', 'ICSE', 'SSC / State Board', 'NIOS', 'Other'],
    '12th / Intermediate': [
        'Arts / Humanities',
        'BiPC (Biology, Physics, Chemistry)',
        'CEC (Civics, Economics, Commerce)',
        'Commerce',
        'MEC (Maths, Economics, Commerce)',
        'MPC (Maths, Physics, Chemistry)',
        'Science',
        'Other',
    ],
    Diploma: [
        'ANM (Auxiliary Nurse Midwife)',
        'D.Pharm (Diploma in Pharmacy)',
        'Diploma in Civil Engineering',
        'Diploma in Computer Science',
        'Diploma in Electrical Engineering',
        'Diploma in Electronics',
        'Diploma in Mechanical Engineering',
        'Diploma in Nursing',
        'GNM (General Nursing and Midwifery)',
        'PGDCA',
        'Polytechnic Diploma',
        'Other',
    ],
    Undergraduate: [
        'B.A.',
        'B.Arch',
        'B.Com',
        'B.Ed',
        'B.Pharm',
        'B.Sc',
        'B.Sc Nursing',
        'B.Tech / B.E.',
        'BBA',
        'BCA',
        'BDS',
        'BMS',
        'BSW',
        'LLB',
        'MBBS',
        'Post Basic B.Sc Nursing',
        'Other',
    ],
    Postgraduate: [
        'LLM',
        'M.A.',
        'M.Arch',
        'M.Com',
        'M.Ed',
        'M.Pharm',
        'M.Sc',
        'M.Sc Nursing',
        'M.Tech / M.E.',
        'MBA',
        'MCA',
        'MD / MS',
        'MDS',
        'MSW',
        'PGDM',
        'Other',
    ],
    Doctorate: ['D.Phil', 'Ed.D', 'PhD', 'Other'],
    'Professional Qualification': [
        'CA (Chartered Accountant)',
        'CFA',
        'CMA / ICWA',
        'CS (Company Secretary)',
        'FRM',
        'Registered Nurse (INC / State Nursing Council)',
        'Other',
    ],
    Other: ['Certificate Course', 'Other'],
}

export const ALL_DEGREES_SORTED = Array.from(
    new Set(Object.values(DEGREES_BY_QUALIFICATION).flat())
).sort((a, b) => {
    if (a === 'Other') return 1
    if (b === 'Other') return -1
    return a.localeCompare(b)
})

export function getDegreeOptionsForQualification(qualification: string): string[] {
    if (!qualification) return ALL_DEGREES_SORTED
    const list = DEGREES_BY_QUALIFICATION[qualification]
    return list ? list : ALL_DEGREES_SORTED
}

/**
 * Generates graduation years dynamically (from currentYear + 6 down to 1965).
 * Automatically extends each year without hardcoded upper bounds.
 */
export function getGraduationYearOptions(startYear = 1965): string[] {
    const currentYear = new Date().getFullYear()
    const maxYear = currentYear + 6
    const years: string[] = []
    for (let y = maxYear; y >= startYear; y--) {
        years.push(String(y))
    }
    return years
}
