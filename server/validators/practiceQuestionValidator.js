import { query } from 'express-validator'

export const practiceQuestionListValidator = [
  query().custom((value, { req }) => {
    const allowedFields = ['category', 'difficulty', 'page']
    const protectedFields = ['answer', 'isActive', '_id', 'id', 'tags']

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
    .isIn(['Frontend', 'Backend', 'Full Stack', 'Behavioural'])
    .withMessage('Category must be Frontend, Backend, Full Stack or Behavioural'),
  query('difficulty')
    .optional()
    .isIn(['Beginner', 'Intermediate', 'Advanced'])
    .withMessage('Difficulty must be Beginner, Intermediate or Advanced'),
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
]
