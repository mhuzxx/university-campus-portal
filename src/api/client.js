let csrfToken = '';

export class ApiError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.name = 'ApiError';
    this.status = statusCode;
  }
}

async function request(path, { method = 'GET', body, csrf = false } = {}) {
  const headers = { Accept: 'application/json' };
  const options = { method, headers, credentials: 'include' };
  if (body !== undefined) {
    if (body instanceof FormData) options.body = body;
    else { headers['Content-Type'] = 'application/json'; options.body = JSON.stringify(body); }
  }
  if (csrf) {
    if (!csrfToken) csrfToken = await fetchCsrfToken();
    headers['X-CSRFToken'] = csrfToken;
  }
  const response = await fetch(path, options);
  let payload = {};
  try { payload = await response.json(); } catch { /* Non-JSON error response. */ }
  if (!response.ok) {
    const fieldMessage = Object.values(payload || {}).flatMap(value => Array.isArray(value) ? value : [value]).find(value => typeof value === 'string');
    const message = payload.detail || payload.non_field_errors?.[0] || fieldMessage || `Request failed (${response.status}).`;
    throw new ApiError(message, response.status);
  }
  return payload;
}

async function fetchCsrfToken() {
  const response = await fetch('/api/auth/csrf/', { credentials: 'include', headers: { Accept: 'application/json' } });
  const payload = await response.json();
  if (!response.ok || !payload.csrfToken) throw new ApiError('Could not start a secure sign-in session.', response.status);
  csrfToken = payload.csrfToken;
  return csrfToken;
}

export const api = {
  async getSession() { return request('/api/auth/session/'); },
  async login(username, password) {
    await fetchCsrfToken();
    const result = await request('/api/auth/session/', { method: 'POST', body: { username, password }, csrf: true });
    csrfToken = '';
    return result;
  },
  async logout() { csrfToken = ''; await fetchCsrfToken(); return request('/api/auth/session/', { method: 'DELETE', csrf: true }); },
  async get(path) { return request(path); },
  async post(path, body) { return request(path, { method: 'POST', body, csrf: true }); },
  async upload(path, body) { return request(path, { method: 'POST', body, csrf: true }); },
  async patch(path, body) { return request(path, { method: 'PATCH', body, csrf: true }); },
  async delete(path) { return request(path, { method: 'DELETE', csrf: true }); },
};
