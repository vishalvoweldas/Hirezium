import assert from 'node:assert/strict'
import {
    parseJobDeadlineEndOfDay,
    isJobDeadlinePassed,
    getEffectiveJobStatus,
    isJobAcceptingApplications,
} from '../lib/job-status'

const eod = parseJobDeadlineEndOfDay('2026-12-22')
assert.ok(eod)
assert.equal(eod.toISOString(), '2026-12-22T23:59:59.999Z')

const duringDeadlineDay = new Date('2026-12-22T18:00:00.000Z')
const afterDeadlineDay = new Date('2026-12-23T00:00:01.000Z')

assert.equal(isJobDeadlinePassed(eod, duringDeadlineDay), false)
assert.equal(isJobDeadlinePassed(eod, afterDeadlineDay), true)

assert.equal(getEffectiveJobStatus({ isActive: true, deadline: eod }, duringDeadlineDay), 'ACTIVE')
assert.equal(isJobAcceptingApplications({ isActive: true, deadline: eod }, duringDeadlineDay), true)

assert.equal(getEffectiveJobStatus({ isActive: true, deadline: eod }, afterDeadlineDay), 'CLOSED_DEADLINE')
assert.equal(isJobAcceptingApplications({ isActive: true, deadline: eod }, afterDeadlineDay), false)

assert.equal(getEffectiveJobStatus({ isActive: false, deadline: null }, duringDeadlineDay), 'CLOSED')
assert.equal(getEffectiveJobStatus({ isActive: true, archivedAt: new Date() }, duringDeadlineDay), 'ARCHIVED')
assert.equal(isJobAcceptingApplications({ isActive: true, archivedAt: new Date() }, duringDeadlineDay), false)

console.log('ALL JOB STATUS & DEADLINE TESTS PASSED!')
