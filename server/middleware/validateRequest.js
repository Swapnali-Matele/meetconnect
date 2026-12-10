import { validationResult } from 'express-validator'

export function validateRequest(request, response, next) {
  const result = validationResult(request)

  if (!result.isEmpty()) {
    const errors = result.array().map((error) => ({
      field: error.path,
      message: error.msg,
    }))

    return response.status(400).json({
      message: 'Validation failed',
      errors,
    })
  }

  return next()
}
