let session = { getToken: () => null, refresh: async () => null };
let refreshPromise = null;
export function configureSession(value) { session = value; }
export class ApiError extends Error {
  constructor(message, status = 0, data = {}) {
    super(message); this.name = 'ApiError'; this.status = status;
    this.error = data.error; this.existingEmail = data.existingEmail;
    this.messages = Array.isArray(data.messages) ? data.messages.filter(value=>typeof value==='string').slice(0,20) : undefined;
  }
}
// Read the subject only to prevent cross-account retries. The API verifies the token.
function subject(token) {
  try { return JSON.parse(atob(token.split('.')[1].replaceAll('-', '+').replaceAll('_', '/'))).sub; }
  catch { return undefined; }
}
export async function apiFetch(url, options = {}) {
  const base = (import.meta.env?.VITE_API_BASE_URL || '/api').replace(/\/$/, '');
  // Only API-relative paths may receive session credentials.
  if (!/^\/api(?:\/|$)/.test(url)) throw new ApiError('Only application API paths are supported');
  const path = url.slice(4);
  url = base + path;
  const headers = new Headers(options.headers);
  const requestScope = session.getScope?.();
  const token = session.getToken();
  if (token && !headers.has('Authorization')) headers.set('Authorization', `Bearer ${token}`);
  const originalToken = headers.get('Authorization')?.replace(/^Bearer /, '');
  const sameSession = () => !options.signal?.aborted && requestScope === session.getScope?.();
  async function send() {
    try { return await fetch(url, { ...options, headers, credentials: 'include' }); }
    catch (error) { if (error.name === 'AbortError') throw error; throw new ApiError('Unable to reach the server. Please retry.'); }
  }
  let response = await send();
  const publicAuth = /^\/auth\/(login|register|refresh|logout|google|forgot-password|reset-password|verify-email)$/.test(path);
  if (response.status === 401 && !publicAuth && sameSession()) {
    // A delayed 401 may arrive after another request already refreshed.
    let refreshed = session.getToken();
    if (!refreshed || refreshed === token) {
      refreshPromise ||= Promise.resolve().then(() => session.refresh()).finally(() => { refreshPromise = null; });
      refreshed = await refreshPromise;
    }
    if (refreshed && sameSession() && subject(originalToken) === subject(refreshed)) { headers.set('Authorization', `Bearer ${refreshed}`); response = await send(); }
  }
  return response;
}
export async function readJson(response) {
  if ([502, 503, 504].includes(response.status) && !response.headers.get('content-type')?.includes('json')) {
    throw new ApiError('The API is temporarily unavailable. Check that the backend is running and try again.', response.status);
  }
  if (response.status === 204 && response.ok) return {};
  let data;
  try { data = await response.json(); } catch (error) { if(error.name === 'AbortError') throw error; throw new ApiError('The server returned an invalid response', response.status); }
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new ApiError('The server returned an invalid response', response.status);
  if (!response.ok || data.success === false) throw new ApiError(data.message || data.messages?.join(', ') || 'Request failed', response.status, data);
  return data;
}
