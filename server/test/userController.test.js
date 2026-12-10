import test from 'node:test'
import assert from 'node:assert/strict'
import { validationResult } from 'express-validator'

import User from '../models/User.js'
import { validateRequest } from '../middleware/validateRequest.js'
import { profileUpdateValidator } from '../validators/profileValidator.js'
import { getProfile, updateProfile } from '../controllers/userController.js'

const userId = '507f1f77bcf86cd799439011'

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

async function runProfileValidators(body) {
  const request = { body }
  const response = responseMock()

  for (const middleware of [...profileUpdateValidator, validateRequest]) {
    let nextCalled = false
    await middleware(request, response, () => {
      nextCalled = true
    })

    if (!nextCalled) break
  }

  if (response.statusCode === 200) {
    const result = validationResult(request)
    return { status: result.isEmpty() ? 200 : 400, body: response.body }
  }

  return { status: response.statusCode, body: response.body }
}

function mockFindOneAndUpdate(implementation) {
  const original = User.findOneAndUpdate
  User.findOneAndUpdate = implementation
  return () => {
    User.findOneAndUpdate = original
  }
}

test('clearing contact uses $unset and omits $set.contact', async () => {
  let capturedUpdate
  const restore = mockFindOneAndUpdate(async (filter, update, options) => {
    capturedUpdate = update
    assert.deepEqual(filter, { _id: userId })
    assert.deepEqual(options, { new: true, runValidators: true })
    return {
      _id: userId,
      name: 'Student',
      email: 'student@example.com',
      dob: new Date('2000-01-01'),
      role: 'student',
    }
  })

  try {
    const response = responseMock()
    await updateProfile(
      { body: { contact: '' }, user: { id: userId } },
      response,
      () => {},
    )

    assert.equal(response.statusCode, 200)
    assert.deepEqual(capturedUpdate, { $unset: { contact: '' } })
  } finally {
    restore()
  }
})

test('clearing DOB uses $unset and omits $set.dob', async () => {
  let capturedUpdate
  const restore = mockFindOneAndUpdate(async (_filter, update) => {
    capturedUpdate = update
    return {
      _id: userId,
      name: 'Student',
      email: 'student@example.com',
      contact: '+919876543210',
      role: 'student',
    }
  })

  try {
    const response = responseMock()
    await updateProfile(
      { body: { dob: '' }, user: { id: userId } },
      response,
      () => {},
    )

    assert.equal(response.statusCode, 200)
    assert.deepEqual(capturedUpdate, { $unset: { dob: '' } })
  } finally {
    restore()
  }
})

test('valid contact is added to $set', async () => {
  let capturedUpdate
  const restore = mockFindOneAndUpdate(async (_filter, update) => {
    capturedUpdate = update
    return {
      _id: userId,
      name: 'Student',
      email: 'student@example.com',
      contact: '+919876543210',
      dob: new Date('2000-01-01'),
      role: 'student',
    }
  })

  try {
    const body = { contact: '+919876543210' }
    assert.equal((await runProfileValidators(body)).status, 200)

    const response = responseMock()
    await updateProfile({ body, user: { id: userId } }, response, () => {})

    assert.equal(response.statusCode, 200)
    assert.deepEqual(capturedUpdate, { $set: { contact: '+919876543210' } })
  } finally {
    restore()
  }
})

test('valid DOB is added to $set', async () => {
  let capturedUpdate
  const restore = mockFindOneAndUpdate(async (_filter, update) => {
    capturedUpdate = update
    return {
      _id: userId,
      name: 'Student',
      email: 'student@example.com',
      contact: '+919876543210',
      dob: new Date('2000-01-01'),
      role: 'student',
    }
  })

  try {
    const body = { dob: '2000-01-01' }
    assert.equal((await runProfileValidators(body)).status, 200)

    const response = responseMock()
    await updateProfile({ body, user: { id: userId } }, response, () => {})

    assert.equal(response.statusCode, 200)
    assert.deepEqual(capturedUpdate, { $set: { dob: '2000-01-01' } })
  } finally {
    restore()
  }
})

test('omitted contact and DOB are preserved', async () => {
  let capturedUpdate
  const restore = mockFindOneAndUpdate(async (_filter, update) => {
    capturedUpdate = update
    return {
      _id: userId,
      name: 'Updated Name',
      email: 'student@example.com',
      contact: '+919876543210',
      dob: new Date('2000-01-01'),
      role: 'student',
    }
  })

  try {
    const body = { name: 'Updated Name' }
    assert.equal((await runProfileValidators(body)).status, 200)

    const response = responseMock()
    await updateProfile({ body, user: { id: userId } }, response, () => {})

    assert.equal(response.statusCode, 200)
    assert.deepEqual(capturedUpdate, { $set: { name: 'Updated Name' } })
  } finally {
    restore()
  }
})

test('empty profile update is rejected', async () => {
  const result = await runProfileValidators({})
  assert.equal(result.status, 400)
})

test('unsupported-only profile update is rejected', async () => {
  const result = await runProfileValidators({ timezone: 'UTC', avatar: 'user.png' })
  assert.equal(result.status, 400)
})

test('protected fields are rejected', async () => {
  for (const field of ['email', 'password', 'role', 'id']) {
    const result = await runProfileValidators({ [field]: 'controlled' })
    assert.equal(result.status, 400)
  }
})

test('nonexistent user returns 404', async () => {
  const restore = mockFindOneAndUpdate(async () => null)

  try {
    const response = responseMock()
    await updateProfile(
      { body: { contact: '' }, user: { id: userId } },
      response,
      () => {},
    )

    assert.equal(response.statusCode, 404)
    assert.equal(response.body.message, 'User not found.')
  } finally {
    restore()
  }
})

test('database errors are forwarded to centralized error handling', async () => {
  const restore = mockFindOneAndUpdate(async () => {
    throw new Error('database unavailable')
  })

  try {
    const response = responseMock()
    let forwardedError = null

    await updateProfile(
      { body: { dob: '' }, user: { id: userId } },
      response,
      (error) => {
        forwardedError = error
      },
    )

    assert.equal(forwardedError?.message, 'database unavailable')
  } finally {
    restore()
  }
})
