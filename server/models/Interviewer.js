import mongoose from 'mongoose'

const interviewerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    expertise: [{ type: String, trim: true }],
    experience: { type: Number, min: 0 },
    bio: { type: String, trim: true },
    isActive: { type: Boolean, default: true },
    bookingVersion: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      select: false,
    },
  },
  { timestamps: true },
)

interviewerSchema.index({ isActive: 1 })

export const Interviewer =
  mongoose.models.Interviewer ||
  mongoose.model('Interviewer', interviewerSchema, 'interviewers')
export default Interviewer
