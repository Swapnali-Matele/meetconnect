import 'dotenv/config'
import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import { connectDB } from '../config/db.js'
import User from '../models/User.js'

const requiredEnvironmentVariables = ['ADMIN_EMAIL', 'ADMIN_PASSWORD']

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

async function resetAdminPassword() {
  
  validateEnvironment()

  const email = process.env.ADMIN_EMAIL.trim().toLowerCase()
  const newPassword = process.env.ADMIN_PASSWORD

  await connectDB()

  try {
    const existingAdmin = await User.findOne({ email }).select('_id role')

    if (!existingAdmin) {
      console.log(`No account exists for ${email}; no password was changed.`)
      return
    }

    if (existingAdmin.role !== 'admin') {
      console.log(`The account for ${email} exists but is not an admin; no password was changed.`)
      return
    }

    const passwordHash = await bcrypt.hash(newPassword, 10)

    const result = await User.updateOne(
      { _id: existingAdmin._id, role: 'admin' },
      { $set: { password: passwordHash } },
    )

    if (result.matchedCount !== 1) {
      console.log(`No matching admin account was found for ${email}; no password was changed.`)
      return
    }

    console.log(`The admin password was reset successfully for ${email}.`)
  } finally {
    await mongoose.disconnect()
  }
}

resetAdminPassword().catch((error) => {
  console.error(`Unable to reset the admin password: ${error.message}`)
  process.exitCode = 1

  if (mongoose.connection.readyState !== 0) {
    mongoose.disconnect().catch(() => {})
  }
})
