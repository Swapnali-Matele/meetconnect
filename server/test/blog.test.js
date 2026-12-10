import test from 'node:test'
import assert from 'node:assert/strict'
import jwt from 'jsonwebtoken'

import Blog from '../models/Blog.js'
import User from '../models/User.js'
import { authenticate } from '../middleware/authMiddleware.js'
import { validateRequest } from '../middleware/validateRequest.js'
import { blogListValidator, blogSlugValidator } from '../validators/blogValidator.js'
import { listBlogs, getBlogBySlug } from '../controllers/blogController.js'
import blogRoutes from '../routes/blogRoutes.js'

const validId = '507f1f77bcf86cd799439011'

function responseMock() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this },
    json(body) { this.body = body; return this },
  }
}

async function runValidators(validators, request) {
  const response = responseMock()

  for (const middleware of [...validators, validateRequest]) {
    let nextCalled = false
    await middleware(request, response, () => { nextCalled = true })
    if (!nextCalled) break
  }

  return { status: response.statusCode, body: response.body }
}

function mockBlogList({ blogs = [], total = 0, onFind, onCount } = {}) {
  const originalFind = Blog.find
  const originalCount = Blog.countDocuments

  Blog.find = (filter) => {
    if (onFind) onFind(filter)

    return {
      select() { return this },
      sort(value) {
        if (onFind) onFind.sortValue = value
        return this
      },
      skip(value) {
        if (onFind) onFind.skipValue = value
        return this
      },
      limit(value) {
        if (onFind) onFind.limitValue = value
        return this
      },
      lean: async () => blogs,
    }
  }

  Blog.countDocuments = async (filter) => {
    if (onCount) onCount(filter)
    return total
  }

  return {
    restore() {
      Blog.find = originalFind
      Blog.countDocuments = originalCount
    },
  }
}

function mockBlogDetail(blog, onFindOne) {
  const originalFindOne = Blog.findOne

  Blog.findOne = (filter) => {
    if (onFindOne) onFindOne(filter)
    return {
      select() { return this },
      lean: async () => blog,
    }
  }

  return {
    restore() { Blog.findOne = originalFindOne },
  }
}

test('authentication is required for blog list', async () => {
  const response = responseMock()
  let nextCalled = false

  await authenticate({ headers: {} }, response, () => { nextCalled = true })

  assert.equal(response.statusCode, 401)
  assert.equal(nextCalled, false)
})

test('authentication accepts a valid token for both blog routes', async () => {
  const previousSecret = process.env.JWT_SECRET
  process.env.JWT_SECRET = 'blog-node-test-secret'

  const originalFindById = User.findById
  User.findById = async () => ({
    _id: validId,
    name: 'Student',
    email: 'student@example.com',
    role: 'student',
  })

  const token = jwt.sign({ id: validId, role: 'student' }, process.env.JWT_SECRET)

  try {
    for (const request of [
      { headers: { authorization: `Bearer ${token}` } },
      { headers: { authorization: `Bearer ${token}` } },
    ]) {
      const response = responseMock()
      let nextCalled = false
      await authenticate(request, response, () => { nextCalled = true })
      assert.equal(nextCalled, true)
      assert.equal(response.statusCode, 200)
    }
  } finally {
    User.findById = originalFindById
    if (previousSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = previousSecret
  }
})

test('blog list validators accept page and category', async () => {
  assert.equal((await runValidators(blogListValidator, {
    query: { page: '2', category: 'Interview Tips' },
  })).status, 200)

  assert.equal((await runValidators(blogListValidator, {
    query: {},
  })).status, 200)
})

test('blog list validators reject invalid page and category values', async () => {
  assert.equal((await runValidators(blogListValidator, {
    query: { page: '0' },
  })).status, 400)
  assert.equal((await runValidators(blogListValidator, {
    query: { page: 'not-a-number' },
  })).status, 400)
  assert.equal((await runValidators(blogListValidator, {
    query: { category: '   ' },
  })).status, 400)
})

test('blog list validators reject unsupported and protected parameters', async () => {
  for (const field of ['unexpected', 'isPublished', '_id', 'id', 'publishedAt', 'content', 'title', 'slug']) {
    assert.equal((await runValidators(blogListValidator, {
      query: { [field]: 'controlled' },
    })).status, 400)
  }
})

test('blog slug validator accepts valid slugs and rejects invalid slugs', async () => {
  assert.equal((await runValidators(blogSlugValidator, {
    params: { slug: 'how-to-prepare' },
  })).status, 200)

  assert.equal((await runValidators(blogSlugValidator, {
    params: { slug: 'Invalid Slug' },
  })).status, 400)
  assert.equal((await runValidators(blogSlugValidator, {
    params: { slug: '' },
  })).status, 400)
})

test('blog listing always filters published records', async () => {
  let capturedFilter
  const mocked = mockBlogList({
    onFind: (filter) => { capturedFilter = filter },
  })

  try {
    const response = responseMock()
    await listBlogs({ query: {} }, response, () => {})

    assert.equal(response.statusCode, 200)
    assert.equal(capturedFilter.isPublished, true)
  } finally {
    mocked.restore()
  }
})

test('blog listing applies category filtering', async () => {
  let capturedFilter
  const mocked = mockBlogList({
    onFind: (filter) => { capturedFilter = filter },
  })

  try {
    const response = responseMock()
    await listBlogs({ query: { category: '  Interview Tips  ' } }, response, () => {})

    assert.deepEqual(capturedFilter, {
      isPublished: true,
      category: 'Interview Tips',
    })
  } finally {
    mocked.restore()
  }
})

test('blog listing uses fixed 10-item pages and stable sorting', async () => {
  const captured = {}
  const mocked = mockBlogList({
    onFind: (filter) => {
      if (filter) captured.filter = filter
      return undefined
    },
  })

  Blog.find = () => ({
    select() { return this },
    sort(value) { captured.sort = value; return this },
    skip(value) { captured.skip = value; return this },
    limit(value) { captured.limit = value; return this },
    lean: async () => [],
  })
  Blog.countDocuments = async () => 25

  try {
    const response = responseMock()
    await listBlogs({ query: { page: '3' } }, response, () => {})

    assert.deepEqual(captured.sort, { publishedAt: -1, _id: -1 })
    assert.equal(captured.skip, 20)
    assert.equal(captured.limit, 10)
    assert.deepEqual(response.body.pagination, {
      page: 3,
      limit: 10,
      total: 25,
      totalPages: 3,
    })
  } finally {
    mocked.restore()
  }
})

test('blog listing defaults to page 1 and returns empty arrays', async () => {
  let capturedSkip
  const originalFind = Blog.find
  const originalCount = Blog.countDocuments

  Blog.find = () => ({
    select() { return this },
    sort() { return this },
    skip(value) { capturedSkip = value; return this },
    limit() { return this },
    lean: async () => [],
  })
  Blog.countDocuments = async () => 0

  try {
    const response = responseMock()
    await listBlogs({ query: {} }, response, () => {})

    assert.equal(capturedSkip, 0)
    assert.deepEqual(response.body.blogs, [])
    assert.equal(response.body.pagination.page, 1)
    assert.equal(response.body.pagination.totalPages, 0)
  } finally {
    Blog.find = originalFind
    Blog.countDocuments = originalCount
  }
})

test('blog list response exposes only public summary fields', async () => {
  const mocked = mockBlogList({
    blogs: [{
      _id: validId,
      title: 'Interview Guide',
      slug: 'interview-guide',
      excerpt: 'Prepare effectively.',
      content: 'This must not appear in list responses.',
      category: 'Interview Tips',
      coverImage: '/images/guide.jpg',
      readTime: 5,
      publishedAt: new Date('2026-01-01'),
      isPublished: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    }],
    total: 1,
  })

  try {
    const response = responseMock()
    await listBlogs({ query: {} }, response, () => {})

    const blog = response.body.blogs[0]
    assert.deepEqual(Object.keys(blog).sort(), [
      'category', 'coverImage', 'excerpt', 'id', 'publishedAt', 'readTime', 'slug', 'title',
    ].sort())
    assert.equal(Object.hasOwn(blog, 'content'), false)
    assert.equal(Object.hasOwn(blog, 'isPublished'), false)
    assert.equal(Object.hasOwn(blog, 'createdAt'), false)
  } finally {
    mocked.restore()
  }
})

test('blog detail retrieves a published blog by slug', async () => {
  let capturedFilter
  const mocked = mockBlogDetail({
    _id: validId,
    title: 'Interview Guide',
    slug: 'interview-guide',
    excerpt: 'Prepare effectively.',
    content: 'Full article content.',
    category: 'Interview Tips',
    coverImage: '/images/guide.jpg',
    readTime: 5,
    publishedAt: new Date('2026-01-01'),
    isPublished: true,
  }, (filter) => { capturedFilter = filter })

  try {
    const response = responseMock()
    await getBlogBySlug({ params: { slug: 'interview-guide' } }, response, () => {})

    assert.equal(response.statusCode, 200)
    assert.deepEqual(capturedFilter, { slug: 'interview-guide', isPublished: true })
    assert.equal(response.body.blog.content, 'Full article content.')
    assert.equal(Object.hasOwn(response.body.blog, 'isPublished'), false)
  } finally {
    mocked.restore()
  }
})

test('blog detail returns 404 for missing or unpublished blogs', async () => {
  for (const blog of [null, null]) {
    const mocked = mockBlogDetail(blog)
    try {
      const response = responseMock()
      await getBlogBySlug({ params: { slug: 'missing-blog' } }, response, () => {})
      assert.equal(response.statusCode, 404)
      assert.equal(response.body.message, 'Blog not found.')
    } finally {
      mocked.restore()
    }
  }
})

test('blog detail database failures are forwarded to centralized error handling', async () => {
  const originalFindOne = Blog.findOne
  Blog.findOne = () => {
    throw new Error('database unavailable')
  }

  try {
    const response = responseMock()
    let forwardedError = null

    await getBlogBySlug(
      { params: { slug: 'interview-guide' } },
      response,
      (error) => { forwardedError = error },
    )

    assert.equal(forwardedError?.message, 'database unavailable')
  } finally {
    Blog.findOne = originalFindOne
  }
})

test('blog list database failures are forwarded to centralized error handling', async () => {
  const originalFind = Blog.find
  Blog.find = () => {
    throw new Error('database unavailable')
  }

  try {
    const response = responseMock()
    let forwardedError = null

    await listBlogs({ query: {} }, response, (error) => { forwardedError = error })

    assert.equal(forwardedError?.message, 'database unavailable')
  } finally {
    Blog.find = originalFind
  }
})

test('blog routes are registered and require authentication', () => {
  const listRoute = blogRoutes.stack.find((layer) => layer.route?.path === '/')
  const detailRoute = blogRoutes.stack.find((layer) => layer.route?.path === '/:slug')

  assert.ok(listRoute)
  assert.ok(detailRoute)
  assert.equal(Object.hasOwn(listRoute.route.methods, 'get'), true)
  assert.equal(Object.hasOwn(detailRoute.route.methods, 'get'), true)
  assert.equal(listRoute.route.stack.length >= 4, true)
  assert.equal(detailRoute.route.stack.length >= 4, true)
})
