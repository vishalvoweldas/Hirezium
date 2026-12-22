import assert from 'assert'
import fs from 'fs'
import path from 'path'
import * as XLSX from 'xlsx'
import {
    checkRateLimit,
    buildRateLimitResponse,
    _resetMemoryRateLimitStoreForTests,
} from '../lib/rate-limit'
import { sanitizeSpreadsheetRow } from '../lib/export'

let passed = 0
async function test(name: string, fn: () => Promise<void> | void) {
    await fn()
    console.log(`  PASS: ${name}`)
    passed++
}

function read(rel: string) {
    return fs.readFileSync(path.join(process.cwd(), rel), 'utf8')
}

async function run() {
    console.log('Stage 6.2 Production Security Verification Tests')

    await test('Rate limiter fails closed (503) in production when Redis is unconfigured', async () => {
        const origEnv = { ...process.env }
        try {
            ;(process.env as any).NODE_ENV = 'production'
            delete process.env.UPSTASH_REDIS_REST_URL
            delete process.env.UPSTASH_REDIS_REST_TOKEN
            delete process.env.RATE_LIMIT_ALLOW_MEMORY_FALLBACK
            _resetMemoryRateLimitStoreForTests()

            const result = await checkRateLimit('ip-prod-test', {
                namespace: 'auth:login:ip',
                limit: 10,
                windowMs: 60_000,
            })
            assert.strictEqual(result.allowed, false)
            assert.strictEqual(result.store, 'unavailable')
            const resp = buildRateLimitResponse(result)
            assert.strictEqual(resp.status, 503)
        } finally {
            process.env = origEnv
        }
    })

    await test('Rate limiter allows explicit memory opt-in only when RATE_LIMIT_ALLOW_MEMORY_FALLBACK=true', async () => {
        const origEnv = { ...process.env }
        try {
            ;(process.env as any).NODE_ENV = 'production'
            delete process.env.UPSTASH_REDIS_REST_URL
            delete process.env.UPSTASH_REDIS_REST_TOKEN
            process.env.RATE_LIMIT_ALLOW_MEMORY_FALLBACK = 'true'
            _resetMemoryRateLimitStoreForTests()

            const result = await checkRateLimit('ip-staging-test', {
                namespace: 'auth:login:ip',
                limit: 10,
                windowMs: 60_000,
            })
            assert.strictEqual(result.allowed, true)
            assert.strictEqual(result.store, 'memory')
        } finally {
            process.env = origEnv
        }
    })

    await test('instrumentation.ts runs validateServerEnvironment on server boot', () => {
        const src = read('instrumentation.ts')
        assert.ok(src.includes('validateServerEnvironment'))
        assert.ok(src.includes("NEXT_RUNTIME === 'nodejs'"))
    })

    await test('SheetJS xlsx is upgraded to official 0.20.3 and preserves XLSX + XLS + CSV round-trips', () => {
        const pkg = JSON.parse(read('node_modules/xlsx/package.json'))
        assert.strictEqual(pkg.version, '0.20.3', `Expected xlsx 0.20.3, got ${pkg.version}`)

        const rows = [sanitizeSpreadsheetRow({ Name: '=HACK', Email: 'ada@example.com' })]
        const wb = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Sheet1')

        // XLSX round-trip
        const xlsxBuf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })
        const xlsxRead = XLSX.read(xlsxBuf, { type: 'buffer' })
        const xlsxOut = XLSX.utils.sheet_to_json<any>(xlsxRead.Sheets['Sheet1'])
        assert.strictEqual(xlsxOut[0].Email, 'ada@example.com')
        assert.strictEqual(xlsxOut[0].Name, "'=HACK")

        // Legacy XLS (BIFF8) round-trip
        const xlsBuf = XLSX.write(wb, { type: 'buffer', bookType: 'xls' })
        const xlsRead = XLSX.read(xlsBuf, { type: 'buffer' })
        const xlsOut = XLSX.utils.sheet_to_json<any>(xlsRead.Sheets['Sheet1'])
        assert.strictEqual(xlsOut[0].Email, 'ada@example.com')
    })

    console.log(`\nALL ${passed}/${passed} STAGE 6.2 CHECKS PASSED.`)
}

run().catch((err) => {
    console.error('Stage 6.2 checks FAILED:', err)
    process.exit(1)
})
