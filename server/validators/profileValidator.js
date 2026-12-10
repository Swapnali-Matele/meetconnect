import { body } from 'express-validator'

export const profileUpdateValidator = [
  body().custom((value, { req }) => {
    const allowedFields = ['name', 'contact', 'dob']
    const protectedFields = ['email', 'password', 'role', 'id']
    const requestBody = req.body || {}

    for (const field of protectedFields) {
      if (Object.prototype.hasOwnProperty.call(requestBody, field)) {
        throw new Error(`${field} cannot be changed from this endpoint`)
      }
    }

    const unknownFields = Object.keys(requestBody).filter(
      (field) => !allowedFields.includes(field),
    )

    if (unknownFields.length > 0) {
      throw new Error(`Unsupported profile field: ${unknownFields.join(', ')}`)
    }

    if (!requestBody || typeof requestBody !== 'object' || Array.isArray(requestBody)) {
      throw new Error('Profile update request body must be a valid object')
    }

    if (Object.keys(requestBody).length === 0) {
      throw new Error('Profile update request body must not be empty')
    }

    return true
  }),

  body('name')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Name is required when provided')
    .bail()
    .isString()
    .withMessage('Name must be a string'),

  body('contact')
    .optional({ checkFalsy: true })
    .trim()
    .matches(/^\+[1-9]\d{7,14}$/)
    .withMessage('Contact must be a valid international phone number in +country code format')
    .bail()
    .isMobilePhone('any')
    .withMessage('Contact must be a valid international phone number'),

  body('dob')
    .optional({ checkFalsy: true })
    .trim()
    .isISO8601({ strict: true })
    .withMessage('Date of birth must be a valid date')
    .bail()
    .custom((value) => {
      const dob = new Date(value)

      if (Number.isNaN(dob.getTime())) {
        throw new Error('Date of birth must be a valid date')
      }

      if (dob.getTime() > Date.now()) {
        throw new Error('Date of birth cannot be in the future')
      }

      return true
    }),
]
