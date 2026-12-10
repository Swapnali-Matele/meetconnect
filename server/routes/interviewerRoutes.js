import express from 'express'
import {
  createInterviewer,
  listInterviewers,
  getInterviewer,
  updateInterviewer,
  updateInterviewerStatus,
} from '../controllers/interviewerController.js'
import { authenticate, authorize } from '../middleware/authMiddleware.js'
import { validateRequest } from '../middleware/validateRequest.js'
import {
  interviewerCreateValidator,
  interviewerUpdateValidator,
  interviewerStatusValidator,
  interviewerIdValidator,
} from '../validators/interviewerValidator.js'

const router = express.Router()

router.post(
  '/',
  authenticate,
  authorize('admin'),
  interviewerCreateValidator,
  validateRequest,
  createInterviewer,
)

router.get('/', authenticate, listInterviewers)

router.get(
  '/:id',
  authenticate,
  interviewerIdValidator,
  validateRequest,
  getInterviewer,
)

router.put(
  '/:id',
  authenticate,
  authorize('admin'),
  interviewerIdValidator,
  interviewerUpdateValidator,
  validateRequest,
  updateInterviewer,
)

router.patch(
  '/:id/status',
  authenticate,
  authorize('admin'),
  interviewerIdValidator,
  interviewerStatusValidator,
  validateRequest,
  updateInterviewerStatus,
)

export default router
