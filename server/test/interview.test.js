import test from 'node:test'
import assert from 'node:assert/strict'

import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import Interview from '../models/Interview.js'
import Interviewer from '../models/Interviewer.js'
import User from '../models/User.js'
import { authenticate, authorize } from '../middleware/authMiddleware.js'
import { validateRequest } from '../middleware/validateRequest.js'
import {
  scheduleInterviewValidator,
  interviewListValidator,
  interviewIdValidator,
} from '../validators/interviewValidator.js'
import {
  scheduleInterview,
  listMyInterviews,
  getMyInterview,
  isInterviewBookingDuplicateKey,
} from '../controllers/interviewController.js'
import interviewRoutes from '../routes/interviewRoutes.js'
import {
  withInterviewBookingTransaction,
  BookingConflictError,
  BookingInterviewerUnavailableError,
} from '../utils/interviewBookingLock.js'

const studentId = '507f1f77bcf86cd799439011'
const interviewerId = '507f1f77bcf86cd799439012'
const interviewId = '507f1f77bcf86cd799439013'
const futureTime = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()

function responseMock() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this },
    json(body) { this.body = body; return this },
  }
}

async function runScheduleValidators(body) {
  const request = { body }
  const response = responseMock()

  for (const middleware of [...scheduleInterviewValidator, validateRequest]) {
    let nextCalled = false
    await middleware(request, response, () => { nextCalled = true })
    if (!nextCalled) break
  }

  return { status: response.statusCode, body: response.body }
}

async function runInterviewListValidators(query) {
  const request = { query }
  const response = responseMock()

  for (const middleware of [...interviewListValidator, validateRequest]) {
    let nextCalled = false
    await middleware(request, response, () => { nextCalled = true })
    if (!nextCalled) break
  }

  return { status: response.statusCode, body: response.body }
}

async function runInterviewIdValidator(id) {
  const request = { params: { id } }
  const response = responseMock()

  for (const middleware of [...interviewIdValidator, validateRequest]) {
    let nextCalled = false
    await middleware(request, response, () => { nextCalled = true })
    if (!nextCalled) break
  }

  return { status: response.statusCode, body: response.body }
}

const validBody = () => ({
  interviewerId,
  interviewType: 'Frontend',
  scheduledAt: futureTime,
})

function mockTransactionEnvironment({ interviewer, candidates = [], createImpl, withTransactionImpl, endSessionImpl } = {}) {
  const state = {
    sessions: 0,
    transactionCalls: 0,
    bookingVersionCalls: 0,
    overlapCalls: 0,
    createCalls: 0,
    endSessionCalls: 0,
  }

  const originals = {
    startSession: mongoose.startSession,
    findOneAndUpdate: Interviewer.findOneAndUpdate,
    find: Interview.find,
    create: Interview.create,
  }

  mongoose.startSession = async () => {
    state.sessions += 1
    return {
      async withTransaction(operation) {
        state.transactionCalls += 1

        if (withTransactionImpl) await withTransactionImpl(operation)
        else {
          await operation()
        }
      },
      async endSession() {
        state.endSessionCalls += 1
        if (endSessionImpl) endSessionImpl()
      },
    }
  }

  Interviewer.findOneAndUpdate = async (_filter, update, options) => {
    state.bookingVersionCalls += 1
    assert.equal(update.$inc.bookingVersion, 1)
    assert.equal(options.session !== undefined, true)
    return interviewer
  }

  Interview.find = async (_filter, _projection, options) => {
    state.overlapCalls += 1
    assert.equal(options.session !== undefined, true)
    return candidates
  }

  Interview.create = async (data, options) => {
    state.createCalls += 1
    assert.equal(options.session !== undefined, true)

    if (createImpl) return createImpl(data, options)
    return [{ _id: interviewId, ...data[0] }]
  }

  return {
    state,
    restore() {
      mongoose.startSession = originals.startSession
      Interviewer.findOneAndUpdate = originals.findOneAndUpdate
      Interview.find = originals.find
      Interview.create = originals.create
    },
  }
}

async function schedule(body = validBody()) {
  const response = responseMock()
  await scheduleInterview(
    { body, user: { id: studentId } },
    response,
    () => {},
  )
  return response
}

test('missing interviewer ID is rejected', async () => {
  const body = validBody()
  delete body.interviewerId
  assert.equal((await runScheduleValidators(body)).status, 400)
})

test('invalid interviewer ID is rejected', async () => {
  assert.equal((await runScheduleValidators({ ...validBody(), interviewerId: 'bad-id' })).status, 400)
})

test('missing interview type is rejected', async () => {
  const body = validBody()
  delete body.interviewType
  assert.equal((await runScheduleValidators(body)).status, 400)
})

test('invalid interview type is rejected', async () => {
  assert.equal((await runScheduleValidators({ ...validBody(), interviewType: 'Other' })).status, 400)
})

test('missing scheduledAt is rejected', async () => {
  const body = validBody()
  delete body.scheduledAt
  assert.equal((await runScheduleValidators(body)).status, 400)
})

test('invalid timestamp is rejected', async () => {
  assert.equal((await runScheduleValidators({ ...validBody(), scheduledAt: 'not-a-date' })).status, 400)
})

test('timezone-free timestamp is rejected', async () => {
  assert.equal((await runScheduleValidators({ ...validBody(), scheduledAt: '2027-01-01T10:00:00' })).status, 400)
})

test('past timestamp is rejected', async () => {
  assert.equal((await runScheduleValidators({ ...validBody(), scheduledAt: '2020-01-01T10:00:00Z' })).status, 400)
})

test('less than one hour notice is rejected', async () => {
  const soon = new Date(Date.now() + 30 * 60 * 1000).toISOString()
  assert.equal((await runScheduleValidators({ ...validBody(), scheduledAt: soon })).status, 400)
})

test('empty and unsupported or protected fields are rejected', async () => {
  assert.equal((await runScheduleValidators({})).status, 400)

  for (const field of ['student', 'studentId', 'status', 'durationMinutes', 'endsAt', 'score', 'feedback', 'result', '_id', 'id', 'unexpected']) {
    const body = { ...validBody(), [field]: 'controlled' }
    assert.equal((await runScheduleValidators(body)).status, 400)
  }
})

test('missing and invalid tokens are rejected', async () => {
  const previousSecret = process.env.JWT_SECRET
  process.env.JWT_SECRET = 'isolated-interview-test-secret'

  let nextCalled = false
  const missingResponse = responseMock()
  await authenticate({ headers: {} }, missingResponse, () => { nextCalled = true })
  assert.equal(missingResponse.statusCode, 401)
  assert.equal(nextCalled, false)

  const invalidResponse = responseMock()
  await authenticate({ headers: { authorization: 'Bearer invalid.token.value' } }, invalidResponse, () => {})
  assert.equal(invalidResponse.statusCode, 401)

  if (previousSecret === undefined) delete process.env.JWT_SECRET
  else process.env.JWT_SECRET = previousSecret
})

test('admin and interviewer roles are forbidden', () => {
  for (const role of ['admin', 'interviewer']) {
    const response = responseMock()
    let nextCalled = false
    authorize('student')({ user: { id: studentId, role } }, response, () => { nextCalled = true })
    assert.equal(response.statusCode, 403)
    assert.equal(nextCalled, false)
  }
})

test('student role is allowed', () => {
  const response = responseMock()
  let nextCalled = false
  authorize('student')({ user: { id: studentId, role: 'student' } }, response, () => { nextCalled = true })
  assert.equal(nextCalled, true)
  assert.equal(response.statusCode, 200)
})

test('inactive or unknown interviewer is rejected', async () => {
  const mocked = mockTransactionEnvironment({ interviewer: null })
  try {
    const response = await schedule()
    assert.equal(response.statusCode, 404)
    assert.equal(mocked.state.bookingVersionCalls, 1)
  } finally {
    mocked.restore()
  }
})

test('successful booking atomically increments bookingVersion and uses a transaction session', async () => {
  const mocked = mockTransactionEnvironment({
    interviewer: { _id: interviewerId, name: 'Jane Interviewer', isActive: true, bookingVersion: 1 },
  })

  try {
    const response = await schedule()

    assert.equal(response.statusCode, 201)
    assert.equal(mocked.state.sessions, 1)
    assert.equal(mocked.state.transactionCalls, 1)
    assert.equal(mocked.state.bookingVersionCalls, 1)
    assert.equal(mocked.state.overlapCalls, 1)
    assert.equal(mocked.state.createCalls, 1)
    assert.equal(mocked.state.endSessionCalls, 1)
    assert.equal(String(response.body.interview.student), studentId)
    assert.equal(response.body.interview.durationMinutes, 60)
    assert.equal(new Date(response.body.interview.endsAt).getTime() - new Date(response.body.interview.scheduledAt).getTime(), 60 * 60 * 1000)
    assert.equal(Object.hasOwn(response.body.interview.interviewer, 'email'), false)
  } finally {
    mocked.restore()
  }
})

function overlapCandidate(existingStart, existingEnd) {
  return {
    scheduledAt: new Date(existingStart),
    endsAt: existingEnd ? new Date(existingEnd) : undefined,
    durationMinutes: 60,
    status: 'scheduled',
  }
}

function conflictTester(existingStart, existingEnd) {
  return async () => {
    const mocked = mockTransactionEnvironment({
      interviewer: { _id: interviewerId, name: 'Jane Interviewer', isActive: true },
      candidates: [overlapCandidate(existingStart, existingEnd)],
    })

    try {
      const proposedStart = new Date(Date.now() + 48 * 60 * 60 * 1000)
      const response = await schedule({
        interviewerId,
        interviewType: 'Backend',
        scheduledAt: proposedStart.toISOString(),
      })
      assert.equal(mocked.state.createCalls, 0)
      return response
    } finally {
      mocked.restore()
    }
  }
}

test('exact-start conflict returns HTTP 409 and creates no interview', async () => {
  const start = new Date(Date.now() + 48 * 60 * 60 * 1000)
  const end = new Date(start.getTime() + 60 * 60 * 1000)
  const response = await conflictTester(start, end)()
  assert.equal(response.statusCode, 409)
  assert.equal(response.body.code, 'INTERVIEWER_CONFLICT')
})

test('partial-overlap conflict returns HTTP 409 and creates no interview', async () => {
  const proposedStart = new Date(Date.now() + 48 * 60 * 60 * 1000)
  const existingStart = new Date(proposedStart.getTime() - 30 * 60 * 1000)
  const existingEnd = new Date(existingStart.getTime() + 60 * 60 * 1000)
  const response = await conflictTester(existingStart, existingEnd)()
  assert.equal(response.statusCode, 409)
})

test('contained-overlap conflict returns HTTP 409 and creates no interview', async () => {
  const proposedStart = new Date(Date.now() + 48 * 60 * 60 * 1000)
  const existingStart = new Date(proposedStart.getTime() + 15 * 60 * 1000)
  const existingEnd = new Date(existingStart.getTime() + 30 * 60 * 1000)
  const response = await conflictTester(existingStart, existingEnd)()
  assert.equal(response.statusCode, 409)
})

test('adjacent booking is allowed', async () => {
  const proposedStart = new Date(Date.now() + 48 * 60 * 60 * 1000)
  const existingEnd = proposedStart
  const mocked = mockTransactionEnvironment({
    interviewer: { _id: interviewerId, name: 'Jane Interviewer', isActive: true },
    candidates: [overlapCandidate(new Date(proposedStart.getTime() - 60 * 60 * 1000), existingEnd)],
  })

  try {
    const response = await schedule({
      interviewerId,
      interviewType: 'Backend',
      scheduledAt: proposedStart.toISOString(),
    })
    assert.equal(response.statusCode, 201)
    assert.equal(mocked.state.createCalls, 1)
  } finally {
    mocked.restore()
  }
})

test('cancelled and completed interviews do not block because the query is scheduled-only', async () => {
  const mocked = mockTransactionEnvironment({
    interviewer: { _id: interviewerId, name: 'Jane Interviewer', isActive: true },
  })

  const originalFind = Interview.find
  Interview.find = async (filter, _projection, options) => {
    assert.equal(filter.status, 'scheduled')
    assert.equal(options.session !== undefined, true)
    mocked.state.overlapCalls += 1
    return []
  }

  try {
    const response = await schedule()
    assert.equal(response.statusCode, 201)
  } finally {
    Interview.find = originalFind
    mocked.restore()
  }
})

test('database failures use the centralized next(error) path', async () => {
  const mocked = mockTransactionEnvironment({
    interviewer: { _id: interviewerId, name: 'Jane Interviewer', isActive: true },
  })

  const originalCreate = Interview.create
  Interview.create = async () => { throw new Error('database unavailable') }

  try {
    const response = responseMock()
    let forwardedError = null
    await scheduleInterview(
      { body: validBody(), user: { id: studentId } },
      response,
      (error) => { forwardedError = error },
    )

    assert.equal(forwardedError?.message, 'database unavailable')
  } finally {
    Interview.create = originalCreate
    mocked.restore()
  }
})

test('relevant booking duplicate-key error returns HTTP 409', () => {
  const duplicateError = new Error('duplicate key')
  duplicateError.code = 11000
  duplicateError.keyPattern = { interviewer: 1, scheduledAt: 1 }

  assert.equal(isInterviewBookingDuplicateKey(duplicateError), true)
})

test('booking duplicate-key error can be identified by index name', () => {
  const duplicateError = new Error('duplicate key')
  duplicateError.code = 11000
  duplicateError.index = 'interviewer_1_scheduledAt_1'

  assert.equal(isInterviewBookingDuplicateKey(duplicateError), true)
})

test('duplicate key for an unrelated index is not mapped to interviewer conflict', () => {
  const duplicateError = new Error('duplicate key')
  duplicateError.code = 11000
  duplicateError.keyPattern = { student: 1, status: 1 }

  assert.equal(isInterviewBookingDuplicateKey(duplicateError), false)
})

test('relevant booking duplicate-key error from scheduling returns HTTP 409', async () => {
  const duplicateError = new Error('duplicate key')
  duplicateError.code = 11000
  duplicateError.keyPattern = { interviewer: 1, scheduledAt: 1 }
  const mocked = mockTransactionEnvironment({
    interviewer: { _id: interviewerId, name: 'Jane Interviewer', isActive: true },
    createImpl: async () => { throw duplicateError },
  })

  try {
    const response = await schedule()
    assert.equal(response.statusCode, 409)
    assert.equal(response.body.code, 'INTERVIEWER_CONFLICT')
  } finally {
    mocked.restore()
  }
})

test('unrelated duplicate-key error from scheduling is forwarded', async () => {
  const duplicateError = new Error('duplicate key')
  duplicateError.code = 11000
  duplicateError.keyPattern = { student: 1, status: 1 }
  const mocked = mockTransactionEnvironment({
    interviewer: { _id: interviewerId, name: 'Jane Interviewer', isActive: true },
    createImpl: async () => { throw duplicateError },
  })

  try {
    const response = responseMock()
    let forwardedError = null
    await scheduleInterview(
      { body: validBody(), user: { id: studentId } },
      response,
      (error) => { forwardedError = error },
    )

    assert.equal(forwardedError, duplicateError)
  } finally {
    mocked.restore()
  }
})

test('booking conflict is not retried as a database retry operation', async () => {
  const originalStartSession = mongoose.startSession
  const originalFindOneAndUpdate = Interviewer.findOneAndUpdate
  let callbackCalls = 0

  mongoose.startSession = async () => ({
    async withTransaction(operation) {
      callbackCalls += 1
      await operation()
    },
    async endSession() {},
  })
  Interviewer.findOneAndUpdate = async () => ({ _id: interviewerId, isActive: true })

  try {
    await assert.rejects(
      () => withInterviewBookingTransaction(interviewerId, async () => {
        throw new BookingConflictError()
      }),
      BookingConflictError,
    )
    assert.equal(callbackCalls, 1)
  } finally {
    mongoose.startSession = originalStartSession
    Interviewer.findOneAndUpdate = originalFindOneAndUpdate
  }
})

test('inactive interviewer is not retried', async () => {
  const originalStartSession = mongoose.startSession
  const originalFindOneAndUpdate = Interviewer.findOneAndUpdate
  let callbackCalls = 0

  mongoose.startSession = async () => ({
    async withTransaction(operation) {
      callbackCalls += 1
      await operation()
    },
    async endSession() {},
  })
  Interviewer.findOneAndUpdate = async () => null

  try {
    await assert.rejects(
      () => withInterviewBookingTransaction(interviewerId, async () => ({})),
      BookingInterviewerUnavailableError,
    )
    assert.equal(callbackCalls, 1)
  } finally {
    mongoose.startSession = originalStartSession
    Interviewer.findOneAndUpdate = originalFindOneAndUpdate
  }
})

test('complete transaction callback reruns through Mongoose retry support', async () => {
  const originalStartSession = mongoose.startSession
  const originalFindOneAndUpdate = Interviewer.findOneAndUpdate
  let callbackCalls = 0
  let bookingWriteCalls = 0

  mongoose.startSession = async () => ({
    async withTransaction(operation) {
      callbackCalls += 1

      await operation()

      if (callbackCalls === 1) {
        callbackCalls += 1
        await operation()
      }
    },
    async endSession() {},
  })

  Interviewer.findOneAndUpdate = async (_filter, update, options) => {
    bookingWriteCalls += 1
    assert.equal(update.$inc.bookingVersion, 1)
    assert.equal(options.session !== undefined, true)
    return { _id: interviewerId, isActive: true }
  }

  try {
    const result = await withInterviewBookingTransaction(interviewerId, async (_interviewer, session) => {
      assert.equal(session !== undefined, true)
      return { interview: { _id: interviewId }, interviewer: { _id: interviewerId } }
    })

    assert.equal(result.interview._id, interviewId)
  } finally {
    mongoose.startSession = originalStartSession
    Interviewer.findOneAndUpdate = originalFindOneAndUpdate
  }

  assert.equal(callbackCalls, 2)
  assert.equal(bookingWriteCalls, 2)
})

test('unrelated database errors are forwarded and not retried', async () => {
  const originalStartSession = mongoose.startSession
  const originalFindOneAndUpdate = Interviewer.findOneAndUpdate
  let callbackCalls = 0

  mongoose.startSession = async () => ({
    async withTransaction(operation) {
      callbackCalls += 1
      await operation()
    },
    async endSession() {},
  })

  Interviewer.findOneAndUpdate = async () => {
    throw new Error('database unavailable')
  }

  try {
    await assert.rejects(
      () => withInterviewBookingTransaction(interviewerId, async () => ({})),
      /database unavailable/,
    )
    assert.equal(callbackCalls, 1)
  } finally {
    mongoose.startSession = originalStartSession
    Interviewer.findOneAndUpdate = originalFindOneAndUpdate
  }
})

test('cleanup exception does not replace an original booking conflict', async () => {
  const originalStartSession = mongoose.startSession
  const originalFindOneAndUpdate = Interviewer.findOneAndUpdate

  mongoose.startSession = async () => ({
    async withTransaction(operation) {
      await operation()
    },
    async endSession() {
      throw new Error('cleanup failed')
    },
  })
  Interviewer.findOneAndUpdate = async () => ({ _id: interviewerId, isActive: true })

  try {
    await assert.rejects(
      () => withInterviewBookingTransaction(interviewerId, async () => {
        throw new BookingConflictError()
      }),
      BookingConflictError,
    )
  } finally {
    mongoose.startSession = originalStartSession
    Interviewer.findOneAndUpdate = originalFindOneAndUpdate
  }
})

test('cleanup exception is surfaced when there is no original transaction error', async () => {
  const originalStartSession = mongoose.startSession
  const originalFindOneAndUpdate = Interviewer.findOneAndUpdate

  mongoose.startSession = async () => ({
    async withTransaction(operation) {
      await operation()
    },
    async endSession() {
      throw new Error('cleanup failed')
    },
  })
  Interviewer.findOneAndUpdate = async () => ({ _id: interviewerId, isActive: true })

  try {
    await assert.rejects(
      () => withInterviewBookingTransaction(interviewerId, async () => ({ ok: true })),
      /cleanup failed/,
    )
  } finally {
    mongoose.startSession = originalStartSession
    Interviewer.findOneAndUpdate = originalFindOneAndUpdate
  }
})

test('Task 12 list query validation accepts supported parameters', async () => {
  assert.equal((await runInterviewListValidators({ view: 'all', page: '1', limit: '10', sort: 'desc' })).status, 200)
  assert.equal((await runInterviewListValidators({ view: 'upcoming', sort: 'asc' })).status, 200)
  assert.equal((await runInterviewListValidators({ view: 'completed' })).status, 200)
  assert.equal((await runInterviewListValidators({ interviewType: 'Full Stack' })).status, 200)
})

test('Task 12 list query validation rejects invalid or protected parameters', async () => {
  assert.equal((await runInterviewListValidators({ view: 'other' })).status, 400)
  assert.equal((await runInterviewListValidators({ page: '0' })).status, 400)
  assert.equal((await runInterviewListValidators({ limit: '101' })).status, 400)
  assert.equal((await runInterviewListValidators({ sort: 'random' })).status, 400)

  for (const field of ['student', 'studentId', 'interviewerId', 'status', 'scheduledAt', '_id', 'id', 'unexpected']) {
    assert.equal((await runInterviewListValidators({ [field]: 'controlled' })).status, 400)
  }
})

test('Task 12 detail ID validation accepts ObjectIds and rejects invalid IDs', async () => {
  assert.equal((await runInterviewIdValidator(interviewId)).status, 200)
  assert.equal((await runInterviewIdValidator('bad-id')).status, 400)
})

test('My Interviews all view derives ownership from JWT and sorts descending by default', async () => {
  const originalFind = Interview.find
  const originalCount = Interview.countDocuments
  let capturedFilter
  let capturedSort

  Interview.find = (filter) => {
    capturedFilter = filter
    return {
      populate() { return this }, sort(value) { capturedSort = value; return this },
      skip() { return this }, limit() { return this }, lean: async () => [],
    }
  }
  Interview.countDocuments = async () => 0

  try {
    const response = responseMock()
    await listMyInterviews({ query: {}, user: { id: studentId } }, response, () => {})

    assert.equal(response.statusCode, 200)
    assert.equal(String(capturedFilter.student), studentId)
    assert.deepEqual(capturedSort, { scheduledAt: -1 })
    assert.deepEqual(response.body.pagination, { page: 1, limit: 10, total: 0, totalPages: 0 })
  } finally {
    Interview.find = originalFind
    Interview.countDocuments = originalCount
  }
})

test('My Interviews upcoming view filters scheduled future records and sorts ascending by default', async () => {
  const originalFind = Interview.find
  const originalCount = Interview.countDocuments
  let capturedFilter
  let capturedSort

  Interview.find = (filter) => {
    capturedFilter = filter
    return {
      populate() { return this }, sort(value) { capturedSort = value; return this },
      skip() { return this }, limit() { return this }, lean: async () => [],
    }
  }
  Interview.countDocuments = async () => 0

  try {
    const response = responseMock()
    await listMyInterviews({ query: { view: 'upcoming' }, user: { id: studentId } }, response, () => {})

    assert.equal(String(capturedFilter.student), studentId)
    assert.equal(capturedFilter.status, 'scheduled')
    assert.ok(capturedFilter.scheduledAt.$gte instanceof Date)
    assert.deepEqual(capturedSort, { scheduledAt: 1 })
  } finally {
    Interview.find = originalFind
    Interview.countDocuments = originalCount
  }
})

test('My Interviews completed view includes past completed interviews and excludes past scheduled records', async () => {
  const originalFind = Interview.find
  const originalCount = Interview.countDocuments
  let capturedFilter
  let capturedSort

  Interview.find = (filter) => {
    capturedFilter = filter
    return {
      populate() { return this }, sort(value) { capturedSort = value; return this },
      skip() { return this }, limit() { return this }, lean: async () => [],
    }
  }
  Interview.countDocuments = async () => 0

  try {
    const response = responseMock()
    await listMyInterviews({ query: { view: 'completed' }, user: { id: studentId } }, response, () => {})

    assert.equal(String(capturedFilter.student), studentId)
    assert.equal(capturedFilter.status, 'completed')
    assert.ok(capturedFilter.scheduledAt.$lt instanceof Date)
    assert.deepEqual(capturedSort, { scheduledAt: -1 })
  } finally {
    Interview.find = originalFind
    Interview.countDocuments = originalCount
  }
})

test('My Interviews explicit sort overrides view defaults', async () => {
  const originalFind = Interview.find
  const originalCount = Interview.countDocuments
  let capturedSort

  Interview.find = () => ({
    populate() { return this }, sort(value) { capturedSort = value; return this },
    skip() { return this }, limit() { return this }, lean: async () => [],
  })
  Interview.countDocuments = async () => 0

  try {
    const response = responseMock()
    await listMyInterviews({ query: { view: 'upcoming', sort: 'desc' }, user: { id: studentId } }, response, () => {})
    assert.equal(response.statusCode, 200)
    assert.deepEqual(capturedSort, { scheduledAt: -1 })
  } finally {
    Interview.find = originalFind
    Interview.countDocuments = originalCount
  }
})

test('My Interviews pagination applies skip and limit and returns metadata', async () => {
  const originalFind = Interview.find
  const originalCount = Interview.countDocuments
  let capturedSkip
  let capturedLimit

  Interview.find = () => ({
    populate() { return this }, sort() { return this },
    skip(value) { capturedSkip = value; return this },
    limit(value) { capturedLimit = value; return this }, lean: async () => [],
  })
  Interview.countDocuments = async () => 21

  try {
    const response = responseMock()
    await listMyInterviews({ query: { page: '3', limit: '5' }, user: { id: studentId } }, response, () => {})

    assert.equal(capturedSkip, 10)
    assert.equal(capturedLimit, 5)
    assert.deepEqual(response.body.pagination, { page: 3, limit: 5, total: 21, totalPages: 5 })
  } finally {
    Interview.find = originalFind
    Interview.countDocuments = originalCount
  }
})

test('My Interviews response excludes interviewer email and exposes public fields', async () => {
  const originalFind = Interview.find
  const originalCount = Interview.countDocuments

  Interview.find = () => ({
    populate() { return this }, sort() { return this }, skip() { return this }, limit() { return this },
    lean: async () => [{
      _id: interviewId,
      interviewType: 'Frontend', scheduledAt: futureTime,
      durationMinutes: 60, endsAt: new Date(new Date(futureTime).getTime() + 60 * 60 * 1000), status: 'scheduled',
      interviewer: {
        _id: interviewerId, name: 'Jane Interviewer', email: 'private@example.com',
        expertise: ['Frontend'], experience: 5, bio: 'Interview specialist',
      },
    }],
  })
  Interview.countDocuments = async () => 1

  try {
    const response = responseMock()
    await listMyInterviews({ query: {}, user: { id: studentId } }, response, () => {})

    assert.equal(Object.hasOwn(response.body.interviews[0].interviewer, 'email'), false)
    assert.equal(response.body.interviews[0].interviewer.name, 'Jane Interviewer')
  } finally {
    Interview.find = originalFind
    Interview.countDocuments = originalCount
  }
})

test('Owned interview detail derives ownership from JWT and excludes interviewer email', async () => {
  const originalFindOne = Interview.findOne
  let capturedFilter

  Interview.findOne = (filter) => {
    capturedFilter = filter
    return {
      populate() { return this },
      lean: async () => ({
        _id: interviewId, interviewType: 'Backend', scheduledAt: futureTime,
        durationMinutes: 60, endsAt: new Date(new Date(futureTime).getTime() + 60 * 60 * 1000), status: 'scheduled',
        interviewer: {
          _id: interviewerId, name: 'Jane Interviewer', email: 'private@example.com',
          expertise: ['Backend'], experience: 6, bio: 'Backend interviewer',
        },
      }),
    }
  }

  try {
    const response = responseMock()
    await getMyInterview({ params: { id: interviewId }, user: { id: studentId } }, response, () => {})

    assert.equal(response.statusCode, 200)
    assert.equal(String(capturedFilter._id), interviewId)
    assert.equal(String(capturedFilter.student), studentId)
    assert.equal(Object.hasOwn(response.body.interview.interviewer, 'email'), false)
  } finally {
    Interview.findOne = originalFindOne
  }
})

test('Missing or non-owned interview detail returns 404', async () => {
  const originalFindOne = Interview.findOne
  Interview.findOne = () => ({ populate() { return this }, lean: async () => null })

  try {
    const response = responseMock()
    await getMyInterview({ params: { id: interviewId }, user: { id: studentId } }, response, () => {})
    assert.equal(response.statusCode, 404)
  } finally {
    Interview.findOne = originalFindOne
  }
})

test('Task 12 database failures use centralized next(error) behavior', async () => {
  const originalFind = Interview.find
  Interview.find = () => { throw new Error('database unavailable') }

  try {
    const response = responseMock()
    let forwardedError = null
    await listMyInterviews({ query: {}, user: { id: studentId } }, response, (error) => { forwardedError = error })
    assert.equal(forwardedError?.message, 'database unavailable')
  } finally {
    Interview.find = originalFind
  }
})

test('interview routes are registered with the required methods and middleware', () => {
  const postRoute = interviewRoutes.stack.find((layer) =>
    layer.route?.path === '/' && Object.hasOwn(layer.route.methods, 'post'),
  )
  const listRoute = interviewRoutes.stack.find((layer) =>
    layer.route?.path === '/' && Object.hasOwn(layer.route.methods, 'get'),
  )
  const detailRoute = interviewRoutes.stack.find((layer) =>
    layer.route?.path === '/:id' && Object.hasOwn(layer.route.methods, 'get'),
  )

  assert.ok(postRoute)
  assert.ok(listRoute)
  assert.ok(detailRoute)
  assert.equal(postRoute.route.stack.length >= 5, true)
  assert.equal(listRoute.route.stack.length >= 5, true)
  assert.equal(detailRoute.route.stack.length >= 5, true)
})

test('My Interviews interview type filtering applies to the complete result set', async () => {
  const originalFind = Interview.find
  const originalCount = Interview.countDocuments
  let capturedFilter

  Interview.find = (filter) => {
    capturedFilter = filter
    return {
      populate() { return this }, sort() { return this },
      skip() { return this }, limit() { return this }, lean: async () => [],
    }
  }
  Interview.countDocuments = async () => 0

  try {
    const response = responseMock()
    await listMyInterviews({
      query: { view: 'completed', interviewType: 'Backend', page: '2', limit: '10' },
      user: { id: studentId },
    }, response, () => {})

    assert.equal(response.statusCode, 200)
    assert.equal(capturedFilter.interviewType, 'Backend')
    assert.equal(capturedFilter.status, 'completed')
    assert.ok(capturedFilter.scheduledAt.$lt instanceof Date)
  } finally {
    Interview.find = originalFind
    Interview.countDocuments = originalCount
  }
})
