import express from 'express'
import { getProfile, updateProfile } from '../controllers/userController.js'
import { authenticate } from '../middleware/authMiddleware.js'
import { validateRequest } from '../middleware/validateRequest.js'
import { profileUpdateValidator } from '../validators/profileValidator.js'

const router = express.Router()

router.get('/profile', authenticate, getProfile)
router.put(
  '/profile',
  authenticate,
  profileUpdateValidator,
  validateRequest,
  updateProfile,
)

export default router
