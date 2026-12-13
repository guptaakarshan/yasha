import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';

const BRAND_LOGO_URL =
  'https://lh3.googleusercontent.com/aida-public/AB6AXuBxA86yNhXdfXSXnKABTZOMohN8MSJ-g80ABuS2QXTwF62NQ-E38AaNd9yVIzrXeW6Nk4QAuEh8bEYoUR-85rpj6DoY_YsxcKwi7UuDIeCypdN8ugA8XbXmjvKxHQBT5gRNwOeuy5A83CLTpDl9xVUMNYtOg8Dw4Vef3m3LgwwkR-pNEPpwBtdNBT_YpuPGRZrdfPqjjMy3Q2nyHF9tl4fXHD3F_CvH8fqcJbHQIAlh5JWP1knbZitKcIC4C67PBy63qQ';

export default function AccountAuthModal({ isOpen, onClose, resetToken: initialResetToken = null }) {
  const {
    user,
    isAuthenticated,
    isAdmin,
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
    resendVerificationEmail,
    authFetch,
  } = useAuth();

  const [activeTab, setActiveTab] = useState('login'); // 'login' | 'register' | 'forgot' | 'reset' | 'orders'
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Password visibility toggles
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [showSetPwVisibility, setShowSetPwVisibility] = useState(false);

  // Reset password states
  const [activeResetToken, setActiveResetToken] = useState(initialResetToken);
  const [resetNewPw, setResetNewPw] = useState('');
  const [resetConfirmPw, setResetConfirmPw] = useState('');

  // Form states
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [forgotEmail, setForgotEmail] = useState('');

  // Password change states
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [showChangePw, setShowChangePw] = useState(false);

  // Set password states (for accounts without password)
  const [showSetPw, setShowSetPw] = useState(false);
  const [setNewPassword, setSetNewPassword] = useState('');
  const [setConfirmPassword, setSetConfirmPassword] = useState('');

  // Orders list state
  const [myOrders, setMyOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  // Hidden containers where Google renders its real button (avoids FedCM / prompt() restrictions)
  const googleSignInBtnRef = useRef(null);
  const googleLinkBtnRef = useRef(null);

  const resetMessages = () => {
    setErrorMsg('');
    setSuccessMsg('');
  };

  /**
   * Sign in / register with Google.
   * Uses renderButton() → programmatic click to avoid FedCM/prompt() 403 in local dev.
   */
  const handleGoogleSignIn = () => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (!clientId || !window.google?.accounts?.id) {
      setErrorMsg('Google Sign-In is not available. Please try again later or reload the page.');
      return;
    }
    resetMessages();
    setIsSubmitting(true);

    window.google.accounts.id.initialize({
      client_id: clientId,
      ux_mode: 'popup',
      callback: async (response) => {
        try {
          await loginWithGoogle(response.credential);
          setSuccessMsg('Signed in with Google!');
          setTimeout(() => {
            onClose();
            resetMessages();
          }, 700);
        } catch (err) {
          if (err.error === 'LinkRequired') {
            setActiveTab('login');
            setErrorMsg(
              'An account with this email already exists. Please sign in with your password first, then link Google from your profile.'
            );
          } else {
            setErrorMsg(err.message || 'Google sign-in failed. Please try again.');
          }
        } finally {
          setIsSubmitting(false);
        }
      },
    });

    // Render Google's real button into hidden div and auto-click it
    if (googleSignInBtnRef.current) {
      googleSignInBtnRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(googleSignInBtnRef.current, {
        type: 'standard',
        theme: 'outline',
        size: 'large',
      });
      // Small delay so the iframe button is ready in the DOM
      setTimeout(() => {
        const btn = googleSignInBtnRef.current?.querySelector('div[role="button"]');
        if (btn) btn.click();
        else setIsSubmitting(false);
      }, 150);
    } else {
      setIsSubmitting(false);
    }
  };

  /**
   * Link Google to an existing authenticated account.
   */
  const handleLinkGoogle = () => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (!clientId || !window.google?.accounts?.id) {
      setErrorMsg('Google Sign-In is not available. Please try again later or reload the page.');
      return;
    }
    resetMessages();
    setIsSubmitting(true);

    window.google.accounts.id.initialize({
      client_id: clientId,
      ux_mode: 'popup',
      callback: async (response) => {
        try {
          await linkGoogle(response.credential);
          setSuccessMsg('Google account linked successfully!');
        } catch (err) {
          setErrorMsg(err.message || 'Failed to link Google account.');
        } finally {
          setIsSubmitting(false);
        }
      },
    });

    if (googleLinkBtnRef.current) {
      googleLinkBtnRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(googleLinkBtnRef.current, {
        type: 'standard',
        theme: 'outline',
        size: 'large',
      });
      setTimeout(() => {
        const btn = googleLinkBtnRef.current?.querySelector('div[role="button"]');
        if (btn) btn.click();
        else setIsSubmitting(false);
      }, 150);
    } else {
      setIsSubmitting(false);
    }
  };


  // Detect resetToken prop or URL query param and switch to 'reset' tab
  useEffect(() => {
    if (initialResetToken) {
      setActiveResetToken(initialResetToken);
      setActiveTab('reset');
      resetMessages();
    } else if (isOpen) {
      try {
        const params = new URLSearchParams(window.location.search);
        const urlToken = params.get('reset_token');
        if (urlToken) {
          setActiveResetToken(urlToken);
          setActiveTab('reset');
          resetMessages();
        }
      } catch (e) {}
    }
  }, [initialResetToken, isOpen]);

  if (!isOpen) return null;

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    resetMessages();
    setIsSubmitting(true);
    try {
      await login(loginEmail, loginPassword);
      setSuccessMsg('Signed in successfully!');
      setTimeout(() => {
        onClose();
        resetMessages();
      }, 700);
    } catch (err) {
      setErrorMsg(err.message || 'Invalid email or password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    resetMessages();
    setIsSubmitting(true);
    try {
      await register(regName, regEmail, regPassword);
      setSuccessMsg('Account created successfully! Welcome to Yasha Naturals.');
      setTimeout(() => {
        onClose();
        resetMessages();
      }, 900);
    } catch (err) {
      setErrorMsg(err.message || 'Registration failed. Please check your details.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    resetMessages();
    setIsSubmitting(true);
    try {
      const res = await forgotPassword(forgotEmail);
      setSuccessMsg(res.message || 'Password reset instructions have been sent to your email.');
    } catch (err) {
      setErrorMsg(err.message || 'Unable to process reset request.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    resetMessages();

    const token = activeResetToken;
    if (!token) {
      setErrorMsg('Password reset token is missing or has expired. Please request a new link.');
      return;
    }

    if (resetNewPw.length < 8) {
      setErrorMsg('New password must be at least 8 characters long.');
      return;
    }

    if (!/[A-Za-z]/.test(resetNewPw) || !/[0-9]/.test(resetNewPw)) {
      setErrorMsg('Password must contain both letters and numbers.');
      return;
    }

    if (resetNewPw !== resetConfirmPw) {
      setErrorMsg('Passwords do not match. Please re-enter.');
      return;
    }

    setIsSubmitting(true);
    try {
      await resetPassword(token, resetNewPw);
      setSuccessMsg('Your password has been reset successfully! Please sign in with your new password.');
      setResetNewPw('');
      setResetConfirmPw('');
      setActiveResetToken(null);
      setTimeout(() => {
        setActiveTab('login');
      }, 1500);
    } catch (err) {
      setErrorMsg(err.message || 'Password reset link is invalid or has expired. Please request a new one.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChangePasswordSubmit = async (e) => {
    e.preventDefault();
    resetMessages();
    setIsSubmitting(true);
    try {
      await changePassword(currentPw, newPw);
      setSuccessMsg('Password updated successfully!');
      setCurrentPw('');
      setNewPw('');
      setShowChangePw(false);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to update password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSetPasswordSubmit = async (e) => {
    e.preventDefault();
    resetMessages();

    if (setNewPassword.length < 8) {
      setErrorMsg('Password must be at least 8 characters long.');
      return;
    }

    if (!/[A-Za-z]/.test(setNewPassword) || !/[0-9]/.test(setNewPassword)) {
      setErrorMsg('Password must contain at least one letter and one number.');
      return;
    }

    if (setNewPassword !== setConfirmPassword) {
      setErrorMsg('Passwords do not match. Please re-enter.');
      return;
    }

    setIsSubmitting(true);
    try {
      await setPassword(setNewPassword);
      setSuccessMsg('Password configured successfully! You can now sign in using your password or Google.');
      setSetNewPassword('');
      setSetConfirmPassword('');
      setShowSetPw(false);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to configure password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFetchOrders = async () => {
    setActiveTab('orders');
    resetMessages();
    setLoadingOrders(true);
    try {
      const res = await authFetch('/api/orders/my-orders');
      if (res.ok) {
        const data = await res.json();
        setMyOrders(data.data || []);
      }
    } catch (err) {
      setErrorMsg('Failed to load your order history.');
    } finally {
      setLoadingOrders(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4 animate-fadeIn">
      <div className="w-full max-w-[430px] bg-white border border-[#ECDDCF] rounded-[22px] shadow-[0_20px_50px_rgba(78,60,51,0.18)] p-6 sm:p-8 relative max-h-[92vh] overflow-y-auto no-scrollbar [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-[#8C7A70] hover:text-[#4A3B32] p-1.5 rounded-full hover:bg-[#FAF7F2] transition-colors cursor-pointer"
          aria-label="Close"
        >
          <span className="material-symbols-outlined text-[22px]">close</span>
        </button>

        {/* ── NOT AUTHENTICATED: Login / Register / Forgot Password ── */}
        {!isAuthenticated ? (
          <div>
            {/* Brand Logo Emblem */}
            <div className="flex justify-center mb-3">
              <img
                src={BRAND_LOGO_URL}
                alt="Yasha Naturals Emblem"
                className="h-[52px] sm:h-[120px] w-auto object-contain select-none transition-transform duration-300 hover:scale-105"
              />
            </div>

            {/* Headline */}
            <h3 className="font-serif text-[30px] sm:text-[33px] text-[#4A3B32] text-center font-normal tracking-tight leading-snug mb-5">
              {activeTab === 'forgot'
                ? 'Reset Your Password'
                : activeTab === 'reset'
                ? 'Create New Password'
                : 'Welcome to Yasha Naturals'}
            </h3>

            {/* Tab Navigation (Sign In vs Create Account) */}
            {activeTab !== 'forgot' && activeTab !== 'reset' && (
              <div className="flex w-full border-b border-[#EFE5DB] mb-6">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('login');
                    resetMessages();
                  }}
                  className={`flex-1 pb-3 text-[13.5px] font-medium flex items-center justify-center gap-2 border-b-2 transition-all cursor-pointer ${
                    activeTab === 'login'
                      ? 'border-[#5A453A] text-[#4A3B32] font-semibold -mb-[1px]'
                      : 'border-transparent text-[#8C7A70] hover:text-[#4A3B32]'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]">login</span>
                  <span>Sign In</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('register');
                    resetMessages();
                  }}
                  className={`flex-1 pb-3 text-[13.5px] font-medium flex items-center justify-center gap-2 border-b-2 transition-all cursor-pointer ${
                    activeTab === 'register'
                      ? 'border-[#5A453A] text-[#4A3B32] font-semibold -mb-[1px]'
                      : 'border-transparent text-[#8C7A70] hover:text-[#4A3B32]'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]">person_add</span>
                  <span>Create Account</span>
                </button>
              </div>
            )}

            {/* Subtitle for Forgot Password */}
            {activeTab === 'forgot' && (
              <p className="text-[13px] text-[#7A6A60] text-center mb-6 leading-relaxed">
                Enter your registered email address to receive secure recovery instructions.
              </p>
            )}

            {/* Subtitle for Reset Password */}
            {activeTab === 'reset' && (
              <p className="text-[13px] text-[#7A6A60] text-center mb-6 leading-relaxed">
                Enter your new confidential password to restore access to your account.
              </p>
            )}

            {/* Notification messages */}
            {errorMsg && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-[12.5px] flex items-start gap-2">
                <span className="material-symbols-outlined text-[16px] shrink-0 mt-0.5">error</span>
                <span>{errorMsg}</span>
              </div>
            )}
            {successMsg && (
              <div className="mb-4 p-3 rounded-lg bg-[#E1EDE1] border border-[#2C5B3E]/30 text-[#2C5B3E] text-[12.5px] flex items-start gap-2">
                <span className="material-symbols-outlined text-[16px] shrink-0 mt-0.5">check_circle</span>
                <span>{successMsg}</span>
              </div>
            )}

            {/* 1. SIGN IN FORM (Matches screenshot exactly) */}
            {activeTab === 'login' && (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                {/* Email Address */}
                <div>
                  <label className="block text-[12.5px] font-medium text-[#4A3B32] mb-1.5">
                    Email Address <span className="text-[#C06D53]">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="name@family.com"
                    className="w-full px-4 py-3 rounded-lg border border-[#ECDDCF] bg-[#FFFDF9] text-[#3D2C24] text-[14px] placeholder-[#BDB1A7] focus:outline-none focus:border-[#5A453A] focus:ring-1 focus:ring-[#5A453A]/25 transition-all shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
                  />
                </div>

                {/* Password with Forgot link & Eye Toggle */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-[12.5px] font-medium text-[#4A3B32]">
                      Password <span className="text-[#C06D53]">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('forgot');
                        resetMessages();
                      }}
                      className="text-[12px] text-[#8C7A70] hover:text-[#4A3B32] transition-colors cursor-pointer"
                    >
                      Forgot Password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showLoginPassword ? 'text' : 'password'}
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter your confidential password"
                      className="w-full pl-4 pr-11 py-3 rounded-lg border border-[#ECDDCF] bg-[#FFFDF9] text-[#3D2C24] text-[14px] placeholder-[#BDB1A7] focus:outline-none focus:border-[#5A453A] focus:ring-1 focus:ring-[#5A453A]/25 transition-all shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword(!showLoginPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8C7A70] hover:text-[#4A3B32] p-1 cursor-pointer transition-colors"
                      aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                    >
                      <span className="material-symbols-outlined text-[20px]">
                        {showLoginPassword ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-[#4E3C33] hover:bg-[#3E2F27] active:scale-[0.99] text-[#FDFBF7] py-3.5 px-4 rounded-lg font-semibold text-[13px] tracking-[0.06em] uppercase shadow-sm transition-all cursor-pointer flex items-center justify-center gap-2 mt-5 disabled:opacity-75"
                >
                  {isSubmitting ? (
                    <span>Signing in...</span>
                  ) : (
                    <>
                      <span>SIGN IN TO YOUR ACCOUNT</span>
                      <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
                    </>
                  )}
                </button>

                {/* Google Sign-In Divider */}
                <div className="flex items-center gap-3 my-1">
                  <div className="flex-1 h-px bg-[#EFE5DB]" />
                  <span className="text-[11px] text-[#8C7A70] font-medium">or continue with</span>
                  <div className="flex-1 h-px bg-[#EFE5DB]" />
                </div>

                {/* Google Button */}
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={isSubmitting}
                  className="w-full flex items-center justify-center gap-3 py-3 px-4 rounded-lg border border-[#ECDDCF] bg-white hover:bg-[#FAF7F2] text-[#4A3B32] text-[13px] font-medium transition-all cursor-pointer shadow-[0_1px_3px_rgba(0,0,0,0.06)] disabled:opacity-70 active:scale-[0.99]"
                >
                  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z" fill="#4285F4"/>
                    <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332C2.438 15.983 5.482 18 9 18z" fill="#34A853"/>
                    <path d="M3.964 10.71c-.18-.54-.282-1.117-.282-1.71s.102-1.17.282-1.71V4.958H.957C.347 6.173 0 7.548 0 9s.347 2.827.957 4.042l3.007-2.332z" fill="#FBBC05"/>
                    <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0 5.482 0 2.438 2.017.957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" fill="#EA4335"/>
                  </svg>
                  <span>Continue with Google</span>
                </button>

                {/* Hidden Google renderButton container — required for popup flow */}
                <div ref={googleSignInBtnRef} className="overflow-hidden w-0 h-0" aria-hidden="true" />

                {/* Bottom Separator & Support */}
                <div className="pt-4 mt-5 border-t border-[#EFE5DB] text-center text-[12px] text-[#8C7A70]">
                  Need help?{' '}
                  <a
                    href="#contact"
                    onClick={(e) => {
                      e.preventDefault();
                      onClose();
                      const contactEl = document.getElementById('contact');
                      if (contactEl) contactEl.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="text-[#A6634B] hover:text-[#4E3C33] underline font-medium"
                  >
                    Contact Customer Support
                  </a>
                </div>
              </form>
            )}

            {/* 2. REGISTRATION FORM (Matches same clean styling) */}
            {activeTab === 'register' && (
              <form onSubmit={handleRegisterSubmit} className="space-y-4">
                {/* Full Name */}
                <div>
                  <label className="block text-[12.5px] font-medium text-[#4A3B32] mb-1.5">
                    Full Name <span className="text-[#C06D53]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="e.g. Meera Patel"
                    className="w-full px-4 py-3 rounded-lg border border-[#ECDDCF] bg-[#FFFDF9] text-[#3D2C24] text-[14px] placeholder-[#BDB1A7] focus:outline-none focus:border-[#5A453A] focus:ring-1 focus:ring-[#5A453A]/25 transition-all shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
                  />
                </div>

                {/* Email Address */}
                <div>
                  <label className="block text-[12.5px] font-medium text-[#4A3B32] mb-1.5">
                    Email Address <span className="text-[#C06D53]">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="name@family.com"
                    className="w-full px-4 py-3 rounded-lg border border-[#ECDDCF] bg-[#FFFDF9] text-[#3D2C24] text-[14px] placeholder-[#BDB1A7] focus:outline-none focus:border-[#5A453A] focus:ring-1 focus:ring-[#5A453A]/25 transition-all shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
                  />
                </div>

                {/* Password with Eye Toggle */}
                <div>
                  <label className="block text-[12.5px] font-medium text-[#4A3B32] mb-1.5">
                    Password <span className="text-[#C06D53]">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showRegPassword ? 'text' : 'password'}
                      required
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Enter your confidential password"
                      className="w-full pl-4 pr-11 py-3 rounded-lg border border-[#ECDDCF] bg-[#FFFDF9] text-[#3D2C24] text-[14px] placeholder-[#BDB1A7] focus:outline-none focus:border-[#5A453A] focus:ring-1 focus:ring-[#5A453A]/25 transition-all shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPassword(!showRegPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8C7A70] hover:text-[#4A3B32] p-1 cursor-pointer transition-colors"
                      aria-label={showRegPassword ? 'Hide password' : 'Show password'}
                    >
                      <span className="material-symbols-outlined text-[20px]">
                        {showRegPassword ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
                  </div>
                  <span className="text-[11px] text-[#8C7A70] block mt-1">
                    Must be at least 8 characters with letters & numbers.
                  </span>
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-[#4E3C33] hover:bg-[#3E2F27] active:scale-[0.99] text-[#FDFBF7] py-3.5 px-4 rounded-lg font-semibold text-[13px] tracking-[0.06em] uppercase shadow-sm transition-all cursor-pointer flex items-center justify-center gap-2 mt-5 disabled:opacity-75"
                >
                  {isSubmitting ? (
                    <span>Creating account...</span>
                  ) : (
                    <>
                      <span>CREATE YOUR ACCOUNT</span>
                      <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
                    </>
                  )}
                </button>

                {/* Google Sign-In Divider */}
                <div className="flex items-center gap-3 my-1">
                  <div className="flex-1 h-px bg-[#EFE5DB]" />
                  <span className="text-[11px] text-[#8C7A70] font-medium">or sign up with</span>
                  <div className="flex-1 h-px bg-[#EFE5DB]" />
                </div>

                {/* Google Button */}
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={isSubmitting}
                  className="w-full flex items-center justify-center gap-3 py-3 px-4 rounded-lg border border-[#ECDDCF] bg-white hover:bg-[#FAF7F2] text-[#4A3B32] text-[13px] font-medium transition-all cursor-pointer shadow-[0_1px_3px_rgba(0,0,0,0.06)] disabled:opacity-70 active:scale-[0.99]"
                >
                  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z" fill="#4285F4"/>
                    <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332C2.438 15.983 5.482 18 9 18z" fill="#34A853"/>
                    <path d="M3.964 10.71c-.18-.54-.282-1.117-.282-1.71s.102-1.17.282-1.71V4.958H.957C.347 6.173 0 7.548 0 9s.347 2.827.957 4.042l3.007-2.332z" fill="#FBBC05"/>
                    <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0 5.482 0 2.438 2.017.957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" fill="#EA4335"/>
                  </svg>
                  <span>Continue with Google</span>
                </button>

                {/* Hidden Google renderButton container */}
                <div ref={googleSignInBtnRef} className="overflow-hidden w-0 h-0" aria-hidden="true" />

                {/* Bottom Separator */}
                <div className="pt-4 mt-5 border-t border-[#EFE5DB] text-center text-[12px] text-[#8C7A70]">
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('login');
                      resetMessages();
                    }}
                    className="text-[#A6634B] hover:text-[#4E3C33] underline font-medium cursor-pointer"
                  >
                    Sign In
                  </button>
                </div>
              </form>
            )}

            {/* 3. FORGOT PASSWORD FORM */}
            {activeTab === 'forgot' && (
              <form onSubmit={handleForgotSubmit} className="space-y-4">
                <div>
                  <label className="block text-[12.5px] font-medium text-[#4A3B32] mb-1.5">
                    Email Address <span className="text-[#C06D53]">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="name@family.com"
                    className="w-full px-4 py-3 rounded-lg border border-[#ECDDCF] bg-[#FFFDF9] text-[#3D2C24] text-[14px] placeholder-[#BDB1A7] focus:outline-none focus:border-[#5A453A] focus:ring-1 focus:ring-[#5A453A]/25 transition-all shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-[#4E3C33] hover:bg-[#3E2F27] active:scale-[0.99] text-[#FDFBF7] py-3.5 px-4 rounded-lg font-semibold text-[13px] tracking-[0.06em] uppercase shadow-sm transition-all cursor-pointer flex items-center justify-center gap-2 mt-5 disabled:opacity-75"
                >
                  {isSubmitting ? 'Sending...' : 'SEND RESET INSTRUCTIONS'}
                  <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
                </button>
                <div className="pt-4 mt-4 border-t border-[#EFE5DB] text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('login');
                      resetMessages();
                    }}
                    className="text-[12px] text-[#8C7A70] hover:text-[#4A3B32] underline cursor-pointer"
                  >
                    ← Back to Sign In
                  </button>
                </div>
              </form>
            )}

            {/* 4. SET NEW PASSWORD FORM (Triggered by reset link from email) */}
            {activeTab === 'reset' && (
              <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
                {/* New Password */}
                <div>
                  <label className="block text-[12.5px] font-medium text-[#4A3B32] mb-1.5">
                    New Password <span className="text-[#C06D53]">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showResetPassword ? 'text' : 'password'}
                      required
                      value={resetNewPw}
                      onChange={(e) => setResetNewPw(e.target.value)}
                      placeholder="Enter your new password (min 8 characters)"
                      className="w-full pl-4 pr-11 py-3 rounded-lg border border-[#ECDDCF] bg-[#FFFDF9] text-[#3D2C24] text-[14px] placeholder-[#BDB1A7] focus:outline-none focus:border-[#5A453A] focus:ring-1 focus:ring-[#5A453A]/25 transition-all shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowResetPassword(!showResetPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8C7A70] hover:text-[#4A3B32] p-1 cursor-pointer transition-colors"
                      aria-label={showResetPassword ? 'Hide password' : 'Show password'}
                    >
                      <span className="material-symbols-outlined text-[20px]">
                        {showResetPassword ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
                  </div>
                  <span className="text-[11px] text-[#8C7A70] block mt-1">
                    Must be at least 8 characters with letters & numbers.
                  </span>
                </div>

                {/* Confirm New Password */}
                <div>
                  <label className="block text-[12.5px] font-medium text-[#4A3B32] mb-1.5">
                    Confirm New Password <span className="text-[#C06D53]">*</span>
                  </label>
                  <input
                    type={showResetPassword ? 'text' : 'password'}
                    required
                    value={resetConfirmPw}
                    onChange={(e) => setResetConfirmPw(e.target.value)}
                    placeholder="Re-enter your new password"
                    className="w-full px-4 py-3 rounded-lg border border-[#ECDDCF] bg-[#FFFDF9] text-[#3D2C24] text-[14px] placeholder-[#BDB1A7] focus:outline-none focus:border-[#5A453A] focus:ring-1 focus:ring-[#5A453A]/25 transition-all shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
                  />
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-[#4E3C33] hover:bg-[#3E2F27] active:scale-[0.99] text-[#FDFBF7] py-3.5 px-4 rounded-lg font-semibold text-[13px] tracking-[0.06em] uppercase shadow-sm transition-all cursor-pointer flex items-center justify-center gap-2 mt-5 disabled:opacity-75"
                >
                  {isSubmitting ? (
                    <span>Updating password...</span>
                  ) : (
                    <>
                      <span>UPDATE PASSWORD</span>
                      <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
                    </>
                  )}
                </button>

                <div className="pt-4 mt-4 border-t border-[#EFE5DB] text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('login');
                      resetMessages();
                    }}
                    className="text-[12px] text-[#8C7A70] hover:text-[#4A3B32] underline cursor-pointer"
                  >
                    ← Back to Sign In
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : (

          /* ── AUTHENTICATED: Profile, Orders, Security & Logout ── */
          <div className="space-y-5">
            {/* User Header Profile */}
            <div className="text-center space-y-2 pb-5 border-b border-[#EFE5DB]">
              <div className="w-14 h-14 rounded-full bg-[#FBF0EA] border border-[#F3DFD6] flex items-center justify-center mx-auto text-[#4E3C33] font-serif text-2xl font-normal shadow-xs">
                {user.name.charAt(0).toUpperCase()}
              </div>
              <div>
                <h3 className="font-serif text-[24px] text-[#4A3B32] font-normal leading-tight">
                  Welcome, {user.name}
                </h3>
                <p className="text-[12.5px] text-[#8C7A70] mt-0.5">{user.email}</p>
              </div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FBF0EA] text-[#A6634B] text-[10.5px] font-semibold tracking-wider uppercase border border-[#F3DFD6]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#A6634B]"></span>
                <span>{user.role === 'admin' ? 'Store Administrator' : 'Yasha Member'}</span>
              </div>

              {/* Unverified Email Warning & Resend Button */}
              {!user.emailVerified && (
                <div className="mt-2.5 p-2.5 rounded-lg bg-[#FFF7E8] border border-[#F3DFB8] text-[12px] text-[#7A531C] flex items-center justify-between gap-2 text-left">
                  <div className="flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[16px] text-[#C4842E]">mark_email_unread</span>
                    <span>Email address unverified</span>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      resetMessages();
                      try {
                        await resendVerificationEmail();
                        setSuccessMsg('Verification link sent! Check your inbox.');
                      } catch (e) {
                        setErrorMsg(e.message || 'Failed to send verification link.');
                      }
                    }}
                    className="text-[#9C5A14] hover:text-[#5E360A] underline font-semibold cursor-pointer shrink-0"
                  >
                    Resend link
                  </button>
                </div>
              )}
            </div>

            {/* Notification messages */}
            {errorMsg && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-[12.5px]">
                {errorMsg}
              </div>
            )}
            {successMsg && (
              <div className="p-3 rounded-lg bg-[#E1EDE1] border border-[#2C5B3E]/30 text-[#2C5B3E] text-[12.5px]">
                {successMsg}
              </div>
            )}

            {/* Quick Actions */}
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={handleFetchOrders}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                  activeTab === 'orders'
                    ? 'border-[#5A453A] bg-[#FAF7F2] text-[#4A3B32]'
                    : 'border-[#ECDDCF] bg-[#FFFDF9] hover:border-[#5A453A]'
                }`}
              >
                <span className="material-symbols-outlined text-[20px] text-[#A6634B]">package_2</span>
                <div>
                  <div className="text-[12.5px] font-semibold text-[#4A3B32]">My Orders</div>
                  <div className="text-[10.5px] text-[#8C7A70]">Past deliveries</div>
                </div>
              </button>

              {/* Conditional Security Quick Action Button */}
              {user.hasPassword ? (
                <button
                  onClick={() => {
                    setShowChangePw(!showChangePw);
                    setShowSetPw(false);
                    resetMessages();
                  }}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                    showChangePw
                      ? 'border-[#5A453A] bg-[#FAF7F2] text-[#4A3B32]'
                      : 'border-[#ECDDCF] bg-[#FFFDF9] hover:border-[#5A453A]'
                  }`}
                >
                  <span className="material-symbols-outlined text-[20px] text-[#A6634B]">key</span>
                  <div>
                    <div className="text-[12.5px] font-semibold text-[#4A3B32]">Security</div>
                    <div className="text-[10.5px] text-[#8C7A70]">Change password</div>
                  </div>
                </button>
              ) : user.googleLinked ? (
                <button
                  onClick={() => {
                    setShowSetPw(!showSetPw);
                    setShowChangePw(false);
                    resetMessages();
                  }}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                    showSetPw
                      ? 'border-[#5A453A] bg-[#FAF7F2] text-[#4A3B32]'
                      : 'border-[#ECDDCF] bg-[#FFFDF9] hover:border-[#5A453A]'
                  }`}
                >
                  <span className="material-symbols-outlined text-[20px] text-[#A6634B]">lock_reset</span>
                  <div>
                    <div className="text-[12.5px] font-semibold text-[#4A3B32]">Security</div>
                    <div className="text-[10.5px] text-[#8C7A70]">Set a password</div>
                  </div>
                </button>
              ) : null}
            </div>

            {/* Account Security: Connected Authentication Methods */}
            <div className="p-3.5 bg-[#FFFDF9] border border-[#ECDDCF] rounded-xl space-y-2.5">
              <div className="text-[11.5px] font-semibold text-[#4A3B32] uppercase tracking-wider flex items-center justify-between">
                <span>Sign-In & Security Methods</span>
                <span className="text-[10px] text-[#8C7A70] normal-case font-normal">
                  {user.hasPassword && user.googleLinked ? '2 methods connected' : '1 method connected'}
                </span>
              </div>

              {/* Google Sign-In Method */}
              <div className="flex items-center justify-between py-2 border-b border-[#F4ECE3] text-[12.5px]">
                <div className="flex items-center gap-2.5">
                  <svg width="16" height="16" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z" fill="#4285F4"/>
                    <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332C2.438 15.983 5.482 18 9 18z" fill="#34A853"/>
                    <path d="M3.964 10.71c-.18-.54-.282-1.117-.282-1.71s.102-1.17.282-1.71V4.958H.957C.347 6.173 0 7.548 0 9s.347 2.827.957 4.042l3.007-2.332z" fill="#FBBC05"/>
                    <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0 5.482 0 2.438 2.017.957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" fill="#EA4335"/>
                  </svg>
                  <div>
                    <span className="font-medium text-[#4A3B32]">Google Sign-In</span>
                  </div>
                </div>
                {user.googleLinked ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2C5B3E] bg-[#E1EDE1] px-2 py-0.5 rounded-full border border-[#2C5B3E]/20">
                    <span className="material-symbols-outlined text-[13px]">check_circle</span>
                    Connected
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleLinkGoogle}
                    disabled={isSubmitting}
                    className="text-[11.5px] text-[#A6634B] hover:text-[#874A34] font-semibold underline cursor-pointer"
                  >
                    Link Account
                  </button>
                )}
              </div>

              {/* Password Method */}
              <div className="flex items-center justify-between py-1 text-[12.5px]">
                <div className="flex items-center gap-2.5">
                  <span className="material-symbols-outlined text-[18px] text-[#8C7A70]">key</span>
                  <div>
                    <span className="font-medium text-[#4A3B32]">Email & Password</span>
                  </div>
                </div>
                {user.hasPassword ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2C5B3E] bg-[#E1EDE1] px-2 py-0.5 rounded-full border border-[#2C5B3E]/20">
                    <span className="material-symbols-outlined text-[13px]">check_circle</span>
                    Configured
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setShowSetPw(true);
                      setShowChangePw(false);
                      resetMessages();
                    }}
                    className="text-[11.5px] text-[#A6634B] hover:text-[#874A34] font-semibold underline cursor-pointer"
                  >
                    Set Password
                  </button>
                )}
              </div>
            </div>

            {/* Hidden container for Google renderButton (link flow) */}
            <div ref={googleLinkBtnRef} className="overflow-hidden w-0 h-0" aria-hidden="true" />

            {/* Change Password Dropdown form (only shown when account has a password) */}
            {user.hasPassword && showChangePw && (
              <form onSubmit={handleChangePasswordSubmit} className="p-4 bg-[#FFFDF9] border border-[#ECDDCF] rounded-xl space-y-3 animate-fadeIn">
                <div className="flex items-center justify-between">
                  <div className="text-[12px] font-semibold text-[#4A3B32] uppercase tracking-wider">
                    Change Password
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowChangePw(false)}
                    className="text-[11px] text-[#8C7A70] hover:text-[#4A3B32] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
                <div>
                  <input
                    type="password"
                    required
                    placeholder="Current Password"
                    value={currentPw}
                    onChange={(e) => setCurrentPw(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#ECDDCF] text-[13px] bg-white focus:outline-none focus:border-[#5A453A]"
                  />
                </div>
                <div>
                  <input
                    type="password"
                    required
                    placeholder="New Password (min 8 characters)"
                    value={newPw}
                    onChange={(e) => setNewPw(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#ECDDCF] text-[13px] bg-white focus:outline-none focus:border-[#5A453A]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-[#4E3C33] hover:bg-[#3E2F27] text-white py-2.5 rounded-lg text-[12.5px] font-semibold transition-all cursor-pointer disabled:opacity-75"
                >
                  {isSubmitting ? 'Updating...' : 'Save New Password'}
                </button>
              </form>
            )}

            {/* Set Password Dropdown form (only shown when account has NO password and Google is connected) */}
            {!user.hasPassword && showSetPw && (
              <form onSubmit={handleSetPasswordSubmit} className="p-4 bg-[#FFFDF9] border border-[#ECDDCF] rounded-xl space-y-3 animate-fadeIn">
                <div className="flex items-center justify-between">
                  <div className="text-[12px] font-semibold text-[#4A3B32] uppercase tracking-wider">
                    Set Account Password
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowSetPw(false)}
                    className="text-[11px] text-[#8C7A70] hover:text-[#4A3B32] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
                <p className="text-[11.5px] text-[#8C7A70] leading-relaxed">
                  Configure a password so you can sign in using either your email and password or Google anytime.
                </p>
                <div className="relative">
                  <input
                    type={showSetPwVisibility ? 'text' : 'password'}
                    required
                    placeholder="New Password (min 8 chars, letters & numbers)"
                    value={setNewPassword}
                    onChange={(e) => setSetNewPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#ECDDCF] text-[13px] bg-white focus:outline-none focus:border-[#5A453A] pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSetPwVisibility(!showSetPwVisibility)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8C7A70] hover:text-[#4A3B32] cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      {showSetPwVisibility ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
                <div>
                  <input
                    type={showSetPwVisibility ? 'text' : 'password'}
                    required
                    placeholder="Confirm New Password"
                    value={setConfirmPassword}
                    onChange={(e) => setSetConfirmPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#ECDDCF] text-[13px] bg-white focus:outline-none focus:border-[#5A453A]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-[#4E3C33] hover:bg-[#3E2F27] text-white py-2.5 rounded-lg text-[12.5px] font-semibold transition-all cursor-pointer disabled:opacity-75"
                >
                  {isSubmitting ? 'Setting Password...' : 'Save & Enable Password'}
                </button>
              </form>
            )}

            {/* My Orders view */}
            {activeTab === 'orders' && (
              <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1 no-scrollbar [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                <div className="text-[12px] font-semibold text-[#4A3B32] uppercase tracking-wider">
                  Your Orders
                </div>
                {loadingOrders ? (
                  <div className="text-center py-4 text-[12px] text-[#8C7A70]">Loading your orders...</div>
                ) : myOrders.length === 0 ? (
                  <div className="text-center py-5 bg-[#FFFDF9] border border-[#ECDDCF] rounded-xl text-[12.5px] text-[#8C7A70]">
                    No past orders found under {user.email}.
                  </div>
                ) : (
                  myOrders.map((ord) => (
                    <div key={ord._id} className="p-3 bg-[#FFFDF9] border border-[#ECDDCF] rounded-xl space-y-1.5 text-[12.5px]">
                      <div className="flex items-center justify-between font-semibold text-[#4A3B32]">
                        <span>#{ord.orderNumber}</span>
                        <span className="font-bold text-[#A6634B]">₹{ord.pricing?.total}</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-[#8C7A70]">
                        <span>{new Date(ord.createdAt).toLocaleDateString()}</span>
                        <span className="capitalize px-2 py-0.5 rounded-full bg-[#FBF0EA] text-[#A6634B] font-medium border border-[#F3DFD6]">
                          {ord.status}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Logout Buttons */}
            <div className="pt-3 border-t border-[#EFE5DB] flex flex-col gap-2">
              <button
                onClick={async () => {
                  await logout();
                  onClose();
                }}
                className="w-full border border-[#4E3C33] text-[#4E3C33] hover:bg-[#4E3C33] hover:text-white py-2.5 rounded-lg text-[13px] font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[16px]">logout</span>
                <span>Sign Out</span>
              </button>

              <button
                onClick={async () => {
                  await logoutAll();
                  onClose();
                }}
                className="w-full text-center text-[11.5px] text-[#8C7A70] hover:text-[#4A3B32] underline py-1 cursor-pointer"
              >
                Sign Out from All Devices
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
