import { Provider } from 'react-redux'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { legacy_createStore as createStore, combineReducers } from 'redux'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import Dashboard from './Dashboard.jsx'
import authReducer from '../redux/reducers/authReducer.js'
import {
  listActiveInterviewers,
  scheduleInterview,
} from '../services/interviewService.js'

vi.mock('../services/interviewService.js', () => ({
  listActiveInterviewers: vi.fn(),
  scheduleInterview: vi.fn(),
}))

const interviewers = [
  {
    id: 'interviewer-1',
    name: 'Alice Engineer',
    expertise: ['React', 'JavaScript'],
    experience: 8,
    bio: 'Frontend systems specialist.',
  },
]

function renderDashboard() {
  const auth = {
    user: { id: 'user-1', name: 'Test Student', role: 'student' },
    token: 'test-token',
    loading: false,
    error: null,
    signupComplete: false,
  }
  const store = createStore(combineReducers({ auth: authReducer }), { auth })

  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/dashboard']}>
        <Dashboard />
      </MemoryRouter>
    </Provider>,
  )

  return store
}

function toDateInputValue(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

async function fillValidForm(user, overrides = {}) {
  await user.selectOptions(screen.getByLabelText(/interviewer/i), overrides.interviewerId || 'interviewer-1')
  await user.selectOptions(screen.getByLabelText(/interview type/i), overrides.interviewType || 'Frontend')

  await user.clear(screen.getByLabelText(/interview date/i))
  await user.type(screen.getByLabelText(/interview date/i), overrides.date || '2026-06-18')

  await user.clear(screen.getByLabelText(/interview time/i))
  await user.type(screen.getByLabelText(/interview time/i), overrides.time || '10:30')
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-06-15T12:00:00.000Z'))
  localStorage.clear()
  vi.clearAllMocks()
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.clearAllMocks()
  vi.useRealTimers()
})

describe('Dashboard interview scheduling', () => {
  it('renders the interview preparation hero and links to the scheduling section', () => {
    listActiveInterviewers.mockResolvedValue({ interviewers })

    renderDashboard()

    expect(screen.getByRole('heading', { name: 'Practice with confidence' })).toBeInTheDocument()
    expect(screen.getByText(/Connect with an experienced interviewer/i)).toBeInTheDocument()

    const schedulingLink = screen.getByRole('link', { name: 'Schedule an Interview' })
    expect(schedulingLink).toHaveAttribute('href', '#schedule-interview')
    expect(document.getElementById('schedule-interview')).toBeInTheDocument()
  })

  it('shows initial interviewer loading and disables the interviewer select', async () => {
    let resolveInterviewers
    listActiveInterviewers.mockImplementation(() => new Promise((resolve) => {
      resolveInterviewers = resolve
    }))

    renderDashboard()

    expect(screen.getByText('Loading interviewers...')).toBeInTheDocument()
    expect(screen.getByLabelText(/interviewer/i)).toBeDisabled()

    resolveInterviewers({ interviewers })

    expect(await screen.findByRole('heading', { name: 'Alice Engineer' })).toBeInTheDocument()
    expect(screen.getByLabelText(/interviewer/i)).toBeEnabled()
  })

  it('renders interviewer details and optional-field fallbacks', async () => {
    listActiveInterviewers.mockResolvedValue({
      interviewers: [
        ...interviewers,
        {
          id: 'interviewer-2',
          name: 'Bob Candidate',
          expertise: [],
          experience: null,
        },
      ],
    })

    renderDashboard()

    expect(await screen.findByRole('heading', { name: 'Alice Engineer' })).toBeInTheDocument()
    expect(screen.getByText('React, JavaScript')).toBeInTheDocument()

    const aliceCard = screen.getByRole('heading', { name: 'Alice Engineer' }).closest('article')
    expect(aliceCard).toHaveTextContent('Experience: 8 years')
    expect(screen.getByText('Frontend systems specialist.')).toBeInTheDocument()

    expect(screen.getByRole('heading', { name: 'Bob Candidate' })).toBeInTheDocument()
    expect(screen.getAllByText('Not specified').length).toBeGreaterThanOrEqual(2)

    expect(screen.getByRole('option', { name: 'Alice Engineer' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Bob Candidate' })).toBeInTheDocument()
  })

  it('shows the empty interviewer state', async () => {
    listActiveInterviewers.mockResolvedValue({ interviewers: [] })

    renderDashboard()

    expect(await screen.findByText('No active interviewers are currently available.')).toBeInTheDocument()
  })

  it('shows interviewer-list API errors', async () => {
    listActiveInterviewers.mockRejectedValue({
      response: { status: 500, data: { message: 'Unavailable' } },
    })

    renderDashboard()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The server is currently unavailable. Please try again later.',
    )
  })

  it('validates all required fields', async () => {
    const user = userEvent.setup()
    listActiveInterviewers.mockResolvedValue({ interviewers })

    renderDashboard()
    await screen.findByRole('heading', { name: 'Alice Engineer' })

    await user.click(screen.getByRole('button', { name: 'Schedule Interview' }))

    expect(screen.getByText('Please select an interviewer.')).toBeInTheDocument()
    expect(screen.getByText('Please select an interview type.')).toBeInTheDocument()
    expect(screen.getByText('Please select an interview date.')).toBeInTheDocument()
    expect(screen.getByText('Please select an interview time.')).toBeInTheDocument()
  })

  it('handles invalid interview type and invalid date/time values', async () => {
    const user = userEvent.setup()
    listActiveInterviewers.mockResolvedValue({ interviewers })

    renderDashboard()
    await screen.findByRole('heading', { name: 'Alice Engineer' })

    fireEvent.change(screen.getByLabelText(/interview type/i), {
      target: { value: 'Invalid' },
    })

    const dateInput = screen.getByLabelText(/interview date/i)
    dateInput.setAttribute('type', 'text')
    fireEvent.change(dateInput, { target: { value: '2026-02-30' } })

    const timeInput = screen.getByLabelText(/interview time/i)
    timeInput.setAttribute('type', 'text')
    fireEvent.change(timeInput, { target: { value: '25:00' } })

    await user.click(screen.getByRole('button', { name: 'Schedule Interview' }))

    expect(screen.getByText('Please select an interviewer.')).toBeInTheDocument()
    expect(screen.getByText('Please select an interview type.')).toBeInTheDocument()
    expect(screen.getByText('Please select a valid date and time.')).toBeInTheDocument()
  })

  it('rejects a past date and time', async () => {
    const user = userEvent.setup()
    listActiveInterviewers.mockResolvedValue({ interviewers })

    renderDashboard()
    await screen.findByRole('heading', { name: 'Alice Engineer' })

    await fillValidForm(user, {
      date: '2026-06-14',
      time: '10:30',
    })

    await user.click(screen.getByRole('button', { name: 'Schedule Interview' }))

    expect(screen.getByText('Scheduled time cannot be in the past.')).toBeInTheDocument()
    expect(scheduleInterview).not.toHaveBeenCalled()
  })

  it('rejects scheduling less than one hour in advance', async () => {
    const user = userEvent.setup()
    listActiveInterviewers.mockResolvedValue({ interviewers })

    renderDashboard()
    await screen.findByRole('heading', { name: 'Alice Engineer' })

    const lessThanOneHour = new Date(Date.now() + 30 * 60 * 1000)

    await fillValidForm(user, {
      date: toDateInputValue(lessThanOneHour),
      time: `${String(lessThanOneHour.getHours()).padStart(2, '0')}:${String(lessThanOneHour.getMinutes()).padStart(2, '0')}`,
    })

    await user.click(screen.getByRole('button', { name: 'Schedule Interview' }))

    expect(screen.getByText('Interview must be scheduled at least 1 hour in advance.')).toBeInTheDocument()
    expect(scheduleInterview).not.toHaveBeenCalled()
  })

  it('schedules successfully with UTC ISO payload and resets the form', async () => {
    const user = userEvent.setup()
    listActiveInterviewers.mockResolvedValue({ interviewers })

    const scheduledAt = new Date(2026, 5, 18, 10, 30).toISOString()
    scheduleInterview.mockResolvedValue({
      message: 'Interview booked.',
      interview: {
        id: 'interview-1',
        interviewer: { id: 'interviewer-1', name: 'Alice Engineer' },
        interviewType: 'Frontend',
        scheduledAt,
        durationMinutes: 60,
        status: 'scheduled',
      },
    })

    renderDashboard()
    await screen.findByRole('heading', { name: 'Alice Engineer' })

    await fillValidForm(user)
    await user.click(screen.getByRole('button', { name: 'Schedule Interview' }))

    const expectedLocalDate = new Date(2026, 5, 18, 10, 30)
    expect(scheduleInterview).toHaveBeenCalledWith({
      interviewerId: 'interviewer-1',
      interviewType: 'Frontend',
      scheduledAt: expectedLocalDate.toISOString(),
    })

    expect(await screen.findByRole('alert')).toHaveTextContent('Interview booked.')
    expect(screen.getByRole('heading', { name: 'Alice Engineer' })).toBeInTheDocument()
    expect(screen.getByText('Type:', { selector: 'span' }).closest('p')).toHaveTextContent('Type: Frontend')

    expect(screen.getByLabelText(/interviewer/i)).toHaveValue('')
    expect(screen.getByLabelText(/interview type/i)).toHaveValue('')
    expect(screen.getByLabelText(/interview date/i)).toHaveValue('')
    expect(screen.getByLabelText(/interview time/i)).toHaveValue('')
  })

  it('shows scheduling loading state and prevents duplicate submissions', async () => {
    const user = userEvent.setup()
    listActiveInterviewers.mockResolvedValue({ interviewers })

    let resolveSchedule
    scheduleInterview.mockImplementation(() => new Promise((resolve) => {
      resolveSchedule = resolve
    }))

    renderDashboard()
    await screen.findByRole('heading', { name: 'Alice Engineer' })
    await fillValidForm(user)

    await user.click(screen.getByRole('button', { name: 'Schedule Interview' }))

    const schedulingButton = await screen.findByRole('button', { name: 'Scheduling...' })
    expect(schedulingButton).toBeDisabled()

    await user.click(schedulingButton)
    expect(scheduleInterview).toHaveBeenCalledTimes(1)

    resolveSchedule({
      message: 'Interview scheduled successfully.',
      interview: {
        interviewer: { name: 'Alice Engineer' },
        interviewType: 'Frontend',
        scheduledAt: new Date(2026, 5, 18, 10, 30).toISOString(),
        durationMinutes: 60,
        status: 'scheduled',
      },
    })

    expect(await screen.findByRole('button', { name: 'Schedule Interview' })).toBeEnabled()
  })

  it('shows validation errors returned by the scheduling API', async () => {
    const user = userEvent.setup()
    listActiveInterviewers.mockResolvedValue({ interviewers })
    scheduleInterview.mockRejectedValue({
      response: {
        status: 400,
        data: {
          errors: [
            { message: 'Scheduled time is required' },
            { message: 'Invalid interview type' },
          ],
        },
      },
    })

    renderDashboard()
    await screen.findByRole('heading', { name: 'Alice Engineer' })
    await fillValidForm(user)
    await user.click(screen.getByRole('button', { name: 'Schedule Interview' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Scheduled time is required Invalid interview type',
    )
  })

  it.each([
    [401, 'Authentication is required. Please log in again.'],
    [403, 'You do not have permission to schedule this interview.'],
    [404, 'The selected interviewer is unavailable.'],
    [409, 'The interviewer is already booked during this time.'],
  ])('handles scheduling HTTP %i errors', async (status, expectedMessage) => {
    const user = userEvent.setup()
    listActiveInterviewers.mockResolvedValue({ interviewers })
    scheduleInterview.mockRejectedValue({ response: { status, data: {} } })

    renderDashboard()
    await screen.findByRole('heading', { name: 'Alice Engineer' })
    await fillValidForm(user)
    await user.click(screen.getByRole('button', { name: 'Schedule Interview' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(expectedMessage)
  })

  it('handles network, server, and fallback scheduling errors', async () => {
    const user = userEvent.setup()
    listActiveInterviewers.mockResolvedValue({ interviewers })

    scheduleInterview.mockRejectedValueOnce(new Error('Network failure'))
    renderDashboard()
    await screen.findByRole('heading', { name: 'Alice Engineer' })
    await fillValidForm(user)
    await user.click(screen.getByRole('button', { name: 'Schedule Interview' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Unable to reach the server. Check your connection and try again.',
    )

    cleanup()
    vi.clearAllMocks()
    listActiveInterviewers.mockResolvedValue({ interviewers })
    scheduleInterview.mockRejectedValueOnce({
      response: { status: 503, data: {} },
    })

    renderDashboard()
    await screen.findByRole('heading', { name: 'Alice Engineer' })
    await fillValidForm(user)
    await user.click(screen.getByRole('button', { name: 'Schedule Interview' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The server is currently unavailable. Please try again later.',
    )

    cleanup()
    vi.clearAllMocks()
    listActiveInterviewers.mockResolvedValue({ interviewers })
    scheduleInterview.mockRejectedValueOnce({
      response: { status: 418, data: {} },
    })

    renderDashboard()
    await screen.findByRole('heading', { name: 'Alice Engineer' })
    await fillValidForm(user)
    await user.click(screen.getByRole('button', { name: 'Schedule Interview' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Unable to schedule the interview.',
    )
  })

  it('formats returned scheduled interview details', async () => {
    const user = userEvent.setup()
    listActiveInterviewers.mockResolvedValue({ interviewers })

    const scheduledAt = new Date(2026, 5, 18, 10, 30).toISOString()
    scheduleInterview.mockResolvedValue({
      message: 'Interview scheduled successfully.',
      interview: {
        interviewer: { name: 'Alice Engineer' },
        interviewType: 'Backend',
        scheduledAt,
        durationMinutes: 60,
        status: 'scheduled',
      },
    })

    renderDashboard()
    await screen.findByRole('heading', { name: 'Alice Engineer' })
    await fillValidForm(user, { interviewType: 'Backend' })
    await user.click(screen.getByRole('button', { name: 'Schedule Interview' }))

    expect(await screen.findByText('Interview scheduled successfully.', { selector: 'p' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Alice Engineer' })).toBeInTheDocument()
    expect(screen.getByText('Type:', { selector: 'span' }).closest('p')).toHaveTextContent('Type: Backend')
    expect(screen.getByText('Duration:', { selector: 'span' }).closest('p')).toHaveTextContent('Duration: 60 minutes')
    expect(screen.getByText('Status:', { selector: 'span' }).closest('p')).toHaveTextContent('Status: scheduled')

    const formatted = new Date(scheduledAt).toLocaleString([], {
      dateStyle: 'medium',
      timeStyle: 'short',
    })
    expect(screen.getByText(formatted)).toBeInTheDocument()
  })
})
