import 'dotenv/config'
import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import { connectDB } from '../config/db.js'
import User from '../models/User.js'

const requiredEnvironmentVariables = ['ADMIN_NAME', 'ADMIN_EMAIL', 'ADMIN_PASSWORD']

function validateEnvironment() {
  const missingVariables = requiredEnvironmentVariables.filter((name) => {
    const value = process.env[name]
    return typeof value !== 'string' || value.trim().length === 0
  })

  if (missingVariables.length > 0) {
    throw new Error(
      `Missing required environment variable(s): ${missingVariables.join(', ')}.`,
    )
  }

  if (process.env.ADMIN_PASSWORD.length < 8) {
    throw new Error('ADMIN_PASSWORD must be at least 8 characters.')
  }
}

async function createAdmin() {
  validateEnvironment()

  const name = process.env.ADMIN_NAME.trim()
  const email = process.env.ADMIN_EMAIL.trim().toLowerCase()
  const password = process.env.ADMIN_PASSWORD

  await connectDB()

  try {
    const existingUser = await User.findOne({ email }).select('_id role')

    if (existingUser) {
      console.log(`An account already exists for ${email}; no user was created.`)
      return
    }

    const passwordHash = await bcrypt.hash(password, 10)

    try {
      await User.create({
        name,
        email,
        password: passwordHash,
        role: 'admin',
      })

      console.log(`Admin user created successfully for ${email}.`)
    } catch (error) {
      if (error?.code === 11000) {
        console.log(`An account already exists for ${email}; no user was created.`)
        return
      }
      throw error
    }
  } finally {
    await mongoose.disconnect()
  }
}

createAdmin().catch((error) => {
  console.error(`Unable to create admin user: ${error.message}`)
  process.exitCode = 1

  if (mongoose.connection.readyState !== 0) {
    mongoose.disconnect().catch(() => {})
  }
})
