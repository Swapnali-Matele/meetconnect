import test from 'node:test'
import assert from 'node:assert/strict'

import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { validationResult } from 'express-validator'

import User from '../models/User.js'
import { signup, login } from '../controllers/authController.js'
import { validateRequest } from '../middleware/validateRequest.js'
import { signupValidator, loginValidator } from '../validators/authValidator.js'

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

async function runValidators(validators, body) {
  const request = { body }
  const response = responseMock()

  for (const middleware of [...validators, validateRequest]) {
    let nextCalled = false
    await middleware(request, response, () => {
      nextCalled = true
    })

    if (!nextCalled) break
  }

  if (response.statusCode === 200) {
    const result = validationResult(request)
    return {
      status: result.isEmpty() ? 200 : 400,
      body: response.body,
      request,
    }
  }

  return { status: response.statusCode, body: response.body, request }
}

function restoreProperties(originals) {
  for (const [object, key, value] of originals) {
    object[key] = value
  }
}

function mockProperty(object, key, value) {
  const original = object[key]
  object[key] = value
  return [object, key, original]
}

const baseUser = {
  _id: validId,
  name: 'Student User',
  email: 'student@example.com',
  contact: '+919876543210',
  dob: new Date('2000-01-01'),
  role: 'student',
}

 test('successful signup creates a student and returns public fields', async () => {
  const originals = []
  originals.push(mockProperty(User, 'findOne', () => ({ select: async () => null })))
  originals.push(mockProperty(User, 'create', async (data) => ({ _id: validId, ...data })))
  originals.push(mockProperty(bcrypt, 'hash', async () => 'hashed-password'))

  try {
    const response = responseMock()
    await signup(
      {
        body: {
          name: 'Student User',
          email: 'student@example.com',
          password: 'password123',
          contact: '+919876543210',
          dob: '2000-01-01',
        },
      },
      response,
      () => {},
    )

    assert.equal(response.statusCode, 201)
    assert.equal(response.body.message, 'Student account created successfully.')
    assert.equal(response.body.user.id, validId)
    assert.equal(response.body.user.role, 'student')
  } finally {
    restoreProperties(originals)
  }
})

test('signup normalizes mixed-case and whitespace email', async () => {
  let capturedEmail
  const originals = []
  originals.push(mockProperty(User, 'findOne', (filter) => {
    capturedEmail = filter.email
    return { select: async () => null }
  }))
  originals.push(mockProperty(User, 'create', async (data) => ({ _id: validId, ...data })))
  originals.push(mockProperty(bcrypt, 'hash', async () => 'hashed-password'))

  try {
    const response = responseMock()
    await signup(
      { body: { name: 'Student', email: '  Student@Example.COM  ', password: 'password123' } },
      response,
      () => {},
    )

    assert.equal(response.statusCode, 201)
    assert.equal(capturedEmail, 'student@example.com')
    assert.equal(response.body.user.email, 'student@example.com')
  } finally {
    restoreProperties(originals)
  }
})

test('signup hashes passwords with bcrypt cost 10', async () => {
  const originals = []
  let capturedPassword
  let capturedCost

  originals.push(mockProperty(User, 'findOne', () => ({ select: async () => null })))
  originals.push(mockProperty(User, 'create', async (data) => ({ _id: validId, ...data })))
  originals.push(mockProperty(bcrypt, 'hash', async (password, cost) => {
    capturedPassword = password
    capturedCost = cost
    return 'hashed-password'
  }))

  try {
    const response = responseMock()
    await signup(
      { body: { name: 'Student', email: 'student@example.com', password: 'password123' } },
      response,
      () => {},
    )

    assert.equal(response.statusCode, 201)
    assert.equal(capturedPassword, 'password123')
    assert.equal(capturedCost, 10)
  } finally {
    restoreProperties(originals)
  }
})

test('signup always creates the user with the student role', async () => {
  let createdData
  const originals = []
  originals.push(mockProperty(User, 'findOne', () => ({ select: async () => null })))
  originals.push(mockProperty(User, 'create', async (data) => {
    createdData = data
    return { _id: validId, ...data }
  }))
  originals.push(mockProperty(bcrypt, 'hash', async () => 'hashed-password'))

  try {
    const response = responseMock()
    await signup(
      { body: { name: 'Student', email: 'student@example.com', password: 'password123', role: 'admin' } },
      response,
      () => {},
    )

    assert.equal(response.statusCode, 201)
    assert.equal(createdData.role, 'student')
  } finally {
    restoreProperties(originals)
  }
})

test('signup returns 409 when email already exists', async () => {
  const originals = []
  originals.push(mockProperty(User, 'findOne', () => ({
    select: async () => ({ _id: validId }),
  })))

  try {
    const response = responseMock()
    await signup(
      { body: { name: 'Student', email: 'student@example.com', password: 'password123' } },
      response,
      () => {},
    )

    assert.equal(response.statusCode, 409)
    assert.equal(response.body.message, 'An account with this email already exists.')
  } finally {
    restoreProperties(originals)
  }
})

test('signup maps MongoDB duplicate-key 11000 to 409', async () => {
  const originals = []
  originals.push(mockProperty(User, 'findOne', () => ({ select: async () => null })))
  originals.push(mockProperty(bcrypt, 'hash', async () => 'hashed-password'))
  originals.push(mockProperty(User, 'create', async () => {
    const error = new Error('duplicate key')
    error.code = 11000
    throw error
  }))

  try {
    const response = responseMock()
    await signup(
      { body: { name: 'Student', email: 'student@example.com', password: 'password123' } },
      response,
      () => {},
    )

    assert.equal(response.statusCode, 409)
    assert.equal(response.body.message, 'An account with this email already exists.')
  } finally {
    restoreProperties(originals)
  }
})

test('signup public response excludes password', async () => {
  const originals = []
  originals.push(mockProperty(User, 'findOne', () => ({ select: async () => null })))
  originals.push(mockProperty(bcrypt, 'hash', async () => 'hashed-password'))
  originals.push(mockProperty(User, 'create', async (data) => ({
    _id: validId,
    password: 'hashed-password',
    ...data,
  })))

  try {
    const response = responseMock()
    await signup(
      { body: { name: 'Student', email: 'student@example.com', password: 'password123' } },
      response,
      () => {},
    )

    assert.equal(Object.hasOwn(response.body.user, 'password'), false)
  } finally {
    restoreProperties(originals)
  }
})

test('signup forwards database and unexpected errors', async () => {
  const originals = []
  originals.push(mockProperty(User, 'findOne', () => {
    throw new Error('database unavailable')
  }))

  try {
    const response = responseMock()
    let forwardedError = null

    await signup(
      { body: { name: 'Student', email: 'student@example.com', password: 'password123' } },
      response,
      (error) => {
        forwardedError = error
      },
    )

    assert.equal(forwardedError?.message, 'database unavailable')
  } finally {
    restoreProperties(originals)
  }
})

test('signup validation rejects required and invalid fields', async () => {
  assert.equal((await runValidators(signupValidator, {})).status, 400)
  assert.equal((await runValidators(signupValidator, { name: ' ', email: 'bad', password: 'short' })).status, 400)
  assert.equal((await runValidators(signupValidator, {
    name: 'Student',
    email: 'student@example.com',
    password: 'password123',
    contact: '12345',
  })).status, 400)
  assert.equal((await runValidators(signupValidator, {
    name: 'Student',
    email: 'student@example.com',
    password: 'password123',
    dob: '2999-01-01',
  })).status, 400)

  const valid = await runValidators(signupValidator, {
    name: 'Student',
    email: '  Student@Example.COM  ',
    password: 'password123',
  })
  assert.equal(valid.status, 200)
})

test('successful login returns a token and public user fields', async () => {
  const originals = []
  originals.push(mockProperty(User, 'findOne', () => ({
    select: async () => baseUser,
  })))
  originals.push(mockProperty(bcrypt, 'compare', async () => true))
  originals.push(mockProperty(jwt, 'sign', () => 'signed-token'))

  const previousSecret = process.env.JWT_SECRET
  process.env.JWT_SECRET = 'isolated-auth-test-secret'

  try {
    const response = responseMock()
    await login(
      { body: { email: 'student@example.com', password: 'password123' } },
      response,
      () => {},
    )

    assert.equal(response.statusCode, 200)
    assert.equal(response.body.message, 'Login successful.')
    assert.equal(response.body.token, 'signed-token')
    assert.equal(Object.hasOwn(response.body.user, 'password'), false)
  } finally {
    restoreProperties(originals)
    if (previousSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = previousSecret
  }
})

test('login normalizes mixed-case and whitespace email', async () => {
  let capturedEmail
  const originals = []
  originals.push(mockProperty(User, 'findOne', (filter) => {
    capturedEmail = filter.email
    return { select: async () => baseUser }
  }))
  originals.push(mockProperty(bcrypt, 'compare', async () => true))
  originals.push(mockProperty(jwt, 'sign', () => 'signed-token'))

  const previousSecret = process.env.JWT_SECRET
  process.env.JWT_SECRET = 'isolated-auth-test-secret'

  try {
    const response = responseMock()
    await login(
      { body: { email: '  Student@Example.COM  ', password: 'password123' } },
      response,
      () => {},
    )

    assert.equal(response.statusCode, 200)
    assert.equal(capturedEmail, 'student@example.com')
  } finally {
    restoreProperties(originals)
    if (previousSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = previousSecret
  }
})

test('login lookup selects the password field', async () => {
  let selectedField
  const originals = []
  originals.push(mockProperty(User, 'findOne', () => ({
    select(field) {
      selectedField = field
      return Promise.resolve(baseUser)
    },
  })))
  originals.push(mockProperty(bcrypt, 'compare', async () => true))
  originals.push(mockProperty(jwt, 'sign', () => 'signed-token'))

  const previousSecret = process.env.JWT_SECRET
  process.env.JWT_SECRET = 'isolated-auth-test-secret'

  try {
    await login(
      { body: { email: 'student@example.com', password: 'password123' } },
      responseMock(),
      () => {},
    )

    assert.equal(selectedField, '+password')
  } finally {
    restoreProperties(originals)
    if (previousSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = previousSecret
  }
})

test('correct password is accepted', async () => {
  let comparedPassword
  const originals = []
  originals.push(mockProperty(User, 'findOne', () => ({ select: async () => ({ ...baseUser, password: 'stored-hash' }) })))
  originals.push(mockProperty(bcrypt, 'compare', async (password, hash) => {
    comparedPassword = password
    assert.equal(hash, 'stored-hash')
    return true
  }))
  originals.push(mockProperty(jwt, 'sign', () => 'signed-token'))

  const previousSecret = process.env.JWT_SECRET
  process.env.JWT_SECRET = 'isolated-auth-test-secret'

  try {
    const response = responseMock()
    await login(
      { body: { email: 'student@example.com', password: 'password123' } },
      response,
      () => {},
    )

    assert.equal(response.statusCode, 200)
    assert.equal(comparedPassword, 'password123')
  } finally {
    restoreProperties(originals)
    if (previousSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = previousSecret
  }
})

test('incorrect password returns the generic 401 credentials error', async () => {
  const originals = []
  originals.push(mockProperty(User, 'findOne', () => ({ select: async () => ({ ...baseUser, password: 'stored-hash' }) })))
  originals.push(mockProperty(bcrypt, 'compare', async () => false))

  try {
    const response = responseMock()
    await login(
      { body: { email: 'student@example.com', password: 'wrong-password' } },
      response,
      () => {},
    )

    assert.equal(response.statusCode, 401)
    assert.equal(response.body.message, 'Invalid email or password.')
  } finally {
    restoreProperties(originals)
  }
})

test('unknown user returns the same generic credentials error', async () => {
  const originals = []
  originals.push(mockProperty(User, 'findOne', () => ({ select: async () => null })))

  try {
    const response = responseMock()
    await login(
      { body: { email: 'unknown@example.com', password: 'password123' } },
      response,
      () => {},
    )

    assert.equal(response.statusCode, 401)
    assert.equal(response.body.message, 'Invalid email or password.')
  } finally {
    restoreProperties(originals)
  }
})

test('JWT contains the correct user ID and role', async () => {
  let signedPayload
  const originals = []
  originals.push(mockProperty(User, 'findOne', () => ({ select: async () => baseUser })))
  originals.push(mockProperty(bcrypt, 'compare', async () => true))
  originals.push(mockProperty(jwt, 'sign', (payload) => {
    signedPayload = payload
    return 'signed-token'
  }))

  const previousSecret = process.env.JWT_SECRET
  process.env.JWT_SECRET = 'isolated-auth-test-secret'

  try {
    await login(
      { body: { email: 'student@example.com', password: 'password123' } },
      responseMock(),
      () => {},
    )

    assert.deepEqual(signedPayload, { id: validId, role: 'student' })
  } finally {
    restoreProperties(originals)
    if (previousSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = previousSecret
  }
})

test('JWT uses a seven-day expiration', async () => {
  let signedOptions
  const originals = []
  originals.push(mockProperty(User, 'findOne', () => ({ select: async () => baseUser })))
  originals.push(mockProperty(bcrypt, 'compare', async () => true))
  originals.push(mockProperty(jwt, 'sign', (_payload, _secret, options) => {
    signedOptions = options
    return 'signed-token'
  }))

  const previousSecret = process.env.JWT_SECRET
  process.env.JWT_SECRET = 'isolated-auth-test-secret'

  try {
    await login(
      { body: { email: 'student@example.com', password: 'password123' } },
      responseMock(),
      () => {},
    )

    assert.deepEqual(signedOptions, { expiresIn: '7d' })
  } finally {
    restoreProperties(originals)
    if (previousSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = previousSecret
  }
})

test('missing JWT_SECRET is forwarded as a 500 configuration error', async () => {
  const originals = []
  originals.push(mockProperty(User, 'findOne', () => ({ select: async () => baseUser })))
  originals.push(mockProperty(bcrypt, 'compare', async () => true))

  const previousSecret = process.env.JWT_SECRET
  delete process.env.JWT_SECRET

  try {
    const response = responseMock()
    let forwardedError = null

    await login(
      { body: { email: 'student@example.com', password: 'password123' } },
      response,
      (error) => {
        forwardedError = error
      },
    )

    assert.equal(forwardedError?.statusCode, 500)
    assert.equal(forwardedError?.message, 'Server authentication configuration is missing.')
  } finally {
    restoreProperties(originals)
    if (previousSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = previousSecret
  }
})

test('login public response excludes password', async () => {
  const originals = []
  originals.push(mockProperty(User, 'findOne', () => ({
    select: async () => ({ ...baseUser, password: 'hashed-password' }),
  })))
  originals.push(mockProperty(bcrypt, 'compare', async () => true))
  originals.push(mockProperty(jwt, 'sign', () => 'signed-token'))

  const previousSecret = process.env.JWT_SECRET
  process.env.JWT_SECRET = 'isolated-auth-test-secret'

  try {
    const response = responseMock()
    await login(
      { body: { email: 'student@example.com', password: 'password123' } },
      response,
      () => {},
    )

    assert.equal(Object.hasOwn(response.body.user, 'password'), false)
  } finally {
    restoreProperties(originals)
    if (previousSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = previousSecret
  }
})

test('login validation rejects missing and invalid fields', async () => {
  assert.equal((await runValidators(loginValidator, {})).status, 400)
  assert.equal((await runValidators(loginValidator, { email: 'bad', password: 'password123' })).status, 400)
  assert.equal((await runValidators(loginValidator, { email: 'student@example.com', password: '' })).status, 400)

  const valid = await runValidators(loginValidator, {
    email: '  Student@Example.COM  ',
    password: 'password123',
  })
  assert.equal(valid.status, 200)
})

test('login forwards database lookup errors', async () => {
  const originals = []
  originals.push(mockProperty(User, 'findOne', () => {
    throw new Error('database unavailable')
  }))

  try {
    const response = responseMock()
    let forwardedError = null

    await login(
      { body: { email: 'student@example.com', password: 'password123' } },
      response,
      (error) => {
        forwardedError = error
      },
    )

    assert.equal(forwardedError?.message, 'database unavailable')
  } finally {
    restoreProperties(originals)
  }
})

test('login forwards bcrypt comparison errors', async () => {
  const originals = []
  originals.push(mockProperty(User, 'findOne', () => ({ select: async () => baseUser })))
  originals.push(mockProperty(bcrypt, 'compare', async () => {
    throw new Error('bcrypt unavailable')
  }))

  try {
    const response = responseMock()
    let forwardedError = null

    await login(
      { body: { email: 'student@example.com', password: 'password123' } },
      response,
      (error) => {
        forwardedError = error
      },
    )

    assert.equal(forwardedError?.message, 'bcrypt unavailable')
  } finally {
    restoreProperties(originals)
  }
})

test('login forwards JWT signing errors', async () => {
  const originals = []
  originals.push(mockProperty(User, 'findOne', () => ({ select: async () => baseUser })))
  originals.push(mockProperty(bcrypt, 'compare', async () => true))
  originals.push(mockProperty(jwt, 'sign', () => {
    throw new Error('JWT signing unavailable')
  }))

  const previousSecret = process.env.JWT_SECRET
  process.env.JWT_SECRET = 'isolated-auth-test-secret'

  try {
    const response = responseMock()
    let forwardedError = null

    await login(
      { body: { email: 'student@example.com', password: 'password123' } },
      response,
      (error) => {
        forwardedError = error
      },
    )

    assert.equal(forwardedError?.message, 'JWT signing unavailable')
  } finally {
    restoreProperties(originals)
    if (previousSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = previousSecret
  }
})
