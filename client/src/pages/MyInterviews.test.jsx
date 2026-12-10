import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import MyInterviews from './MyInterviews.jsx'
import { listMyInterviews } from '../services/interviewService.js'

vi.mock('../services/interviewService.js', () => ({
  listMyInterviews: vi.fn(),
}))

function LocationProbe() {
  const location = useLocation()
  return <div data-testid="location">{`${location.pathname}${location.search}`}</div>
}

function renderMyInterviews() {
  render(
    <MemoryRouter initialEntries={['/my-interviews']}>
      <Routes>
        <Route path="/my-interviews" element={<MyInterviews />} />
        <Route path="/practice-resource" element={<LocationProbe />} />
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

function emptyListResponse(overrides = {}) {
  return {
    interviews: [],
    pagination: pagination(overrides.pagination),
  }
}

function findCall(params) {
  return listMyInterviews.mock.calls.find(([callParams]) => (
    callParams.view === params.view &&
    callParams.page === params.page &&
    callParams.limit === params.limit &&
    (params.interviewType === undefined || callParams.interviewType === params.interviewType)
  ))
}

beforeEach(() => {
  vi.clearAllMocks()
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.useRealTimers()
})

describe('My Interviews', () => {
  it('shows initial loading and requests the default upcoming page', async () => {
    let resolveList
    listMyInterviews.mockImplementation(() => (
      new Promise((resolve) => {
        resolveList = resolve
      })
    ))

    renderMyInterviews()

    expect(screen.getByRole('status')).toHaveTextContent('Loading interviews...')

    await waitFor(() => expect(findCall({ view: 'upcoming', page: 1, limit: 10 })).toBeDefined())

    resolveList(emptyListResponse())
    expect(await screen.findByText('No upcoming interviews')).toBeInTheDocument()
  })

  it('uses the default Upcoming view and ascending request parameters', async () => {
    listMyInterviews.mockResolvedValue(emptyListResponse())

    renderMyInterviews()

    const viewSelect = await screen.findByRole('combobox', { name: 'Interview view' })
    expect(viewSelect).toHaveValue('upcoming')
    expect([...viewSelect.options].map((option) => option.textContent)).toEqual([
      'Upcoming',
      'Completed Interview',
    ])

    await waitFor(() => {
      expect(findCall({ view: 'upcoming', page: 1, limit: 10 })).toBeDefined()
    })

    const call = findCall({ view: 'upcoming', page: 1, limit: 10 })[0]
    expect(call).toEqual({
      view: 'upcoming',
      page: 1,
      limit: 10,
      sort: 'asc',
    })
  })

  it('switches to Completed Interview view with descending sort and resets to page one', async () => {
    const user = userEvent.setup()
    listMyInterviews.mockResolvedValue(emptyListResponse())

    renderMyInterviews()

    await user.selectOptions(await screen.findByRole('combobox', { name: 'Interview view' }), 'completed')

    await waitFor(() => {
      const call = findCall({ view: 'completed', page: 1, limit: 10 })
      expect(call).toBeDefined()
      expect(call[0]).toEqual({
        view: 'completed',
        page: 1,
        limit: 10,
        sort: 'desc',
      })
    })
  })

  it('filters by interview type and restores All Types behavior', async () => {
    const user = userEvent.setup()
    listMyInterviews.mockResolvedValue(emptyListResponse())

    renderMyInterviews()

    const typeSelect = await screen.findByRole('combobox', { name: 'Sort by interview type' })
    await user.selectOptions(typeSelect, 'Backend')

    await waitFor(() => {
      const call = findCall({ view: 'upcoming', page: 1, limit: 10, interviewType: 'Backend' })
      expect(call).toBeDefined()
      expect(call[0]).toMatchObject({ interviewType: 'Backend', page: 1 })
    })

    await user.selectOptions(typeSelect, 'all')

    await waitFor(() => {
      const relevantCalls = listMyInterviews.mock.calls
        .map(([params]) => params)
        .filter((params) => params.limit === 10 && params.view === 'upcoming' && params.page === 1)
      expect(relevantCalls.at(-1)).not.toHaveProperty('interviewType')
    })
  })

  it('shows upcoming and completed empty states', async () => {
    const user = userEvent.setup()
    listMyInterviews.mockResolvedValue(emptyListResponse())

    renderMyInterviews()

    expect(await screen.findByText('No upcoming interviews')).toBeInTheDocument()
    expect(screen.getByText('Scheduled interviews will appear here.')).toBeInTheDocument()

    await user.selectOptions(await screen.findByRole('combobox', { name: 'Interview view' }), 'completed')

    expect(await screen.findByText('No completed interviews')).toBeInTheDocument()
    expect(screen.getByText('Completed interviews and their feedback will appear here.')).toBeInTheDocument()
  })

  it('renders interview card information and missing-field fallbacks', async () => {
    const interview = {
      id: 'interview-1',
      status: 'scheduled',
      interviewType: 'Frontend',
      scheduledAt: '2026-12-10T10:30:00.000Z',
      durationMinutes: null,
      interviewer: null,
    }

    listMyInterviews.mockResolvedValue({ interviews: [interview], pagination: pagination({ total: 1, totalPages: 1 }) })

    renderMyInterviews()

    const interviewerHeading = await screen.findByRole('heading', { name: 'Interviewer unavailable' })
    const interviewCard = interviewerHeading.closest('article')

    expect(interviewCard).toHaveTextContent('Expertise not specified')
    expect(interviewCard).toHaveTextContent('Upcoming')
    expect(interviewCard).toHaveTextContent('Frontend')
    expect(interviewCard).toHaveTextContent('Not specified')
  })

  it('shows completed feedback, score, Passed, Needs Improvement, and unavailable values', async () => {
    const user = userEvent.setup()
    const completed = {
      id: 'completed-1',
      status: 'completed',
      interviewType: 'Backend',
      scheduledAt: '2026-12-01T10:30:00.000Z',
      durationMinutes: 60,
      feedback: 'Strong technical explanation.',
      score: 82,
      result: 'passed',
      interviewer: { name: 'Reviewer One', expertise: ['Backend'] },
    }

    listMyInterviews.mockImplementation((params) => {
      if (params.view === 'completed') {
        return Promise.resolve({ interviews: [completed], pagination: pagination({ total: 1, totalPages: 1 }) })
      }
      return Promise.resolve(emptyListResponse())
    })

    renderMyInterviews()
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Interview view' }), 'completed')

    expect(await screen.findByText('Strong technical explanation.')).toBeInTheDocument()
    expect(screen.getByText('82/100')).toBeInTheDocument()
    expect(screen.getByText('Passed')).toBeInTheDocument()

    cleanup()
    vi.clearAllMocks()

    const secondCompleted = {
      ...completed,
      id: 'completed-2',
      score: null,
      feedback: '  ',
      result: 'needs_improvement',
    }

    listMyInterviews.mockImplementation((params) => {
      if (params.view === 'completed') {
        return Promise.resolve({ interviews: [secondCompleted], pagination: pagination({ total: 1, totalPages: 1 }) })
      }
      return Promise.resolve(emptyListResponse())
    })

    renderMyInterviews()
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Interview view' }), 'completed')

    expect(await screen.findByText('Needs Improvement')).toBeInTheDocument()
    expect(screen.getAllByText('Not available').length).toBeGreaterThanOrEqual(2)
  })

  it('provides encoded preparation links and omits them in Completed view', async () => {
    const user = userEvent.setup()
    const interview = {
      id: 'interview-full-stack',
      status: 'scheduled',
      interviewType: 'Full Stack',
      scheduledAt: '2026-12-10T10:30:00.000Z',
      durationMinutes: 60,
      interviewer: { name: 'Full Stack Mentor', expertise: [] },
    }

    listMyInterviews.mockImplementation((params) => {
      if (params.view === 'completed') {
        return Promise.resolve({ interviews: [{ ...interview, status: 'completed' }], pagination: pagination({ total: 1, totalPages: 1 }) })
      }
      return Promise.resolve({ interviews: [interview], pagination: pagination({ total: 1, totalPages: 1 }) })
    })

    renderMyInterviews()

    const preparationLink = await screen.findByRole('link', { name: 'Prepare for Full Stack' })
    expect(preparationLink).toHaveAttribute('href', '/practice-resource?category=Full%20Stack')

    await user.click(preparationLink)
    expect(await screen.findByTestId('location')).toHaveTextContent('/practice-resource?category=Full%20Stack')

    cleanup()
    vi.clearAllMocks()

    listMyInterviews.mockImplementation((params) => {
      if (params.view === 'completed') {
        return Promise.resolve({ interviews: [{ ...interview, status: 'completed' }], pagination: pagination({ total: 1, totalPages: 1 }) })
      }
      return Promise.resolve(emptyListResponse())
    })

    renderMyInterviews()
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Interview view' }), 'completed')

    expect(await screen.findByText('Full Stack Mentor')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Prepare for Full Stack' })).not.toBeInTheDocument()
  })

  it('paginates, disables boundaries, and sends page request parameters', async () => {
    const user = userEvent.setup()
    listMyInterviews.mockImplementation((params) => {
      return Promise.resolve({
        interviews: params.page === 1
          ? [{ id: '1', status: 'scheduled', interviewType: 'Frontend', scheduledAt: '2026-12-10T10:30:00Z', interviewer: { name: 'Page One' } }]
          : [{ id: '2', status: 'scheduled', interviewType: 'Backend', scheduledAt: '2026-12-11T10:30:00Z', interviewer: { name: 'Page Two' } }],
        pagination: pagination({ page: params.page, total: 12, totalPages: 2 }),
      })
    })

    renderMyInterviews()

    expect(await screen.findByText('Page 1 of 2')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled()

    await user.click(screen.getByRole('button', { name: 'Next' }))

    expect(await screen.findByText('Page 2 of 2')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()

    await waitFor(() => {
      const pageTwoCall = listMyInterviews.mock.calls
        .map(([params]) => params)
        .find((params) => params.limit === 10 && params.page === 2)
      expect(pageTwoCall).toMatchObject({ view: 'upcoming', page: 2, limit: 10, sort: 'asc' })
    })
  })

  it('automatically corrects a page that exceeds total pages', async () => {
    listMyInterviews.mockImplementation((params) => {
      return Promise.resolve({
        interviews: [{ id: 'last', status: 'scheduled', interviewType: 'Frontend', scheduledAt: '2026-12-10T10:30:00Z', interviewer: { name: 'Last Page' } }],
        pagination: pagination({ page: params.page, total: 11, totalPages: 1 }),
      })
    })

    renderMyInterviews()

    expect(await screen.findByText('Page 1 of 1')).toBeInTheDocument()
  })

  it('handles list API validation, authorization, network, server, and fallback errors', async () => {
    const cases = [
      [{ response: { status: 400, data: { errors: [{ message: 'Invalid view' }, { message: 'Invalid page' }] } } }, 'Invalid view Invalid page'],
      [{ response: { status: 401, data: {} } }, 'Your session has expired or is invalid. Please log in again.'],
      [{ response: { status: 403, data: {} } }, 'You do not have permission to view these interviews.'],
      [new Error('Network failure'), 'Unable to reach the server. Check your connection and try again.'],
      [{ response: { status: 503, data: {} } }, 'The server is currently unavailable. Please try again later.'],
      [{ response: { status: 418, data: {} } }, 'Unable to load interviews.'],
    ]

    for (const [error, message] of cases) {
      cleanup()
      vi.clearAllMocks()
      listMyInterviews.mockRejectedValue(error)

      renderMyInterviews()

      expect(await screen.findByRole('alert')).toHaveTextContent(message)
    }
  })

  it('formats invalid scheduled and end dates as Date unavailable', async () => {
    const interview = {
      id: 'invalid-dates',
      status: 'scheduled',
      interviewType: 'Frontend',
      scheduledAt: 'not-a-date',
      endsAt: 'also-not-a-date',
      durationMinutes: 60,
      interviewer: { name: 'Date Tester', expertise: [] },
    }

    listMyInterviews.mockResolvedValue({ interviews: [interview], pagination: pagination({ total: 1, totalPages: 1 }) })

    renderMyInterviews()

    expect(await screen.findByRole('heading', { name: 'Date Tester' })).toBeInTheDocument()
    expect(screen.getAllByText('Date unavailable').length).toBeGreaterThanOrEqual(2)
  })
})
