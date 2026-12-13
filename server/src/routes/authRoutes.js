import express from 'express';
import {
  register,
  login,
  refreshToken,
  logout,
  logoutAll,
  getMe,
  changePassword,
  setPassword,
  forgotPassword,
  resetPassword,
  sendVerificationEmailHandler,
  verifyEmail,
} from '../controllers/authController.js';
import { googleAuth, linkGoogleAccount } from '../controllers/googleAuthController.js';
import { authenticateUser, optionalAuthenticateUser } from '../middleware/authMiddleware.js';
import { authLimiter, refreshLimiter } from '../middleware/rateLimiters.js';
import {
  validateBody,
  googleCredentialSchema,
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
  setPasswordSchema,
  verifyEmailSchema,
} from '../validators/authValidators.js';

const router = express.Router();
router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

// Public Authentication Flow
router.post('/register', authLimiter, validateBody(registerSchema), register);
router.post('/login', authLimiter, validateBody(loginSchema), login);
router.post('/refresh', refreshLimiter, refreshToken);
router.post('/logout', logout);
router.post('/forgot-password', authLimiter, validateBody(forgotPasswordSchema), forgotPassword);
router.post('/reset-password', authLimiter, validateBody(resetPasswordSchema), resetPassword);

// Google OAuth Flow (public — uses authLimiter for DoS protection)
router.post('/google', authLimiter, validateBody(googleCredentialSchema), googleAuth);

// Email Verification Flow
router.post('/send-verification-email', authLimiter, validateBody(forgotPasswordSchema.partial()), optionalAuthenticateUser, sendVerificationEmailHandler);
router.post('/verify-email', authLimiter, validateBody(verifyEmailSchema), verifyEmail);

// Authenticated Session Endpoints
router.get('/me', authenticateUser, getMe);
router.post('/logout-all', authenticateUser, logoutAll);
router.post('/change-password', authenticateUser, validateBody(changePasswordSchema), changePassword);
router.post('/set-password', authenticateUser, authLimiter, validateBody(setPasswordSchema), setPassword);

// Google Account Linking (requires existing authenticated session)
router.post('/google/link', authenticateUser, validateBody(googleCredentialSchema), linkGoogleAccount);

export default router;
