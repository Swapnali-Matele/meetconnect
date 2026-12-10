import { Provider } from 'react-redux'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { legacy_createStore as createStore, combineReducers } from 'redux'
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import ProtectedRoute from './ProtectedRoute.jsx'
import authReducer from '../redux/reducers/authReducer.js'

function LocationProbe() {
  const location = useLocation()
  return <div data-testid="location">{location.pathname}</div>
}

function renderProtectedRoute(authOverrides = {}) {
  const auth = {
    user: null,
    token: null,
    loading: false,
    error: null,
    signupComplete: false,
    ...authOverrides,
  }

  const store = createStore(combineReducers({ auth: authReducer }), { auth })

  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/protected']}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route
              path="/protected"
              element={<h1>Protected outlet content</h1>}
            />
          </Route>
          <Route
            path="/login"
            element={(
              <>
                <h1>Login</h1>
                <LocationProbe />
              </>
            )}
          />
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

describe('ProtectedRoute', () => {
  it('shows the session restoration state while loading and does not render protected content', () => {
    renderProtectedRoute({
      loading: true,
      token: 'test-token',
      user: { id: 'user-1', name: 'Test Student' },
    })

    expect(screen.getByText('Restoring your session...')).toBeInTheDocument()
    expect(screen.queryByText('Protected outlet content')).not.toBeInTheDocument()
  })

  it('redirects to /login when the token is missing', () => {
    renderProtectedRoute({
      loading: false,
      token: null,
      user: { id: 'user-1', name: 'Test Student' },
    })

    expect(screen.getByRole('heading', { name: 'Login' })).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/login')
    expect(screen.queryByText('Protected outlet content')).not.toBeInTheDocument()
  })

  it('redirects to /login when the user is missing', () => {
    renderProtectedRoute({
      loading: false,
      token: 'test-token',
      user: null,
    })

    expect(screen.getByRole('heading', { name: 'Login' })).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/login')
    expect(screen.queryByText('Protected outlet content')).not.toBeInTheDocument()
  })

  it('renders protected outlet content for an authenticated user', () => {
    renderProtectedRoute({
      loading: false,
      token: 'test-token',
      user: { id: 'user-1', name: 'Test Student' },
    })

    expect(screen.getByRole('heading', { name: 'Protected outlet content' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Login' })).not.toBeInTheDocument()
  })

  it('redirects unauthenticated users using replace behavior', async () => {
    const user = userEvent.setup()

    function LoginWithBack() {
      const navigate = useNavigate()

      return (
        <>
          <h1>Login</h1>
          <button type="button" onClick={() => navigate(-1)}>Go back</button>
          <LocationProbe />
        </>
      )
    }

    const auth = {
      user: null,
      token: null,
      loading: false,
      error: null,
      signupComplete: false,
    }
    const store = createStore(combineReducers({ auth: authReducer }), { auth })

    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/previous', '/protected']} initialIndex={1}>
          <Routes>
            <Route element={<ProtectedRoute />}>
              <Route
                path="/protected"
                element={<h1>Protected outlet content</h1>}
              />
            </Route>
            <Route path="/previous" element={<LocationProbe />} />
            <Route path="/login" element={<LoginWithBack />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    )

    expect(screen.getByTestId('location')).toHaveTextContent('/login')

    await user.click(screen.getByRole('button', { name: 'Go back' }))

    expect(screen.getByTestId('location')).toHaveTextContent('/previous')
  })
})
