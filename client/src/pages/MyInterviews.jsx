import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { listMyInterviews } from '../services/interviewService.js'

const filters = [
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'completed', label: 'Completed Interview' },
]

const interviewTypes = ['Frontend', 'Backend', 'Full Stack', 'Behavioural']

function getApiError(error, fallbackMessage) {
  const data = error?.response?.data

  if (data?.errors?.length) {
    return data.errors.map((item) => item.message).join(' ')
  }

  if (error?.response?.status === 401) {
    return 'Your session has expired or is invalid. Please log in again.'
  }

  if (error?.response?.status === 403) {
    return 'You do not have permission to view these interviews.'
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

  if (Number.isNaN(date.getTime())) return 'Date unavailable'

  return date.toLocaleString([], {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

function statusLabel(status) {
  if (status === 'scheduled') return 'Upcoming'
  if (status === 'completed') return 'Completed'
  if (status === 'cancelled') return 'Cancelled'
  return status || 'Unknown'
}

function statusStyles(status) {
  if (status === 'scheduled') {
    return 'border-blue-200 bg-blue-50 text-blue-700'
  }
  if (status === 'completed') {
    return 'border-green-200 bg-green-50 text-green-700'
  }
  if (status === 'cancelled') {
    return 'border-slate-200 bg-slate-100 text-slate-700'
  }
  return 'border-slate-200 bg-slate-100 text-slate-700'
}

function formatResult(result) {
  if (result === 'passed') return 'Passed'
  if (result === 'needs_improvement') return 'Needs Improvement'
  return 'Not available'
}

export default function MyInterviews() {
  const [selectedFilter, setSelectedFilter] = useState('upcoming')
  const [selectedInterviewType, setSelectedInterviewType] = useState('all')
  const [page, setPage] = useState(1)
  const [interviews, setInterviews] = useState([])
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function loadInterviews() {
      setLoading(true)
      setError('')

      try {
        const data = await listMyInterviews({
          view: selectedFilter,
          page,
          limit: 10,
          sort: selectedFilter === 'upcoming' ? 'asc' : 'desc',
          ...(selectedInterviewType !== 'all' && {
            interviewType: selectedInterviewType,
          }),
        })

        if (!active) return

        setInterviews(Array.isArray(data?.interviews) ? data.interviews : [])
        setPagination(
          data?.pagination || { page, limit: 10, total: 0, totalPages: 0 },
        )

        if (data?.pagination?.totalPages > 0 && page > data.pagination.totalPages) {
          setPage(data.pagination.totalPages)
        }
      } catch (requestError) {
        if (active) {
          setError(getApiError(requestError, 'Unable to load interviews.'))
          setInterviews([])
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    loadInterviews()

    return () => {
      active = false
    }
  }, [selectedFilter, selectedInterviewType, page])

  function handleFilterChange(nextFilter) {
    if (nextFilter === selectedFilter) return
    setSelectedFilter(nextFilter)
    setPage(1)
  }

  const visibleInterviews = selectedFilter === 'upcoming'
    ? interviews.filter((interview) => interview.status === 'scheduled')
    : interviews

  const hasError = Boolean(error)
  const hasInterviews = visibleInterviews.length > 0

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">My Interviews</h1>
        <p className="mt-2 text-slate-600">
          View your upcoming and completed interviews.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-2 block text-sm font-semibold text-slate-700">
            Interview view
          </span>
          <select
            value={selectedFilter}
            onChange={(event) => handleFilterChange(event.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
            aria-label="Interview view"
          >
            {filters.map((filter) => (
              <option key={filter.value} value={filter.value}>
                {filter.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-2 block text-sm font-semibold text-slate-700">
            Sort by interview type
          </span>
          <select
            value={selectedInterviewType}
            onChange={(event) => {
              setSelectedInterviewType(event.target.value)
              setPage(1)
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
          >
            <option value="all">All Types</option>
            {interviewTypes.map((type) => (
              <option key={type} value={type}>{type}</option>
            ))}
          </select>
        </label>
      </div>

      {loading && (
        <div
          className="rounded-2xl border border-slate-200 bg-white p-6 text-slate-600 shadow-sm"
          role="status"
          aria-live="polite"
        >
          Loading interviews...
        </div>
      )}

      {!loading && hasError && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700 shadow-sm"
        >
          {error}
        </div>
      )}

      {!loading && !hasError && !hasInterviews && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <p className="font-semibold text-slate-800">
            {selectedFilter === 'upcoming'
              ? 'No upcoming interviews'
              : 'No completed interviews'}
          </p>
          <p className="mt-2 text-sm text-slate-600">
            {selectedFilter === 'upcoming'
              ? 'Scheduled interviews will appear here.'
              : 'Completed interviews and their feedback will appear here.'}
          </p>
        </div>
      )}

      {!loading && !hasError && hasInterviews && (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            {visibleInterviews.map((interview) => {
              const interviewer = interview.interviewer || {}
              const isCompleted = interview.status === 'completed'
              const preparationCategory = interviewTypes.includes(interview.interviewType)
                ? interview.interviewType
                : null

              return (
                <article
                  key={interview.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">
                        {interviewer.name || 'Interviewer unavailable'}
                      </h2>
                      <p className="mt-1 text-sm text-slate-600">
                        {Array.isArray(interviewer.expertise) && interviewer.expertise.length
                          ? interviewer.expertise.join(', ')
                          : 'Expertise not specified'}
                      </p>
                    </div>

                    <span
                      className={`rounded-full border px-3 py-1 text-xs font-bold ${statusStyles(interview.status)}`}
                    >
                      {statusLabel(interview.status)}
                    </span>
                  </div>

                  <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="font-semibold text-slate-500">Interview Type</dt>
                      <dd className="mt-1 text-slate-800">
                        {interview.interviewType || 'Not specified'}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-slate-500">Scheduled</dt>
                      <dd className="mt-1 text-slate-800">
                        {formatDateTime(interview.scheduledAt)}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-slate-500">Duration</dt>
                      <dd className="mt-1 text-slate-800">
                        {interview.durationMinutes
                          ? `${interview.durationMinutes} minutes`
                          : 'Not specified'}
                      </dd>
                    </div>
                    {interview.endsAt && (
                      <div>
                        <dt className="font-semibold text-slate-500">Ends</dt>
                        <dd className="mt-1 text-slate-800">
                          {formatDateTime(interview.endsAt)}
                        </dd>
                      </div>
                    )}
                  </dl>

                  {isCompleted && (
                    <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
                      <h3 className="text-sm font-bold text-slate-800">
                        Interview Results
                      </h3>
                      <dl className="mt-3 space-y-2 text-sm">
                        <div>
                          <dt className="font-semibold text-slate-500">Feedback</dt>
                          <dd className="mt-1 whitespace-pre-wrap text-slate-700">
                            {interview.feedback?.trim() || 'Not available'}
                          </dd>
                        </div>
                        <div>
                          <dt className="font-semibold text-slate-500">Score</dt>
                          <dd className="mt-1 text-slate-700">
                            {typeof interview.score === 'number'
                              ? `${interview.score}/100`
                              : 'Not available'}
                          </dd>
                        </div>
                        <div>
                          <dt className="font-semibold text-slate-500">Result</dt>
                          <dd className="mt-1 text-slate-700">
                            {formatResult(interview.result)}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  )}

                  {selectedFilter === 'upcoming' && preparationCategory && (
                    <div className="mt-5 border-t border-slate-200 pt-4">
                      <Link
                        to={`/practice-resource?category=${encodeURIComponent(preparationCategory)}`}
                        className="inline-flex rounded-lg bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-700 transition hover:bg-blue-100 focus:outline-none focus:ring-2 focus:ring-blue-300"
                      >
                        Prepare for {preparationCategory}
                      </Link>
                    </div>
                  )}
                </article>
              )
            })}
          </div>

          {pagination.totalPages > 0 && (
            <nav
              className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-4 shadow-sm sm:flex-row"
              aria-label="Interview pagination"
            >
              <p className="text-sm text-slate-600" aria-live="polite">
                Page {pagination.page} of {pagination.totalPages}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  disabled={pagination.page <= 1}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 focus-visible:ring-offset-2"
                >
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPage((current) =>
                      Math.min(pagination.totalPages, current + 1),
                    )
                  }
                  disabled={pagination.page >= pagination.totalPages}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 focus-visible:ring-offset-2"
                >
                  Next
                </button>
              </div>
            </nav>
          )}
        </>
      )}
    </section>
  )
}
