import Interviewer from '../models/Interviewer.js'

function publicInterviewerDetails(interviewer) {
  return {
    id: interviewer._id,
    name: interviewer.name,
    expertise: interviewer.expertise,
    experience: interviewer.experience,
    bio: interviewer.bio,
  }
}

function safeInterviewerDetails(interviewer) {
  return {
    id: interviewer._id,
    name: interviewer.name,
    email: interviewer.email,
    expertise: interviewer.expertise,
    experience: interviewer.experience,
    bio: interviewer.bio,
    isActive: interviewer.isActive,
  }
}

export async function createInterviewer(request, response, next) {
  try {
    const email = request.body.email.trim().toLowerCase()

    const existingInterviewer = await Interviewer.findOne({ email }).select('_id')
    if (existingInterviewer) {
      return response.status(409).json({
        message: 'An interviewer with this email already exists.',
      })
    }

    const interviewer = await Interviewer.create({
      name: request.body.name,
      email,
      expertise: Array.isArray(request.body.expertise)
        ? request.body.expertise.map((item) => item.trim())
        : undefined,
      experience: request.body.experience,
      bio: request.body.bio,
    })

    return response.status(201).json({
      message: 'Interviewer created successfully.',
      interviewer: safeInterviewerDetails(interviewer),
    })
  } catch (error) {
    if (error?.code === 11000) {
      return response.status(409).json({
        message: 'An interviewer with this email already exists.',
      })
    }
    return next(error)
  }
}

export async function listInterviewers(request, response, next) {
  try {
    const interviewers = await Interviewer.find({ isActive: true })

    return response.status(200).json({
      message: 'Active interviewers retrieved successfully.',
      interviewers: interviewers.map(publicInterviewerDetails),
    })
  } catch (error) {
    return next(error)
  }
}

export async function getInterviewer(request, response, next) {
  try {
    const interviewer = await Interviewer.findOne({
      _id: request.params.id,
      isActive: true,
    })

    if (!interviewer) {
      return response.status(404).json({ message: 'Interviewer not found.' })
    }

    return response.status(200).json({
      message: 'Interviewer retrieved successfully.',
      interviewer: publicInterviewerDetails(interviewer),
    })
  } catch (error) {
    return next(error)
  }
}

export async function updateInterviewer(request, response, next) {
  try {
    const updates = {}

    if (Object.prototype.hasOwnProperty.call(request.body, 'name')) {
      updates.name = request.body.name
    }

    if (Object.prototype.hasOwnProperty.call(request.body, 'email')) {
      updates.email = request.body.email.trim().toLowerCase()
    }

    if (Object.prototype.hasOwnProperty.call(request.body, 'expertise')) {
      updates.expertise = request.body.expertise.map((item) => item.trim())
    }

    if (Object.prototype.hasOwnProperty.call(request.body, 'experience')) {
      updates.experience = request.body.experience
    }

    if (Object.prototype.hasOwnProperty.call(request.body, 'bio')) {
      updates.bio = request.body.bio
    }

    const interviewer = await Interviewer.findOneAndUpdate(
      { _id: request.params.id },
      { $set: updates },
      { new: true, runValidators: true },
    )

    if (!interviewer) {
      return response.status(404).json({ message: 'Interviewer not found.' })
    }

    return response.status(200).json({
      message: 'Interviewer updated successfully.',
      interviewer: safeInterviewerDetails(interviewer),
    })
  } catch (error) {
    if (error?.code === 11000) {
      return response.status(409).json({
        message: 'An interviewer with this email already exists.',
      })
    }
    return next(error)
  }
}

export async function updateInterviewerStatus(request, response, next) {
  try {
    const interviewer = await Interviewer.findByIdAndUpdate(
      request.params.id,
      { $set: { isActive: request.body.isActive } },
      { new: true, runValidators: true },
    )

    if (!interviewer) {
      return response.status(404).json({ message: 'Interviewer not found.' })
    }

    return response.status(200).json({
      message: 'Interviewer status updated successfully.',
      interviewer: {
        id: interviewer._id,
        isActive: interviewer.isActive,
      },
    })
  } catch (error) {
    return next(error)
  }
}
