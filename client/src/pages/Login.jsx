import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link, useNavigate } from 'react-router-dom'
import { login } from '../services/authService.js'
import {
  authenticationLoading,
  authenticationError,
  loginSuccess,
} from '../redux/actions/authActions.js'

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function getBackendError(error) {
  const data = error?.response?.data

  if (data?.errors?.length) {
    return data.errors.map((item) => item.message).join(' ')
  }

  return data?.message || 'Unable to log in. Please try again.'
}

function hasValidLoginResponse(data) {
  const tokenIsValid =
    typeof data?.token === 'string' && data.token.trim().length > 0
  const userIsValid =
    data?.user !== null &&
    typeof data?.user === 'object' &&
    typeof data.user.id === 'string' &&
    typeof data.user.name === 'string' &&
    typeof data.user.email === 'string'

  return tokenIsValid && userIsValid
}

export default function Login() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const { loading, error } = useSelector((state) => state.auth)
  const [form, setForm] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [successMessage, setSuccessMessage] = useState('')

  function handleChange(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  function validate() {
    const nextErrors = {}

    if (!form.email.trim()) {
      nextErrors.email = 'Email is required.'
    } else if (!emailPattern.test(form.email)) {
      nextErrors.email = 'Enter a valid email address.'
    }

    if (!form.password) {
      nextErrors.password = 'Password is required.'
    }

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  async function handleSubmit(event) {
    event.preventDefault()

    if (!validate()) return

    setSuccessMessage('')
    dispatch(authenticationLoading())

    try {
      const data = await login({
        email: form.email.trim(),
        password: form.password,
      })

      if (!hasValidLoginResponse(data)) {
        dispatch(
          authenticationError(
            'Login response is incomplete. No authenticated session was created.',
          ),
        )
        return
      }

      localStorage.setItem('meetconnect_token', data.token)
      dispatch(loginSuccess(data.user, data.token))
      setSuccessMessage(data.message || 'Login successful. Welcome back.')
      window.setTimeout(() => {
        navigate('/dashboard', { replace: true })
      }, 800)
    } catch (requestError) {
      dispatch(authenticationError(getBackendError(requestError)))
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-10 bg-slate-50 text-slate-900">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl sm:p-8">
        <div className="mb-7 text-center">
          <p className="text-sm font-bold uppercase tracking-widest text-blue-600">MeetConnect</p>
          <h1 className="mt-2 text-3xl font-bold">Welcome back</h1>
          <p className="mt-2 text-sm text-slate-500">Sign in to continue.</p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <div>
            <label htmlFor="email" className="mb-2 block text-sm font-semibold">
              Email <span className="text-red-600" aria-hidden="true">*</span>
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'email-error' : undefined}
              autoComplete="email"
              value={form.email}
              onChange={handleChange}
              className="w-full rounded-lg border border-slate-300 px-3 py-3 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
            {errors.email && <p id="email-error" className="mt-1 text-sm text-red-600">{errors.email}</p>}
          </div>

          <div>
            <label htmlFor="password" className="mb-2 block text-sm font-semibold">
              Password <span className="text-red-600" aria-hidden="true">*</span>
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? 'password-error' : undefined}
              autoComplete="current-password"
              value={form.password}
              onChange={handleChange}
              className="w-full rounded-lg border border-slate-300 px-3 py-3 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
            {errors.password && <p id="password-error" className="mt-1 text-sm text-red-600">{errors.password}</p>}
          </div>

          {successMessage && (
            <div role="status" className="rounded-lg border border-green-200 bg-green-50 px-3 py-3 text-sm text-green-700">
              {successMessage}
            </div>
          )}

          {error && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? 'Signing in...' : 'Log in'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Need an account?{' '}
          <Link to="/signup" className="font-semibold text-blue-600 hover:text-blue-700">Sign up</Link>
        </p>
      </section>
    </main>
  )
}
