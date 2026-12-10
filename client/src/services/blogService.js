import api from './api.js'

export async function listBlogs(params = {}) {
  const response = await api.get('/blogs', { params })
  return response.data
}
