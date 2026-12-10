import PracticeQuestion from '../models/PracticeQuestion.js'

const PAGE_SIZE = 10

function publicPracticeQuestion(question) {
  return {
    id: question._id,
    question: question.question,
    category: question.category,
    difficulty: question.difficulty,
    tags: question.tags || [],
  }
}

export async function listPracticeQuestions(request, response, next) {
  try {
    const page = request.query.page ? Number(request.query.page) : 1
    const filter = { isActive: true }

    if (request.query.category) {
      filter.category = request.query.category
    }

    if (request.query.difficulty) {
      filter.difficulty = request.query.difficulty
    }

    const skip = (page - 1) * PAGE_SIZE

    const [questions, total] = await Promise.all([
      PracticeQuestion.find(filter)
        .select('question category difficulty tags')
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(PAGE_SIZE)
        .lean(),
      PracticeQuestion.countDocuments(filter),
    ])

    return response.status(200).json({
      message: 'Practice questions retrieved successfully.',
      questions: questions.map(publicPracticeQuestion),
      pagination: {
        page,
        limit: PAGE_SIZE,
        total,
        totalPages: Math.ceil(total / PAGE_SIZE),
      },
    })
  } catch (error) {
    return next(error)
  }
}
