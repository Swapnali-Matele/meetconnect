import api from './api.js'

export async function listActiveInterviewers() {
  const response = await api.get('/interviewers')
  return response.data
}

export async function scheduleInterview(interviewData) {
  const response = await api.post('/interviews', interviewData)
  return response.data
}

export async function listMyInterviews(params = {}) {
  const response = await api.get('/interviews', { params })
  return response.data
}

export async function listPracticeQuestions(params = {}) {
  const response = await api.get('/practice-questions', { params })
  return response.data
}
