import Blog from '../models/Blog.js'

const PAGE_SIZE = 10

function publicBlogSummary(blog) {
  return {
    id: blog._id,
    title: blog.title,
    slug: blog.slug,
    excerpt: blog.excerpt,
    category: blog.category,
    coverImage: blog.coverImage,
    readTime: blog.readTime,
    publishedAt: blog.publishedAt,
  }
}

function publicBlogDetails(blog) {
  return {
    id: blog._id,
    title: blog.title,
    slug: blog.slug,
    excerpt: blog.excerpt,
    content: blog.content,
    category: blog.category,
    coverImage: blog.coverImage,
    readTime: blog.readTime,
    publishedAt: blog.publishedAt,
  }
}

export async function listBlogs(request, response, next) {
  try {
    const page = request.query.page ? Number(request.query.page) : 1
    const filter = { isPublished: true }

    if (request.query.category) {
      filter.category = request.query.category.trim()
    }

    const skip = (page - 1) * PAGE_SIZE

    const [blogs, total] = await Promise.all([
      Blog.find(filter)
        .select('title slug excerpt category coverImage readTime publishedAt')
        .sort({ publishedAt: -1, _id: -1 })
        .skip(skip)
        .limit(PAGE_SIZE)
        .lean(),
      Blog.countDocuments(filter),
    ])

    return response.status(200).json({
      message: 'Blogs retrieved successfully.',
      blogs: blogs.map(publicBlogSummary),
      pagination: {
        page,
        limit: PAGE_SIZE,
        total,
        totalPages: Math.ceil(total / PAGE_SIZE),
      },
    })
  } catch (error) {
    return next(error)
  }
}

export async function getBlogBySlug(request, response, next) {
  try {
    const blog = await Blog.findOne({
      slug: request.params.slug,
      isPublished: true,
    })
      .select('title slug excerpt content category coverImage readTime publishedAt')
      .lean()

    if (!blog) {
      return response.status(404).json({ message: 'Blog not found.' })
    }

    return response.status(200).json({
      message: 'Blog retrieved successfully.',
      blog: publicBlogDetails(blog),
    })
  } catch (error) {
    return next(error)
  }
}
