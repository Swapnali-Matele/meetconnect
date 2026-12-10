import { body, param, query } from 'express-validator'

const ISO8601_WITH_TIMEZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/

export const interviewListValidator = [
  query().custom((value, { req }) => {
    const allowedFields = ['view', 'page', 'limit', 'sort', 'interviewType']
    const protectedFields = ['student', 'studentId', 'interviewerId', 'status', 'scheduledAt', '_id', 'id']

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
  query('view')
    .optional()
    .isIn(['all', 'upcoming', 'completed'])
    .withMessage('View must be all, upcoming or completed'),
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be an integer between 1 and 100'),
  query('sort')
    .optional()
    .isIn(['asc', 'desc'])
    .withMessage('Sort must be asc or desc'),
  query('interviewType')
    .optional()
    .isIn(['Frontend', 'Backend', 'Full Stack', 'Behavioural'])
    .withMessage('Interview type must be Frontend, Backend, Full Stack or Behavioural'),
]

export const interviewIdValidator = [
  param('id')
    .isMongoId()
    .withMessage('Invalid interview ID'),
]

export const scheduleInterviewValidator = [
  body().custom((value, { req }) => {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      throw new Error('Request body must be a valid object')
    }

    if (Object.keys(req.body).length === 0) {
      throw new Error('Request body must not be empty')
    }

    const allowedFields = ['interviewerId', 'interviewType', 'scheduledAt']
    const protectedFields = ['student', 'studentId', 'status', 'durationMinutes', 'endsAt', 'score', 'feedback', 'result', '_id', 'id']

    for (const field of protectedFields) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        throw new Error(`${field} cannot be controlled by this endpoint`)
      }
    }

    const unsupportedFields = Object.keys(req.body).filter((field) => !allowedFields.includes(field))
    if (unsupportedFields.length > 0) {
      throw new Error(`Unsupported field: ${unsupportedFields.join(', ')}`)
    }

    return true
  }),

  body('interviewerId')
    .exists({ checkFalsy: true })
    .withMessage('Interviewer ID is required')
    .bail()
    .isMongoId()
    .withMessage('Invalid interviewer ID'),

  body('interviewType')
    .exists({ checkFalsy: true })
    .withMessage('Interview type is required')
    .bail()
    .isString()
    .withMessage('Interview type must be a string')
    .bail()
    .isIn(['Frontend', 'Backend', 'Full Stack', 'Behavioural'])
    .withMessage('Invalid interview type'),

  body('scheduledAt')
    .exists({ checkFalsy: true })
    .withMessage('Scheduled time is required')
    .bail()
    .isString()
    .withMessage('Scheduled time must be a string')
    .bail()
    .matches(ISO8601_WITH_TIMEZONE)
    .withMessage('Scheduled time must be ISO-8601 with an explicit timezone')
    .bail()
    .isISO8601({ strict: true, strictSeparator: true })
    .withMessage('Invalid scheduled time')
    .bail()
    .custom((value) => {
      const scheduledAt = new Date(value)
      if (Number.isNaN(scheduledAt.getTime())) {
        throw new Error('Invalid scheduled time')
      }

      if (scheduledAt.getTime() < Date.now()) {
        throw new Error('Scheduled time cannot be in the past')
      }

      if (scheduledAt.getTime() < Date.now() + 60 * 60 * 1000) {
        throw new Error('Interview must be scheduled at least 1 hour in advance')
      }

      return true
    }),
]
