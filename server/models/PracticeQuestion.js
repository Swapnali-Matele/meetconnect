import mongoose from 'mongoose'

const practiceQuestionSchema = new mongoose.Schema(
  {
    question: { type: String, required: true, trim: true },
    answer: { type: String, trim: true },
    category: {
      type: String,
      required: true,
      enum: ['Frontend', 'Backend', 'Full Stack', 'Behavioural'],
    },
    difficulty: {
      type: String,
      enum: ['Beginner', 'Intermediate', 'Advanced'],
      default: 'Beginner',
    },
    tags: [{ type: String, trim: true }],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
)

practiceQuestionSchema.index({ category: 1, difficulty: 1, isActive: 1 })

export const PracticeQuestion =
  mongoose.models.PracticeQuestion ||
  mongoose.model(
    'PracticeQuestion',
    practiceQuestionSchema,
    'practicequestions',
  )
export default PracticeQuestion
