import http from 'http'
import { PrismaClient } from '@prisma/client'

const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:3000'
const prisma = new PrismaClient()

interface TestResult {
  category: string
  name: string
  passed: boolean
  status: number | string
  details: string
  durationMs: number
}

const results: TestResult[] = []

async function makeRequest(
  method: string,
  path: string,
  body?: any,
  headers: Record<string, string> = {}
): Promise<{ status: number; headers: any; body: string; json?: any; durationMs: number }> {
  const start = Date.now()
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE_URL)
    const options: http.RequestOptions = {
      method,
      hostname: url.hostname,
      port: url.port || 80,
      path: url.pathname + url.search,
      headers: {
        'User-Agent': 'Hirezium-QA-Test-Runner/1.0',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
    }

    const req = http.request(options, (res) => {
      let data = ''
      res.on('data', (chunk) => (data += chunk))
      res.on('end', () => {
        const durationMs = Date.now() - start
        let json: any = undefined
        try {
          json = JSON.parse(data)
        } catch {}
        resolve({
          status: res.statusCode || 0,
          headers: res.headers,
          body: data,
          json,
          durationMs,
        })
      })
    })

    req.on('error', (err) => reject(err))
    if (body) {
      req.write(typeof body === 'string' ? body : JSON.stringify(body))
    }
    req.end()
  })
}

function recordTest(
  category: string,
  name: string,
  passed: boolean,
  status: number | string,
  details: string,
  durationMs: number
) {
  results.push({ category, name, passed, status, details, durationMs })
  const tag = passed ? '✅ PASS' : '❌ FAIL'
  console.log(`${tag} [${category}] ${name} (Status: ${status}, ${durationMs}ms) - ${details}`)
}

async function runSuite() {
  console.log(`\n======================================================`)
  console.log(`  HIREZIUM PRODUCTION READINESS AUTOMATED TEST SUITE  `)
  console.log(`  Target Server: ${BASE_URL}`)
  console.log(`======================================================\n`)

  // 1. PUBLIC PAGES SMOKE TESTS
  const publicPages = [
    { path: '/', name: 'Homepage (/)', expectSnippet: 'Where Talent Meets Opportunity' },
    { path: '/jobs', name: 'Find Jobs (/jobs)', expectSnippet: 'Hirezium' },
    { path: '/services', name: 'Services (/services)', expectSnippet: 'Services' },
    { path: '/about-us', name: 'About Us (/about-us)', expectSnippet: 'Where Talent Meets Opportunity' },
    { path: '/contact-us', name: 'Contact (/contact-us)', expectSnippet: 'Contact' },
    { path: '/hire-talent', name: 'Hire Talent (/hire-talent)', expectSnippet: 'Hire Talent' },
    { path: '/auth/login', name: 'Login Page (/auth/login)', expectSnippet: 'Hirezium' },
    { path: '/auth/signup', name: 'Signup Page (/auth/signup)', expectSnippet: 'Hirezium' },
    { path: '/auth/forgot-password', name: 'Forgot Password (/auth/forgot-password)', expectSnippet: 'Forgot Password' },
    { path: '/robots.txt', name: 'Robots.txt (/robots.txt)', expectSnippet: 'Disallow: /dashboard/' },
    { path: '/sitemap.xml', name: 'Sitemap.xml (/sitemap.xml)', expectSnippet: '<urlset' },
  ]

  for (const page of publicPages) {
    try {
      const res = await makeRequest('GET', page.path)
      const hasSnippet = res.body.includes(page.expectSnippet)
      const ok = res.status === 200 && hasSnippet
      recordTest(
        'Public Pages',
        page.name,
        ok,
        res.status,
        ok ? `Loaded successfully with expected keywords` : `Missing expected snippet "${page.expectSnippet}"`,
        res.durationMs
      )
    } catch (err: any) {
      recordTest('Public Pages', page.name, false, 'ERR', err.message, 0)
    }
  }

  // 2. DYNAMIC JOB DETAILS TEST
  try {
    const sampleJob = await prisma.job.findFirst({ where: { isActive: true } })
    if (sampleJob) {
      // Test page route returns 200
      const resPage = await makeRequest('GET', `/jobs/${sampleJob.id}`)
      const okPage = resPage.status === 200 && resPage.body.includes('Hirezium')
      recordTest(
        'Job Discovery',
        `Job Details Page Route (/jobs/${sampleJob.id})`,
        okPage,
        resPage.status,
        okPage ? `Rendered job details view container successfully` : `Failed to load page container`,
        resPage.durationMs
      )

      // Test dynamic job API endpoint returns correct job title
      const resApi = await makeRequest('GET', `/api/jobs/${sampleJob.id}`)
      const okApi = resApi.status === 200 && (resApi.json?.title === sampleJob.title || resApi.json?.job?.title === sampleJob.title)
      recordTest(
        'Job Discovery',
        `Dynamic Job Data API (/api/jobs/${sampleJob.id})`,
        okApi,
        resApi.status,
        okApi ? `Successfully returned dynamic job record "${sampleJob.title}"` : `API response did not match job title`,
        resApi.durationMs
      )
    } else {
      recordTest('Job Discovery', 'Job Details Page', true, 200, 'Skipped: No active jobs in database', 0)
    }
  } catch (err: any) {
    recordTest('Job Discovery', 'Job Details Page', false, 'ERR', err.message, 0)
  }

  // 3. PUBLIC API TESTS
  try {
    const res = await makeRequest('GET', '/api/jobs')
    const ok = res.status === 200 && (Array.isArray(res.json) || Array.isArray(res.json?.jobs))
    recordTest(
      'API Endpoints',
      'GET /api/jobs (Active Jobs List)',
      ok,
      res.status,
      ok ? `Returned valid jobs list` : `Invalid JSON array structure`,
      res.durationMs
    )
  } catch (err: any) {
    recordTest('API Endpoints', 'GET /api/jobs', false, 'ERR', err.message, 0)
  }

  try {
    const res = await makeRequest('GET', '/api/analytics/placements/public')
    const ok = res.status === 200
    recordTest(
      'API Endpoints',
      'GET /api/analytics/placements/public',
      ok,
      res.status,
      ok ? `Public placement statistics accessible` : `Failed to fetch placement stats`,
      res.durationMs
    )
  } catch (err: any) {
    recordTest('API Endpoints', 'GET /api/analytics/placements/public', false, 'ERR', err.message, 0)
  }

  // 4. FORM VALIDATION & ENQUIRY SUBMISSIONS
  try {
    // Missing required fields
    const resInvalid = await makeRequest('POST', '/api/contact', {})
    const okInvalid = resInvalid.status === 400
    recordTest(
      'Form Validation',
      'POST /api/contact (Empty Payload Rejection)',
      okInvalid,
      resInvalid.status,
      okInvalid ? 'Correctly rejected empty payload with 400 Bad Request' : 'Did not reject empty payload',
      resInvalid.durationMs
    )
  } catch (err: any) {
    recordTest('Form Validation', 'POST /api/contact (Empty)', false, 'ERR', err.message, 0)
  }

  try {
    // Hire Talent missing required fields
    const resInvalidHT = await makeRequest('POST', '/api/hire-talent', {})
    const okInvalidHT = resInvalidHT.status === 400
    recordTest(
      'Form Validation',
      'POST /api/hire-talent (Empty Payload Rejection)',
      okInvalidHT,
      resInvalidHT.status,
      okInvalidHT ? 'Correctly rejected empty payload with 400 Bad Request' : 'Did not reject empty payload',
      resInvalidHT.durationMs
    )
  } catch (err: any) {
    recordTest('Form Validation', 'POST /api/hire-talent (Empty)', false, 'ERR', err.message, 0)
  }

  // 5. SECURITY & ACCESS CONTROL (UNAUTHORIZED REJECTION)
  const protectedEndpoints = [
    { path: '/api/admin/candidates', method: 'GET', name: 'GET /api/admin/candidates' },
    { path: '/api/admin/enquiries', method: 'GET', name: 'GET /api/admin/enquiries' },
    { path: '/api/admin/recruiters', method: 'GET', name: 'GET /api/admin/recruiters' },
    { path: '/api/admin/reports/preview', method: 'GET', name: 'GET /api/admin/reports/preview' },
    { path: '/api/recruiter/profile', method: 'GET', name: 'GET /api/recruiter/profile' },
    { path: '/api/applications', method: 'POST', name: 'POST /api/applications (Apply Without Auth)' },
    { path: '/api/saved-jobs', method: 'GET', name: 'GET /api/saved-jobs' },
  ]

  for (const ep of protectedEndpoints) {
    try {
      const res = await makeRequest(ep.method, ep.path, ep.method === 'POST' ? {} : undefined)
      // Expect 401 Unauthorized or 403 Forbidden
      const ok = res.status === 401 || res.status === 403
      recordTest(
        'Security & RBAC',
        `${ep.name} (Unauthorized Rejection)`,
        ok,
        res.status,
        ok ? `Correctly protected with HTTP ${res.status}` : `Security flaw: returned HTTP ${res.status}`,
        res.durationMs
      )
    } catch (err: any) {
      recordTest('Security & RBAC', ep.name, false, 'ERR', err.message, 0)
    }
  }

  // 6. AUTHENTICATION INTEGRITY
  try {
    const res = await makeRequest('POST', '/api/auth/login', {
      email: 'nonexistent_test_account_9921@hirezium.com',
      password: 'IncorrectPassword123!',
    })
    const ok = res.status === 401
    recordTest(
      'Authentication',
      'POST /api/auth/login (Invalid Credentials Rejection)',
      ok,
      res.status,
      ok ? 'Correctly returned 401 for nonexistent account' : `Unexpected status ${res.status}`,
      res.durationMs
    )
  } catch (err: any) {
    recordTest('Authentication', 'POST /api/auth/login', false, 'ERR', err.message, 0)
  }

  try {
    const res = await makeRequest('POST', '/api/auth/signup', {
      email: 'not-an-email',
      password: '123',
    })
    const ok = res.status === 400
    recordTest(
      'Authentication',
      'POST /api/auth/signup (Malformed Input Rejection)',
      ok,
      res.status,
      ok ? 'Correctly validated schema with 400 Bad Request' : `Unexpected status ${res.status}`,
      res.durationMs
    )
  } catch (err: any) {
    recordTest('Authentication', 'POST /api/auth/signup', false, 'ERR', err.message, 0)
  }

  try {
    const res = await makeRequest('POST', '/api/auth/reset-password', {
      token: 'invalid_expired_token_123',
      password: 'NewStrongPassword123!',
    })
    const ok = res.status === 400 || res.status === 404
    recordTest(
      'Authentication',
      'POST /api/auth/reset-password (Invalid Token Rejection)',
      ok,
      res.status,
      ok ? `Safely rejected invalid token with status ${res.status}` : `Unexpected status ${res.status}`,
      res.durationMs
    )
  } catch (err: any) {
    recordTest('Authentication', 'POST /api/auth/reset-password', false, 'ERR', err.message, 0)
  }

  // 7. SUMMARY
  const total = results.length
  const passed = results.filter((r) => r.passed).length
  const failed = results.filter((r) => !r.passed).length

  console.log(`\n======================================================`)
  console.log(`  TEST RESULTS SUMMARY`)
  console.log(`  Total Executed: ${total}`)
  console.log(`  Passed:         ${passed}`)
  console.log(`  Failed:         ${failed}`)
  console.log(`  Success Rate:   ${((passed / total) * 100).toFixed(1)}%`)
  console.log(`======================================================\n`)

  await prisma.$disconnect()

  if (failed > 0) {
    process.exit(1)
  }
}

runSuite().catch(console.error)
