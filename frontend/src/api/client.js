import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '',
  timeout: 15000,
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('hb_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

export const authApi = {
  login: (payload) => api.post('/api/auth/login', payload).then((r) => r.data),
  register: (payload) => api.post('/api/auth/register', payload).then((r) => r.data),
  me: () => api.get('/api/auth/me').then((r) => r.data),
}

export const restaurantApi = {
  getProfile: () => api.get('/api/restaurants/profile').then((r) => r.data),
  updateProfile: (payload) => api.patch('/api/restaurants/profile', payload).then((r) => r.data),
  getPrompts: () => api.get('/api/restaurants/prompts').then((r) => r.data),
  triggerPromptNow: () => api.post('/api/restaurants/prompts/trigger-now').then((r) => r.data),
  updatePromptStatus: (id, status) =>
    api.patch(`/api/restaurants/prompts/${id}`, { status }).then((r) => r.data),
}

export const listingsApi = {
  list: (params) => api.get('/api/listings', { params }).then((r) => r.data),
  create: (payload) => api.post('/api/listings', payload).then((r) => r.data),
  cancel: (id) => api.delete(`/api/listings/${id}`).then((r) => r.data),
}

export const claimsApi = {
  claim: (payload) => api.post('/api/claims', payload).then((r) => r.data),
  myClaims: () => api.get('/api/claims/my').then((r) => r.data),
  verifyHandoff: (claimId, pickup_pin) =>
    api.post(`/api/claims/${claimId}/verify-handoff`, { pickup_pin }).then((r) => r.data),
  cancelClaim: (claimId) => api.post(`/api/claims/${claimId}/cancel`).then((r) => r.data),
}

export const analyticsApi = {
  overview: () => api.get('/api/analytics/overview').then((r) => r.data),
}

export default api
