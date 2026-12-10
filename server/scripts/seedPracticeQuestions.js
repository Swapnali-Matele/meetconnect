import 'dotenv/config'
import mongoose from 'mongoose'
import { connectDB } from '../config/db.js'
import PracticeQuestion from '../models/PracticeQuestion.js'

const categories = ['Frontend', 'Backend', 'Full Stack', 'Behavioural']

const seedQuestions = [
  // Frontend
  { question: 'What is semantic HTML, and why is it important?', answer: 'It uses meaningful elements to describe page structure and improves accessibility and maintainability.', category: 'Frontend', difficulty: 'Beginner', tags: ['HTML', 'Accessibility'] },
  { question: 'How do block and inline elements differ in CSS?', answer: 'Block elements occupy available width and start on a new line, while inline elements flow within surrounding text.', category: 'Frontend', difficulty: 'Beginner', tags: ['CSS', 'Layout'] },
  { question: 'What is the CSS box model?', answer: 'It defines an element as content surrounded by padding, border, and margin.', category: 'Frontend', difficulty: 'Beginner', tags: ['CSS'] },
  { question: 'What does responsive design mean?', answer: 'It adapts layouts and interactions to different screen sizes and devices.', category: 'Frontend', difficulty: 'Beginner', tags: ['CSS', 'Responsive'] },
  { question: 'How does event bubbling work in the browser?', answer: 'An event propagates upward through an element and its ancestors after originating on the target element.', category: 'Frontend', difficulty: 'Beginner', tags: ['JavaScript', 'DOM'] },
  { question: 'What is the difference between var, let, and const?', answer: 'They differ in scope and reassignment rules: var is function-scoped, while let and const are block-scoped and const cannot be reassigned.', category: 'Frontend', difficulty: 'Beginner', tags: ['JavaScript'] },
  { question: 'How do you manage state in React?', answer: 'Component state is commonly managed with useState or useReducer, with shared state moved to context or an external store.', category: 'Frontend', difficulty: 'Intermediate', tags: ['React', 'State'] },
  { question: 'What problem do React keys solve?', answer: 'Keys help React identify items across renders so it can update lists efficiently and preserve the correct state.', category: 'Frontend', difficulty: 'Intermediate', tags: ['React', 'Lists'] },
  { question: 'What is the difference between controlled and uncontrolled inputs?', answer: 'Controlled inputs read their value from React state, while uncontrolled inputs keep most value state in the DOM.', category: 'Frontend', difficulty: 'Intermediate', tags: ['React', 'Forms'] },
  { question: 'How would you improve the performance of a large React list?', answer: 'Consider stable keys, memoization, virtualization, event delegation, and avoiding unnecessary renders.', category: 'Frontend', difficulty: 'Intermediate', tags: ['React', 'Performance'] },
  { question: 'What are the tradeoffs of client-side routing?', answer: 'It enables fast navigation without full page loads but requires fallback routing configuration and may affect initial loading and SEO.', category: 'Frontend', difficulty: 'Intermediate', tags: ['Routing', 'SPA'] },
  { question: 'How do you handle loading, empty, and error states in a frontend screen?', answer: 'Use explicit UI branches for pending requests, successful empty results, and user-friendly error feedback, with stable layouts where possible.', category: 'Frontend', difficulty: 'Intermediate', tags: ['UX', 'Async'] },

  // Backend
  { question: 'What is an API?', answer: 'An API is a defined interface through which software components communicate and exchange requests and responses.', category: 'Backend', difficulty: 'Beginner', tags: ['API', 'Fundamentals'] },
  { question: 'What are the most common HTTP methods?', answer: 'GET reads data, POST creates data, PUT replaces data, PATCH updates parts, and DELETE removes data.', category: 'Backend', difficulty: 'Beginner', tags: ['HTTP'] },
  { question: 'What is the difference between authentication and authorization?', answer: 'Authentication verifies identity, while authorization determines which actions or resources that identity is allowed to use.', category: 'Backend', difficulty: 'Beginner', tags: ['Security'] },
  { question: 'What is middleware in an Express application?', answer: 'Middleware is a function in the request-response pipeline that can process a request, end it, or pass it onward.', category: 'Backend', difficulty: 'Beginner', tags: ['Express', 'Middleware'] },
  { question: 'What is a status code?', answer: 'It is a standardized HTTP result that communicates whether a request succeeded or failed and why.', category: 'Backend', difficulty: 'Beginner', tags: ['HTTP'] },
  { question: 'What is input validation and why is it necessary?', answer: 'It verifies that request data is present and correctly shaped before it reaches application or database logic.', category: 'Backend', difficulty: 'Beginner', tags: ['Validation', 'Security'] },
  { question: 'What is a database transaction?', answer: 'A transaction groups operations so they commit together or roll back as one unit when an error occurs.', category: 'Backend', difficulty: 'Intermediate', tags: ['Database', 'Transactions'] },
  { question: 'How would you prevent duplicate writes from repeated API requests?', answer: 'Use idempotency keys or database uniqueness constraints and treat retries as the same logical operation.', category: 'Backend', difficulty: 'Intermediate', tags: ['API', 'Consistency'] },
  { question: 'What is indexing in MongoDB?', answer: 'An index stores ordered field references to help queries find matching documents without scanning the collection broadly.', category: 'Backend', difficulty: 'Intermediate', tags: ['MongoDB', 'Performance'] },
  { question: 'How should errors be handled in an Express API?', answer: 'Use centralized error middleware, log useful server details safely, and return consistent messages without exposing secrets.', category: 'Backend', difficulty: 'Intermediate', tags: ['Express', 'Errors'] },
  { question: 'What are the benefits and risks of caching?', answer: 'Caching reduces latency and load but introduces concerns about staleness, invalidation, memory use, and inconsistent data.', category: 'Backend', difficulty: 'Intermediate', tags: ['Caching', 'Performance'] },
  { question: 'How would you design pagination for a growing collection?', answer: 'Use a fixed page size and offset or cursor pagination, with stable sorting and metadata for navigation.', category: 'Backend', difficulty: 'Intermediate', tags: ['API', 'Pagination'] },

  // Full Stack
  { question: 'What happens when a browser submits a request to a REST API?', answer: 'The browser sends an HTTP request through the network, middleware and route handlers process it, and the server returns an HTTP response.', category: 'Full Stack', difficulty: 'Beginner', tags: ['Web', 'API'] },
  { question: 'How does a frontend receive and display backend data?', answer: 'The frontend performs an HTTP request, handles loading and errors, and stores or renders the response data.', category: 'Full Stack', difficulty: 'Beginner', tags: ['Frontend', 'Backend'] },
  { question: 'Why should environment variables be used for configuration?', answer: 'They keep environment-specific values outside source code and reduce the risk of exposing credentials.', category: 'Full Stack', difficulty: 'Beginner', tags: ['Configuration', 'Security'] },
  { question: 'What is CORS?', answer: 'CORS is a browser security mechanism that governs whether a frontend origin may read responses from another origin.', category: 'Full Stack', difficulty: 'Beginner', tags: ['Web', 'Security'] },
  { question: 'What is the purpose of JSON in a web application?', answer: 'JSON provides a lightweight, language-independent format for exchanging structured data between frontend and backend.', category: 'Full Stack', difficulty: 'Beginner', tags: ['JSON', 'API'] },
  { question: 'How are frontend and backend validation different?', answer: 'Frontend validation improves immediate feedback, while backend validation remains the security and data-integrity boundary.', category: 'Full Stack', difficulty: 'Beginner', tags: ['Validation'] },
  { question: 'How would you trace a request that returns the wrong frontend data?', answer: 'Check network parameters and status, verify the frontend state update, inspect backend filtering and database records, then add focused logging.', category: 'Full Stack', difficulty: 'Intermediate', tags: ['Debugging', 'API'] },
  { question: 'How can a full-stack feature handle optimistic updates safely?', answer: 'Update the UI immediately, retain the previous state, and roll back with a clear error if the server request fails.', category: 'Full Stack', difficulty: 'Intermediate', tags: ['State', 'UX'] },
  { question: 'What considerations apply to deploying a web application?', answer: 'Consider environment configuration, build output, database access, HTTPS, health checks, migrations, logging, and rollback procedures.', category: 'Full Stack', difficulty: 'Intermediate', tags: ['Deployment', 'Operations'] },
  { question: 'How would you protect sensitive data across the application?', answer: 'Use least-privilege access, secure transport and storage, validation, protected secrets, and response fields limited to public data.', category: 'Full Stack', difficulty: 'Intermediate', tags: ['Security', 'Data'] },
  { question: 'What is the purpose of an integration test in a full-stack application?', answer: 'It verifies that several real components, such as routing, authentication, validation, and database behavior, work together.', category: 'Full Stack', difficulty: 'Intermediate', tags: ['Testing', 'Integration'] },
  { question: 'How would you diagnose slow page loading?', answer: 'Measure network, backend, database, rendering, and bundle costs, then optimize the dominant bottleneck rather than guessing.', category: 'Full Stack', difficulty: 'Intermediate', tags: ['Performance', 'Debugging'] },

  // Behavioural
  { question: 'Tell me about a time you solved a difficult technical problem.', answer: 'Structure the answer around the situation, your approach, the actions you took, and the measurable outcome.', category: 'Behavioural', difficulty: 'Beginner', tags: ['STAR', 'Problem Solving'] },
  { question: 'How do you prioritize work when several tasks are due?', answer: 'Assess urgency and impact, clarify dependencies, communicate tradeoffs, and update priorities as new information arrives.', category: 'Behavioural', difficulty: 'Beginner', tags: ['Prioritization'] },
  { question: 'How do you respond when you receive constructive feedback?', answer: 'Listen carefully, ask for examples, reflect on the feedback, agree on actions, and follow up on progress.', category: 'Behavioural', difficulty: 'Beginner', tags: ['Feedback'] },
  { question: 'Describe a time you worked effectively in a team.', answer: 'Explain your shared goal, how responsibilities were coordinated, and how the team resolved disagreements or roadblocks.', category: 'Behavioural', difficulty: 'Beginner', tags: ['Teamwork'] },
  { question: 'How do you handle a task outside your current knowledge area?', answer: 'Clarify the desired result, learn the minimum needed context, seek appropriate help, and verify the solution.', category: 'Behavioural', difficulty: 'Beginner', tags: ['Learning'] },
  { question: 'What does ownership mean to you?', answer: 'It means following work through from clarity and implementation to communication, verification, and recovery when issues arise.', category: 'Behavioural', difficulty: 'Beginner', tags: ['Ownership'] },
  { question: 'Tell me about a disagreement with a teammate and how you resolved it.', answer: 'Describe the facts, how you understood different perspectives, how you aligned on a decision, and what the outcome was.', category: 'Behavioural', difficulty: 'Intermediate', tags: ['Conflict', 'Communication'] },
  { question: 'How do you communicate a technical delay to stakeholders?', answer: 'Explain the cause clearly, share the impact, provide a revised plan or options, and give honest updates at agreed intervals.', category: 'Behavioural', difficulty: 'Intermediate', tags: ['Communication', 'Stakeholders'] },
  { question: 'Describe a mistake you made and what you learned from it.', answer: 'Choose a real but proportionate example, take responsibility, explain corrective action, and share the lasting lesson.', category: 'Behavioural', difficulty: 'Intermediate', tags: ['Accountability', 'Learning'] },
  { question: 'How do you make decisions with incomplete information?', answer: 'Define the decision and risks, gather the highest-value information, document assumptions, choose, and establish a review point.', category: 'Behavioural', difficulty: 'Intermediate', tags: ['Decision Making'] },
  { question: 'Tell me about a time you improved a repeated process.', answer: 'Explain the original pain point, how you identified and tested an improvement, and what changed for the team.', category: 'Behavioural', difficulty: 'Intermediate', tags: ['Process Improvement'] },
  { question: 'How do you balance delivery speed with code quality?', answer: 'Use clear scope and risk assessments, automate checks, focus on maintainable changes, and communicate when tradeoffs are unavoidable.', category: 'Behavioural', difficulty: 'Intermediate', tags: ['Quality', 'Delivery'] },
]

function normalizeQuestion(value) {
  return value.trim().replace(/\s+/g, ' ').toLowerCase()
}

async function seedPracticeQuestions() {
  await connectDB()

  try {
    const existingQuestions = await PracticeQuestion.find({
      $or: categories.map((category) => ({ category })),
    })
      .select('question category')
      .lean()

    const existingKeys = new Set(
      existingQuestions.map((item) => `${item.category}\u0000${normalizeQuestion(item.question)}`),
    )

    const totalByCategory = Object.fromEntries(categories.map((category) => [category, { inserted: 0, alreadyExisted: 0 }]))

    for (const category of categories) {
      const categoryQuestions = seedQuestions.filter((item) => item.category === category)
      const missingQuestions = categoryQuestions.filter((item) => {
        const key = `${category}\u0000${normalizeQuestion(item.question)}`
        if (existingKeys.has(key)) {
          totalByCategory[category].alreadyExisted += 1
          return false
        }

        existingKeys.add(key)
        return true
      })

      if (missingQuestions.length > 0) {
        const inserted = await PracticeQuestion.insertMany(
          missingQuestions.map((item) => ({ ...item, isActive: true })),
          { ordered: true },
        )
        totalByCategory[category].inserted = inserted.length
      }
    }

    let insertedTotal = 0
    let alreadyExistedTotal = 0

    console.log('Practice question seed summary:')
    for (const category of categories) {
      const result = totalByCategory[category]
      insertedTotal += result.inserted
      alreadyExistedTotal += result.alreadyExisted
      console.log(`- ${category}: inserted ${result.inserted}, already existed ${result.alreadyExisted}`)
    }
    console.log(`Total: inserted ${insertedTotal}, already existed ${alreadyExistedTotal}`)
  } finally {
    await mongoose.disconnect()
  }
}

seedPracticeQuestions().catch(async (error) => {
  console.error(`Unable to seed practice questions: ${error.message}`)
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect().catch(() => {})
  }
  process.exitCode = 1
})
