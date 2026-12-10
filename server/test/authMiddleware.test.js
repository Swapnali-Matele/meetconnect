import test from 'node:test'
import assert from 'node:assert/strict'

import jwt from 'jsonwebtoken'
import User from '../models/User.js'
import { authenticate, authorize } from '../middleware/authMiddleware.js'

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

function mockProperty(object, key, value) {
  const original = object[key]
  object[key] = value
  return [object, key, original]
}

function restoreProperties(originals) {
  for (const [object, key, value] of originals) {
    object[key] = value
  }
}

function withSecret(value) {
  const previous = process.env.JWT_SECRET

  if (value === undefined) {
    delete process.env.JWT_SECRET
  } else {
    process.env.JWT_SECRET = value
  }

  return () => {
    if (previous === undefined) {
      delete process.env.JWT_SECRET
    } else {
      process.env.JWT_SECRET = previous
    }
  }
}

test('missing Authorization header returns 401', async () => {
  const request = { headers: {} }
  const response = responseMock()
  let nextCalled = false

  await authenticate(request, response, () => {
    nextCalled = true
  })

  assert.equal(response.statusCode, 401)
  assert.equal(response.body.message, 'Authentication required.')
  assert.equal(nextCalled, false)
})

test('missing Bearer token returns 401', async () => {
  const restoreSecret = withSecret('isolated-middleware-secret')

  try {
    const response = responseMock()
    let nextCalled = false

    await authenticate(
      { headers: { authorization: 'Bearer' } },
      response,
      () => {
        nextCalled = true
      },
    )

    assert.equal(response.statusCode, 401)
    assert.equal(response.body.message, 'Authentication required.')
    assert.equal(nextCalled, false)
  } finally {
    restoreSecret()
  }
})

test('malformed Authorization headers return 401', async () => {
  const restoreSecret = withSecret('isolated-middleware-secret')

  try {
    for (const authorization of [
      'Basic token',
      'Bearer token extra',
      'bearer token',
    ]) {
      const response = responseMock()
      let nextCalled = false

      await authenticate(
        { headers: { authorization } },
        response,
        () => {
          nextCalled = true
        },
      )

      assert.equal(response.statusCode, 401)
      assert.equal(response.body.message, 'Authentication required.')
      assert.equal(nextCalled, false)
    }
  } finally {
    restoreSecret()
  }
})

test('invalid JWT returns 401', async () => {
  const originals = []
  originals.push(mockProperty(jwt, 'verify', () => {
    throw new Error('invalid signature')
  }))

  const restoreSecret = withSecret('isolated-middleware-secret')

  try {
    const response = responseMock()
    let nextCalled = false

    await authenticate(
      { headers: { authorization: 'Bearer invalid.token.value' } },
      response,
      () => {
        nextCalled = true
      },
    )

    assert.equal(response.statusCode, 401)
    assert.equal(response.body.message, 'Invalid or expired token.')
    assert.equal(nextCalled, false)
  } finally {
    restoreProperties(originals)
    restoreSecret()
  }
})

test('expired JWT returns 401', async () => {
  const originals = []
  const expiredError = new Error('jwt expired')
  expiredError.name = 'TokenExpiredError'

  originals.push(mockProperty(jwt, 'verify', () => {
    throw expiredError
  }))

  const restoreSecret = withSecret('isolated-middleware-secret')

  try {
    const response = responseMock()

    await authenticate(
      { headers: { authorization: 'Bearer expired.token.value' } },
      response,
      () => {},
    )

    assert.equal(response.statusCode, 401)
    assert.equal(response.body.message, 'Invalid or expired token.')
  } finally {
    restoreProperties(originals)
    restoreSecret()
  }
})

test('missing JWT_SECRET is forwarded as a 500 configuration error', async () => {
  const originals = []
  originals.push(mockProperty(jwt, 'verify', () => ({ id: validId, role: 'student' })))

  const restoreSecret = withSecret(undefined)

  try {
    const response = responseMock()
    let forwardedError = null

    await authenticate(
      { headers: { authorization: 'Bearer token' } },
      response,
      (error) => {
        forwardedError = error
      },
    )

    assert.equal(forwardedError?.statusCode, 500)
    assert.equal(forwardedError?.message, 'Server authentication configuration is missing.')
  } finally {
    restoreProperties(originals)
    restoreSecret()
  }
})

test('valid JWT authenticates the database user', async () => {
  const originals = []
  let verifiedToken

  originals.push(mockProperty(jwt, 'verify', (token) => {
    verifiedToken = token
    return { id: validId, role: 'student' }
  }))
  originals.push(mockProperty(User, 'findById', async (id) => {
    assert.equal(id, validId)
    return {
      _id: validId,
      name: 'Student User',
      email: 'student@example.com',
      contact: '+919876543210',
      dob: new Date('2000-01-01'),
      role: 'student',
      password: 'must-not-be-exposed',
    }
  }))

  const restoreSecret = withSecret('isolated-middleware-secret')

  try {
    const request = { headers: { authorization: 'Bearer valid-token' } }
    const response = responseMock()
    let nextCalled = false

    await authenticate(request, response, () => {
      nextCalled = true
    })

    assert.equal(verifiedToken, 'valid-token')
    assert.equal(nextCalled, true)
    assert.equal(response.statusCode, 200)
  } finally {
    restoreProperties(originals)
    restoreSecret()
  }
})

test('deleted or nonexistent user returns 401', async () => {
  const originals = []
  originals.push(mockProperty(jwt, 'verify', () => ({ id: validId, role: 'student' })))
  originals.push(mockProperty(User, 'findById', async () => null))

  const restoreSecret = withSecret('isolated-middleware-secret')

  try {
    const response = responseMock()
    let nextCalled = false

    await authenticate(
      { headers: { authorization: 'Bearer valid-token' } },
      response,
      () => {
        nextCalled = true
      },
    )

    assert.equal(response.statusCode, 401)
    assert.equal(response.body.message, 'Authentication required.')
    assert.equal(nextCalled, false)
  } finally {
    restoreProperties(originals)
    restoreSecret()
  }
})

test('invalid user ID in decoded JWT is handled safely', async () => {
  const originals = []
  let findByIdCalled = false

  originals.push(mockProperty(jwt, 'verify', () => ({ id: 'not-an-object-id', role: 'student' })))
  originals.push(mockProperty(User, 'findById', async () => {
    findByIdCalled = true
    return null
  }))

  const restoreSecret = withSecret('isolated-middleware-secret')

  try {
    const response = responseMock()

    await authenticate(
      { headers: { authorization: 'Bearer valid-format-token' } },
      response,
      () => {},
    )

    assert.equal(response.statusCode, 401)
    assert.equal(response.body.message, 'Invalid or expired token.')
    assert.equal(findByIdCalled, false)
  } finally {
    restoreProperties(originals)
    restoreSecret()
  }
})

test('database lookup error is forwarded to the error handler', async () => {
  const originals = []
  originals.push(mockProperty(jwt, 'verify', () => ({ id: validId, role: 'student' })))
  originals.push(mockProperty(User, 'findById', async () => {
    throw new Error('database unavailable')
  }))

  const restoreSecret = withSecret('isolated-middleware-secret')

  try {
    const response = responseMock()
    let forwardedError = null

    await authenticate(
      { headers: { authorization: 'Bearer valid-token' } },
      response,
      (error) => {
        forwardedError = error
      },
    )

    assert.equal(forwardedError?.message, 'database unavailable')
  } finally {
    restoreProperties(originals)
    restoreSecret()
  }
})

test('authenticated user is attached to the request without password', async () => {
  const originals = []
  originals.push(mockProperty(jwt, 'verify', () => ({ id: validId, role: 'forged-role' })))
  originals.push(mockProperty(User, 'findById', async () => ({
    _id: validId,
    name: 'Student User',
    email: 'student@example.com',
    contact: '+919876543210',
    dob: new Date('2000-01-01'),
    role: 'student',
    password: 'must-not-be-exposed',
  })))

  const restoreSecret = withSecret('isolated-middleware-secret')

  try {
    const request = { headers: { authorization: 'Bearer valid-token' } }
    const response = responseMock()
    let nextCalled = false

    await authenticate(request, response, () => {
      nextCalled = true
    })

    assert.equal(nextCalled, true)
    assert.equal(request.user.id, validId)
    assert.equal(request.user.name, 'Student User')
    assert.equal(request.user.role, 'student')
    assert.equal(Object.hasOwn(request.user, 'password'), false)
  } finally {
    restoreProperties(originals)
    restoreSecret()
  }
})

test('authorization allows the permitted role', () => {
  const request = { user: { id: validId, role: 'admin' } }
  const response = responseMock()
  let nextCalled = false

  authorize('admin', 'student')(request, response, () => {
    nextCalled = true
  })

  assert.equal(nextCalled, true)
  assert.equal(response.statusCode, 200)
})

test('authorization rejects a forbidden role', () => {
  const request = { user: { id: validId, role: 'student' } }
  const response = responseMock()
  let nextCalled = false

  authorize('admin')(request, response, () => {
    nextCalled = true
  })

  assert.equal(response.statusCode, 403)
  assert.equal(response.body.message, 'You do not have permission to perform this action.')
  assert.equal(nextCalled, false)
})

test('authorization handles a missing authenticated user safely', () => {
  const request = {}
  const response = responseMock()
  let nextCalled = false

  authorize('admin')(request, response, () => {
    nextCalled = true
  })

  assert.equal(response.statusCode, 401)
  assert.equal(response.body.message, 'Authentication required.')
  assert.equal(nextCalled, false)
})
