import express from 'express'
import cors from 'cors'
import morgan from 'morgan'
import healthRoutes from './routes/healthRoutes.js'
import authRoutes from './routes/authRoutes.js'
import userRoutes from './routes/userRoutes.js'
import interviewerRoutes from './routes/interviewerRoutes.js'
import interviewRoutes from './routes/interviewRoutes.js'
import practiceQuestionRoutes from './routes/practiceQuestionRoutes.js'
import blogRoutes from './routes/blogRoutes.js'
import { errorHandler, notFoundHandler } from './middleware/errorMiddleware.js'
import swaggerUi from 'swagger-ui-express'
import { load as loadYaml } from 'js-yaml'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const app = express()
const currentFilePath = fileURLToPath(import.meta.url)
const currentDirPath = path.dirname(currentFilePath)

const swaggerDocument = loadYaml(
  readFileSync(
    path.join(currentDirPath, 'docs', 'meetconnect-openapi.yaml'),
    'utf8',
  ),
)

app.use(express.json())
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
  }),
)

const nodeEnv = process.env.NODE_ENV || 'development'
app.use(morgan(nodeEnv === 'production' ? 'combined' : 'dev'))

app.use('/api/health', healthRoutes)
app.use('/api/auth', authRoutes)
app.use('/api/users', userRoutes)
app.use('/api/interviewers', interviewerRoutes)
app.use('/api/interviews', interviewRoutes)
app.use('/api/practice-questions', practiceQuestionRoutes)
app.use('/api/blogs', blogRoutes)
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument))

app.use(notFoundHandler)
app.use(errorHandler)


export default app
