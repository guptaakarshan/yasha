import { apiFetch, readJson } from './client.js';

async function post(path, body, accessToken) {
  const headers = { 'Content-Type': 'application/json' };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  return readJson(await apiFetch(`/api/auth/${path}`, { method: 'POST', headers, body: JSON.stringify(body) }));
}
export const registerUser = (body) => post('register', body);
export const loginUser = (body) => post('login', body);
export async function refreshSession() {
  const response = await apiFetch('/api/auth/refresh', { method: 'POST' });
  if (response.status === 204 || response.status === 401 || response.status === 403) return null;
  return readJson(response);
}
export const logoutUser = () => post('logout', {});
export const logoutAllDevices = (token) => post('logout-all', {}, token);
export const requestPasswordReset = (email) => post('forgot-password', { email });
export const resetPasswordWithToken = (token, password) => post('reset-password', { token, password });
export const changeUserPassword = (currentPassword, newPassword, token) => post('change-password', { currentPassword, newPassword }, token);
export const verifyEmailWithToken = (token) => post('verify-email', { token });
export const sendVerificationEmail = (email, token) => post('send-verification-email', email ? { email } : {}, token);
export const googleSignIn = (credential) => post('google', { credential });
export const linkGoogleAccount = (credential, token) => post('google/link', { credential }, token);
export const setUserPassword = (password, token, googleCredential) => post('set-password', { password, ...(googleCredential ? { googleCredential } : {}) }, token);
