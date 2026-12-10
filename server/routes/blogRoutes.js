import express from 'express'
import { authenticate } from '../middleware/authMiddleware.js'
import { validateRequest } from '../middleware/validateRequest.js'
import { blogListValidator, blogSlugValidator } from '../validators/blogValidator.js'
import { listBlogs, getBlogBySlug } from '../controllers/blogController.js'

const router = express.Router()

router.get(
  '/',
  authenticate,
  blogListValidator,
  validateRequest,
  listBlogs,
)

router.get(
  '/:slug',
  authenticate,
  blogSlugValidator,
  validateRequest,
  getBlogBySlug,
)

export default router
