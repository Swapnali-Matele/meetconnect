import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import User from '../models/User.js'

function safeUserDetails(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    contact: user.contact,
    dob: user.dob,
    role: user.role,
  }
}

export async function signup(request, response, next) {
  try {
    const email = request.body.email.trim().toLowerCase()

    const existingUser = await User.findOne({ email }).select('_id')
    if (existingUser) {
      return response.status(409).json({
        message: 'An account with this email already exists.',
      })
    }

    const passwordHash = await bcrypt.hash(request.body.password, 10)

    const user = await User.create({
      name: request.body.name,
      email,
      password: passwordHash,
      contact: request.body.contact || undefined,
      dob: request.body.dob || undefined,
      role: 'student',
    })

    return response.status(201).json({
      message: 'Student account created successfully.',
      user: safeUserDetails(user),
    })
  } catch (error) {
    if (error?.code === 11000) {
      return response.status(409).json({
        message: 'An account with this email already exists.',
      })
    }

    return next(error)
  }
}

export async function login(request, response, next) {
  try {
    const email = request.body.email.trim().toLowerCase()

    const user = await User.findOne({ email }).select('+password')

    if (!user) {
      return response.status(401).json({
        message: 'Invalid email or password.',
      })
    }

    const passwordMatches = await bcrypt.compare(request.body.password, user.password)

    if (!passwordMatches) {
      return response.status(401).json({
        message: 'Invalid email or password.',
      })
    }

    const jwtSecret = process.env.JWT_SECRET
    if (!jwtSecret || !jwtSecret.trim()) {
      const error = new Error('Server authentication configuration is missing.')
      error.statusCode = 500
      return next(error)
    }

    const token = jwt.sign(
      { id: user._id.toString(), role: user.role },
      jwtSecret,
      { expiresIn: '7d' },
    )

    return response.status(200).json({
      message: 'Login successful.',
      token,
      user: safeUserDetails(user),
    })
  } catch (error) {
    return next(error)
  }
}
