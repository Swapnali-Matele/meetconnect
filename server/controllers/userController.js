import User from '../models/User.js'

function safeProfile(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    contact: user.contact,
    dob: user.dob,
    role: user.role,
  }
}

export async function getProfile(request, response, next) {
  try {
    const user = await User.findById(request.user.id)

    if (!user) {
      return response.status(404).json({ message: 'User not found.' })
    }

    return response.status(200).json({
      message: 'Profile retrieved successfully.',
      user: safeProfile(user),
    })
  } catch (error) {
    return next(error)
  }
}

export async function updateProfile(request, response, next) {
  try {
    const setUpdates = {}
    const unsetFields = {}

    if (Object.prototype.hasOwnProperty.call(request.body, 'name')) {
      setUpdates.name = request.body.name
    }

    if (Object.prototype.hasOwnProperty.call(request.body, 'contact')) {
      if (request.body.contact === '') {
        unsetFields.contact = ''
      } else {
        setUpdates.contact = request.body.contact
      }
    }

    if (Object.prototype.hasOwnProperty.call(request.body, 'dob')) {
      if (request.body.dob === '') {
        unsetFields.dob = ''
      } else {
        setUpdates.dob = request.body.dob
      }
    }

    const update = {}
    if (Object.keys(setUpdates).length > 0) {
      update.$set = setUpdates
    }
    if (Object.keys(unsetFields).length > 0) {
      update.$unset = unsetFields
    }

    const user = await User.findOneAndUpdate(
      { _id: request.user.id },
      update,
      { new: true, runValidators: true },
    )

    if (!user) {
      return response.status(404).json({ message: 'User not found.' })
    }

    return response.status(200).json({
      message: 'Profile updated successfully.',
      user: safeProfile(user),
    })
  } catch (error) {
    return next(error)
  }
}
