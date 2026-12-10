import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import PracticeResource from './PracticeResource.jsx'
import { listPracticeQuestions } from '../services/interviewService.js'
import { listBlogs } from '../services/blogService.js'

vi.mock('../services/interviewService.js', () => ({
  listPracticeQuestions: vi.fn(),
}))

vi.mock('../services/blogService.js', () => ({
  listBlogs: vi.fn(),
}))

function LocationProbe() {
  const location = useLocation()
  return <div data-testid="location">{`${location.pathname}${location.search}`}</div>
}

function renderPracticeResource(initialEntry = '/practice-resource') {
  render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route
          path="/practice-resource"
          element={(
            <>
              <PracticeResource />
              <LocationProbe />
            </>
          )}
        />
      </Routes>
    </MemoryRouter>,
  )
}

function pagination(overrides = {}) {
  return {
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
    ...overrides,
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  listBlogs.mockResolvedValue({ blogs: [], pagination: pagination({ limit: 10, total: 0, totalPages: 0 }) })
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('Practice Resource', () => {
  it('uses the default Frontend category and makes the initial API request', async () => {
    listPracticeQuestions.mockResolvedValue({
      questions: [],
      pagination: pagination({ total: 0 }),
    })

    renderPracticeResource()

    expect(screen.getByRole('combobox', { name: 'Interview type' })).toHaveValue('Frontend')

    await waitFor(() => {
      expect(listPracticeQuestions).toHaveBeenCalledWith({
        category: 'Frontend',
        page: 1,
      })
    })

    expect(await screen.findByText('No practice questions found')).toBeInTheDocument()
  })

  it('uses a valid category from the URL', async () => {
    listPracticeQuestions.mockResolvedValue({
      questions: [],
      pagination: pagination({ total: 0 }),
    })

    renderPracticeResource('/practice-resource?category=Backend')

    expect(await screen.findByRole('combobox', { name: 'Interview type' })).toHaveValue('Backend')
    expect(await screen.findByText('There are no active Backend questions available yet.')).toBeInTheDocument()

    expect(listPracticeQuestions).toHaveBeenCalledWith({
      category: 'Backend',
      page: 1,
    })
  })

  it('falls back to Frontend for an invalid URL category', async () => {
    listPracticeQuestions.mockResolvedValue({
      questions: [],
      pagination: pagination({ total: 0 }),
    })

    renderPracticeResource('/practice-resource?category=Unknown')

    expect(await screen.findByRole('combobox', { name: 'Interview type' })).toHaveValue('Frontend')
    expect(await screen.findByText('There are no active Frontend questions available yet.')).toBeInTheDocument()

    expect(screen.getByTestId('location')).toHaveTextContent('/practice-resource?category=Unknown')
    expect(listPracticeQuestions).toHaveBeenCalledWith({
      category: 'Frontend',
      page: 1,
    })
  })

  it('updates the URL and resets pagination when category changes', async () => {
    const user = userEvent.setup()
    listPracticeQuestions.mockResolvedValue({
      questions: [],
      pagination: pagination({ total: 0 }),
    })

    renderPracticeResource('/practice-resource?category=Backend')

    const categorySelect = await screen.findByRole('combobox', { name: 'Interview type' })
    await user.selectOptions(categorySelect, 'Full Stack')

    expect(screen.getByTestId('location')).toHaveTextContent('/practice-resource?category=Full+Stack')
    expect(categorySelect).toHaveValue('Full Stack')

    await waitFor(() => {
      expect(listPracticeQuestions).toHaveBeenCalledWith({
        category: 'Full Stack',
        page: 1,
      })
    })
  })

  it('shows the loading status while questions are pending', async () => {
    let resolveQuestions
    listPracticeQuestions.mockImplementation(() => new Promise((resolve) => {
      resolveQuestions = resolve
    }))

    renderPracticeResource()

    expect(await screen.findByRole('status')).toHaveTextContent('Loading practice questions...')

    resolveQuestions({
      questions: [],
      pagination: pagination({ total: 0 }),
    })

    expect(await screen.findByText('No practice questions found')).toBeInTheDocument()
  })

  it('renders successful question-card content', async () => {
    listPracticeQuestions.mockResolvedValue({
      questions: [
        {
          id: 'question-1',
          category: 'Frontend',
          difficulty: 'Intermediate',
          question: 'Explain the virtual DOM.',
          tags: ['React', 'Rendering'],
        },
      ],
      pagination: pagination({ page: 1, total: 1, totalPages: 1 }),
    })

    renderPracticeResource()

    expect(await screen.findByText('Frontend')).toBeInTheDocument()
    expect(screen.getByText('Intermediate')).toBeInTheDocument()
    expect(screen.getByText('Explain the virtual DOM.')).toBeInTheDocument()
    expect(screen.getByText('Tags: React, Rendering')).toBeInTheDocument()
  })

  it('omits missing difficulty and tags fields', async () => {
    listPracticeQuestions.mockResolvedValue({
      questions: [
        {
          id: 'question-2',
          category: 'Backend',
          question: 'What is database indexing?',
          difficulty: null,
          tags: [],
        },
      ],
      pagination: pagination({ page: 1, total: 1, totalPages: 1 }),
    })

    renderPracticeResource('/practice-resource?category=Backend')

    expect(await screen.findByText('What is database indexing?')).toBeInTheDocument()
    expect(screen.queryByText(/^Tags:/)).not.toBeInTheDocument()
    expect(screen.queryByText('Intermediate')).not.toBeInTheDocument()
  })

  it('shows the category-specific empty state', async () => {
    listPracticeQuestions.mockResolvedValue({
      questions: [],
      pagination: pagination({ total: 0 }),
    })

    renderPracticeResource('/practice-resource?category=Behavioural')

    expect(await screen.findByText('No practice questions found')).toBeInTheDocument()
    expect(screen.getByText('There are no active Behavioural questions available yet.')).toBeInTheDocument()
  })

  it('renders pagination and correct disabled states', async () => {
    listPracticeQuestions.mockResolvedValue({
      questions: [
        {
          id: 'question-3',
          category: 'Frontend',
          difficulty: 'Beginner',
          question: 'What is semantic HTML?',
          tags: ['HTML'],
        },
      ],
      pagination: pagination({ page: 1, total: 11, totalPages: 2 }),
    })

    renderPracticeResource()

    expect(await screen.findByText('Page 1 of 2')).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Practice question pagination' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled()
  })

  it('sends Next and Previous page requests with category parameters', async () => {
    const user = userEvent.setup()
    listPracticeQuestions.mockImplementation((params) => Promise.resolve({
      questions: [{
        id: `question-${params.page}`,
        category: 'Backend',
        difficulty: 'Beginner',
        question: `Backend question ${params.page}`,
        tags: [],
      }],
      pagination: pagination({
        page: params.page,
        total: 21,
        totalPages: 3,
      }),
    }))

    renderPracticeResource('/practice-resource?category=Backend')

    expect(await screen.findByText('Page 1 of 3')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Next' }))

    expect(await screen.findByText('Page 2 of 3')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous' })).toBeEnabled()

    await waitFor(() => {
      expect(listPracticeQuestions).toHaveBeenCalledWith({
        category: 'Backend',
        page: 2,
      })
    })

    await user.click(screen.getByRole('button', { name: 'Previous' }))

    expect(await screen.findByText('Page 1 of 3')).toBeInTheDocument()
    expect(listPracticeQuestions).toHaveBeenCalledWith({
      category: 'Backend',
      page: 1,
    })
  })

  it('automatically corrects a page beyond the returned total pages', async () => {
    const user = userEvent.setup()
    let pageRequest
    let pageOneRequests = 0

    listPracticeQuestions.mockImplementation((params) => {
      pageRequest = params

      if (params.page === 1) {
        pageOneRequests += 1
      }

      const totalPages = params.page === 1 && pageOneRequests === 1 ? 3 : 1

      return Promise.resolve({
        questions: [{
          id: `question-${params.page}`,
          category: 'Frontend',
          difficulty: null,
          question: `Frontend question ${params.page}`,
          tags: [],
        }],
        pagination: pagination({
          page: params.page,
          total: totalPages * 10,
          totalPages,
        }),
      })
    })

    renderPracticeResource('/practice-resource')

    expect(await screen.findByText('Page 1 of 3')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Next' }))

    await waitFor(() => {
      expect(pageRequest.page).toBe(1)
      expect(screen.getByText('Page 1 of 1')).toBeInTheDocument()
    })
  })

  it('handles validation, 401, network, 5xx, server message, and fallback API errors', async () => {
    const cases = [
      [{ response: { status: 400, data: { errors: [{ message: 'Invalid category' }, { message: 'Invalid page' }] } } }, 'Invalid category Invalid page'],
      [{ response: { status: 401, data: {} } }, 'Your session has expired or is invalid. Please log in again.'],
      [new Error('Network failure'), 'Unable to reach the server. Check your connection and try again.'],
      [{ response: { status: 503, data: {} } }, 'The server is currently unavailable. Please try again later.'],
      [{ response: { status: 400, data: { message: 'Category is not supported.' } } }, 'Category is not supported.'],
      [{ response: { status: 418, data: {} } }, 'Unable to load practice questions.'],
    ]

    for (const [error, message] of cases) {
      cleanup()
      vi.clearAllMocks()
      listPracticeQuestions.mockRejectedValue(error)

      renderPracticeResource()

      expect(await screen.findByRole('alert')).toHaveTextContent(message)
    }
  })

  it('renders a returned category mismatch without replacing it client-side', async () => {
    listPracticeQuestions.mockResolvedValue({
      questions: [{
        id: 'question-mismatch',
        category: 'Backend',
        difficulty: 'Advanced',
        question: 'Explain database transactions.',
        tags: ['Database'],
      }],
      pagination: pagination({ page: 1, total: 1, totalPages: 1 }),
    })

    renderPracticeResource('/practice-resource?category=Frontend')

    const questionText = await screen.findByText('Explain database transactions.')
    const questionCard = questionText.closest('article')

    expect(questionText).toBeInTheDocument()
    expect(questionCard).toHaveTextContent('Backend')
  })

  it('handles missing or invalid pagination responses without inventing behavior', async () => {
    listPracticeQuestions.mockResolvedValueOnce({
      questions: [{
        id: 'question-no-pagination',
        category: 'Frontend',
        question: 'Question without pagination.',
        tags: [],
      }],
    })

    renderPracticeResource()

    expect(await screen.findByText('Question without pagination.')).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Practice question pagination' })).not.toBeInTheDocument()

    cleanup()
    vi.clearAllMocks()

    listPracticeQuestions.mockResolvedValueOnce({
      questions: [],
      pagination: {
        page: 'invalid',
        limit: 10,
        total: 0,
        totalPages: 'invalid',
      },
    })

    renderPracticeResource()

    expect(await screen.findByText('No practice questions found')).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Practice question pagination' })).not.toBeInTheDocument()
  })

  it('loads published blogs and renders preparation blog content', async () => {
    listPracticeQuestions.mockResolvedValue({
      questions: [],
      pagination: pagination({ total: 0 }),
    })
    listBlogs.mockResolvedValue({
      blogs: [
        {
          id: 'blog-1',
          title: 'Frontend Interview Preparation',
          excerpt: 'Build confidence with React and JavaScript practice.',
          category: 'Technical',
          publishedAt: '2026-01-15T12:00:00.000Z',
          slug: 'frontend-interview-preparation',
        },
        {
          id: 'blog-2',
          title: 'Behavioural Interview Tips',
          excerpt: 'Use clear examples to communicate your experience.',
          category: 'Behavioural',
          publishedAt: '2026-01-10T12:00:00.000Z',
          slug: 'behavioural-interview-tips',
        },
      ],
    })

    renderPracticeResource()

    expect(await screen.findByText('Frontend Interview Preparation')).toBeInTheDocument()
    expect(screen.getByText('Build confidence with React and JavaScript practice.')).toBeInTheDocument()
    expect(screen.getByText('Behavioural Interview Tips')).toBeInTheDocument()
    expect(screen.getByText('Use clear examples to communicate your experience.')).toBeInTheDocument()

    await waitFor(() => {
      expect(listBlogs).toHaveBeenCalledWith({ page: 1 })
    })
  })

  it('shows a loading state while blogs are pending', async () => {
    listPracticeQuestions.mockResolvedValue({
      questions: [],
      pagination: pagination({ total: 0 }),
    })

    let resolveBlogs
    listBlogs.mockImplementation(() => new Promise((resolve) => {
      resolveBlogs = resolve
    }))

    renderPracticeResource()

    expect(await screen.findByText('Loading blogs...')).toBeInTheDocument()

    resolveBlogs({ blogs: [] })

    expect(await screen.findByText('No blogs found')).toBeInTheDocument()
  })

  it('shows the empty state when no published blogs are available', async () => {
    listPracticeQuestions.mockResolvedValue({
      questions: [],
      pagination: pagination({ total: 0 }),
    })
    listBlogs.mockResolvedValue({ blogs: [] })

    renderPracticeResource()

    expect(await screen.findByText('No blogs found')).toBeInTheDocument()
    expect(screen.getByText('There are no blogs available yet.')).toBeInTheDocument()
  })

  it('shows blog API error feedback', async () => {
    listPracticeQuestions.mockResolvedValue({
      questions: [],
      pagination: pagination({ total: 0 }),
    })
    listBlogs.mockRejectedValue({
      response: { status: 503, data: { message: 'Blog service unavailable.' } },
    })

    renderPracticeResource()

    expect(await screen.findByRole('alert')).toHaveTextContent('Blog service unavailable.')
  })
})
