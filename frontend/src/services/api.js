const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(/\/+$/, '');
const TOKEN_STORAGE_KEY = 'risklens_admin_token_v1';

export function getApiBaseUrl() {
  return API_BASE_URL;
}

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_STORAGE_KEY, token);
    else localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export class ApiError extends Error {
  constructor(message, { status = null, isNetwork = false } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.isNetwork = isNetwork;
  }
}

async function request(path, options = {}) {
  const url = `${API_BASE_URL}${path}`;
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? 45000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const headers = { ...(options.headers || {}) };
  if (options.auth) {
    const token = getStoredToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  try {
    const response = await fetch(url, {
      ...options,
      headers,
      signal: controller.signal,
    });
    const contentType = response.headers.get('content-type') || '';
    const payload = contentType.includes('application/json')
      ? await response.json().catch(() => null)
      : await response.text().catch(() => '');

    if (!response.ok) {
      const msg =
        (payload && (payload.detail || payload.message)) ||
        `HTTP ${response.status} ${response.statusText}`;
      throw new ApiError(msg, { status: response.status });
    }
    return payload;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err?.name === 'AbortError') {
      throw new ApiError('Request timed out while waiting for the RiskLens backend.', { isNetwork: true });
    }
    throw new ApiError(
      `Cannot connect to RiskLens backend at ${API_BASE_URL}. Start the FastAPI server and verify CORS settings.`,
      { isNetwork: true }
    );
  } finally {
    clearTimeout(timer);
  }
}

export const api = {
  health: () => request('/health', { timeoutMs: 5000 }),
  getPublicConfig: () => request('/api/config/public', { timeoutMs: 5000 }),
  analyzeUrl: (url) =>
    request('/api/analyze/url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    }),
  analyzeImage: (file) => {
    const fd = new FormData();
    fd.append('file', file);
    return request('/api/analyze/image', { method: 'POST', body: fd, timeoutMs: 60000 });
  },
  analyzeVideo: (file) => {
    const fd = new FormData();
    fd.append('file', file);
    return request('/api/analyze/video', { method: 'POST', body: fd, timeoutMs: 120000 });
  },
  getReport: (id) => request(`/api/reports/${encodeURIComponent(id)}`),
  getHistory: ({ modality = 'all', assessment = 'all', search = '' } = {}) => {
    const params = new URLSearchParams();
    if (modality && modality !== 'all') params.set('modality', modality);
    if (assessment && assessment !== 'all') params.set('assessment', assessment);
    if (search.trim()) params.set('search', search.trim());
    const qs = params.toString();
    return request(`/api/history${qs ? `?${qs}` : ''}`);
  },
  deleteHistory: (id) => request(`/api/history/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  getDashboard: () => request('/api/dashboard'),
  getRules: () => request('/api/rules'),
  getRuleVersions: () => request('/api/rules/versions'),
  loginAdmin: (username, password) =>
    request('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    }),
  registerUser: (full_name, email, password) =>
    request('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ full_name, email, password }),
    }),
  loginUser: (email, password) =>
    request('/api/auth/user-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    }),
  getCurrentAdmin: () => request('/api/auth/me', { auth: true }),
  getAdminSettings: () => request('/api/admin/settings', { auth: true }),
  updateAdminSettings: (payload) =>
    request('/api/admin/settings', {
      method: 'PUT',
      auth: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  updateRule: (ruleId, payload) =>
    request(`/api/admin/rules/${encodeURIComponent(ruleId)}`, {
      method: 'PUT',
      auth: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  submitFeedback: (payload) =>
    request('/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
};
