// TrekBest Client API Service Layer
// Communicates with Node.js Express backend (proxied via Vite or port 4000)

const API_BASE = '/api';
const TOKEN_KEY = 'trekbest_admin_token';

// Admin session token (issued by POST /api/auth/login, valid 7 days)
export const auth = {
  getToken: () => localStorage.getItem(TOKEN_KEY),
  setToken: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

// Fired when the server rejects the saved token, so the app can show the login screen.
export const AUTH_EXPIRED_EVENT = 'trekbest:auth-expired';

// fetch() that attaches the admin token to every API call.
function fetch(url, options = {}) {
  const token = auth.getToken();
  const headers = { ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  return window.fetch(url, { ...options, headers });
}

async function handleResponse(response) {
  if (response.status === 401) {
    auth.clear();
    window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
  }
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || errorData.message || `Request failed with status ${response.status}`);
  }
  return response.json();
}

export const api = {
  // Auth
  login: async (password) => {
    const res = await window.fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Login failed (${res.status})`);
    auth.setToken(data.token);
    return data;
  },

  checkSession: async () => {
    return handleResponse(await fetch(`${API_BASE}/auth/me`));
  },

  // Packages
  getPackages: async (filters = {}) => {
    const query = new URLSearchParams();
    if (filters.category && filters.category !== 'ALL') query.append('category', filters.category);
    if (filters.search) query.append('search', filters.search);
    if (filters.maxPrice) query.append('maxPrice', filters.maxPrice);

    const qs = query.toString() ? `?${query.toString()}` : '';
    return handleResponse(await fetch(`${API_BASE}/packages${qs}`));
  },

  getPackageById: async (id) => {
    return handleResponse(await fetch(`${API_BASE}/packages/${id}`));
  },

  createPackage: async (data) => {
    return handleResponse(await fetch(`${API_BASE}/packages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    }));
  },

  updatePackage: async (id, data) => {
    return handleResponse(await fetch(`${API_BASE}/packages/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    }));
  },

  deletePackage: async (id) => {
    return handleResponse(await fetch(`${API_BASE}/packages/${id}`, {
      method: 'DELETE'
    }));
  },

  // Bookings
  getBookings: async () => {
    return handleResponse(await fetch(`${API_BASE}/bookings`));
  },

  createBooking: async (data) => {
    return handleResponse(await fetch(`${API_BASE}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    }));
  },

  updateBookingStatus: async (id, status) => {
    return handleResponse(await fetch(`${API_BASE}/bookings/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status })
    }));
  },

  deleteBooking: async (id) => {
    return handleResponse(await fetch(`${API_BASE}/bookings/${id}`, {
      method: 'DELETE'
    }));
  },

  // Invoices
  getInvoices: async () => {
    return handleResponse(await fetch(`${API_BASE}/invoices`));
  },

  getInvoiceById: async (id) => {
    return handleResponse(await fetch(`${API_BASE}/invoices/${id}`));
  },

  createInvoice: async (data) => {
    return handleResponse(await fetch(`${API_BASE}/invoices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    }));
  },

  updateInvoice: async (id, data) => {
    return handleResponse(await fetch(`${API_BASE}/invoices/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    }));
  },

  deleteInvoice: async (id) => {
    return handleResponse(await fetch(`${API_BASE}/invoices/${id}`, {
      method: 'DELETE'
    }));
  },

  sendInvoiceEmail: async (id) => {
    return handleResponse(await fetch(`${API_BASE}/invoices/${id}/email`, {
      method: 'POST'
    }));
  },

  // Stats
  getStats: async () => {
    return handleResponse(await fetch(`${API_BASE}/stats`));
  },

  // Contact
  getMessages: async () => {
    return handleResponse(await fetch(`${API_BASE}/contact`));
  },

  sendMessage: async (data) => {
    return handleResponse(await fetch(`${API_BASE}/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    }));
  },

  // Reviews
  getReviews: async () => {
    return handleResponse(await fetch(`${API_BASE}/reviews`));
  },

  createReview: async (data) => {
    return handleResponse(await fetch(`${API_BASE}/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    }));
  }
};
