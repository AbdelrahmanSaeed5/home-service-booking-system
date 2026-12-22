const API_BASE = '/api';

const api = {
  getToken() {
    return localStorage.getItem('homecare_token');
  },
  setToken(token) {
    if (token) localStorage.setItem('homecare_token', token);
    else localStorage.removeItem('homecare_token');
  },
  async request(path, options = {}) {
    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    const token = this.getToken();
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  },

  // Auth
  login: (payload) => api.request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  register: (payload) => api.request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  me: () => api.request('/auth/me'),

  // Services
  getCategories: () => api.request('/services/categories'),
  getServices: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)
    ).toString();
    return api.request(`/services${qs ? `?${qs}` : ''}`);
  },
  getServiceById: (id) => api.request(`/services/${id}`),
  createService: (payload) => api.request('/services', { method: 'POST', body: JSON.stringify(payload) }),
  updateService: (id, payload) => api.request(`/services/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteService: (id) => api.request(`/services/${id}`, { method: 'DELETE' }),

  // Bookings
  getBookings: (status = 'all') => api.request(`/bookings?status=${encodeURIComponent(status)}`),
  createBooking: (payload) => api.request('/bookings', { method: 'POST', body: JSON.stringify(payload) }),
  updateBookingStatus: (id, status) =>
    api.request(`/bookings/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  payBooking: (id) => api.request(`/bookings/${id}/pay`, { method: 'PATCH' }),

  // Reviews
  createReview: (payload) => api.request('/reviews', { method: 'POST', body: JSON.stringify(payload) }),

  // Admin
  getAdminStats: () => api.request('/admin/stats'),
  getAdminUsers: () => api.request('/admin/users'),
  toggleAdminUser: (id) => api.request(`/admin/users/${id}/toggle`, { method: 'PATCH' })
};
