import express from 'express'

const router = express.Router()

router.get('/', (request, response) => {
  response.status(200).json({
    status: 'ok',
    message: 'MeetConnect API is running',
  })
})

export default router
