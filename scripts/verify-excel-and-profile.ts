import assert from 'node:assert/strict'
import * as XLSX from 'xlsx'
import {
    parseWorkbookSheet,
    applyColumnMapping,
    detectColumnMapping,
    normalizeHeader,
    generateSampleExcelArrayBuffer,
} from '../lib/excel-parser'
import {
    renderPersonalizedText,
    findUnsupportedPlaceholders,
    renderBulkMessageHtml,
} from '../lib/email-templates'
import { parseExcelFile } from '../lib/fileParser'

function makeWorkbookBuffer(sheets: Record<string, any[][]>, bookType: 'xlsx' | 'xls' = 'xlsx'): Buffer {
    const wb = XLSX.utils.book_new()
    for (const [name, data] of Object.entries(sheets)) {
        const ws = XLSX.utils.aoa_to_sheet(data)
        XLSX.utils.book_append_sheet(wb, ws, name)
    }
    return XLSX.write(wb, { type: 'buffer', bookType }) as Buffer
}

async function run() {
    // 1. Header normalization (BOM, whitespace, punctuation, underscores, hyphens)
    assert.equal(normalizeHeader('\uFEFF  Candidate__Email-ID!! '), 'candidate email id')

    // 2. Regression test: "Candidate Email" BEFORE "Full Name" must NOT pick email as name!
    const regressionMapping = detectColumnMapping(['Candidate Email', 'Full Name'])
    assert.equal(regressionMapping.email, 'Candidate Email')
    assert.equal(regressionMapping.fullName, 'Full Name')

    // 3. Standard Name & Email headers
    {
        const buf = makeWorkbookBuffer({
            Sheet1: [
                ['Name', 'Email'],
                ['Aarav Sharma', 'aarav@example.com'],
                ['Priya Nair', 'priya@example.com'],
                ['Rohan Kulkarni', 'rohan@example.com'],
                ['Meera Iyer', 'meera@example.com'],
                ['Vikram Reddy', 'vikram@example.com'],
            ],
        })
        const sheet = parseWorkbookSheet(buf)
        const res = applyColumnMapping(sheet.rawRows, sheet.detectedMapping)
        assert.equal(res.counts.valid, 5)
        assert.equal(res.rows[0].name, 'Aarav Sharma')
        assert.equal(res.rows[4].name, 'Vikram Reddy')
        assert.ok(!res.rows.some((r) => r.name === 'Candidate'))
    }

    // 4. Separate First, Middle, Last Name + Uppercase/Punctuation headers
    {
        const buf = makeWorkbookBuffer({
            Candidates: [
                ['FIRST_NAME', 'Middle-Name', 'SURNAME', '  E-Mail Address  '],
                ['Kavya', 'Sri', 'Reddy', 'kavya@example.com'],
                ['Arjun', '', 'Menon', 'arjun@example.com'],
            ],
        })
        const sheet = parseWorkbookSheet(buf)
        assert.equal(sheet.detectedMapping.firstName, 'FIRST_NAME')
        assert.equal(sheet.detectedMapping.middleName, 'Middle-Name')
        assert.equal(sheet.detectedMapping.lastName, 'SURNAME')
        assert.equal(sheet.detectedMapping.email, 'E-Mail Address')
        const res = applyColumnMapping(sheet.rawRows, sheet.detectedMapping)
        assert.equal(res.rows[0].name, 'Kavya Sri Reddy')
        assert.equal(res.rows[0].firstName, 'Kavya')
        assert.equal(res.rows[0].lastName, 'Reddy')
        assert.equal(res.rows[1].name, 'Arjun Menon')
    }

    // 5. Multiple worksheets & Unicode / multilingual names
    {
        const buf = makeWorkbookBuffer({
            Summary: [['Note'], ['Overview sheet']],
            Shortlisted: [
                ['Candidate Name', 'Email ID'],
                ['José García', 'jose@example.com'],
                ['ఆరవ్ రావు', 'aarav.rao@example.com'],
                ['आर्या शर्मा', 'aarya@example.com'],
            ],
        })
        const sheet = parseWorkbookSheet(buf, 'Shortlisted')
        assert.deepEqual(sheet.sheetNames, ['Summary', 'Shortlisted'])
        assert.equal(sheet.selectedSheet, 'Shortlisted')
        const res = applyColumnMapping(sheet.rawRows, sheet.detectedMapping)
        assert.equal(res.counts.valid, 3)
        assert.equal(res.rows[0].name, 'José García')
        assert.equal(res.rows[1].name, 'ఆరవ్ రావు')
        assert.equal(res.rows[2].name, 'आर्या शर्मा')
    }

    // 6. Empty rows, missing names, invalid emails, duplicates
    {
        const buf = makeWorkbookBuffer({
            Sheet1: [
                ['Applicant Name', 'Personal Email'],
                ['', ''],
                ['', 'noname@example.com'],
                ['Bad Email', 'not-an-email'],
                ['Valid One', 'dup@example.com'],
                ['Valid Two', 'DUP@EXAMPLE.COM'],
            ],
        })
        const sheet = parseWorkbookSheet(buf)
        const res = applyColumnMapping(sheet.rawRows, sheet.detectedMapping)
        assert.equal(res.counts.missingName, 1)
        assert.equal(res.counts.invalidEmail, 1)
        assert.equal(res.counts.valid, 1)
        assert.equal(res.counts.duplicate, 1)
        assert.equal(res.rows.find((r) => r.normalizedEmail === 'noname@example.com')?.name, '')
    }

    // 7. Legacy XLS format
    {
        const buf = makeWorkbookBuffer(
            {
                Sheet1: [
                    ['Student Name', 'Candidate Email ID'],
                    ['Ananya Verma', 'ananya@example.com'],
                ],
            },
            'xls'
        )
        const sheet = parseWorkbookSheet(buf)
        const res = applyColumnMapping(sheet.rawRows, sheet.detectedMapping)
        assert.equal(res.counts.valid, 1)
        assert.equal(res.rows[0].name, 'Ananya Verma')
    }

    // 8. Large spreadsheet (500 rows)
    {
        const rows: any[][] = [['Full Name', 'Email']]
        for (let i = 1; i <= 500; i++) {
            rows.push([`Candidate User ${i}`, `user${i}@example.com`])
        }
        const buf = makeWorkbookBuffer({ Sheet1: rows })
        const sheet = parseWorkbookSheet(buf)
        const res = applyColumnMapping(sheet.rawRows, sheet.detectedMapping)
        assert.equal(res.counts.valid, 500)
        assert.equal(res.rows[499].name, 'Candidate User 500')
    }

    // 9. Sample template generation round-trip
    {
        const sampleBuf = generateSampleExcelArrayBuffer()
        const sheet = parseWorkbookSheet(sampleBuf)
        const res = applyColumnMapping(sheet.rawRows, sheet.detectedMapping)
        assert.equal(res.counts.valid, 3)
        assert.equal(res.rows[0].name, 'Aarav Sharma')
    }

    // 10. Recruitment stage upload fileParser (header-aware, email NOT in col 0)
    {
        const buf = makeWorkbookBuffer({
            Shortlisted: [
                ['Sr No', 'Candidate Name', 'Email Address'],
                ['1', 'Aarav Sharma', 'AARAV@EXAMPLE.COM'],
                ['2', 'Priya Nair', 'priya@example.com'],
                ['3', 'Dup', 'aarav@example.com'],
            ],
        })
        const stageParsed = await parseExcelFile(buf)
        assert.deepEqual(stageParsed.emails, ['aarav@example.com', 'priya@example.com'])
    }

    // 11. Personalization rendering (no silent "Candidate" fallback unless approved!)
    const recipient = {
        name: 'Aarav Sharma',
        firstName: 'Aarav',
        lastName: 'Sharma',
        email: 'aarav@example.com',
        extra: { JobTitle: 'Frontend Engineer' },
    }
    assert.equal(
        renderPersonalizedText('Hi {{name}} ({{firstName}} {{lastName}}) - {{email}} for {{JobTitle}}', recipient),
        'Hi Aarav Sharma (Aarav Sharma) - aarav@example.com for Frontend Engineer'
    )
    assert.equal(
        renderPersonalizedText('Hi {{name}},', { name: '', email: 'x@example.com' }, { allowGenericGreeting: false }),
        'Hi ,'
    )
    assert.equal(
        renderPersonalizedText('Hi {{name}},', { name: '', email: 'x@example.com' }, { allowGenericGreeting: true }),
        'Hi Candidate,'
    )

    // 12. Unsupported placeholders detection
    assert.deepEqual(findUnsupportedPlaceholders('Hi {{name}}, your {{unknownTag}} is ready.', ['JobTitle']), ['unknownTag'])

    // 13. Safe Markdown & XSS prevention in bulk email HTML
    const html = renderBulkMessageHtml('Hello **World** *Team*\n\n- Item 1\n- Item 2\n\n[Visit](https://www.hirezium.com)\n<script>alert(1)</script>')
    assert.ok(html.includes('<strong>World</strong>'))
    assert.ok(html.includes('<em>Team</em>'))
    assert.ok(html.includes('<ul'))
    assert.ok(html.includes('href="https://www.hirezium.com"'))
    assert.ok(!html.includes('<script>'))
    assert.ok(html.includes('&lt;script&gt;'))

    console.log('ALL EXCEL, PERSONALIZATION, AND STAGE PARSER REGRESSION TESTS PASSED!')
}

run().catch((err) => {
    console.error(err)
    process.exit(1)
})
