import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { signup } from '../services/authService.js'
import {
  authenticationLoading,
  authenticationError,
  signupSuccess,
} from '../redux/actions/authActions.js'

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function getBackendError(error) {
  const data = error?.response?.data

  if (data?.errors?.length) {
    return data.errors.map((item) => item.message).join(' ')
  }

  return data?.message || 'Unable to create your account. Please try again.'
}

export default function Signup() {
  const dispatch = useDispatch()
  const { loading, error } = useSelector((state) => state.auth)
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    contact: '',
    dob: '',
  })
  const [errors, setErrors] = useState({})
  const [successMessage, setSuccessMessage] = useState('')

  function handleChange(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  function validate() {
    const nextErrors = {}

    if (!form.name.trim()) nextErrors.name = 'Name is required.'

    if (!form.email.trim()) {
      nextErrors.email = 'Email is required.'
    } else if (!emailPattern.test(form.email)) {
      nextErrors.email = 'Enter a valid email address.'
    }

    if (!form.password) {
      nextErrors.password = 'Password is required.'
    } else if (form.password.length < 8) {
      nextErrors.password = 'Password must be at least 8 characters.'
    }

    if (form.contact.trim()) {
      const contactPattern = /^\+[1-9]\d{7,14}$/

      if (!contactPattern.test(form.contact.trim())) {
        nextErrors.contact = 'Contact must start with + and contain 8 to 15 digits.'
      }
    }

    if (form.dob) {
      const dateMatch = /^\d{4}-\d{2}-\d{2}$/.exec(form.dob)

      if (!dateMatch) {
        nextErrors.dob = 'Date of birth must be valid.'
      } else {
        const [year, month, day] = form.dob.split('-').map(Number)
        const dob = new Date(year, month - 1, day)
        const isValidCalendarDate =
          dob.getFullYear() === year &&
          dob.getMonth() === month - 1 &&
          dob.getDate() === day

        if (!isValidCalendarDate) {
          nextErrors.dob = 'Date of birth must be a valid calendar date.'
        } else {
          const today = new Date()
          today.setHours(0, 0, 0, 0)

          if (dob.getTime() > today.getTime()) {
            nextErrors.dob = 'Date of birth cannot be in the future.'
          }
        }
      }
    }

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  async function handleSubmit(event) {
    event.preventDefault()

    if (!validate()) return

    dispatch(authenticationLoading())
    setSuccessMessage('')

    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
      }

      if (form.contact.trim()) payload.contact = form.contact.trim()
      if (form.dob) payload.dob = form.dob

      const data = await signup(payload)
      dispatch(signupSuccess(data.user))
      setSuccessMessage(data.message || 'Student account created successfully.')
      setForm({ name: '', email: '', password: '', contact: '', dob: '' })
    } catch (requestError) {
      dispatch(authenticationError(getBackendError(requestError)))
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-10 bg-slate-50 text-slate-900">
      <section className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl sm:p-8">
        <div className="mb-7 text-center">
          <p className="text-sm font-bold uppercase tracking-widest text-blue-600">MeetConnect</p>
          <h1 className="mt-2 text-3xl font-bold">Create a student account</h1>
          <p className="mt-2 text-sm text-slate-500">Join MeetConnect to schedule interviews.</p>
        </div>

        {successMessage && (
          <div role="status" className="mb-5 rounded-lg border border-green-200 bg-green-50 px-3 py-3 text-sm text-green-700">
            {successMessage}{' '}
            <Link to="/login" className="font-semibold underline">Log in</Link>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <Field label="Name" name="name" value={form.name} onChange={handleChange} error={errors.name} autoComplete="name" required />
          <Field label="Email" name="email" type="email" value={form.email} onChange={handleChange} error={errors.email} autoComplete="email" required />
          <Field label="Password" name="password" type="password" value={form.password} onChange={handleChange} error={errors.password} autoComplete="new-password" required />
          <Field label="Contact (optional)" name="contact" value={form.contact} onChange={handleChange} error={errors.contact} autoComplete="tel" placeholder="+919876543210" />

          <div>
            <label htmlFor="dob" className="mb-2 block text-sm font-semibold">Date of birth (optional)</label>
            <input
              id="dob"
              name="dob"
              type="date"
              value={form.dob}
              max={new Date().toISOString().slice(0, 10)}
              aria-invalid={Boolean(errors.dob)}
              aria-describedby={errors.dob ? 'dob-error' : undefined}
              onChange={handleChange}
              className="w-full rounded-lg border border-slate-300 px-3 py-3 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
            {errors.dob && <p id="dob-error" className="mt-1 text-sm text-red-600">{errors.dob}</p>}
          </div>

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
            {loading ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-blue-600 hover:text-blue-700">Log in</Link>
        </p>
      </section>
    </main>
  )
}

function Field({ label, name, type = 'text', value, onChange, error, autoComplete, placeholder, required = false }) {
  const errorId = `${name}-error`

  return (
    <div>
      <label htmlFor={name} className="mb-2 block text-sm font-semibold">
        {label}
        {required && <span className="ml-1 text-red-600" aria-hidden="true">*</span>}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
        placeholder={placeholder}
        className="w-full rounded-lg border border-slate-300 px-3 py-3 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
      />
      {error && <p id={errorId} className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  )
}
