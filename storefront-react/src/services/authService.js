/**
 * Frontend Authentication Service
 * Communicates with backend authentication endpoints using HttpOnly cookies
 */

const API_BASE = '/api/auth';

/**
 * Safe JSON parser helper to prevent "Unexpected end of JSON input" on proxy/server errors
 */
async function parseJson(res) {
  const text = await res.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    throw new Error(
      `Server connection error (${res.status} ${res.statusText || 'Error'}). Please make sure the backend server is running.`
    );
  }
}

/**
 * Register a new customer
 */
export async function registerUser({ name, email, password }) {
  const res = await fetch(`${API_BASE}/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include', // Send and receive HttpOnly cookies
    body: JSON.stringify({ name, email, password }),
  });

  const data = await parseJson(res);
  if (!res.ok) {
    throw new Error(data.message || (data.messages && data.messages.join(', ')) || 'Registration failed');
  }
  return data;
}

/**
 * Sign in user
 */
export async function loginUser({ email, password }) {
  const res = await fetch(`${API_BASE}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ email, password }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || (data.messages && data.messages.join(', ')) || 'Invalid credentials');
  }
  return data;
}

/**
 * Silent Refresh: Exchange HttpOnly cookie for new in-memory access token
 */
export async function refreshSession() {
  const res = await fetch(`${API_BASE}/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
  });

  if (!res.ok) {
    return null;
  }
  return await res.json();
}

/**
 * Sign out from current device
 */
export async function logoutUser() {
  try {
    await fetch(`${API_BASE}/logout`, {
      method: 'POST',
      credentials: 'include',
    });
  } catch (e) {
    console.warn('Logout network error:', e);
  }
}

/**
 * Sign out from all devices
 */
export async function logoutAllDevices(accessToken) {
  const res = await fetch(`${API_BASE}/logout-all`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    credentials: 'include',
  });

  return await res.json();
}

/**
 * Request password reset link/instructions
 */
export async function requestPasswordReset(email) {
  const res = await fetch(`${API_BASE}/forgot-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });

  const data = await res.json();
  return data;
}

/**
 * Reset password using token
 */
export async function resetPasswordWithToken(token, password) {
  const res = await fetch(`${API_BASE}/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ token, password }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || 'Password reset failed');
  }
  return data;
}

/**
 * Change password for authenticated session
 */
export async function changeUserPassword(currentPassword, newPassword, accessToken) {
  const res = await fetch(`${API_BASE}/change-password`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    credentials: 'include',
    body: JSON.stringify({ currentPassword, newPassword }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || 'Password change failed');
  }
  return data;
}

/**
 * Verify email address using token
 */
export async function verifyEmailWithToken(token) {
  const res = await fetch(`${API_BASE}/verify-email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ token }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || 'Email verification failed');
  }
  return data;
}

/**
 * Request new verification email
 */
export async function sendVerificationEmail(email = null, accessToken = null) {
  const headers = { 'Content-Type': 'application/json' };
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const res = await fetch(`${API_BASE}/send-verification-email`, {
    method: 'POST',
    headers,
    credentials: 'include',
    body: JSON.stringify({ email }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || 'Failed to send verification email');
  }
  return data;
}


/**
 * Sign in / Register via Google OAuth (sends Google credential to backend for server-side verification)
 */
export async function googleSignIn(credential) {
  const res = await fetch(`${API_BASE}/google`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ credential }),
  });

  const data = await parseJson(res);
  if (!res.ok) {
    const err = new Error(data.message || 'Google sign-in failed');
    err.error = data.error;
    err.existingEmail = data.existingEmail;
    throw err;
  }
  return data;
}

/**
 * Link Google account to an existing authenticated Yasha account
 */
export async function linkGoogleAccount(credential, accessToken) {
  const res = await fetch(`${API_BASE}/google/link`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    credentials: 'include',
    body: JSON.stringify({ credential }),
  });

  const data = await parseJson(res);
  if (!res.ok) {
    const err = new Error(data.message || 'Failed to link Google account');
    err.error = data.error;
    throw err;
  }
  return data;
}

/**
 * Set password for an account that does not have one (e.g. Google-only)
 */
export async function setUserPassword(password, accessToken, googleCredential = null) {
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${accessToken}`,
  };

  const body = { password };
  if (googleCredential) {
    body.googleCredential = googleCredential;
  }

  const res = await fetch(`${API_BASE}/set-password`, {
    method: 'POST',
    headers,
    credentials: 'include',
    body: JSON.stringify(body),
  });

  const data = await parseJson(res);
  if (!res.ok) {
    const err = new Error(data.message || (data.messages && data.messages.join(', ')) || 'Failed to set password');
    err.error = data.error;
    throw err;
  }
  return data;
}
