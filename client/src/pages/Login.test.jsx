import { Provider } from 'react-redux'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { legacy_createStore as createStore, combineReducers } from 'redux'

import Login from './Login.jsx'
import authReducer from '../redux/reducers/authReducer.js'
import { login } from '../services/authService.js'

vi.mock('../services/authService.js', () => ({
  login: vi.fn(),
}))

function LocationProbe() {
  const location = useLocation()
  return <div data-testid="location">{location.pathname}</div>
}

function renderLogin() {
  const store = createStore(combineReducers({ auth: authReducer }))

  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/dashboard" element={<LocationProbe />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  )

  return store
}

beforeEach(() => {
  localStorage.clear()
  vi.clearAllMocks()
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.clearAllMocks()
})

describe('Login page', () => {
  it('shows an email required validation message when the empty form is submitted', async () => {
    const user = userEvent.setup()
    renderLogin()

    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(screen.getByText('Email is required.')).toBeInTheDocument()
  })

  it('shows a password required validation message', async () => {
    const user = userEvent.setup()
    renderLogin()

    await user.type(screen.getByLabelText(/email/i), 'student@example.com')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(screen.getByText('Password is required.')).toBeInTheDocument()
  })

  it('shows the email format validation message for an invalid email', async () => {
    const user = userEvent.setup()
    renderLogin()

    await user.type(screen.getByLabelText(/email/i), 'not-an-email')
    await user.type(screen.getByLabelText(/password/i), 'password123')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument()
  })

  it('logs in successfully, stores the token, updates Redux, and navigates to the dashboard', async () => {
    const user = userEvent.setup()
    const store = renderLogin()
    const responseUser = {
      id: 'user-1',
      name: 'Test Student',
      email: 'student@example.com',
    }

    login.mockResolvedValue({
      message: 'Login successful.',
      token: 'test-token',
      user: responseUser,
    })

    await user.type(screen.getByLabelText(/email/i), '  student@example.com  ')
    await user.type(screen.getByLabelText(/password/i), 'password123')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(login).toHaveBeenCalledWith({
      email: 'student@example.com',
      password: 'password123',
    })
    expect(localStorage.getItem('meetconnect_token')).toBe('test-token')

    const authState = store.getState().auth
    expect(authState.loading).toBe(false)
    expect(authState.error).toBeNull()
    expect(authState.token).toBe('test-token')
    expect(authState.user).toEqual(responseUser)

    expect(await screen.findByRole('status')).toHaveTextContent('Login successful.')
    expect(await screen.findByTestId('location')).toHaveTextContent('/dashboard')
  })

  it('shows an incomplete-response error and does not create an authenticated session', async () => {
    const user = userEvent.setup()
    const store = renderLogin()

    login.mockResolvedValue({ user: { id: 'user-1', name: 'Test Student', email: 'student@example.com' } })

    await user.type(screen.getByLabelText(/email/i), 'student@example.com')
    await user.type(screen.getByLabelText(/password/i), 'password123')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Login response is incomplete. No authenticated session was created.',
    )
    expect(localStorage.getItem('meetconnect_token')).toBeNull()

    const authState = store.getState().auth
    expect(authState.loading).toBe(false)
    expect(authState.token).toBeNull()
    expect(authState.user).toBeNull()
  })

  it('shows a backend API error message', async () => {
    const user = userEvent.setup()
    renderLogin()

    login.mockRejectedValue({
      response: {
        data: {
          message: 'Invalid email or password.',
        },
      },
    })

    await user.type(screen.getByLabelText(/email/i), 'student@example.com')
    await user.type(screen.getByLabelText(/password/i), 'wrong-password')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password.')
  })

  it('shows the loading text and disables the submit button while login is pending', async () => {
    const user = userEvent.setup()
    renderLogin()

    let resolveLogin
    login.mockImplementation(() => new Promise((resolve) => {
      resolveLogin = resolve
    }))

    await user.type(screen.getByLabelText(/email/i), 'student@example.com')
    await user.type(screen.getByLabelText(/password/i), 'password123')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    const loadingButton = await screen.findByRole('button', { name: 'Signing in...' })
    expect(loadingButton).toBeDisabled()

    resolveLogin({
      token: 'test-token',
      user: {
        id: 'user-1',
        name: 'Test Student',
        email: 'student@example.com',
      },
    })
  })
})
