import { Provider } from 'react-redux'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { combineReducers, legacy_createStore as createStore } from 'redux'

import Signup from './Signup.jsx'
import authReducer from '../redux/reducers/authReducer.js'
import { signup } from '../services/authService.js'

vi.mock('../services/authService.js', () => ({
  signup: vi.fn(),
}))

function renderSignup() {
  const store = createStore(combineReducers({ auth: authReducer }))

  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/signup']}>
        <Routes>
          <Route path="/signup" element={<Signup />} />
          <Route path="/login" element={<div>Login page</div>} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  )

  return store
}

async function fillRequiredFields(user, overrides = {}) {
  const values = {
    name: 'Test Student',
    email: 'student@example.com',
    password: 'password123',
    ...overrides,
  }

  await user.type(screen.getByLabelText(/name/i), values.name)
  await user.type(screen.getByLabelText(/email/i), values.email)
  await user.type(screen.getByLabelText(/password/i), values.password)
}

beforeEach(() => {
  vi.clearAllMocks()
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('Signup page', () => {
  it('shows name, email, and password required messages for an empty form', async () => {
    const user = userEvent.setup()
    renderSignup()

    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(screen.getByText('Name is required.')).toBeInTheDocument()
    expect(screen.getByText('Email is required.')).toBeInTheDocument()
    expect(screen.getByText('Password is required.')).toBeInTheDocument()
  })

  it('shows the email format validation message', async () => {
    const user = userEvent.setup()
    renderSignup()

    await fillRequiredFields(user, { email: 'not-an-email' })
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument()
  })

  it('shows the minimum password length validation message', async () => {
    const user = userEvent.setup()
    renderSignup()

    await fillRequiredFields(user, { password: 'short' })
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(screen.getByText('Password must be at least 8 characters.')).toBeInTheDocument()
  })

  it('shows the invalid contact format validation message', async () => {
    const user = userEvent.setup()
    renderSignup()

    await fillRequiredFields(user)
    await user.type(screen.getByLabelText(/contact/i), '1234567890')
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(screen.getByText('Contact must start with + and contain 8 to 15 digits.')).toBeInTheDocument()
  })

  it('shows the future date of birth validation message', async () => {
    const user = userEvent.setup()
    renderSignup()

    await fillRequiredFields(user)

    const futureYear = new Date().getFullYear() + 1
    await user.type(screen.getByLabelText(/date of birth/i), `${futureYear}-01-01`)
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(screen.getByText('Date of birth cannot be in the future.')).toBeInTheDocument()
  })

  it('submits trimmed required fields and optional contact and DOB, shows success, and resets the form', async () => {
    const user = userEvent.setup()
    const store = renderSignup()

    signup.mockResolvedValue({
      message: 'Account created successfully.',
      user: { id: 'user-1', name: 'Test Student', email: 'student@example.com' },
    })

    await user.type(screen.getByLabelText(/name/i), '  Test Student  ')
    await user.type(screen.getByLabelText(/email/i), '  student@example.com  ')
    await user.type(screen.getByLabelText(/password/i), 'password123')
    await user.type(screen.getByLabelText(/contact/i), '  +919876543210  ')
    await user.type(screen.getByLabelText(/date of birth/i), '2000-01-01')
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(signup).toHaveBeenCalledWith({
      name: 'Test Student',
      email: 'student@example.com',
      password: 'password123',
      contact: '+919876543210',
      dob: '2000-01-01',
    })

    const status = await screen.findByRole('status')
    expect(status).toHaveTextContent('Account created successfully.')

    expect(screen.getByLabelText(/name/i)).toHaveValue('')
    expect(screen.getByLabelText(/email/i)).toHaveValue('')
    expect(screen.getByLabelText(/password/i)).toHaveValue('')
    expect(screen.getByLabelText(/contact/i)).toHaveValue('')
    expect(screen.getByLabelText(/date of birth/i)).toHaveValue('')

    const authState = store.getState().auth
    expect(authState.loading).toBe(false)
    expect(authState.error).toBeNull()
    expect(authState.signupComplete).toBe(true)
  })

  it('omits optional contact and DOB from the signup payload', async () => {
    const user = userEvent.setup()
    renderSignup()

    signup.mockResolvedValue({
      message: 'Student account created successfully.',
      user: { id: 'user-1', name: 'Test Student', email: 'student@example.com' },
    })

    await fillRequiredFields(user)
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(signup).toHaveBeenCalledWith({
      name: 'Test Student',
      email: 'student@example.com',
      password: 'password123',
    })
  })

  it('shows a backend validation error with role alert', async () => {
    const user = userEvent.setup()
    renderSignup()

    signup.mockRejectedValue({
      response: {
        data: {
          errors: [
            { message: 'Email is already registered.' },
            { message: 'Name is invalid.' },
          ],
        },
      },
    })

    await fillRequiredFields(user)
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Email is already registered. Name is invalid.',
    )
  })

  it('shows the loading text and disables the submit button while signup is pending', async () => {
    const user = userEvent.setup()
    renderSignup()

    let resolveSignup
    signup.mockImplementation(() => new Promise((resolve) => {
      resolveSignup = resolve
    }))

    await fillRequiredFields(user)
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    const loadingButton = await screen.findByRole('button', { name: 'Creating account...' })
    expect(loadingButton).toBeDisabled()

    resolveSignup({
      message: 'Student account created successfully.',
      user: { id: 'user-1', name: 'Test Student', email: 'student@example.com' },
    })
  })
})
