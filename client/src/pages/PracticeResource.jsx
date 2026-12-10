import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { listPracticeQuestions } from '../services/interviewService.js'
import { listBlogs } from '../services/blogService.js'

const categories = ['Frontend', 'Backend', 'Full Stack', 'Behavioural']

function getApiError(error) {
  const data = error?.response?.data

  if (data?.errors?.length) {
    return data.errors.map((item) => item.message).join(' ')
  }

  if (error?.response?.status === 401) {
    return 'Your session has expired or is invalid. Please log in again.'
  }

  if (!error?.response) {
    return 'Unable to reach the server. Check your connection and try again.'
  }

  if (error.response.status >= 500) {
    return 'The server is currently unavailable. Please try again later.'
  }

  return data?.message || 'Unable to load practice questions.'
}

export default function PracticeResource() {
  const [searchParams, setSearchParams] = useSearchParams()
  const categoryParam = searchParams.get('category')
  const selectedCategory = categories.includes(categoryParam) ? categoryParam : 'Frontend'

  const [page, setPage] = useState(1)
  const [questions, setQuestions] = useState([])
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [blogs, setBlogs] = useState([])
  const [blogsLoading, setBlogsLoading] = useState(true)
  const [blogsError, setBlogsError] = useState('')

  useEffect(() => {
    let active = true

    async function loadQuestions() {
      setLoading(true)
      setError('')

      try {
        const data = await listPracticeQuestions({
          category: selectedCategory,
          page,
        })

        if (!active) return

        setQuestions(Array.isArray(data?.questions) ? data.questions : [])
        setPagination(
          data?.pagination || { page, limit: 10, total: 0, totalPages: 0 },
        )

        if (data?.pagination?.totalPages > 0 && page > data.pagination.totalPages) {
          setPage(data.pagination.totalPages)
        }
      } catch (requestError) {
        if (active) {
          setError(getApiError(requestError))
          setQuestions([])
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    loadQuestions()

    return () => {
      active = false
    }
  }, [selectedCategory, page])

  useEffect(() => {
    let active = true

    async function loadBlogs() {
      setBlogsLoading(true)
      setBlogsError('')

      try {
        const data = await listBlogs({ page: 1 })

        if (!active) return

        setBlogs(Array.isArray(data?.blogs) ? data.blogs : [])
      } catch (requestError) {
        if (!active) return

        const data = requestError?.response?.data
        setBlogsError(
          data?.message ||
          (requestError?.response?.status >= 500
            ? 'The blog service is currently unavailable.'
            : 'Unable to load preparation blogs.'),
        )
        setBlogs([])
      } finally {
        if (active) setBlogsLoading(false)
      }
    }

    loadBlogs()

    return () => {
      active = false
    }
  }, [])

  function handleCategoryChange(category) {
    setSearchParams({ category })
    setPage(1)
  }

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Practice Resource</h1>
        <p className="mt-2 text-slate-600">
          Prepare with interview questions for your selected category.
        </p>
      </div>

      <label className="block max-w-sm">
        <span className="mb-2 block text-sm font-semibold text-slate-700">
          Interview type
        </span>
        <select
          value={selectedCategory}
          onChange={(event) => handleCategoryChange(event.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
        >
          {categories.map((category) => (
            <option key={category} value={category}>{category}</option>
          ))}
        </select>
      </label>

      {loading && (
        <div
          className="rounded-2xl border border-slate-200 bg-white p-6 text-slate-600 shadow-sm"
          role="status"
          aria-live="polite"
        >
          Loading practice questions...
        </div>
      )}

      {!loading && error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700 shadow-sm"
        >
          {error}
        </div>
      )}

      {!loading && !error && questions.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <p className="font-semibold text-slate-800">
            No practice questions found
          </p>
          <p className="mt-2 text-sm text-slate-600">
            There are no active {selectedCategory} questions available yet.
          </p>
        </div>
      )}

      {!loading && !error && questions.length > 0 && (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            {questions.map((item) => (
              <article
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
                    {item.category}
                  </span>
                  {item.difficulty && (
                    <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-600">
                      {item.difficulty}
                    </span>
                  )}
                </div>
                <p className="mt-4 font-semibold text-slate-900">{item.question}</p>
                {Array.isArray(item.tags) && item.tags.length > 0 && (
                  <p className="mt-3 text-sm text-slate-600">
                    Tags: {item.tags.join(', ')}
                  </p>
                )}
              </article>
            ))}
          </div>

          {pagination.totalPages > 0 && (
            <nav
              className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-4 shadow-sm sm:flex-row"
              aria-label="Practice question pagination"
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
                  onClick={() => setPage((current) => Math.min(pagination.totalPages, current + 1))}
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

      <div>
        <h2 className="mt-10 text-2xl font-bold text-slate-900">Latest Blogs</h2>
        <p className="mt-2 text-slate-600">
          Read our latest blogs to gain more insights and tips.
        </p>
      </div>

      {blogsLoading && (
        <div
          className="rounded-2xl border border-slate-200 bg-white p-6 text-slate-600 shadow-sm"
          role="status"
          aria-live="polite"
        >
          Loading blogs...
        </div>
      )}

      {!blogsLoading && blogsError && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700 shadow-sm"
        >
          {blogsError}
        </div>
      )}

      {!blogsLoading && !blogsError && blogs.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <p className="font-semibold text-slate-800">
            No blogs found
          </p>
          <p className="mt-2 text-sm text-slate-600">
            There are no blogs available yet.
          </p>
        </div>
      )}

      {!blogsLoading && !blogsError && blogs.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          {blogs.map((blog) => (
            <article
              key={blog.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
            >
              <h3 className="text-lg font-semibold text-slate-900">
                {blog.title}
              </h3>
              <p className="mt-2 text-sm text-slate-600">
                {blog.excerpt}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <span className="rounded-full border border-green-200 bg-green-50 px-3 py-1 text-xs font-bold text-green-700">
                  {blog.category}
                </span>
                <span className="text-xs text-slate-500">
                  {new Date(blog.publishedAt).toLocaleDateString()}
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
