import { useEffect, useState } from 'react'
import {
  listActiveInterviewers,
  scheduleInterview,
} from '../services/interviewService.js'

const interviewTypes = ['Frontend', 'Backend', 'Full Stack', 'Behavioural']

function getApiError(error, fallbackMessage) {
  const data = error?.response?.data

  if (data?.errors?.length) {
    return data.errors.map((item) => item.message).join(' ')
  }

  if (error?.response?.status === 401) {
    return 'Authentication is required. Please log in again.'
  }

  if (error?.response?.status === 403) {
    return 'You do not have permission to schedule this interview.'
  }

  if (error?.response?.status === 404) {
    return data?.message || 'The selected interviewer is unavailable.'
  }

  if (error?.response?.status === 409) {
    return data?.message || 'The interviewer is already booked during this time.'
  }

  if (!error?.response) {
    return 'Unable to reach the server. Check your connection and try again.'
  }

  if (error.response.status >= 500) {
    return 'The server is currently unavailable. Please try again later.'
  }

  return data?.message || fallbackMessage
}

function formatDateTime(value) {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return value

  return date.toLocaleString([], {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

export default function Dashboard() {
  const [interviewers, setInterviewers] = useState([])
  const [loadingInterviewers, setLoadingInterviewers] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [listError, setListError] = useState('')
  const [formErrors, setFormErrors] = useState({})
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState('error')
  const [scheduledInterview, setScheduledInterview] = useState(null)
  const [form, setForm] = useState({
    interviewerId: '',
    interviewType: '',
    interviewDate: '',
    interviewTime: '',
  })

  useEffect(() => {
    let active = true

    async function loadInterviewers() {
      setLoadingInterviewers(true)
      setListError('')

      try {
        const data = await listActiveInterviewers()

        if (!active) return

        setInterviewers(Array.isArray(data?.interviewers) ? data.interviewers : [])
      } catch (error) {
        if (active) {
          setListError(
            getApiError(error, 'Unable to load available interviewers.'),
          )
        }
      } finally {
        if (active) setLoadingInterviewers(false)
      }
    }

    loadInterviewers()

    return () => {
      active = false
    }
  }, [])

  function handleChange(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  function validateForm() {
    const nextErrors = {}

    if (!form.interviewerId) {
      nextErrors.interviewerId = 'Please select an interviewer.'
    }

    if (!interviewTypes.includes(form.interviewType)) {
      nextErrors.interviewType = 'Please select an interview type.'
    }

    if (!form.interviewDate) {
      nextErrors.interviewDate = 'Please select an interview date.'
    }

    if (!form.interviewTime) {
      nextErrors.interviewTime = 'Please select an interview time.'
    }

    let scheduledAt = null

    if (form.interviewDate && form.interviewTime) {
      const dateMatch = /^\d{4}-\d{2}-\d{2}$/.exec(form.interviewDate)
      const timeMatch = /^\d{2}:\d{2}$/.exec(form.interviewTime)

      if (!dateMatch || !timeMatch) {
        nextErrors.interviewTime = 'Please select a valid date and time.'
      } else {
        const [year, month, day] = form.interviewDate.split('-').map(Number)
        const [hours, minutes] = form.interviewTime.split(':').map(Number)
        const localDate = new Date(year, month - 1, day, hours, minutes)

        const isValidCalendarDate =
          localDate.getFullYear() === year &&
          localDate.getMonth() === month - 1 &&
          localDate.getDate() === day &&
          localDate.getHours() === hours &&
          localDate.getMinutes() === minutes

        if (!isValidCalendarDate) {
          nextErrors.interviewTime = 'Please select a valid date and time.'
        } else {
          scheduledAt = localDate

          if (scheduledAt.getTime() < Date.now()) {
            nextErrors.interviewTime = 'Scheduled time cannot be in the past.'
          } else if (
            scheduledAt.getTime() < Date.now() + 60 * 60 * 1000
          ) {
            nextErrors.interviewTime = 'Interview must be scheduled at least 1 hour in advance.'
          }
        }
      }
    }

    setFormErrors(nextErrors)

    return {
      isValid: Object.keys(nextErrors).length === 0,
      scheduledAt,
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()

    if (submitting) return

    setMessage('')
    setScheduledInterview(null)

    const validation = validateForm()

    if (!validation.isValid) return

    setSubmitting(true)

    const payload = {
      interviewerId: form.interviewerId,
      interviewType: form.interviewType,
      scheduledAt: validation.scheduledAt.toISOString(),
    }

    try {
      const data = await scheduleInterview(payload)

      setScheduledInterview(data?.interview || null)
      setMessage(data?.message || 'Interview scheduled successfully.')
      setMessageType('success')
      setFormErrors({})
      setForm({
        interviewerId: '',
        interviewType: '',
        interviewDate: '',
        interviewTime: '',
      })
    } catch (error) {
      setMessage(getApiError(error, 'Unable to schedule the interview.'))
      setMessageType('error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="space-y-8">
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-blue-700 via-blue-600 to-slate-700 px-6 py-8 text-white shadow-lg sm:px-8 sm:py-10">
        <div className="relative max-w-2xl">
          <p className="text-sm font-bold uppercase tracking-widest text-blue-100">
            Interview preparation
          </p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">
            Practice with confidence
          </h1>
          <p className="mt-3 max-w-xl text-base leading-7 text-blue-50 sm:text-lg">
            Connect with an experienced interviewer and schedule a focused mock interview that helps you prepare for your next opportunity.
          </p>
          <a
            href="#schedule-interview"
            className="mt-6 inline-flex rounded-lg bg-white px-5 py-3 font-semibold text-blue-700 shadow-sm transition hover:bg-blue-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-blue-700"
          >
            Schedule an Interview
          </a>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <section>
          <h2 className="text-xl font-bold text-slate-900">
            Available Interviewers
          </h2>

          {loadingInterviewers && (
            <div className="mt-4 rounded-xl border border-slate-200 bg-white p-5 text-slate-600 shadow-sm">
              Loading interviewers...
            </div>
          )}

          {!loadingInterviewers && listError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700"
            >
              {listError}
            </div>
          )}

          {!loadingInterviewers && !listError && interviewers.length === 0 && (
            <div className="mt-4 rounded-xl border border-slate-200 bg-white p-5 text-slate-600 shadow-sm">
              No active interviewers are currently available.
            </div>
          )}

          {!loadingInterviewers && interviewers.length > 0 && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {interviewers.map((interviewer) => (
                <article
                  key={interviewer.id}
                  className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <h3 className="text-lg font-bold text-slate-900">
                    {interviewer.name}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600">
                    <span className="font-semibold">Expertise:</span>{' '}
                    {interviewer.expertise?.length
                      ? interviewer.expertise.join(', ')
                      : 'Not specified'}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    <span className="font-semibold">Experience:</span>{' '}
                    {interviewer.experience ?? 'Not specified'}
                    {interviewer.experience !== undefined &&
                    interviewer.experience !== null
                      ? ' years'
                      : ''}
                  </p>
                  {interviewer.bio && (
                    <p className="mt-3 text-sm leading-6 text-slate-600">
                      {interviewer.bio}
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>

        <section id="schedule-interview" className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-xl font-bold text-slate-900">Schedule Interview</h2>

          <form
            onSubmit={handleSubmit}
            noValidate
            className="mt-5 space-y-4"
          >
            <div>
              <label
                htmlFor="interviewerId"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Interviewer{' '}
                <span className="text-red-600" aria-hidden="true">
                  *
                </span>
              </label>
              <select
                id="interviewerId"
                name="interviewerId"
                required
                aria-invalid={Boolean(formErrors.interviewerId)}
                aria-describedby={
                  formErrors.interviewerId ? 'interviewerId-error' : undefined
                }
                value={form.interviewerId}
                onChange={handleChange}
                disabled={loadingInterviewers}
                className="w-full rounded-lg border border-slate-300 px-3 py-3 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              >
                <option value="">Select an interviewer</option>
                {interviewers.map((interviewer) => (
                  <option key={interviewer.id} value={interviewer.id}>
                    {interviewer.name}
                  </option>
                ))}
              </select>
              {formErrors.interviewerId && (
                <p id="interviewerId-error" className="mt-1 text-sm text-red-600">
                  {formErrors.interviewerId}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="interviewType"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Interview Type{' '}
                <span className="text-red-600" aria-hidden="true">
                  *
                </span>
              </label>
              <select
                id="interviewType"
                name="interviewType"
                required
                aria-invalid={Boolean(formErrors.interviewType)}
                aria-describedby={
                  formErrors.interviewType ? 'interviewType-error' : undefined
                }
                value={form.interviewType}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-300 px-3 py-3 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              >
                <option value="">Select an interview type</option>
                {interviewTypes.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
              {formErrors.interviewType && (
                <p id="interviewType-error" className="mt-1 text-sm text-red-600">
                  {formErrors.interviewType}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="interviewDate"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Interview Date{' '}
                <span className="text-red-600" aria-hidden="true">
                  *
                </span>
              </label>
              <input
                id="interviewDate"
                name="interviewDate"
                type="date"
                required
                aria-invalid={Boolean(formErrors.interviewDate)}
                aria-describedby={
                  formErrors.interviewDate ? 'interviewDate-error' : undefined
                }
                value={form.interviewDate}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-300 px-3 py-3 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
              {formErrors.interviewDate && (
                <p id="interviewDate-error" className="mt-1 text-sm text-red-600">
                  {formErrors.interviewDate}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="interviewTime"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Interview Time{' '}
                <span className="text-red-600" aria-hidden="true">
                  *
                </span>
              </label>
              <input
                id="interviewTime"
                name="interviewTime"
                type="time"
                required
                aria-invalid={Boolean(formErrors.interviewTime)}
                aria-describedby={
                  formErrors.interviewTime ? 'interviewTime-error' : undefined
                }
                value={form.interviewTime}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-300 px-3 py-3 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
              {formErrors.interviewTime && (
                <p id="interviewTime-error" className="mt-1 text-sm text-red-600">
                  {formErrors.interviewTime}
                </p>
              )}
            </div>

            {message && (
              <div
                role="alert"
                className={`rounded-lg border px-3 py-3 text-sm ${
                  messageType === 'success'
                    ? 'border-green-200 bg-green-50 text-green-700'
                    : 'border-red-200 bg-red-50 text-red-700'
                }`}
              >
                {message}
              </div>
            )}

            {scheduledInterview && (
              <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800">
                <p className="font-bold">Interview scheduled successfully.</p>
                <p className="mt-2">
                  <span className="font-semibold">Interviewer:</span>{' '}
                  {scheduledInterview.interviewer?.name}
                </p>
                <p>
                  <span className="font-semibold">Type:</span>{' '}
                  {scheduledInterview.interviewType}
                </p>
                <p>
                  <span className="font-semibold">Scheduled:</span>{' '}
                  {formatDateTime(scheduledInterview.scheduledAt)}
                </p>
                <p>
                  <span className="font-semibold">Duration:</span>{' '}
                  {scheduledInterview.durationMinutes} minutes
                </p>
                <p>
                  <span className="font-semibold">Status:</span>{' '}
                  {scheduledInterview.status}
                </p>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Scheduling...' : 'Schedule Interview'}
            </button>
          </form>
        </section>
      </div>
    </section>
  )
}
