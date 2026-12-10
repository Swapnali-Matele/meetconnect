import api from './api.js'

export async function signup(signupData) {
  const response = await api.post('/auth/signup', signupData)
  return response.data
}

export async function login(loginData) {
  const response = await api.post('/auth/login', loginData)
  return response.data
}

export async function getCurrentUser() {
  const response = await api.get('/users/profile')
  return response.data
}

export async function updateCurrentUser(profileData) {
  const response = await api.put('/users/profile', profileData)
  return response.data
}
