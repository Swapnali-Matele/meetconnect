import { body, param } from 'express-validator'

const rejectUnsupportedFields = (allowedFields, protectedFields = []) =>
  body().custom((value, { req }) => {
    const requestBody = req.body || {}

    for (const field of [...protectedFields, '_id', 'id']) {
      if (Object.prototype.hasOwnProperty.call(requestBody, field)) {
        throw new Error(`${field} cannot be changed from this endpoint`)
      }
    }

    const unsupportedFields = Object.keys(requestBody).filter(
      (field) => !allowedFields.includes(field),
    )

    if (unsupportedFields.length > 0) {
      throw new Error(`Unsupported field: ${unsupportedFields.join(', ')}`)
    }

    return true
  })

export const interviewerCreateValidator = [
  rejectUnsupportedFields(
    ['name', 'email', 'expertise', 'experience', 'bio'],
  ),

  body('name')
    .trim()
    .notEmpty()
    .withMessage('Name is required')
    .bail()
    .isString()
    .withMessage('Name must be a string'),

  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .bail()
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),

  body('expertise')
    .optional()
    .isArray()
    .withMessage('Expertise must be an array')
    .bail()
    .custom((expertise) => {
      if (!expertise.every((item) => typeof item === 'string' && item.trim())) {
        throw new Error('Expertise must contain only non-empty strings')
      }
      return true
    }),

  body('experience')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Experience must be a nonnegative number'),

  body('bio')
    .optional()
    .isString()
    .withMessage('Bio must be a string'),
]

export const interviewerUpdateValidator = [
  body().custom((value, { req }) => {
    const requestBody = req.body || {}

    if (Object.keys(requestBody).length === 0) {
      throw new Error('At least one field must be provided')
    }

    return true
  }),

  rejectUnsupportedFields(
    ['name', 'email', 'expertise', 'experience', 'bio'],
    ['isActive'],
  ),

  body('name')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Name is required when provided')
    .bail()
    .isString()
    .withMessage('Name must be a string'),

  body('email')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Email is required when provided')
    .bail()
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),

  body('expertise')
    .optional()
    .isArray()
    .withMessage('Expertise must be an array')
    .bail()
    .custom((expertise) => {
      if (!expertise.every((item) => typeof item === 'string' && item.trim())) {
        throw new Error('Expertise must contain only non-empty strings')
      }
      return true
    }),

  body('experience')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Experience must be a nonnegative number'),

  body('bio')
    .optional()
    .isString()
    .withMessage('Bio must be a string'),
]

export const interviewerStatusValidator = [
  body().custom((value, { req }) => {
    const requestBody = req.body || {}
    const fields = Object.keys(requestBody)

    if (fields.length !== 1 || fields[0] !== 'isActive') {
      throw new Error('Only isActive can be submitted')
    }

    return true
  }),
  body('isActive')
    .exists({ checkFalsy: false })
    .withMessage('isActive is required')
    .bail()
    .isBoolean({ strict: true })
    .withMessage('isActive must be true or false'),
]

export const interviewerIdValidator = [
  param('id')
    .isMongoId()
    .withMessage('Invalid interviewer ID'),
]
