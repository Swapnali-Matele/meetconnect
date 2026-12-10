import { Provider } from 'react-redux'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { legacy_createStore as createStore, combineReducers } from 'redux'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import Layout from './Layout.jsx'
import authReducer from '../redux/reducers/authReducer.js'

function LocationProbe() {
  const location = useLocation()
  return <div data-testid="location">{location.pathname}</div>
}

function createAuthStore(authOverrides = {}) {
  const auth = {
    user: null,
    token: null,
    loading: false,
    error: null,
    signupComplete: false,
    ...authOverrides,
  }

  return createStore(combineReducers({ auth: authReducer }), { auth })
}

function renderLayout(initialEntry = '/dashboard', authOverrides = {}) {
  const store = createAuthStore(authOverrides)

  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/dashboard" element={<LocationProbe />} />
            <Route path="/my-interviews" element={<LocationProbe />} />
            <Route path="/about" element={<LocationProbe />} />
            <Route path="/profile" element={<LocationProbe />} />
            <Route path="/my-profile" element={<LocationProbe />} />
            <Route path="/practice-resource" element={<LocationProbe />} />
          </Route>
          <Route path="/login" element={<><h1>Login</h1><LocationProbe /></>} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  )

  return store
}

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  cleanup()
  localStorage.clear()
})

describe('Layout', () => {
  it('renders the primary navigation links and profile menu buttons', () => {
    renderLayout()

    expect(screen.getAllByRole('link', { name: 'Dashboard' }).length).toBeGreaterThan(0)
    expect(screen.getAllByRole('link', { name: 'My Interviews' }).length).toBeGreaterThan(0)
    expect(screen.getAllByRole('link', { name: 'About' }).length).toBeGreaterThan(0)
    expect(screen.getAllByRole('link', { name: 'Practice Resource' }).length).toBeGreaterThan(0)
    expect(screen.getAllByRole('button', { name: 'Open user menu' }).length).toBeGreaterThan(0)
  })

  it('marks Dashboard as active and leaves an inactive link without active state at /dashboard', () => {
    renderLayout('/dashboard')

    const dashboardLinks = screen.getAllByRole('link', { name: 'Dashboard' })
    dashboardLinks.forEach((link) => {
      expect(link).toHaveAttribute('aria-current', 'page')
    })

    const aboutLinks = screen.getAllByRole('link', { name: 'About' })
    aboutLinks.forEach((link) => {
      expect(link).not.toHaveAttribute('aria-current')
      expect(link.className).not.toContain('bg-blue-600')
    })
  })

  it('shows the logged-in user name', () => {
    renderLayout('/dashboard', {
      token: 'test-token',
      user: { id: 'user-1', name: 'Test Student', email: 'student@example.com' },
    })

    expect(screen.getAllByText('Test Student').length).toBeGreaterThan(0)
  })

  it('starts with the mobile menu closed', () => {
    renderLayout()

    const hamburger = screen.getByRole('button', { name: 'Open navigation menu' })
    const mobileNavigation = document.getElementById('mobile-navigation')

    expect(hamburger).toHaveAttribute('aria-expanded', 'false')
    expect(mobileNavigation).toHaveClass('hidden')
  })

  it('opens the mobile menu with the hamburger and closes it when clicked again', async () => {
    const user = userEvent.setup()
    renderLayout()

    await user.click(screen.getByRole('button', { name: 'Open navigation menu' }))

    const closeButton = screen.getByRole('button', { name: 'Close navigation menu' })
    const mobileNavigation = document.getElementById('mobile-navigation')

    expect(closeButton).toHaveAttribute('aria-expanded', 'true')
    expect(mobileNavigation).toHaveClass('block')

    await user.click(closeButton)

    expect(screen.getByRole('button', { name: 'Open navigation menu' })).toHaveAttribute('aria-expanded', 'false')
    expect(mobileNavigation).toHaveClass('hidden')
  })

  it('closes the mobile menu when Escape is pressed', async () => {
    const user = userEvent.setup()
    renderLayout()

    await user.click(screen.getByRole('button', { name: 'Open navigation menu' }))

    const mobileNavigation = document.getElementById('mobile-navigation')
    expect(mobileNavigation).toHaveClass('block')

    await user.keyboard('{Escape}')

    expect(screen.getByRole('button', { name: 'Open navigation menu' })).toHaveAttribute('aria-expanded', 'false')
    expect(mobileNavigation).toHaveClass('hidden')
  })

  it('navigates to My Interviews and closes the mobile menu', async () => {
    const user = userEvent.setup()
    renderLayout('/dashboard')

    await user.click(screen.getByRole('button', { name: 'Open navigation menu' }))

    const myInterviewLinks = screen.getAllByRole('link', { name: 'My Interviews' })
    await user.click(myInterviewLinks[myInterviewLinks.length - 1])

    expect(screen.getByTestId('location')).toHaveTextContent('/my-interviews')
    expect(document.getElementById('mobile-navigation')).toHaveClass('hidden')
    expect(screen.getByRole('button', { name: 'Open navigation menu' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('clicking MeetConnect navigates to Dashboard and closes the mobile menu', async () => {
    const user = userEvent.setup()
    renderLayout('/about')

    await user.click(screen.getByRole('button', { name: 'Open navigation menu' }))
    await user.click(screen.getByRole('link', { name: 'MeetConnect' }))

    expect(screen.getByTestId('location')).toHaveTextContent('/dashboard')
    expect(document.getElementById('mobile-navigation')).toHaveClass('hidden')
    expect(screen.getByRole('button', { name: 'Open navigation menu' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('logs out, clears localStorage and Redux auth state, and navigates to /login', async () => {
    const user = userEvent.setup()
    localStorage.setItem('meetconnect_token', 'test-token')

    const store = renderLayout('/dashboard', {
      token: 'test-token',
      user: { id: 'user-1', name: 'Test Student', email: 'student@example.com' },
    })

    await user.click(screen.getAllByRole('button', { name: 'Open user menu' })[0])

    const logoutButton = screen.getAllByRole('menuitem', { name: 'Logout' })[0]
    await user.click(logoutButton)

    expect(localStorage.getItem('meetconnect_token')).toBeNull()
    expect(store.getState().auth.token).toBeNull()
    expect(store.getState().auth.user).toBeNull()
    expect(store.getState().auth.loading).toBe(false)

    expect(screen.getByRole('heading', { name: 'Login' })).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/login')
  })

  it('renders the MeetConnect footer with its description and copyright', () => {
    renderLayout()

    expect(screen.getByRole('contentinfo')).toBeInTheDocument()
    expect(screen.getByText('MeetConnect', { selector: 'p' })).toBeInTheDocument()
    expect(screen.getByText(/Connecting candidates with experienced interviewers/i)).toBeInTheDocument()
    expect(screen.getByText(/MeetConnect\. All rights reserved\./i)).toBeInTheDocument()
  })

  it('opens the profile dropdown and navigates My Profile to /profile', async () => {
    const user = userEvent.setup()
    renderLayout('/dashboard', {
      token: 'test-token',
      user: { id: 'user-1', name: 'Test Student', email: 'student@example.com' },
    })

    await user.click(screen.getAllByRole('button', { name: 'Open user menu' })[0])

    expect(screen.getByRole('menu')).toBeInTheDocument()
    await user.click(screen.getAllByRole('menuitem', { name: 'My Profile' })[0])

    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/profile')
  })

  it('closes the profile dropdown with Escape', async () => {
    const user = userEvent.setup()
    renderLayout('/dashboard', {
      token: 'test-token',
      user: { id: 'user-1', name: 'Test Student', email: 'student@example.com' },
    })

    await user.click(screen.getAllByRole('button', { name: 'Open user menu' })[0])
    expect(screen.getByRole('menu')).toBeInTheDocument()

    await user.keyboard('{Escape}')

    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('renders the graphical MeetConnect logo with an accessible name', () => {
    renderLayout()

    const brandLink = screen.getByRole('link', { name: 'MeetConnect' })
    expect(brandLink).toBeInTheDocument()

    const logo = screen.getByTestId('meetconnect-logo')
    expect(logo).toBeInTheDocument()
    expect(logo).toHaveAttribute('aria-hidden', 'true')
  })
})
