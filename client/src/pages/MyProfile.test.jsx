import { Provider } from 'react-redux'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  applyMiddleware,
  legacy_createStore as createStore,
  combineReducers,
} from 'redux'
import { thunk } from 'redux-thunk'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import MyProfile from './MyProfile.jsx'
import authReducer from '../redux/reducers/authReducer.js'
import ProtectedRoute from '../components/ProtectedRoute.jsx'
import { getCurrentUser, updateCurrentUser } from '../services/authService.js'

vi.mock('../services/authService.js', () => ({
  getCurrentUser: vi.fn(),
  updateCurrentUser: vi.fn(),
}))

const initialUser = {
  id: 'user-1',
  name: 'Test Student',
  email: 'student@example.com',
  contact: '+919876543210',
  dob: '2000-01-02T00:00:00.000Z',
  role: 'student',
}

function createStoreForTest() {
  const auth = {
    user: initialUser,
    token: 'test-token',
    loading: false,
    error: null,
    signupComplete: false,
  }

  return createStore(
    combineReducers({ auth: authReducer }),
    { auth },
    applyMiddleware(thunk),
  )
}

function renderMyProfile() {
  const store = createStoreForTest()

  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/my-profile']}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route path="/my-profile" element={<MyProfile />} />
          </Route>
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

describe('My Profile', () => {
  it('displays loading text before profile data resolves', async () => {
    let resolveProfile
    getCurrentUser.mockImplementation(() => new Promise((resolve) => {
      resolveProfile = resolve
    }))

    renderMyProfile()

    expect(screen.getByText('Loading profile...')).toBeInTheDocument()

    await waitFor(() => {
      expect(getCurrentUser).toHaveBeenCalledTimes(1)
      expect(resolveProfile).toBeTypeOf('function')
    })

    resolveProfile({ user: initialUser })
    expect(await screen.findByRole('heading', { name: 'My Profile' })).toBeInTheDocument()
  })

  it('loads and populates the profile fields', async () => {
    getCurrentUser.mockResolvedValue({ user: initialUser })

    renderMyProfile()

    expect(await screen.findByRole('heading', { name: 'My Profile' })).toBeInTheDocument()
    expect(screen.getByLabelText(/name/i)).toHaveValue('Test Student')
    expect(screen.getByLabelText(/email/i)).toHaveValue('student@example.com')
    expect(screen.getByLabelText(/contact/i)).toHaveValue('+919876543210')
    expect(screen.getByLabelText(/date of birth/i)).toHaveValue('2000-01-02')
    expect(screen.getByLabelText(/role/i)).toHaveValue('student')
  })

  it('keeps the protected profile mounted while its local request is pending', async () => {
    let resolveProfile
    getCurrentUser.mockImplementation(() => new Promise((resolve) => {
      resolveProfile = resolve
    }))

    const store = renderMyProfile()

    expect(screen.getByText('Loading profile...')).toBeInTheDocument()
    await waitFor(() => expect(resolveProfile).toBeTypeOf('function'))
    expect(store.getState().auth.loading).toBe(false)
    expect(screen.queryByText('Restoring your session...')).not.toBeInTheDocument()

    resolveProfile({ user: initialUser })
    expect(await screen.findByRole('heading', { name: 'My Profile' })).toBeInTheDocument()
    expect(getCurrentUser).toHaveBeenCalledTimes(1)
  })

  it('renders email and role as read-only fields', async () => {
    getCurrentUser.mockResolvedValue({ user: initialUser })

    renderMyProfile()

    expect(await screen.findByRole('heading', { name: 'My Profile' })).toBeInTheDocument()

    expect(screen.getByLabelText(/email/i)).toHaveAttribute('readonly')
    expect(screen.getByLabelText(/role/i)).toHaveAttribute('readonly')
  })

  it('shows an incomplete-profile-load error', async () => {
    getCurrentUser.mockResolvedValue({ user: null })

    renderMyProfile()

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load profile information.')
  })

  it('shows an API load error or the load fallback', async () => {
    getCurrentUser.mockRejectedValueOnce({
      response: { data: { message: 'Session profile unavailable.' } },
    })

    const firstStore = renderMyProfile()
    expect(await screen.findByRole('alert')).toHaveTextContent('Session profile unavailable.')
    expect(screen.queryByText('Loading profile...')).not.toBeInTheDocument()
    expect(firstStore.getState().auth.loading).toBe(false)
    expect(getCurrentUser).toHaveBeenCalledTimes(1)

    cleanup()
    vi.clearAllMocks()

    getCurrentUser.mockRejectedValueOnce(new Error('Network failure'))
    const secondStore = createStoreForTest()

    render(
      <Provider store={secondStore}>
        <MemoryRouter initialEntries={['/my-profile']}>
          <Routes>
            <Route path="/my-profile" element={<MyProfile />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    )

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load profile information.')
    expect(firstStore.getState().auth).toBeDefined()
  })

  it('requires a name', async () => {
    const user = userEvent.setup()
    getCurrentUser.mockResolvedValue({ user: initialUser })

    renderMyProfile()

    const nameInput = await screen.findByLabelText(/name/i)
    await user.clear(nameInput)
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))

    expect(screen.getByText('Name is required.')).toBeInTheDocument()
    expect(updateCurrentUser).not.toHaveBeenCalled()
  })

  it('rejects an invalid contact format', async () => {
    const user = userEvent.setup()
    getCurrentUser.mockResolvedValue({ user: initialUser })

    renderMyProfile()

    const contactInput = await screen.findByLabelText(/contact/i)
    await user.clear(contactInput)
    await user.type(contactInput, '919876543210')
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))

    expect(screen.getByText('Contact must start with + and contain 8 to 15 digits.')).toBeInTheDocument()
    expect(updateCurrentUser).not.toHaveBeenCalled()
  })

  it('accepts a valid international contact value', async () => {
    const user = userEvent.setup()
    getCurrentUser.mockResolvedValue({ user: initialUser })
    updateCurrentUser.mockResolvedValue({ user: initialUser })

    renderMyProfile()

    const contactInput = await screen.findByLabelText(/contact/i)
    await user.clear(contactInput)
    await user.type(contactInput, '+14155552671')
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Profile updated successfully.')
    expect(updateCurrentUser).toHaveBeenCalledWith({
      name: 'Test Student',
      contact: '+14155552671',
      dob: '2000-01-02',
    })
  })

  it('rejects a future date of birth', async () => {
    const user = userEvent.setup()
    getCurrentUser.mockResolvedValue({ user: initialUser })

    renderMyProfile()

    const dobInput = await screen.findByLabelText(/date of birth/i)
    await user.clear(dobInput)
    await user.type(dobInput, '2099-01-01')
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))

    expect(screen.getByText('Date of birth cannot be in the future.')).toBeInTheDocument()
    expect(updateCurrentUser).not.toHaveBeenCalled()
  })

  it('rejects an invalid calendar date', async () => {
    const user = userEvent.setup()
    getCurrentUser.mockResolvedValue({ user: initialUser })

    renderMyProfile()

    const dobInput = await screen.findByLabelText(/date of birth/i)

    dobInput.setAttribute('type', 'text')
    fireEvent.change(dobInput, { target: { value: '2023-02-29' } })
    dobInput.setAttribute('type', 'text')

    await user.click(screen.getByRole('button', { name: 'Save Changes' }))

    expect(screen.getByText('Date of birth must be a valid calendar date.')).toBeInTheDocument()
    expect(updateCurrentUser).not.toHaveBeenCalled()
  })

  it('submits trimmed editable profile fields', async () => {
    const user = userEvent.setup()
    getCurrentUser.mockResolvedValue({ user: initialUser })
    updateCurrentUser.mockResolvedValue({
      user: {
        ...initialUser,
        name: 'Updated Student',
        contact: '+14155552671',
        dob: '2001-03-04T00:00:00.000Z',
      },
    })

    renderMyProfile()

    const nameInput = await screen.findByLabelText(/name/i)
    const contactInput = await screen.findByLabelText(/contact/i)

    await user.clear(nameInput)
    await user.type(nameInput, '  Updated Student  ')
    await user.clear(contactInput)
    await user.type(contactInput, '  +14155552671  ')

    const dobInput = await screen.getByLabelText(/date of birth/i)
    await user.clear(dobInput)
    await user.type(dobInput, '2001-03-04')

    await user.click(screen.getByRole('button', { name: 'Save Changes' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Profile updated successfully.')
    expect(updateCurrentUser).toHaveBeenCalledWith({
      name: 'Updated Student',
      contact: '+14155552671',
      dob: '2001-03-04',
    })
  })

  it('updates the form and Redux state after a successful save', async () => {
    const user = userEvent.setup()
    getCurrentUser.mockResolvedValue({ user: initialUser })
    const updatedUser = {
      ...initialUser,
      name: 'Updated Student',
      contact: '+14155552671',
      dob: '2001-03-04T00:00:00.000Z',
    }
    updateCurrentUser.mockResolvedValue({ user: updatedUser })

    const store = renderMyProfile()

    await screen.findByLabelText(/name/i)
    await user.clear(screen.getByLabelText(/name/i))
    await user.type(screen.getByLabelText(/name/i), 'Updated Student')
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Profile updated successfully.')
    expect(screen.getByLabelText(/name/i)).toHaveValue('Updated Student')
    expect(store.getState().auth.user).toEqual(updatedUser)
    expect(store.getState().auth.token).toBe('test-token')
  })

  it('shows Saving state and prevents duplicate submissions', async () => {
    const user = userEvent.setup()
    getCurrentUser.mockResolvedValue({ user: initialUser })

    let resolveUpdate
    updateCurrentUser.mockImplementation(() => new Promise((resolve) => {
      resolveUpdate = resolve
    }))

    renderMyProfile()

    await screen.findByLabelText(/name/i)
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))

    const savingButton = await screen.findByRole('button', { name: 'Saving...' })
    expect(savingButton).toBeDisabled()
    await user.click(savingButton)

    expect(updateCurrentUser).toHaveBeenCalledTimes(1)

    resolveUpdate({ user: initialUser })
    expect(await screen.findByRole('status')).toHaveTextContent('Profile updated successfully.')
  })

  it('shows an incomplete update response error', async () => {
    const user = userEvent.setup()
    getCurrentUser.mockResolvedValue({ user: initialUser })
    updateCurrentUser.mockResolvedValue({ user: null })

    renderMyProfile()

    await screen.findByLabelText(/name/i)
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Profile response is incomplete.')
  })

  it('shows joined server validation errors', async () => {
    const user = userEvent.setup()
    getCurrentUser.mockResolvedValue({ user: initialUser })
    updateCurrentUser.mockRejectedValue({
      response: {
        data: {
          errors: [
            { message: 'Name is required.' },
            { message: 'Contact is invalid.' },
          ],
        },
      },
    })

    renderMyProfile()

    await screen.findByLabelText(/name/i)
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Name is required. Contact is invalid.')
  })

  it('shows the fallback update error and updates Redux auth error state', async () => {
    const user = userEvent.setup()
    getCurrentUser.mockResolvedValue({ user: initialUser })
    updateCurrentUser.mockRejectedValue(new Error('Network failure'))

    const store = renderMyProfile()

    await screen.findByLabelText(/name/i)
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to update profile. Please try again.')
    expect(store.getState().auth.error).toBe('Unable to update profile. Please try again.')
  })

  it('clears the contact field', async () => {
    const user = userEvent.setup()
    getCurrentUser.mockResolvedValue({ user: initialUser })
    updateCurrentUser.mockResolvedValue({
      user: {
        ...initialUser,
        contact: '',
      },
    })

    renderMyProfile()

    const contactInput = await screen.findByLabelText(/contact/i)
    await user.clear(contactInput)
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Profile updated successfully.')
    expect(updateCurrentUser).toHaveBeenCalledWith({
      name: 'Test Student',
      contact: '',
      dob: '2000-01-02',
    })
    expect(screen.getByLabelText(/contact/i)).toHaveValue('')
  })

  it('clears the date of birth field', async () => {
    const user = userEvent.setup()
    getCurrentUser.mockResolvedValue({ user: initialUser })
    updateCurrentUser.mockResolvedValue({
      user: {
        ...initialUser,
        dob: '',
      },
    })

    renderMyProfile()

    const dobInput = await screen.findByLabelText(/date of birth/i)
    await user.clear(dobInput)
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Profile updated successfully.')
    expect(updateCurrentUser).toHaveBeenCalledWith({
      name: 'Test Student',
      contact: '+919876543210',
      dob: '',
    })
    expect(screen.getByLabelText(/date of birth/i)).toHaveValue('')
  })

  it('clears both optional profile fields', async () => {
    const user = userEvent.setup()
    getCurrentUser.mockResolvedValue({ user: initialUser })
    updateCurrentUser.mockResolvedValue({
      user: {
        ...initialUser,
        contact: '',
        dob: '',
      },
    })

    renderMyProfile()

    const contactInput = await screen.findByLabelText(/contact/i)
    const dobInput = await screen.findByLabelText(/date of birth/i)
    await user.clear(contactInput)
    await user.clear(dobInput)
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Profile updated successfully.')
    expect(updateCurrentUser).toHaveBeenCalledWith({
      name: 'Test Student',
      contact: '',
      dob: '',
    })
  })
})
