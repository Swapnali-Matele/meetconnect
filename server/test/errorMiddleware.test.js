import test from 'node:test'
import assert from 'node:assert/strict'

import {
  errorHandler,
  notFoundHandler,
} from '../middleware/errorMiddleware.js'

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

function withNodeEnv(value) {
  const previous = process.env.NODE_ENV

  if (value === undefined) {
    delete process.env.NODE_ENV
  } else {
    process.env.NODE_ENV = value
  }

  return () => {
    if (previous === undefined) {
      delete process.env.NODE_ENV
    } else {
      process.env.NODE_ENV = previous
    }
  }
}

test('production unexpected 500 errors expose only a generic message', () => {
  const restoreEnv = withNodeEnv('production')
  const originalError = console.error
  console.error = () => {}

  try {
    const response = responseMock()
    const error = new Error('MongoServerSelectionError: mongodb://internal-host/private')
    error.statusCode = 500

    errorHandler(error, { method: 'GET', originalUrl: '/api/private' }, response, () => {})

    assert.equal(response.statusCode, 500)
    assert.equal(response.body.message, 'Internal Server Error')
    assert.equal(Object.hasOwn(response.body, 'stack'), false)
  } finally {
    console.error = originalError
    restoreEnv()
  }
})

test('development unexpected errors include the original message and stack', () => {
  const restoreEnv = withNodeEnv('development')
  const originalError = console.error
  console.error = () => {}

  try {
    const response = responseMock()
    const error = new Error('Development database details')

    errorHandler(error, { method: 'POST', originalUrl: '/api/test' }, response, () => {})

    assert.equal(response.statusCode, 500)
    assert.equal(response.body.message, 'Development database details')
    assert.equal(response.body.stack, error.stack)
  } finally {
    console.error = originalError
    restoreEnv()
  }
})

test('Express malformed JSON status is returned as HTTP 400', () => {
  const restoreEnv = withNodeEnv('production')

  try {
    const response = responseMock()
    const error = new SyntaxError('Unexpected end of JSON input')
    error.status = 400

    errorHandler(error, { method: 'POST', originalUrl: '/api/auth/login' }, response, () => {})

    assert.equal(response.statusCode, 400)
  } finally {
    restoreEnv()
  }
})

test('not-found handler creates a useful 404 response', () => {
  const restoreEnv = withNodeEnv('production')

  try {
    const response = responseMock()
    let forwardedError

    notFoundHandler(
      { originalUrl: '/api/missing-resource' },
      response,
      (error) => { forwardedError = error },
    )

    assert.equal(forwardedError.statusCode, 404)

    errorHandler(forwardedError, { method: 'GET', originalUrl: '/api/missing-resource' }, response, () => {})

    assert.equal(response.statusCode, 404)
    assert.equal(response.body.message, 'Not Found - /api/missing-resource')
  } finally {
    restoreEnv()
  }
})

test('known 4xx API errors preserve useful messages', () => {
  const restoreEnv = withNodeEnv('production')

  try {
    for (const statusCode of [400, 401, 403, 404, 409]) {
      const response = responseMock()
      const error = new Error(`Known client error ${statusCode}`)
      error.statusCode = statusCode

      errorHandler(error, { method: 'GET', originalUrl: '/api/test' }, response, () => {})

      assert.equal(response.statusCode, statusCode)
      assert.equal(response.body.message, `Known client error ${statusCode}`)
      assert.equal(Object.hasOwn(response.body, 'stack'), false)
    }
  } finally {
    restoreEnv()
  }
})
