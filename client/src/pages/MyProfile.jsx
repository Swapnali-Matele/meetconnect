import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { updateCurrentUser } from '../services/authService.js'
import {
  authenticationError,
  loadProfile,
  loginSuccess,
} from '../redux/actions/authActions.js'

function toDateInputValue(value) {
  if (!value) return ''

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''

  return date.toISOString().slice(0, 10)
}

function getRequestError(error, fallbackMessage) {
  const data = error?.response?.data

  if (data?.errors?.length) {
    return data.errors.map((item) => item.message).join(' ')
  }

  return data?.message || fallbackMessage
}

export default function MyProfile() {
  const dispatch = useDispatch()
  const token = useSelector((state) => state.auth.token)
  const [form, setForm] = useState({
    name: '',
    email: '',
    contact: '',
    dob: '',
    role: '',
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')

  useEffect(() => {
    let active = true

    async function loadProfileData() {
      setLoading(true)

      try {
        const user = await dispatch(loadProfile(token))

        if (!active) return

        if (!user) {
          setMessage('Unable to load profile information.')
          return
        }

        setForm({
          name: user.name || '',
          email: user.email || '',
          contact: user.contact || '',
          dob: toDateInputValue(user.dob),
          role: user.role || '',
        })
      } catch (error) {
        if (active) {
          setMessage(error?.message || 'Unable to load profile information.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    loadProfileData()

    return () => {
      active = false
    }
  }, [dispatch, token])

  function handleChange(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  function validate() {
    const nextErrors = {}

    if (!form.name.trim()) {
      nextErrors.name = 'Name is required.'
    }

    if (form.contact.trim()) {
      const contactPattern = /^\+[1-9]\d{7,14}$/

      if (!contactPattern.test(form.contact.trim())) {
        nextErrors.contact = 'Contact must start with + and contain 8 to 15 digits.'
      }
    }

    if (form.dob) {
      const dateParts = /^\d{4}-\d{2}-\d{2}$/.exec(form.dob)

      if (!dateParts) {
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

    if (saving) return

    if (!validate()) return

    setSaving(true)
    setMessage('')

    const profileData = {
      name: form.name.trim(),
      contact: form.contact.trim(),
      dob: form.dob,
    }

    try {
      const data = await updateCurrentUser(profileData)
      const updatedUser = data?.user

      if (!updatedUser) {
        setMessage('Profile response is incomplete.')
        return
      }

      setForm({
        name: updatedUser.name || '',
        email: updatedUser.email || '',
        contact: updatedUser.contact || '',
        dob: toDateInputValue(updatedUser.dob),
        role: updatedUser.role || '',
      })
      setErrors({})

      dispatch(loginSuccess(updatedUser, token))
      setMessage('Profile updated successfully.')
    } catch (error) {
      const requestMessage = getRequestError(
        error,
        'Unable to update profile. Please try again.',
      )

      dispatch(authenticationError(requestMessage))
      setMessage(requestMessage)
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-6 text-slate-600 shadow-sm">
        Loading profile...
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-2xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-slate-900">My Profile</h1>
        <p className="mt-2 text-slate-600">View and update your account information.</p>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <ProfileField
            label="Name"
            name="name"
            value={form.name}
            onChange={handleChange}
            error={errors.name}
            autoComplete="name"
            required
          />

          <div>
            <label htmlFor="email" className="mb-2 block text-sm font-semibold text-slate-700">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              value={form.email}
              readOnly
              className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-3 text-slate-500"
            />
          </div>

          <ProfileField
            label="Contact"
            name="contact"
            value={form.contact}
            onChange={handleChange}
            error={errors.contact}
            placeholder="+919876543210"
            autoComplete="tel"
          />

          <div>
            <label htmlFor="dob" className="mb-2 block text-sm font-semibold text-slate-700">
              Date of Birth
            </label>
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

          <div>
            <label htmlFor="role" className="mb-2 block text-sm font-semibold text-slate-700">
              Role
            </label>
            <input
              id="role"
              name="role"
              value={form.role}
              readOnly
              className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-3 capitalize text-slate-500"
            />
          </div>
        </div>

        {message && (
          <div
            role={message === 'Profile updated successfully.' ? 'status' : 'alert'}
            className={`mt-5 rounded-lg border px-3 py-3 text-sm ${
              message === 'Profile updated successfully.'
                ? 'border-green-200 bg-green-50 text-green-700'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
          >
            {message}
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="mt-6 w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </form>
    </section>
  )
}

function ProfileField({
  label,
  name,
  value,
  onChange,
  error,
  placeholder,
  autoComplete,
  required = false,
}) {
  const errorId = `${name}-error`

  return (
    <div>
      <label htmlFor={name} className="mb-2 block text-sm font-semibold text-slate-700">
        {label}
        {required && <span className="ml-1 text-red-600" aria-hidden="true">*</span>}
      </label>
      <input
        id={name}
        name={name}
        type="text"
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className="w-full rounded-lg border border-slate-300 px-3 py-3 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
      />
      {error && <p id={errorId} className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  )
}
