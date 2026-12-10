import mongoose from 'mongoose'

const blogSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, trim: true },
    excerpt: { type: String, trim: true },
    content: { type: String, required: true },
    category: { type: String, required: true, trim: true },
    coverImage: { type: String, trim: true },
    readTime: { type: Number, min: 1 },
    publishedAt: { type: Date },
    isPublished: { type: Boolean, default: false },
  },
  { timestamps: true },
)

blogSchema.index({ isPublished: 1, publishedAt: -1 })
blogSchema.index({ category: 1 })

export const Blog =
  mongoose.models.Blog || mongoose.model('Blog', blogSchema, 'blogs')
export default Blog
