/**
 * Canonical Skills, Roles & Qualification Taxonomy for Hirezium
 *
 * Design rules:
 * 1. Exact terms, acronyms, synonyms, and related job titles are grouped by canonical concept.
 * 2. Distinct formal qualifications (e.g. B.Sc Nursing vs GNM vs ANM) are NEVER treated as
 *    automatically interchangeable unless a JD explicitly accepts equivalents.
 * 3. Domain evidence (e.g. "patient care") is related evidence, NOT proof of a formal licence or degree.
 */

export type TaxonomyCategory =
    | 'SKILL'
    | 'QUALIFICATION'
    | 'CERTIFICATION'
    | 'ROLE'
    | 'LANGUAGE'
    | 'DOMAIN'

export interface TaxonomyEntry {
    canonical: string
    category: TaxonomyCategory
    domain: string
    aliases: string[]
    acronyms?: string[]
    relatedConcepts?: string[] // Related but NOT equivalent
    /** True when this entry represents a formal degree/licence that must be matched distinctly */
    strictQualification?: boolean
}

export const TAXONOMY_ENTRIES: TaxonomyEntry[] = [
    // ==================== HEALTHCARE / NURSING ====================
    {
        canonical: 'nursing',
        category: 'DOMAIN',
        domain: 'Healthcare',
        aliases: ['nursing', 'clinical nursing', 'nursing care', 'nursing professional', 'nursing practice'],
        relatedConcepts: ['staff nurse', 'registered nurse', 'patient care', 'ward nurse', 'icu nursing'],
    },
    {
        canonical: 'staff nurse',
        category: 'ROLE',
        domain: 'Healthcare',
        aliases: ['staff nurse', 'registered nurse', 'rn', 'clinical nurse', 'ward nurse', 'bedside nurse', 'nursing officer', 'icu nurse'],
        acronyms: ['rn'],
        relatedConcepts: ['nursing', 'patient care', 'clinical care'],
    },
    {
        canonical: 'b.sc nursing',
        category: 'QUALIFICATION',
        domain: 'Healthcare',
        aliases: [
            'b.sc nursing',
            'bsc nursing',
            'b.sc. nursing',
            'b.sc (nursing)',
            'b.sc.(nursing)',
            'b.sc. (nursing)',
            'bsc (nursing)',
            'bachelor of science in nursing',
            "bachelor's degree in nursing",
            'bachelors degree in nursing',
            'bachelor of nursing',
            'post basic b.sc nursing',
            'pb bsc nursing',
        ],
        relatedConcepts: ['nursing', 'gnm', 'm.sc nursing'],
        strictQualification: true,
    },
    {
        canonical: 'gnm',
        category: 'QUALIFICATION',
        domain: 'Healthcare',
        aliases: ['gnm', 'general nursing and midwifery', 'general nursing & midwifery', 'diploma in nursing'],
        acronyms: ['gnm'],
        relatedConcepts: ['nursing', 'b.sc nursing', 'anm'],
        strictQualification: true,
    },
    {
        canonical: 'anm',
        category: 'QUALIFICATION',
        domain: 'Healthcare',
        aliases: ['anm', 'auxiliary nurse midwife', 'auxiliary nursing and midwifery'],
        acronyms: ['anm'],
        relatedConcepts: ['nursing', 'gnm'],
        strictQualification: true,
    },
    {
        canonical: 'm.sc nursing',
        category: 'QUALIFICATION',
        domain: 'Healthcare',
        aliases: ['m.sc nursing', 'msc nursing', 'master of science in nursing'],
        relatedConcepts: ['b.sc nursing', 'nursing'],
        strictQualification: true,
    },
    {
        canonical: 'nursing registration',
        category: 'CERTIFICATION',
        domain: 'Healthcare',
        aliases: [
            'nursing registration',
            'state nursing council registration',
            'inc registration',
            'indian nursing council',
            'registered nurse licence',
            'registered nurse license',
            'valid nursing license',
            'snc registration',
            'apnc',
            'tsnc',
            'knc',
            'tnc',
        ],
        strictQualification: true,
    },
    {
        canonical: 'patient care',
        category: 'SKILL',
        domain: 'Healthcare',
        aliases: ['patient care', 'bedside care', 'bedside nursing care', 'clinical care', 'vital signs', 'vitals monitoring', 'vital signs monitoring', 'patient monitoring', 'wound care'],
        relatedConcepts: ['nursing', 'staff nurse', 'icu', 'nursing procedures'],
    },
    {
        canonical: 'patient monitoring',
        category: 'SKILL',
        domain: 'Healthcare',
        aliases: ['patient monitoring', 'clinical monitoring', 'vital signs monitoring', 'vitals monitoring', 'patient assessment', 'intake/output', 'intake and output'],
        relatedConcepts: ['patient care', 'nursing'],
    },
    {
        canonical: 'medical-surgical nursing',
        category: 'SKILL',
        domain: 'Healthcare',
        aliases: ['medical-surgical nursing', 'medical surgical nursing', 'medical-surgical', 'med-surg', 'critical care nursing', 'critical care'],
        relatedConcepts: ['nursing', 'patient care'],
    },
    {
        canonical: 'emergency nursing',
        category: 'SKILL',
        domain: 'Healthcare',
        aliases: ['emergency nursing', 'emergency response', 'trauma case management', 'emergency care', 'trauma care'],
        relatedConcepts: ['enls', 'bls', 'acls', 'critical care nursing'],
    },
    {
        canonical: 'paediatric nursing',
        category: 'SKILL',
        domain: 'Healthcare',
        aliases: ['paediatric nursing', 'pediatric nursing', 'paediatric care', 'pediatric care', 'neonatal care', 'child health nursing'],
        relatedConcepts: ['nursing', 'patient care'],
    },
    {
        canonical: 'obstetric nursing',
        category: 'SKILL',
        domain: 'Healthcare',
        aliases: ['obstetric nursing', 'gynaecological nursing', 'gynecological nursing', 'obstetrics and gynaecology', 'obstetric-gynaecological', 'obg nursing', 'maternal care'],
        relatedConcepts: ['nursing', 'patient care'],
    },
    {
        canonical: 'psychiatric nursing',
        category: 'SKILL',
        domain: 'Healthcare',
        aliases: ['psychiatric nursing', 'mental health nursing', 'psychiatry nursing'],
        relatedConcepts: ['nursing', 'patient care'],
    },
    {
        canonical: 'community health nursing',
        category: 'SKILL',
        domain: 'Healthcare',
        aliases: ['community health nursing', 'public health nursing', 'community nursing'],
        relatedConcepts: ['nursing', 'health education'],
    },
    {
        canonical: 'medication administration',
        category: 'SKILL',
        domain: 'Healthcare',
        aliases: ['medication administration', 'medication assistance', 'chemotherapy assistance', 'drug administration', 'medication management'],
        relatedConcepts: ['iv therapy', 'nursing procedures', 'patient care'],
    },
    {
        canonical: 'iv therapy',
        category: 'SKILL',
        domain: 'Healthcare',
        aliases: ['iv therapy', 'intravenous therapy', 'iv cannulation', 'iv infusion', 'infusion therapy'],
        relatedConcepts: ['medication administration', 'nursing procedures'],
    },
    {
        canonical: 'infection control',
        category: 'SKILL',
        domain: 'Healthcare',
        aliases: ['infection control', 'infection prevention & control', 'infection prevention and control', 'infection prevention', 'ipc'],
        relatedConcepts: ['nursing', 'hospital operations'],
    },
    {
        canonical: 'clinical documentation',
        category: 'SKILL',
        domain: 'Healthcare',
        aliases: ['clinical documentation', 'nursing documentation', 'patient charting', 'electronic health record', 'ehr documentation'],
        relatedConcepts: ['patient monitoring', 'nursing'],
    },
    {
        canonical: 'wound care',
        category: 'SKILL',
        domain: 'Healthcare',
        aliases: ['wound care', 'wound dressing', 'wound management', 'dressing'],
        relatedConcepts: ['nursing procedures', 'patient care'],
    },
    {
        canonical: 'patient counselling',
        category: 'SKILL',
        domain: 'Healthcare',
        aliases: ['patient counselling', 'patient counseling', 'health education', 'family counselling'],
        relatedConcepts: ['communication', 'patient care'],
    },
    {
        canonical: 'nursing procedures',
        category: 'SKILL',
        domain: 'Healthcare',
        aliases: ['nursing procedures', 'clinical procedures', 'bedside nursing care', 'bedside procedures', 'wound care', 'medication administration', 'vital signs monitoring', 'iv cannulation'],
        relatedConcepts: ['patient care', 'patient monitoring', 'medication administration'],
    },
    {
        canonical: 'hospital operations',
        category: 'SKILL',
        domain: 'Healthcare',
        aliases: ['hospital operations', 'hospital ward operations', 'ward operations', 'ward management', 'clinical rotations', 'hospital care'],
        relatedConcepts: ['healthcare services', 'nursing'],
    },
    {
        canonical: 'healthcare services',
        category: 'SKILL',
        domain: 'Healthcare',
        aliases: ['healthcare services', 'clinical services', 'healthcare delivery', 'patient care', 'bedside nursing care', 'nursing care'],
        relatedConcepts: ['nursing', 'hospital operations'],
    },
    {
        canonical: 'enls',
        category: 'CERTIFICATION',
        domain: 'Healthcare',
        aliases: ['enls', 'emergency nursing and life support', 'emergency nursing & life support'],
        acronyms: ['enls'],
        relatedConcepts: ['bls', 'acls', 'emergency nursing'],
        strictQualification: true,
    },
    {
        canonical: 'bls',
        category: 'CERTIFICATION',
        domain: 'Healthcare',
        aliases: ['bls', 'basic life support'],
        acronyms: ['bls'],
        relatedConcepts: ['acls'],
        strictQualification: true,
    },
    {
        canonical: 'acls',
        category: 'CERTIFICATION',
        domain: 'Healthcare',
        aliases: ['acls', 'advanced cardiac life support'],
        acronyms: ['acls'],
        relatedConcepts: ['bls'],
        strictQualification: true,
    },
    {
        canonical: 'phlebotomy',
        category: 'SKILL',
        domain: 'Healthcare',
        aliases: ['phlebotomy', 'blood collection', 'venipuncture'],
        relatedConcepts: ['patient care'],
    },
    {
        canonical: 'pharmacy',
        category: 'DOMAIN',
        domain: 'Healthcare',
        aliases: ['pharmacy', 'pharmacist', 'clinical pharmacy', 'dispensing'],
        relatedConcepts: ['b.pharm', 'd.pharm', 'm.pharm'],
    },
    {
        canonical: 'b.pharm',
        category: 'QUALIFICATION',
        domain: 'Healthcare',
        aliases: ['b.pharm', 'bpharm', 'b.pharmacy', 'bachelor of pharmacy'],
        strictQualification: true,
    },

    // ==================== SOFTWARE DEVELOPMENT ====================
    {
        canonical: 'javascript',
        category: 'SKILL',
        domain: 'Software Development',
        aliases: ['javascript', 'js', 'ecmascript', 'es6', 'vanilla js'],
        acronyms: ['js'],
        relatedConcepts: ['typescript', 'node.js', 'react'],
    },
    {
        canonical: 'typescript',
        category: 'SKILL',
        domain: 'Software Development',
        aliases: ['typescript', 'ts'],
        acronyms: ['ts'],
        relatedConcepts: ['javascript'],
    },
    {
        canonical: 'react',
        category: 'SKILL',
        domain: 'Software Development',
        aliases: ['react', 'reactjs', 'react.js', 'react js'],
        relatedConcepts: ['next.js', 'javascript', 'frontend'],
    },
    {
        canonical: 'next.js',
        category: 'SKILL',
        domain: 'Software Development',
        aliases: ['next.js', 'nextjs', 'next js'],
        relatedConcepts: ['react', 'typescript'],
    },
    {
        canonical: 'node.js',
        category: 'SKILL',
        domain: 'Software Development',
        aliases: ['node.js', 'nodejs', 'node js', 'express.js', 'expressjs'],
        relatedConcepts: ['javascript', 'backend'],
    },
    {
        canonical: 'python',
        category: 'SKILL',
        domain: 'Software Development',
        aliases: ['python', 'python3', 'django', 'flask', 'fastapi'],
        relatedConcepts: ['machine learning', 'data analytics'],
    },
    {
        canonical: 'java',
        category: 'SKILL',
        domain: 'Software Development',
        aliases: ['java', 'core java', 'spring boot', 'springboot', 'j2ee'],
        relatedConcepts: ['backend'],
    },
    {
        canonical: 'sql',
        category: 'SKILL',
        domain: 'Software Development',
        aliases: ['sql', 'postgresql', 'postgres', 'mysql', 'ms sql', 'tsql', 'pl/sql', 'oracle sql', 'relational database'],
        acronyms: ['sql'],
        relatedConcepts: ['data analytics', 'database'],
    },
    {
        canonical: 'aws',
        category: 'SKILL',
        domain: 'Software Development',
        aliases: ['aws', 'amazon web services', 'ec2', 's3', 'lambda', 'rds'],
        acronyms: ['aws'],
        relatedConcepts: ['cloud', 'devops'],
    },
    {
        canonical: 'docker',
        category: 'SKILL',
        domain: 'Software Development',
        aliases: ['docker', 'containerization', 'containers'],
        relatedConcepts: ['kubernetes', 'devops'],
    },
    {
        canonical: 'kubernetes',
        category: 'SKILL',
        domain: 'Software Development',
        aliases: ['kubernetes', 'k8s'],
        acronyms: ['k8s'],
        relatedConcepts: ['docker', 'devops'],
    },
    {
        canonical: 'rest api',
        category: 'SKILL',
        domain: 'Software Development',
        aliases: ['rest api', 'restful api', 'rest apis', 'restful services', 'api integration', 'web api'],
        relatedConcepts: ['backend', 'graphql'],
    },
    {
        canonical: 'git',
        category: 'SKILL',
        domain: 'Software Development',
        aliases: ['git', 'github', 'gitlab', 'bitbucket', 'version control'],
    },
    {
        canonical: 'b.tech',
        category: 'QUALIFICATION',
        domain: 'Engineering',
        aliases: ['b.tech', 'btech', 'b.e', 'b.e.', 'be', 'bachelor of technology', 'bachelor of engineering'],
        relatedConcepts: ['m.tech', 'bca', 'mca'],
        strictQualification: true,
    },
    {
        canonical: 'mca',
        category: 'QUALIFICATION',
        domain: 'Software Development',
        aliases: ['mca', 'master of computer applications'],
        acronyms: ['mca'],
        relatedConcepts: ['bca', 'b.tech'],
        strictQualification: true,
    },
    {
        canonical: 'bca',
        category: 'QUALIFICATION',
        domain: 'Software Development',
        aliases: ['bca', 'bachelor of computer applications'],
        acronyms: ['bca'],
        relatedConcepts: ['mca', 'b.sc computer science'],
        strictQualification: true,
    },

    // ==================== AI / DATA ANALYTICS ====================
    {
        canonical: 'machine learning',
        category: 'SKILL',
        domain: 'Artificial Intelligence',
        aliases: ['machine learning', 'ml', 'deep learning', 'dl', 'supervised learning', 'unsupervised learning', 'scikit-learn', 'tensorflow', 'pytorch'],
        acronyms: ['ml', 'dl'],
        relatedConcepts: ['artificial intelligence', 'python', 'data science'],
    },
    {
        canonical: 'artificial intelligence',
        category: 'DOMAIN',
        domain: 'Artificial Intelligence',
        aliases: ['artificial intelligence', 'ai', 'generative ai', 'genai', 'llm', 'large language models', 'nlp', 'natural language processing'],
        acronyms: ['ai', 'nlp', 'llm'],
        relatedConcepts: ['machine learning', 'data science'],
    },
    {
        canonical: 'data analytics',
        category: 'SKILL',
        domain: 'Data Analytics',
        aliases: ['data analytics', 'data analysis', 'business intelligence', 'bi', 'reporting', 'data visualization', 'dashboarding'],
        acronyms: ['bi'],
        relatedConcepts: ['sql', 'excel', 'power bi', 'tableau'],
    },
    {
        canonical: 'power bi',
        category: 'SKILL',
        domain: 'Data Analytics',
        aliases: ['power bi', 'powerbi', 'dax'],
        relatedConcepts: ['tableau', 'data analytics', 'excel'],
    },
    {
        canonical: 'tableau',
        category: 'SKILL',
        domain: 'Data Analytics',
        aliases: ['tableau', 'tableau desktop'],
        relatedConcepts: ['power bi', 'data analytics'],
    },
    {
        canonical: 'excel',
        category: 'SKILL',
        domain: 'Data Analytics',
        aliases: ['excel', 'ms excel', 'microsoft excel', 'advanced excel', 'pivot tables', 'vlookup', 'xlookup', 'macros', 'spreadsheets'],
        relatedConcepts: ['data analytics', 'reporting'],
    },

    // ==================== HUMAN RESOURCES ====================
    {
        canonical: 'recruitment',
        category: 'SKILL',
        domain: 'Human Resources',
        aliases: ['recruitment', 'talent acquisition', 'end-to-end recruitment', 'candidate sourcing', 'headhunting', 'it recruitment', 'non-it recruitment'],
        relatedConcepts: ['human resources', 'onboarding', 'ats'],
    },
    {
        canonical: 'human resources',
        category: 'DOMAIN',
        domain: 'Human Resources',
        aliases: ['human resources', 'hr', 'hr operations', 'hr generalist', 'hrbp', 'people operations', 'employee relations'],
        acronyms: ['hr', 'hrbp'],
        relatedConcepts: ['recruitment', 'payroll', 'onboarding'],
    },
    {
        canonical: 'payroll',
        category: 'SKILL',
        domain: 'Human Resources',
        aliases: ['payroll', 'payroll processing', 'statutory compliance', 'pf', 'esi', 'tds', 'compensation and benefits', 'c&b'],
        relatedConcepts: ['human resources', 'accounting'],
    },
    {
        canonical: 'mba',
        category: 'QUALIFICATION',
        domain: 'Business',
        aliases: ['mba', 'pgdm', 'master of business administration', 'post graduate diploma in management'],
        acronyms: ['mba', 'pgdm'],
        strictQualification: true,
    },

    // ==================== FINANCE / ACCOUNTING / BANKING ====================
    {
        canonical: 'accounting',
        category: 'SKILL',
        domain: 'Finance & Accounting',
        aliases: ['accounting', 'bookkeeping', 'general ledger', 'accounts payable', 'accounts receivable', 'ap/ar', 'reconciliation', 'bank reconciliation', 'financial reporting'],
        relatedConcepts: ['tally', 'gst', 'taxation', 'finance'],
    },
    {
        canonical: 'tally',
        category: 'SKILL',
        domain: 'Finance & Accounting',
        aliases: ['tally', 'tally prime', 'tally erp', 'tally erp 9'],
        relatedConcepts: ['accounting', 'gst'],
    },
    {
        canonical: 'gst',
        category: 'SKILL',
        domain: 'Finance & Accounting',
        aliases: ['gst', 'goods and services tax', 'gst filing', 'gst returns', 'tds', 'income tax', 'taxation'],
        acronyms: ['gst', 'tds'],
        relatedConcepts: ['accounting', 'finance'],
    },
    {
        canonical: 'ca',
        category: 'QUALIFICATION',
        domain: 'Finance & Accounting',
        aliases: ['chartered accountant', 'ca qualified', 'icai'],
        strictQualification: true,
    },
    {
        canonical: 'b.com',
        category: 'QUALIFICATION',
        domain: 'Finance & Accounting',
        aliases: ['b.com', 'bcom', 'b.com.', 'bachelor of commerce'],
        relatedConcepts: ['m.com', 'bba', 'mba'],
        strictQualification: true,
    },
    {
        canonical: 'm.com',
        category: 'QUALIFICATION',
        domain: 'Finance & Accounting',
        aliases: ['m.com', 'mcom', 'm.com.', 'master of commerce'],
        relatedConcepts: ['b.com'],
        strictQualification: true,
    },
    {
        canonical: 'kyc',
        category: 'SKILL',
        domain: 'Banking',
        aliases: ['kyc', 'aml', 'know your customer', 'anti money laundering', 'cdd', 'edd', 'fraud analysis', 'fraud analyst', 'transaction monitoring', 'chargeback'],
        acronyms: ['kyc', 'aml'],
        relatedConcepts: ['banking', 'compliance', 'risk analysis'],
    },
    {
        canonical: 'banking',
        category: 'DOMAIN',
        domain: 'Banking',
        aliases: ['banking', 'retail banking', 'corporate banking', 'investment banking', 'branch operations', 'credit analysis', 'loan processing'],
        relatedConcepts: ['kyc', 'finance'],
    },

    // ==================== CUSTOMER SUPPORT / SALES ====================
    {
        canonical: 'customer support',
        category: 'SKILL',
        domain: 'Customer Support',
        aliases: ['customer support', 'customer service', 'customer care', 'technical support', 'voice process', 'non-voice process', 'chat support', 'email support', 'bpo', 'call center', 'client support', 'helpdesk'],
        relatedConcepts: ['communication', 'crm'],
    },
    {
        canonical: 'crm',
        category: 'SKILL',
        domain: 'Sales',
        aliases: ['crm', 'salesforce', 'hubspot', 'zoho crm', 'freshdesk', 'zendesk', 'lead management'],
        acronyms: ['crm'],
        relatedConcepts: ['sales', 'customer support'],
    },
    {
        canonical: 'sales',
        category: 'SKILL',
        domain: 'Sales',
        aliases: ['sales', 'business development', 'b2b sales', 'b2c sales', 'inside sales', 'field sales', 'cold calling', 'lead generation', 'account management', 'revenue generation', 'bde', 'bda'],
        relatedConcepts: ['crm', 'negotiation'],
    },
    {
        canonical: 'communication',
        category: 'SKILL',
        domain: 'General',
        aliases: ['communication', 'verbal communication', 'written communication', 'interpersonal skills', 'english communication', 'stakeholder management'],
    },

    // ==================== LANGUAGES ====================
    { canonical: 'english', category: 'LANGUAGE', domain: 'General', aliases: ['english', 'fluent english', 'spoken english'] },
    { canonical: 'hindi', category: 'LANGUAGE', domain: 'General', aliases: ['hindi'] },
    { canonical: 'telugu', category: 'LANGUAGE', domain: 'General', aliases: ['telugu'] },
    { canonical: 'tamil', category: 'LANGUAGE', domain: 'General', aliases: ['tamil'] },
    { canonical: 'kannada', category: 'LANGUAGE', domain: 'General', aliases: ['kannada'] },
    { canonical: 'malayalam', category: 'LANGUAGE', domain: 'General', aliases: ['malayalam'] },
    { canonical: 'marathi', category: 'LANGUAGE', domain: 'General', aliases: ['marathi'] },
    { canonical: 'bengali', category: 'LANGUAGE', domain: 'General', aliases: ['bengali'] },
]

// Lookup maps built once at module initialization
const aliasToEntry = new Map<string, TaxonomyEntry>()
const canonicalToEntry = new Map<string, TaxonomyEntry>()

export function normalizeTerm(text: string): string {
    return text
        .toLowerCase()
        .replace(/[•|,/;:()[\]{}]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
}

for (const entry of TAXONOMY_ENTRIES) {
    canonicalToEntry.set(entry.canonical.toLowerCase(), entry)
    aliasToEntry.set(entry.canonical.toLowerCase(), entry)
    for (const alias of entry.aliases) {
        aliasToEntry.set(alias.toLowerCase().trim(), entry)
    }
    if (entry.acronyms) {
        for (const acr of entry.acronyms) {
            aliasToEntry.set(acr.toLowerCase().trim(), entry)
        }
    }
}

export function getTaxonomyEntry(term: string): TaxonomyEntry | null {
    const cleaned = term.toLowerCase().trim()
    return aliasToEntry.get(cleaned) || canonicalToEntry.get(cleaned) || null
}

export function getCanonicalKey(term: string): string {
    const entry = getTaxonomyEntry(term)
    return entry ? entry.canonical : normalizeTerm(term)
}

/**
 * Escapes regex metacharacters.
 */
function escapeRegex(str: string): string {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

const NEGATION_PATTERN = /\b(no|not|without|never|lack(?:s|ing)?|non[- ]?|except|excluding|doesn't have|don't have|no prior|zero knowledge of)\b[^.;,\n]{0,30}$/i

/**
 * Checks whether a term appears in text with word boundaries and is NOT negated
 * (e.g. "no nursing experience", "without SQL knowledge").
 */
export function findTermEvidenceInText(
    text: string,
    term: string
): { found: boolean; negated: boolean; snippet: string | null } {
    if (!text || !term) return { found: false, negated: false, snippet: null }
    const trimmed = term.trim()
    if (!trimmed) return { found: false, negated: false, snippet: null }

    const isShortAcronym = trimmed.length <= 2
    const pattern = isShortAcronym
        ? new RegExp(`(?<![a-zA-Z0-9])${escapeRegex(trimmed)}(?![a-zA-Z0-9])`)
        : new RegExp(`(?<![a-zA-Z0-9])${escapeRegex(trimmed)}(?![a-zA-Z0-9])`, 'i')

    const match = pattern.exec(text)
    if (!match) return { found: false, negated: false, snippet: null }

    const idx = match.index
    const prefix = text.slice(Math.max(0, idx - 45), idx)
    const isNegated = NEGATION_PATTERN.test(prefix)
    const snippetStart = Math.max(0, idx - 30)
    const snippetEnd = Math.min(text.length, idx + match[0].length + 45)
    const snippet = text.slice(snippetStart, snippetEnd).replace(/\s+/g, ' ').trim()

    return { found: true, negated: isNegated, snippet }
}

/**
 * Finds canonical taxonomy entries mentioned in text (ignoring negated mentions).
 */
export function extractTaxonomyTermsFromText(
    text: string,
    categories?: TaxonomyCategory[]
): Array<{ entry: TaxonomyEntry; matchedAlias: string; snippet: string }> {
    if (!text) return []
    const found = new Map<string, { entry: TaxonomyEntry; matchedAlias: string; snippet: string }>()

    for (const entry of TAXONOMY_ENTRIES) {
        if (categories && !categories.includes(entry.category)) continue
        for (const alias of entry.aliases) {
            // Very short aliases like 'be', 'ml', 'ai', 'js', 'ts', 'hr', 'rn', 'ta', 'ca', 'bi'
            // require case-sensitive or stronger matching to prevent false positives in prose.
            const res = findTermEvidenceInText(text, alias)
            if (res.found && !res.negated) {
                found.set(entry.canonical, {
                    entry,
                    matchedAlias: alias,
                    snippet: res.snippet || alias,
                })
                break
            }
        }
    }

    return Array.from(found.values())
}

/**
 * Checks whether a candidate term matches a required term:
 * - exact match
 * - synonym / alias match within the SAME canonical entry
 * - related concept match (never treated as equivalent for strict qualifications)
 */
export function compareTerms(
    requiredTerm: string,
    candidateTerms: string[]
): { matchType: 'EXACT' | 'SYNONYM' | 'RELATED' | 'NONE'; matchedTerm: string | null } {
    const reqLower = requiredTerm.toLowerCase().trim()
    const reqEntry = getTaxonomyEntry(reqLower)

    // 1. Exact
    for (const ct of candidateTerms) {
        if (ct.toLowerCase().trim() === reqLower) {
            return { matchType: 'EXACT', matchedTerm: ct }
        }
    }

    // 2. Synonym (same canonical concept)
    if (reqEntry) {
        for (const ct of candidateTerms) {
            const cEntry = getTaxonomyEntry(ct)
            if (cEntry && cEntry.canonical === reqEntry.canonical) {
                return { matchType: 'SYNONYM', matchedTerm: ct }
            }
        }
    }

    // 3. Related concept (strict qualifications cannot pass solely on related concepts)
    if (reqEntry && !reqEntry.strictQualification && reqEntry.relatedConcepts?.length) {
        const relatedSet = new Set(reqEntry.relatedConcepts.map((r) => r.toLowerCase()))
        for (const ct of candidateTerms) {
            const cNorm = getCanonicalKey(ct)
            if (relatedSet.has(cNorm) || relatedSet.has(ct.toLowerCase().trim())) {
                return { matchType: 'RELATED', matchedTerm: ct }
            }
        }
    }

    return { matchType: 'NONE', matchedTerm: null }
}
