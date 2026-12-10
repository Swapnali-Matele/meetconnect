import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import About from './About.jsx'

function LocationProbe() {
  const location = useLocation()
  return <div data-testid="location">{location.pathname}</div>
}

function renderAbout(initialEntry = '/about') {
  render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/about" element={<About />} />
        <Route path="/dashboard" element={<LocationProbe />} />
        <Route path="/my-interviews" element={<LocationProbe />} />
        <Route path="/practice-resource" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {})

afterEach(() => {
  cleanup()
})

describe('About page', () => {
  it('renders the main heading and major section headings', () => {
    renderAbout()

    expect(screen.getByRole('heading', { level: 1, name: 'Prepare for interviews with confidence' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'How MeetConnect Works' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Benefits for Students' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Frequently Asked Questions' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Explore MeetConnect' })).toBeInTheDocument()
  })

  it('renders every workflow card and description', () => {
    renderAbout()

    const workflowItems = [
      ['Select an interviewer', 'Choose from interviewers who are available for mock interview sessions.'],
      ['Choose an interview type', 'Prepare across Frontend, Backend, Full Stack, or Behavioural interviews.'],
      ['Schedule your interview', 'Select a date and time to book a structured mock interview.'],
      ['Track your interviews', 'Keep upcoming sessions and completed interview history in one place.'],
      ['Use practice questions', 'Review category-based questions before or after scheduling practice.'],
    ]

    workflowItems.forEach(([title, description]) => {
      expect(screen.getByRole('heading', { name: title })).toBeInTheDocument()
      expect(screen.getByText(description)).toBeInTheDocument()
    })
  })

  it('shows the initial carousel slide and active indicator', () => {
    renderAbout()

    expect(screen.getByRole('group', { name: '1 of 4: Choose an interviewer' })).toBeInTheDocument()
    expect(screen.getByText('Choose an interviewer')).toBeInTheDocument()
    expect(screen.getByText(/Browse active interviewers and compare their expertise/)).toBeInTheDocument()

    expect(screen.getByRole('button', { name: 'Show slide 1: Choose an interviewer' })).toHaveAttribute('aria-current', 'true')
  })

  it('moves to the next carousel slide with the Next button', async () => {
    const user = userEvent.setup()
    renderAbout()

    await user.click(screen.getByRole('button', { name: 'Next slide' }))

    expect(screen.getByRole('group', { name: '2 of 4: Schedule a mock interview' })).toBeInTheDocument()
    expect(screen.getByText(/Select an interview type, choose a date and time/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Show slide 2: Schedule a mock interview' })).toHaveAttribute('aria-current', 'true')
  })

  it('moves to the previous carousel slide and wraps from the first to the last slide', async () => {
    const user = userEvent.setup()
    renderAbout()

    await user.click(screen.getByRole('button', { name: 'Previous slide' }))

    expect(screen.getByRole('group', { name: '4 of 4: Practise with interview questions' })).toBeInTheDocument()
    expect(screen.getByText(/Filter practice questions by Frontend, Backend/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Show slide 4: Practise with interview questions' })).toHaveAttribute('aria-current', 'true')

    await user.click(screen.getByRole('button', { name: 'Previous slide' }))
    expect(screen.getByRole('group', { name: '3 of 4: Track upcoming and past interviews' })).toBeInTheDocument()
  })

  it('navigates directly through carousel indicators', async () => {
    const user = userEvent.setup()
    renderAbout()

    await user.click(screen.getByRole('button', { name: 'Show slide 3: Track upcoming and past interviews' }))

    expect(screen.getByRole('group', { name: '3 of 4: Track upcoming and past interviews' })).toBeInTheDocument()
    expect(screen.getByText(/View scheduled interviews and completed interview sessions/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Show slide 3: Track upcoming and past interviews' })).toHaveAttribute('aria-current', 'true')
  })

  it('supports ArrowLeft and ArrowRight keyboard carousel navigation', async () => {
    const user = userEvent.setup()
    renderAbout()

    const carousel = screen.getByRole('region', { name: 'MeetConnect workflow carousel' })
    carousel.focus()

    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('group', { name: '2 of 4: Schedule a mock interview' })).toBeInTheDocument()

    await user.keyboard('{ArrowLeft}')
    expect(screen.getByRole('group', { name: '1 of 4: Choose an interviewer' })).toBeInTheDocument()

    await user.keyboard('{ArrowLeft}')
    expect(screen.getByRole('group', { name: '4 of 4: Practise with interview questions' })).toBeInTheDocument()
  })

  it('starts with every FAQ collapsed', () => {
    renderAbout()

    const faqButtons = screen.getAllByRole('button').filter((button) =>
      button.id?.startsWith('faq-button-'),
    )

    expect(faqButtons).toHaveLength(5)
    faqButtons.forEach((button) => {
      expect(button).toHaveAttribute('aria-expanded', 'false')
    })
  })

  it('opens and closes an FAQ question', async () => {
    const user = userEvent.setup()
    renderAbout()

    const questionButton = screen.getByRole('button', { name: 'How do I schedule a mock interview?' })
    const answer = document.getElementById('faq-answer-0')

    expect(answer).toHaveAttribute('hidden')

    await user.click(questionButton)

    expect(questionButton).toHaveAttribute('aria-expanded', 'true')
    expect(answer).not.toHaveAttribute('hidden')
    expect(answer).toHaveTextContent(/Open the Dashboard, select an active interviewer/)

    await user.click(questionButton)

    expect(questionButton).toHaveAttribute('aria-expanded', 'false')
    expect(answer).toHaveAttribute('hidden')
  })

  it('allows only one FAQ answer to remain open', async () => {
    const user = userEvent.setup()
    renderAbout()

    const firstButton = screen.getByRole('button', { name: 'How do I schedule a mock interview?' })
    const secondButton = screen.getByRole('button', { name: 'Which interview types are available?' })

    await user.click(firstButton)
    expect(firstButton).toHaveAttribute('aria-expanded', 'true')
    expect(document.getElementById('faq-answer-0')).not.toHaveAttribute('hidden')

    await user.click(secondButton)

    expect(firstButton).toHaveAttribute('aria-expanded', 'false')
    expect(document.getElementById('faq-answer-0')).toHaveAttribute('hidden')
    expect(secondButton).toHaveAttribute('aria-expanded', 'true')
    expect(document.getElementById('faq-answer-1')).not.toHaveAttribute('hidden')
  })

  it('renders explore links with Dashboard, My Interviews, and Practice Resource destinations', () => {
    renderAbout()

    expect(screen.getByRole('link', { name: /Dashboard/ })).toHaveAttribute('href', '/dashboard')
    expect(screen.getByRole('link', { name: /My Interviews/ })).toHaveAttribute('href', '/my-interviews')
    expect(screen.getByRole('link', { name: /Practice Resource/ })).toHaveAttribute('href', '/practice-resource')

    expect(screen.getByText('Find interviewers and schedule a mock interview.')).toBeInTheDocument()
    expect(screen.getByText('View upcoming sessions and past interview history.')).toBeInTheDocument()
    expect(screen.getByText('Explore questions organized by interview category.')).toBeInTheDocument()
  })

  it('navigates from explore links using MemoryRouter location probes', async () => {
    const user = userEvent.setup()

    renderAbout('/about')

    await user.click(screen.getByRole('link', { name: /Dashboard/ }))
    expect(screen.getByTestId('location')).toHaveTextContent('/dashboard')

    cleanup()
    renderAbout('/about')
    await user.click(screen.getByRole('link', { name: /My Interviews/ }))
    expect(screen.getByTestId('location')).toHaveTextContent('/my-interviews')

    cleanup()
    renderAbout('/about')
    await user.click(screen.getByRole('link', { name: /Practice Resource/ }))
    expect(screen.getByTestId('location')).toHaveTextContent('/practice-resource')
  })

  it('maintains FAQ aria-controls and aria-labelledby relationships', () => {
    renderAbout()

    for (let index = 0; index < 5; index += 1) {
      const button = document.getElementById(`faq-button-${index}`)
      const answer = document.getElementById(`faq-answer-${index}`)

      expect(button).toHaveAttribute('aria-controls', `faq-answer-${index}`)
      expect(answer).toHaveAttribute('role', 'region')
      expect(answer).toHaveAttribute('aria-labelledby', `faq-button-${index}`)
    }
  })

  it('exposes carousel regions, slide labels, and control button names', () => {
    renderAbout()

    const carousel = screen.getByRole('region', { name: 'MeetConnect workflow carousel' })
    expect(carousel).toHaveAttribute('aria-roledescription', 'carousel')

    expect(screen.getByRole('group', { name: '1 of 4: Choose an interviewer' })).toHaveAttribute('aria-roledescription', 'slide')
    expect(screen.getByRole('group', { name: 'Choose carousel slide' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous slide' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next slide' })).toBeInTheDocument()

    expect(screen.getByRole('button', { name: /Show slide 1:/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Show slide 2:/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Show slide 3:/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Show slide 4:/ })).toBeInTheDocument()
  })
})
