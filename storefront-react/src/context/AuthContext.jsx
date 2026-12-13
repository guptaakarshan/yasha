import { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import {
  loginUser,
  registerUser,
  refreshSession,
  logoutUser,
  logoutAllDevices,
  changeUserPassword,
  requestPasswordReset,
  resetPasswordWithToken,
  verifyEmailWithToken,
  sendVerificationEmail,
  googleSignIn,
  linkGoogleAccount,
  setUserPassword,
} from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // Access token stored STRICTLY in React application memory
  const [accessToken, setAccessToken] = useState(null);
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // Reference to prevent duplicate concurrent refresh requests
  const refreshPromiseRef = useRef(null);

  /**
   * Internal silent refresh function
   */
  const executeRefresh = useCallback(async () => {
    if (refreshPromiseRef.current) {
      return refreshPromiseRef.current;
    }

    refreshPromiseRef.current = (async () => {
      try {
        const data = await refreshSession();
        if (data && data.accessToken) {
          setAccessToken(data.accessToken);
          setUser(data.user);
          return data.accessToken;
        } else {
          setAccessToken(null);
          setUser(null);
          return null;
        }
      } catch (err) {
        setAccessToken(null);
        setUser(null);
        return null;
      } finally {
        refreshPromiseRef.current = null;
      }
    })();

    return refreshPromiseRef.current;
  }, []);

  /**
   * On initial mount: restore session seamlessly if HttpOnly cookie exists
   */
  useEffect(() => {
    let isMounted = true;

    async function initializeSession() {
      try {
        const token = await executeRefresh();
        if (!isMounted) return;
        if (!token) {
          setAccessToken(null);
          setUser(null);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    initializeSession();

    return () => {
      isMounted = false;
    };
  }, [executeRefresh]);

  /**
   * Authenticated Fetch: automatically injects access token & handles 401 refresh retry
   */
  const authFetch = useCallback(
    async (url, options = {}) => {
      let token = accessToken;

      // If token missing but user is supposed to be logged in, attempt refresh
      if (!token && user) {
        token = await executeRefresh();
      }

      const headers = new Headers(options.headers || {});
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }

      let res = await fetch(url, {
        ...options,
        headers,
        credentials: 'include',
      });

      // If 401 Unauthorized, perform a single silent token refresh and retry
      if (res.status === 401 && !options._retry) {
        const newToken = await executeRefresh();
        if (newToken) {
          headers.set('Authorization', `Bearer ${newToken}`);
          res = await fetch(url, {
            ...options,
            headers,
            credentials: 'include',
            _retry: true, // Prevent infinite loops
          });
        }
      }

      return res;
    },
    [accessToken, user, executeRefresh]
  );

  /**
   * Login handler
   */
  const login = async (email, password) => {
    const data = await loginUser({ email, password });
    setAccessToken(data.accessToken);
    setUser(data.user);
    return data;
  };

  /**
   * Registration handler
   */
  const register = async (name, email, password) => {
    const data = await registerUser({ name, email, password });
    setAccessToken(data.accessToken);
    setUser(data.user);
    return data;
  };

  /**
   * Sign out current session
   */
  const logout = async () => {
    await logoutUser();
    setAccessToken(null);
    setUser(null);
  };

  /**
   * Sign out all active sessions
   */
  const logoutAll = async () => {
    if (accessToken) {
      await logoutAllDevices(accessToken);
    }
    setAccessToken(null);
    setUser(null);
  };

  /**
   * Change password
   */
  const changePassword = async (currentPassword, newPassword) => {
    if (!accessToken) throw new Error('Not authenticated');
    const data = await changeUserPassword(currentPassword, newPassword, accessToken);
    if (data.accessToken) {
      setAccessToken(data.accessToken);
    }
    return data;
  };

  /**
   * Request password reset
   */
  const forgotPassword = async (email) => {
    return await requestPasswordReset(email);
  };

  /**
   * Reset password with single-use token
   */
  const resetPassword = async (token, password) => {
    return await resetPasswordWithToken(token, password);
  };

  /**
   * Verify email address with single-use token
   */
  const verifyEmail = async (token) => {
    const data = await verifyEmailWithToken(token);
    if (data.user) {
      setUser((prev) => (prev ? { ...prev, emailVerified: true } : prev));
    }
    return data;
  };

  /**
   * Resend verification email
   */
  const resendVerificationEmail = async (email = null) => {
    return await sendVerificationEmail(email || user?.email, accessToken);
  };

  /**
   * Sign in or register with Google (via credential from Google Identity Services)
   * Throws a rich error with err.error === 'LinkRequired' if email collision detected.
   */
  const loginWithGoogle = async (credential) => {
    const data = await googleSignIn(credential);
    setAccessToken(data.accessToken);
    setUser(data.user);
    return data;
  };

  /**
   * Link Google account to the currently authenticated account
   */
  const linkGoogle = async (credential) => {
    if (!accessToken) throw new Error('Not authenticated');
    const data = await linkGoogleAccount(credential, accessToken);
    if (data.user) {
      setUser((prev) => (prev ? { ...prev, googleLinked: true } : prev));
    }
    return data;
  };

  /**
   * Set password for account without a password (e.g. Google-only)
   */
  const setPassword = async (newPassword, googleCredential = null) => {
    if (!accessToken) throw new Error('Not authenticated');
    const data = await setUserPassword(newPassword, accessToken, googleCredential);
    if (data.accessToken) {
      setAccessToken(data.accessToken);
    }
    if (data.user) {
      setUser(data.user);
    } else {
      setUser((prev) => (prev ? { ...prev, hasPassword: true } : prev));
    }
    return data;
  };

  const value = {
    user,
    accessToken,
    isAuthenticated: !!user && !!accessToken,
    isAdmin: user?.role === 'admin',
    isLoading,
    login,
    register,
    loginWithGoogle,
    linkGoogle,
    setPassword,
    logout,
    logoutAll,
    changePassword,
    forgotPassword,
    resetPassword,
    verifyEmail,
    resendVerificationEmail,
    authFetch,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;

}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
