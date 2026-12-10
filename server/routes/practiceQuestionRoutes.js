import express from 'express'
import { authenticate } from '../middleware/authMiddleware.js'
import { validateRequest } from '../middleware/validateRequest.js'
import { practiceQuestionListValidator } from '../validators/practiceQuestionValidator.js'
import { listPracticeQuestions } from '../controllers/practiceQuestionController.js'

const router = express.Router()

router.get(
  '/',
  authenticate,
  practiceQuestionListValidator,
  validateRequest,
  listPracticeQuestions,
)

export default router
