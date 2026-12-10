import express from 'express'
import { signup, login } from '../controllers/authController.js'
import { signupValidator, loginValidator } from '../validators/authValidator.js'
import { validateRequest } from '../middleware/validateRequest.js'

const router = express.Router()

router.post('/signup', signupValidator, validateRequest, signup)
router.post('/login', loginValidator, validateRequest, login)

export default router
