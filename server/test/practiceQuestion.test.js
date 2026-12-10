import test from 'node:test'
import assert from 'node:assert/strict'

import PracticeQuestion from '../models/PracticeQuestion.js'
import { authenticate } from '../middleware/authMiddleware.js'
import { validateRequest } from '../middleware/validateRequest.js'
import { practiceQuestionListValidator } from '../validators/practiceQuestionValidator.js'
import { listPracticeQuestions } from '../controllers/practiceQuestionController.js'
import practiceQuestionRoutes from '../routes/practiceQuestionRoutes.js'

function responseMock() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this },
    json(body) { this.body = body; return this },
  }
}

async function runListValidators(query) {
  const request = { query }
  const response = responseMock()

  for (const middleware of [...practiceQuestionListValidator, validateRequest]) {
    let nextCalled = false
    await middleware(request, response, () => { nextCalled = true })
    if (!nextCalled) break
  }

  return { status: response.statusCode, body: response.body }
}

function mockQuestionList({ questions = [], total = 0, onFind, onCount } = {}) {
  const originalFind = PracticeQuestion.find
  const originalCount = PracticeQuestion.countDocuments

  PracticeQuestion.find = (filter) => {
    if (onFind) onFind(filter)

    return {
      select() { return this },
      sort(value) {
        if (onFind) onFind.filterSort = value
        return this
      },
      skip(value) {
        if (onFind) onFind.filterSkip = value
        return this
      },
      limit(value) {
        if (onFind) onFind.filterLimit = value
        return this
      },
      lean: async () => questions,
    }
  }

  PracticeQuestion.countDocuments = async (filter) => {
    if (onCount) onCount(filter)
    return total
  }

  return {
    restore() {
      PracticeQuestion.find = originalFind
      PracticeQuestion.countDocuments = originalCount
    },
  }
}

test('practice question validators accept supported category, difficulty and page', async () => {
  assert.equal((await runListValidators({
    category: 'Frontend',
    difficulty: 'Beginner',
    page: '2',
  })).status, 200)

  assert.equal((await runListValidators({ page: '1' })).status, 200)
})

test('practice question validators reject invalid category, difficulty and page', async () => {
  assert.equal((await runListValidators({ category: 'Other' })).status, 400)
  assert.equal((await runListValidators({ difficulty: 'Expert' })).status, 400)
  assert.equal((await runListValidators({ page: '0' })).status, 400)
  assert.equal((await runListValidators({ page: 'not-a-number' })).status, 400)
})

test('practice question validators reject unsupported and protected fields', async () => {
  for (const field of ['answer', 'isActive', '_id', 'id', 'tags', 'unexpected']) {
    assert.equal((await runListValidators({ [field]: 'controlled' })).status, 400)
  }
})

test('authentication is required for practice question listing', async () => {
  const response = responseMock()
  let nextCalled = false

  await authenticate({ headers: {} }, response, () => { nextCalled = true })

  assert.equal(response.statusCode, 401)
  assert.equal(nextCalled, false)
})

test('practice question listing always filters active records', async () => {
  let capturedFilter
  const mocked = mockQuestionList({
    onFind: (filter) => { capturedFilter = filter },
  })

  try {
    const response = responseMock()
    await listPracticeQuestions(
      { query: {} },
      response,
      () => {},
    )

    assert.equal(response.statusCode, 200)
    assert.equal(capturedFilter.isActive, true)
  } finally {
    mocked.restore()
  }
})

test('practice question listing applies category and difficulty filters', async () => {
  let capturedFilter
  const mocked = mockQuestionList({
    onFind: (filter) => { capturedFilter = filter },
  })

  try {
    const response = responseMock()
    await listPracticeQuestions(
      { query: { category: 'Backend', difficulty: 'Advanced' } },
      response,
      () => {},
    )

    assert.deepEqual(capturedFilter, {
      isActive: true,
      category: 'Backend',
      difficulty: 'Advanced',
    })
  } finally {
    mocked.restore()
  }
})

test('practice question listing uses fixed 10-item pages and stable newest sorting', async () => {
  let capturedSort
  let capturedSkip
  let capturedLimit

  const originalFind = PracticeQuestion.find
  const originalCount = PracticeQuestion.countDocuments

  PracticeQuestion.find = () => ({
    select() { return this },
    sort(value) { capturedSort = value; return this },
    skip(value) { capturedSkip = value; return this },
    limit(value) { capturedLimit = value; return this },
    lean: async () => [],
  })
  PracticeQuestion.countDocuments = async () => 25

  try {
    const response = responseMock()
    await listPracticeQuestions(
      { query: { page: '3' } },
      response,
      () => {},
    )

    assert.deepEqual(capturedSort, { createdAt: -1, _id: -1 })
    assert.equal(capturedSkip, 20)
    assert.equal(capturedLimit, 10)
    assert.deepEqual(response.body.pagination, {
      page: 3,
      limit: 10,
      total: 25,
      totalPages: 3,
    })
  } finally {
    PracticeQuestion.find = originalFind
    PracticeQuestion.countDocuments = originalCount
  }
})

test('practice question listing defaults to page 1', async () => {
  let capturedSkip
  const originalFind = PracticeQuestion.find
  const originalCount = PracticeQuestion.countDocuments

  PracticeQuestion.find = () => ({
    select() { return this },
    sort() { return this },
    skip(value) { capturedSkip = value; return this },
    limit() { return this },
    lean: async () => [],
  })
  PracticeQuestion.countDocuments = async () => 0

  try {
    const response = responseMock()
    await listPracticeQuestions({ query: {} }, response, () => {})

    assert.equal(capturedSkip, 0)
    assert.equal(response.body.pagination.page, 1)
  } finally {
    PracticeQuestion.find = originalFind
    PracticeQuestion.countDocuments = originalCount
  }
})

test('practice question response excludes answer, isActive and internal fields', async () => {
  const mocked = mockQuestionList({
    questions: [{
      _id: '507f1f77bcf86cd799439011',
      question: 'Explain closures.',
      answer: 'A private lexical environment.',
      category: 'Frontend',
      difficulty: 'Intermediate',
      tags: ['JavaScript'],
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    }],
    total: 1,
  })

  try {
    const response = responseMock()
    await listPracticeQuestions({ query: {} }, response, () => {})

    assert.equal(response.statusCode, 200)
    assert.equal(response.body.questions.length, 1)

    const question = response.body.questions[0]
    assert.deepEqual(Object.keys(question).sort(), ['category', 'difficulty', 'id', 'question', 'tags'].sort())
    assert.equal(Object.hasOwn(question, 'answer'), false)
    assert.equal(Object.hasOwn(question, 'isActive'), false)
    assert.equal(Object.hasOwn(question, 'createdAt'), false)
  } finally {
    mocked.restore()
  }
})

test('practice question listing returns an empty array for no matches', async () => {
  const mocked = mockQuestionList({ questions: [], total: 0 })

  try {
    const response = responseMock()
    await listPracticeQuestions(
      { query: { category: 'Behavioural' } },
      response,
      () => {},
    )

    assert.equal(response.statusCode, 200)
    assert.deepEqual(response.body.questions, [])
    assert.equal(response.body.pagination.total, 0)
    assert.equal(response.body.pagination.totalPages, 0)
  } finally {
    mocked.restore()
  }
})

test('practice question database failures use centralized next(error)', async () => {
  const originalFind = PracticeQuestion.find
  PracticeQuestion.find = () => {
    throw new Error('database unavailable')
  }

  try {
    const response = responseMock()
    let forwardedError = null

    await listPracticeQuestions(
      { query: {} },
      response,
      (error) => { forwardedError = error },
    )

    assert.equal(forwardedError?.message, 'database unavailable')
  } finally {
    PracticeQuestion.find = originalFind
  }
})

test('practice question route is registered and requires authentication', () => {
  const route = practiceQuestionRoutes.stack.find((layer) =>
    layer.route?.path === '/',
  )

  assert.ok(route)
  assert.equal(Object.hasOwn(route.route.methods, 'get'), true)
  assert.equal(route.route.stack.length >= 3, true)
})
