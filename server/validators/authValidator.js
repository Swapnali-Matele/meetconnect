import { body } from 'express-validator'

export const signupValidator = [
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

  body('password')
    .isString()
    .withMessage('Password must be a string')
    .bail()
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters'),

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

export const loginValidator = [
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .bail()
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),

  body('password')
    .notEmpty()
    .withMessage('Password is required')
    .bail()
    .isString()
    .withMessage('Password must be a string'),
]
