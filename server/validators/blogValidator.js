import { query, param } from 'express-validator'

export const blogListValidator = [
  query().custom((value, { req }) => {
    const allowedFields = ['category', 'page']
    const protectedFields = ['isPublished', '_id', 'id', 'publishedAt', 'content', 'title', 'slug']

    for (const field of protectedFields) {
      if (Object.prototype.hasOwnProperty.call(req.query, field)) {
        throw new Error(`${field} cannot be used to filter this endpoint`)
      }
    }

    const unsupportedFields = Object.keys(req.query).filter(
      (field) => !allowedFields.includes(field),
    )

    if (unsupportedFields.length > 0) {
      throw new Error(`Unsupported query parameter: ${unsupportedFields.join(', ')}`)
    }

    return true
  }),
  query('category')
    .optional()
    .isString()
    .withMessage('Category must be a string')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('Category cannot be empty'),
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
]

export const blogSlugValidator = [
  param('slug')
    .trim()
    .notEmpty()
    .withMessage('Slug is required')
    .bail()
    .matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .withMessage('Slug must contain only lowercase letters, numbers and hyphens'),
]
