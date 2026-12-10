import Interview from '../models/Interview.js'
import {
  withInterviewBookingTransaction,
  BookingConflictError,
  BookingInterviewerUnavailableError,
} from '../utils/interviewBookingLock.js'

const DURATION_MINUTES = 60

function safeInterviewDetails(interview, interviewer) {
  return {
    id: interview._id,
    student: interview.student,
    interviewer: {
      id: interviewer._id,
      name: interviewer.name,
    },
    interviewType: interview.interviewType,
    scheduledAt: interview.scheduledAt,
    durationMinutes: interview.durationMinutes,
    endsAt: interview.endsAt,
    status: interview.status,
  }
}

function conflictResponse(response) {
  return response.status(409).json({
    message: 'The interviewer is already booked during this time.',
    code: 'INTERVIEWER_CONFLICT',
  })
}

export function isInterviewBookingDuplicateKey(error) {
  if (error?.code !== 11000) return false

  const keyPattern = error?.keyPattern
  if (
    keyPattern?.interviewer === 1 &&
    keyPattern?.scheduledAt === 1 &&
    Object.keys(keyPattern).length === 2
  ) {
    return true
  }

  return error?.index === 'interviewer_1_scheduledAt_1'
}

export async function scheduleInterview(request, response, next) {
  try {
    const scheduledAt = new Date(request.body.scheduledAt)
    const endsAt = new Date(scheduledAt.getTime() + DURATION_MINUTES * 60 * 1000)

    const result = await withInterviewBookingTransaction(
      request.body.interviewerId,
      async (interviewer, session) => {
        const candidates = await Interview.find(
          {
            interviewer: interviewer._id,
            status: 'scheduled',
            scheduledAt: { $lt: endsAt },
          },
          null,
          { session },
        )

        const conflict = candidates.find((existing) => {
          const existingStart = new Date(existing.scheduledAt)
          const existingEnd = existing.endsAt
            ? new Date(existing.endsAt)
            : new Date(
                existingStart.getTime() +
                  (existing.durationMinutes || DURATION_MINUTES) * 60 * 1000,
              )

          return (
            existingStart.getTime() < endsAt.getTime() &&
            existingEnd.getTime() > scheduledAt.getTime()
          )
        })

        if (conflict) {
          throw new BookingConflictError()
        }

        const interview = await Interview.create(
          [{
            student: request.user.id,
            interviewer: interviewer._id,
            interviewType: request.body.interviewType,
            scheduledAt,
            durationMinutes: DURATION_MINUTES,
            endsAt,
            status: 'scheduled',
          }],
          { session },
        ).then((records) => records[0])

        return { interview, interviewer }
      },
    )

    return response.status(201).json({
      message: 'Interview scheduled successfully.',
      interview: safeInterviewDetails(result.interview, result.interviewer),
    })
  } catch (error) {
    if (
      error instanceof BookingConflictError ||
      isInterviewBookingDuplicateKey(error)
    ) {
      return conflictResponse(response)
    }

    if (error instanceof BookingInterviewerUnavailableError) {
      return response.status(404).json({
        message: 'Interviewer not found or unavailable.',
      })
    }

    return next(error)
  }
}

function publicInterview(interview) {
  const interviewer = interview.interviewer || {}

  return {
    id: interview._id,
    interviewType: interview.interviewType,
    scheduledAt: interview.scheduledAt,
    durationMinutes: interview.durationMinutes,
    endsAt: interview.endsAt,
    status: interview.status,
    feedback: interview.feedback ?? null,
    score: interview.score ?? null,
    result: interview.result ?? null,
    interviewer: {
      id: interviewer._id,
      name: interviewer.name,
      expertise: interviewer.expertise,
      experience: interviewer.experience,
      bio: interviewer.bio,
    },
  }
}

export async function listMyInterviews(request, response, next) {
  try {
    const view = request.query.view || 'all'
    const page = request.query.page ? Number(request.query.page) : 1
    const limit = request.query.limit ? Number(request.query.limit) : 10

    const filter = { student: request.user.id }

    if (request.query.interviewType) {
      filter.interviewType = request.query.interviewType
    }

    if (view === 'upcoming') {
      filter.status = 'scheduled'
      filter.scheduledAt = { $gte: new Date() }
    } else if (view === 'completed') {
      filter.status = 'completed'
      filter.scheduledAt = { $lt: new Date() }
    }

    const sortDirection = request.query.sort
      ? (request.query.sort === 'asc' ? 1 : -1)
      : (view === 'upcoming' ? 1 : -1)

    const skip = (page - 1) * limit

    const [interviews, total] = await Promise.all([
      Interview.find(filter)
        .populate({
          path: 'interviewer',
          select: 'name expertise experience bio',
        })
        .sort({ scheduledAt: sortDirection })
        .skip(skip)
        .limit(limit)
        .lean(),
      Interview.countDocuments(filter),
    ])

    return response.status(200).json({
      message: 'Interviews retrieved successfully.',
      interviews: interviews.map(publicInterview),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    })
  } catch (error) {
    return next(error)
  }
}

export async function getMyInterview(request, response, next) {
  try {
    const interview = await Interview.findOne({
      _id: request.params.id,
      student: request.user.id,
    })
      .populate({
        path: 'interviewer',
        select: 'name expertise experience bio',
      })
      .lean()

    if (!interview) {
      return response.status(404).json({
        message: 'Interview not found.',
      })
    }

    return response.status(200).json({
      message: 'Interview retrieved successfully.',
      interview: publicInterview(interview),
    })
  } catch (error) {
    return next(error)
  }
}
