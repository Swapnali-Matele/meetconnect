import { Provider } from 'react-redux'
import { cleanup, render, screen } from '@testing-library/react'
import { combineReducers, legacy_createStore as createStore } from 'redux'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import App from './App.jsx'
import authReducer from './redux/reducers/authReducer.js'
import { getCurrentUser } from './services/authService.js'

vi.mock('./services/authService.js', () => ({
  getCurrentUser: vi.fn(),
  login: vi.fn(),
  signup: vi.fn(),
  updateCurrentUser: vi.fn(),
}))

vi.mock('./pages/Dashboard.jsx', () => ({
  default: () => <h1>Restored dashboard</h1>,
}))

function renderAppWithSavedSession() {
  window.history.replaceState({}, '', '/dashboard')

  const store = createStore(combineReducers({ auth: authReducer }), {
    auth: {
      user: null,
      token: 'saved-token',
      loading: true,
      error: null,
      signupComplete: false,
    },
  })

  render(
    <Provider store={store}>
      <App />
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
  window.history.replaceState({}, '', '/')
  localStorage.clear()
})

describe('App saved session restoration', () => {
  it('restores a saved session and clears route loading after the profile succeeds', async () => {
    const user = {
      id: 'user-1',
      name: 'Test Student',
      email: 'student@example.com',
      role: 'student',
    }
    getCurrentUser.mockResolvedValue({ user })

    const store = renderAppWithSavedSession()

    expect(await screen.findByRole('heading', { name: 'Restored dashboard' })).toBeInTheDocument()
    expect(getCurrentUser).toHaveBeenCalledTimes(1)
    expect(store.getState().auth).toMatchObject({
      user,
      token: 'saved-token',
      loading: false,
      error: null,
    })
  })
})
