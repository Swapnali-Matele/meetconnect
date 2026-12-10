import mongoose from 'mongoose'

const interviewSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    interviewer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Interviewer',
      required: true,
    },
    interviewType: {
      type: String,
      required: true,
      enum: ['Frontend', 'Backend', 'Full Stack', 'Behavioural'],
    },
    scheduledAt: { type: Date, required: true },
    durationMinutes: {
      type: Number,
      required: true,
      enum: [60],
      default: 60,
    },
    endsAt: { type: Date, required: true },
    status: {
      type: String,
      enum: ['scheduled', 'completed', 'cancelled'],
      default: 'scheduled',
    },
    feedback: { type: String, trim: true },
    score: { type: Number, min: 0, max: 100 },
    result: { type: String, enum: ['passed', 'needs_improvement'] },
  },
  { timestamps: true },
)

interviewSchema.index({ student: 1, status: 1 })
interviewSchema.index({ interviewer: 1, status: 1, scheduledAt: 1, endsAt: 1 })
interviewSchema.index(
  { interviewer: 1, scheduledAt: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'scheduled' },
  },
)

export const Interview =
  mongoose.models.Interview ||
  mongoose.model('Interview', interviewSchema, 'interviews')
export default Interview
