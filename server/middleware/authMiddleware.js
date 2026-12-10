import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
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

export async function authenticate(request, response, next) {
  try {
    const authorization = request.headers?.authorization

    if (!authorization) {
      return response.status(401).json({ message: 'Authentication required.' })
    }

    const [scheme, token, ...extraParts] = authorization.trim().split(/\s+/)

    if (scheme !== 'Bearer' || !token || extraParts.length > 0) {
      return response.status(401).json({ message: 'Authentication required.' })
    }

    const jwtSecret = process.env.JWT_SECRET
    if (!jwtSecret || !jwtSecret.trim()) {
      const error = new Error('Server authentication configuration is missing.')
      error.statusCode = 500
      return next(error)
    }

    let decoded
    try {
      decoded = jwt.verify(token, jwtSecret)
    } catch (error) {
      return response.status(401).json({ message: 'Invalid or expired token.' })
    }

    if (!decoded?.id || !mongoose.Types.ObjectId.isValid(decoded.id)) {
      return response.status(401).json({ message: 'Invalid or expired token.' })
    }

    const user = await User.findById(decoded.id)

    if (!user) {
      return response.status(401).json({ message: 'Authentication required.' })
    }

    request.user = safeUserDetails(user)
    return next()
  } catch (error) {
    return next(error)
  }
}

export function authorize(...allowedRoles) {
  const roles = allowedRoles.flat().filter(Boolean)

  return (request, response, next) => {
    if (!request.user) {
      return response.status(401).json({ message: 'Authentication required.' })
    }

    if (!roles.includes(request.user.role)) {
      return response.status(403).json({ message: 'You do not have permission to perform this action.' })
    }

    return next()
  }
}
