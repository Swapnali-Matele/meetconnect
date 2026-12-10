import express from 'express'
import { authenticate, authorize } from '../middleware/authMiddleware.js'
import { validateRequest } from '../middleware/validateRequest.js'
import {
  scheduleInterviewValidator,
  interviewListValidator,
  interviewIdValidator,
} from '../validators/interviewValidator.js'
import {
  scheduleInterview,
  listMyInterviews,
  getMyInterview,
} from '../controllers/interviewController.js'

const router = express.Router()

router.post(
  '/',
  authenticate,
  authorize('student'),
  scheduleInterviewValidator,
  validateRequest,
  scheduleInterview,
)

router.get(
  '/',
  authenticate,
  authorize('student'),
  interviewListValidator,
  validateRequest,
  listMyInterviews,
)

router.get(
  '/:id',
  authenticate,
  authorize('student'),
  interviewIdValidator,
  validateRequest,
  getMyInterview,
)

export default router
