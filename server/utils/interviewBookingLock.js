import mongoose from 'mongoose'
import Interviewer from '../models/Interviewer.js'

export class BookingInterviewerUnavailableError extends Error {
  constructor() {
    super('Interviewer not found or unavailable.')
    this.name = 'BookingInterviewerUnavailableError'
  }
}

export class BookingConflictError extends Error {
  constructor() {
    super('The interviewer is already booked during this time.')
    this.name = 'BookingConflictError'
  }
}

export async function withInterviewBookingTransaction(interviewerId, operation) {
  const session = await mongoose.startSession()

  let result
  let originalError

  try {
    await session.withTransaction(
      async () => {
        const interviewer = await Interviewer.findOneAndUpdate(
          { _id: interviewerId, isActive: true },
          { $inc: { bookingVersion: 1 } },
          { new: true, runValidators: true, session },
        )

        if (!interviewer) {
          throw new BookingInterviewerUnavailableError()
        }

        result = await operation(interviewer, session)
      },
      {
        readConcern: { level: 'snapshot' },
        writeConcern: { w: 'majority' },
        readPreference: 'primary',
      },
    )

    return result
  } catch (error) {
    originalError = error
    throw error
  } finally {
    try {
      await session.endSession()
    } catch (cleanupError) {
      if (!originalError) {
        throw cleanupError
      }
    }
  }
}
