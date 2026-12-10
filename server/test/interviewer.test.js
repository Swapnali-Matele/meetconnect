import test from 'node:test'
import assert from 'node:assert/strict'
import jwt from 'jsonwebtoken'
import { validationResult } from 'express-validator'

import Interviewer from '../models/Interviewer.js'
import User from '../models/User.js'
import { authenticate, authorize } from '../middleware/authMiddleware.js'
import { validateRequest } from '../middleware/validateRequest.js'
import {
  createInterviewer,
  listInterviewers,
  getInterviewer,
  updateInterviewer,
  updateInterviewerStatus,
} from '../controllers/interviewerController.js'
import {
  interviewerCreateValidator,
  interviewerUpdateValidator,
  interviewerStatusValidator,
  interviewerIdValidator,
} from '../validators/interviewerValidator.js'
import authRoutes from '../routes/authRoutes.js'
import userRoutes from '../routes/userRoutes.js'
import interviewerRoutes from '../routes/interviewerRoutes.js'

const validId = '507f1f77bcf86cd799439011'

function responseMock() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      this.body = body
      return this
    },
  }
}

async function runValidators(validators, body = {}, params = {}) {
  const request = { body, params }
  const response = responseMock()

  for (const middleware of [...validators, validateRequest]) {
    let nextCalled = false
    await middleware(request, response, () => {
      nextCalled = true
    })

    if (!nextCalled) {
      break
    }
  }

  if (response.statusCode === 200) {
    const result = validationResult(request)
    return { status: result.isEmpty() ? 200 : 400, result }
  }

  return { status: response.statusCode, body: response.body }
}

function mockAuthorization(role) {
  const request = role ? { user: { id: validId, role } } : {}
  const response = responseMock()
  let nextCalled = false

  return authorize('admin')(request, response, () => {
    nextCalled = true
  }).then?.(undefined) || { request, response, nextCalled }
}

const baseInterviewer = {
  _id: validId,
  name: 'Jane Interviewer',
  email: 'jane@example.com',
  expertise: ['Frontend'],
  experience: 5,
  bio: 'Interview specialist',
  isActive: true,
}

test('authentication middleware rejects missing tokens', async () => {
  const request = { headers: {} }
  const response = responseMock()
  let nextCalled = false

  await authenticate(request, response, () => {
    nextCalled = true
  })

  assert.equal(response.statusCode, 401)
  assert.equal(nextCalled, false)
})

test('authentication middleware accepts a valid token and loads the database user', async () => {
  const originalFindById = User.findById
  const previousSecret = process.env.JWT_SECRET
  process.env.JWT_SECRET = 'isolated-node-test-secret'

  User.findById = async () => ({
    _id: validId,
    name: 'Admin User',
    email: 'admin@example.com',
    role: 'admin',
    password: 'must-not-be-exposed',
  })

  const token = jwt.sign(
    { id: validId, role: 'admin' },
    process.env.JWT_SECRET,
    { expiresIn: '1h' },
  )
  const request = { headers: { authorization: `Bearer ${token}` } }
  const response = responseMock()
  let nextCalled = false

  await authenticate(request, response, () => {
    nextCalled = true
  })

  assert.equal(nextCalled, true)
  assert.equal(request.user.role, 'admin')
  assert.equal(Object.hasOwn(request.user, 'password'), false)

  User.findById = originalFindById
  if (previousSecret === undefined) delete process.env.JWT_SECRET
  else process.env.JWT_SECRET = previousSecret
})

test('admin role is permitted and student role is forbidden', async () => {
  const adminRequest = { user: { id: validId, role: 'admin' } }
  const adminResponse = responseMock()
  let adminNext = false
  authorize('admin')(adminRequest, adminResponse, () => {
    adminNext = true
  })
  assert.equal(adminNext, true)

  const studentRequest = { user: { id: validId, role: 'student' } }
  const studentResponse = responseMock()
  let studentNext = false
  authorize('admin')(studentRequest, studentResponse, () => {
    studentNext = true
  })
  assert.equal(studentResponse.statusCode, 403)
  assert.equal(studentNext, false)
})

test('valid create data is normalized and created', async () => {
  const originalFindOne = Interviewer.findOne
  const originalCreate = Interviewer.create

  Interviewer.findOne = () => ({ select: async () => null })
  Interviewer.create = async (data) => ({
    _id: validId,
    isActive: true,
    ...data,
  })

  const response = responseMock()
  await createInterviewer(
    {
      body: {
        name: 'Jane Interviewer',
        email: ' Jane@Example.com ',
        expertise: [' Frontend '],
        experience: 5,
        bio: 'Interview specialist',
      },
    },
    response,
    () => {},
  )

  assert.equal(response.statusCode, 201)
  assert.equal(response.body.interviewer.email, 'jane@example.com')
  assert.deepEqual(response.body.interviewer.expertise, ['Frontend'])

  Interviewer.findOne = originalFindOne
  Interviewer.create = originalCreate
})

test('duplicate create email returns 409', async () => {
  const originalFindOne = Interviewer.findOne

  Interviewer.findOne = () => ({
    select: async () => ({ _id: validId }),
  })

  const response = responseMock()
  await createInterviewer(
    { body: { name: 'Jane', email: 'jane@example.com' } },
    response,
    () => {},
  )

  assert.equal(response.statusCode, 409)

  Interviewer.findOne = originalFindOne
})

test('MongoDB duplicate-key create and update errors return 409', async () => {
  const originalFindOne = Interviewer.findOne
  const originalCreate = Interviewer.create
  const originalFindOneAndUpdate = Interviewer.findOneAndUpdate

  Interviewer.findOne = () => ({
    select: async () => null,
  })

  Interviewer.create = async () => {
    const error = new Error('duplicate')
    error.code = 11000
    throw error
  }

  let response = responseMock()
  await createInterviewer(
    { body: { name: 'Jane', email: 'duplicate@example.com' } },
    response,
    () => {},
  )
  assert.equal(response.statusCode, 409)

  Interviewer.findOneAndUpdate = async () => {
    const error = new Error('duplicate')
    error.code = 11000
    throw error
  }

  response = responseMock()
  await updateInterviewer(
    { params: { id: validId }, body: { email: 'duplicate@example.com' } },
    response,
    () => {},
  )
  assert.equal(response.statusCode, 409)

  Interviewer.findOne = originalFindOne
  Interviewer.create = originalCreate
  Interviewer.findOneAndUpdate = originalFindOneAndUpdate
})

test('create validators reject invalid fields', async () => {
  const invalidCases = [
    [{ name: ' ', email: 'jane@example.com' }, 'name'],
    [{ name: 'Jane', email: 'invalid-email' }, 'email'],
    [{ name: 'Jane', email: 'jane@example.com', expertise: [''] }, 'expertise'],
    [{ name: 'Jane', email: 'jane@example.com', experience: -1 }, 'experience'],
  ]

  for (const [body, field] of invalidCases) {
    const result = await runValidators(interviewerCreateValidator, body)
    assert.equal(result.status, 400)
  }

  const protectedResult = await runValidators(interviewerCreateValidator, {
    name: 'Jane',
    email: 'jane@example.com',
    isActive: false,
  })
  assert.equal(protectedResult.status, 400)
})

test('update rejects empty, whitespace, protected and unsupported fields', async () => {
  const empty = await runValidators(interviewerUpdateValidator, {})
  assert.equal(empty.status, 400)

  const whitespaceName = await runValidators(interviewerUpdateValidator, { name: '   ' })
  assert.equal(whitespaceName.status, 400)

  const whitespaceEmail = await runValidators(interviewerUpdateValidator, { email: '   ' })
  assert.equal(whitespaceEmail.status, 400)

  const whitespaceExpertise = await runValidators(interviewerUpdateValidator, {
    expertise: ['   '],
  })
  assert.equal(whitespaceExpertise.status, 400)

  const protectedResult = await runValidators(interviewerUpdateValidator, { isActive: false })
  assert.equal(protectedResult.status, 400)

  const unsupported = await runValidators(interviewerUpdateValidator, { password: 'secret' })
  assert.equal(unsupported.status, 400)
})

test('legitimate partial updates pass validation', async () => {
  const result = await runValidators(interviewerUpdateValidator, {
    expertise: ['Backend'],
  })
  assert.equal(result.status, 200)
})

test('ObjectId validation rejects invalid IDs before database operations', async () => {
  const result = await runValidators(interviewerIdValidator, {}, { id: 'invalid-id' })
  assert.equal(result.status, 400)
})

test('active-only listing excludes inactive records and email', async () => {
  const originalFind = Interviewer.find

  Interviewer.find = async (filter) => {
    assert.deepEqual(filter, { isActive: true })
    return [baseInterviewer]
  }

  const response = responseMock()
  await listInterviewers({}, response, () => {})

  assert.equal(response.statusCode, 200)
  assert.equal(response.body.interviewers.length, 1)
  assert.equal(Object.hasOwn(response.body.interviewers[0], 'email'), false)

  Interviewer.find = originalFind
})

test('empty listing result returns an empty array', async () => {
  const originalFind = Interviewer.find
  Interviewer.find = async () => []

  const response = responseMock()
  await listInterviewers({}, response, () => {})

  assert.equal(response.statusCode, 200)
  assert.deepEqual(response.body.interviewers, [])

  Interviewer.find = originalFind
})

test('active detail retrieval works and excludes email', async () => {
  const originalFindOne = Interviewer.findOne
  Interviewer.findOne = async (filter) => {
    assert.equal(filter.isActive, true)
    return baseInterviewer
  }

  const response = responseMock()
  await getInterviewer({ params: { id: validId } }, response, () => {})

  assert.equal(response.statusCode, 200)
  assert.equal(Object.hasOwn(response.body.interviewer, 'email'), false)

  Interviewer.findOne = originalFindOne
})

test('inactive or missing detail returns 404', async () => {
  const originalFindOne = Interviewer.findOne
  Interviewer.findOne = async () => null

  const response = responseMock()
  await getInterviewer({ params: { id: validId } }, response, () => {})

  assert.equal(response.statusCode, 404)

  Interviewer.findOne = originalFindOne
})

test('admin update applies partial fields and normalizes email', async () => {
  const originalFindOneAndUpdate = Interviewer.findOneAndUpdate
  Interviewer.findOneAndUpdate = async (filter, update) => {
    assert.equal(String(filter._id), validId)
    return {
      ...baseInterviewer,
      ...update.$set,
    }
  }

  const response = responseMock()
  await updateInterviewer(
    {
      params: { id: validId },
      body: { name: 'Updated Name', email: ' NEW@Example.com ' },
    },
    response,
    () => {},
  )

  assert.equal(response.statusCode, 200)
  assert.equal(response.body.interviewer.name, 'Updated Name')
  assert.equal(response.body.interviewer.email, 'new@example.com')

  Interviewer.findOneAndUpdate = originalFindOneAndUpdate
})

test('missing update and status records return 404', async () => {
  const originalFindOneAndUpdate = Interviewer.findOneAndUpdate
  const originalFindByIdAndUpdate = Interviewer.findByIdAndUpdate

  Interviewer.findOneAndUpdate = async () => null
  let response = responseMock()
  await updateInterviewer(
    { params: { id: validId }, body: { name: 'Missing' } },
    response,
    () => {},
  )
  assert.equal(response.statusCode, 404)

  Interviewer.findByIdAndUpdate = async () => null
  response = responseMock()
  await updateInterviewerStatus(
    { params: { id: validId }, body: { isActive: false } },
    response,
    () => {},
  )
  assert.equal(response.statusCode, 404)

  Interviewer.findOneAndUpdate = originalFindOneAndUpdate
  Interviewer.findByIdAndUpdate = originalFindByIdAndUpdate
})

test('status changes preserve the record and accept only booleans', async () => {
  const originalFindByIdAndUpdate = Interviewer.findByIdAndUpdate

  Interviewer.findByIdAndUpdate = async (id, update) => ({
    ...baseInterviewer,
    isActive: update.$set.isActive,
  })

  let response = responseMock()
  await updateInterviewerStatus(
    { params: { id: validId }, body: { isActive: false } },
    response,
    () => {},
  )
  assert.equal(response.statusCode, 200)
  assert.equal(response.body.interviewer.isActive, false)

  response = responseMock()
  await updateInterviewerStatus(
    { params: { id: validId }, body: { isActive: true } },
    response,
    () => {},
  )
  assert.equal(response.statusCode, 200)
  assert.equal(response.body.interviewer.isActive, true)

  const stringTrue = await runValidators(interviewerStatusValidator, { isActive: 'true' })
  assert.equal(stringTrue.status, 400)

  const extraField = await runValidators(interviewerStatusValidator, {
    isActive: true,
    name: 'Jane',
  })
  assert.equal(extraField.status, 400)

  Interviewer.findByIdAndUpdate = originalFindByIdAndUpdate
})

test('existing health, auth and user profile routes remain registered', () => {
  const summarize = (router) =>
    router.stack.map((layer) => ({
      path: layer.route?.path,
      methods: layer.route ? Object.keys(layer.route.methods) : [],
    }))

  assert.deepEqual(summarize(authRoutes), [
    { path: '/signup', methods: ['post'] },
    { path: '/login', methods: ['post'] },
  ])

  assert.deepEqual(summarize(userRoutes), [
    { path: '/profile', methods: ['get'] },
    { path: '/profile', methods: ['put'] },
  ])

  assert.deepEqual(summarize(interviewerRoutes).map(({ path, methods }) => ({ path, methods })), [
    { path: '/', methods: ['post'] },
    { path: '/', methods: ['get'] },
    { path: '/:id', methods: ['get'] },
    { path: '/:id', methods: ['put'] },
    { path: '/:id/status', methods: ['patch'] },
  ])
})
