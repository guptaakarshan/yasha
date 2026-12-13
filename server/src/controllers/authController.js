import crypto from 'crypto';
import User from '../models/User.js';
import RefreshSession from '../models/RefreshSession.js';
import PasswordResetToken from '../models/PasswordResetToken.js';
import EmailVerificationToken from '../models/EmailVerificationToken.js';
import { sendVerificationEmail, sendPasswordResetEmail } from '../services/emailService.js';
import {
  hashToken,
  generateSecureToken,
  signAccessToken,
  getRefreshCookieOptions,
  getClearCookieOptions,
} from '../utils/tokenUtils.js';

const COOKIE_NAME = process.env.COOKIE_NAME || 'yasha_refresh_token';

/**
 * Helper to establish a new refresh session and set HttpOnly cookie
 */
const createRefreshSessionAndCookie = async (res, user, req, existingFamilyId = null) => {
  const rawRefreshToken = generateSecureToken(48);
  const tokenHash = hashToken(rawRefreshToken);
  const familyId = existingFamilyId || crypto.randomUUID();

  // 7 days expiration for refresh session
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  await RefreshSession.create({
    user: user._id,
    tokenHash,
    familyId,
    expiresAt,
    userAgent: req.headers['user-agent'] || '',
    ipAddress: req.ip || req.connection?.remoteAddress || '',
  });

  // Set secure HttpOnly cookie
  res.cookie(COOKIE_NAME, rawRefreshToken, getRefreshCookieOptions());

  return rawRefreshToken;
};

/**
 * @desc Register a new user
 * @route POST /api/auth/register
 */
export const register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    // Check if user already exists
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        error: 'EmailAlreadyExists',
        message: 'An account with this email address already exists.',
      });
    }

    // Hash password with work factor 12
    const passwordHash = await User.hashPassword(password);

    // Create user (enforcing customer role by default)
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: 'customer', // Never allow admin selection from request body
      isActive: true,
      emailVerified: false,
    });

    // Generate single-use email verification token & dispatch email via Resend
    let verificationToken = null;
    try {
      verificationToken = generateSecureToken(32);
      const verifyTokenHash = hashToken(verificationToken);
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

      await EmailVerificationToken.create({
        user: user._id,
        tokenHash: verifyTokenHash,
        expiresAt,
      });

      // Dispatch Resend email asynchronously
      sendVerificationEmail({
        to: user.email,
        name: user.name,
        token: verificationToken,
      }).catch((err) => console.error('Error dispatching verification email:', err));
    } catch (tokenErr) {
      console.error('Failed to create verification token:', tokenErr);
    }

    // Generate short-lived access token
    const accessToken = signAccessToken(user);

    // Establish refresh session & set cookie
    await createRefreshSessionAndCookie(res, user, req);

    res.status(201).json({
      success: true,
      message: 'Account registered successfully. A verification link has been sent to your email.',
      accessToken,
      debugVerificationToken: process.env.NODE_ENV === 'test' ? verificationToken : undefined,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        emailVerified: user.emailVerified,
        hasPassword: true,
        googleLinked: false,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc Login user & establish refresh session
 * @route POST /api/auth/login
 */
export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    // Find user by normalized email, explicitly selecting passwordHash
    const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
    if (!user) {
      // Generic message prevents account enumeration
      return res.status(401).json({
        success: false,
        error: 'InvalidCredentials',
        message: 'Invalid email address or password.',
      });
    }

    // Verify password hash
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        error: 'InvalidCredentials',
        message: 'Invalid email address or password.',
      });
    }

    // Check if account is active
    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        error: 'AccountDeactivated',
        message: 'Your account has been deactivated. Please contact customer care.',
      });
    }

    // Generate access token
    const accessToken = signAccessToken(user);

    // Create refresh session & cookie
    await createRefreshSessionAndCookie(res, user, req);

    res.json({
      success: true,
      message: 'Signed in successfully',
      accessToken,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        emailVerified: user.emailVerified,
        hasPassword: user.hasPassword(),
        googleLinked: !!user.googleId,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc Refresh access token with rotation & reuse detection
 * @route POST /api/auth/refresh
 */
export const refreshToken = async (req, res, next) => {
  try {
    const rawToken = req.cookies[COOKIE_NAME];
    if (!rawToken) {
      return res.status(204).end();
    }

    const incomingHash = hashToken(rawToken);

    // Look up the session by token hash
    const session = await RefreshSession.findOne({ tokenHash: incomingHash });

    // REUSE DETECTION:
    // If session doesn't exist OR is already revoked/replaced, a compromised token is being reused!
    if (!session || session.isRevoked || session.replacedByTokenHash) {
      // If we found the reused session, invalidate ALL sessions in this family!
      if (session) {
        await RefreshSession.updateMany(
          { familyId: session.familyId },
          { isRevoked: true }
        );
      }

      // Clear cookie immediately
      res.clearCookie(COOKIE_NAME, getClearCookieOptions());

      return res.status(403).json({
        success: false,
        error: 'TokenReuseDetected',
        message: 'Security warning: Refresh token reuse detected. Session invalidated.',
      });
    }

    // Check expiration
    if (session.expiresAt <= new Date()) {
      session.isRevoked = true;
      await session.save();
      res.clearCookie(COOKIE_NAME, getClearCookieOptions());

      return res.status(401).json({
        success: false,
        error: 'SessionExpired',
        message: 'Refresh session has expired. Please sign in again.',
      });
    }

    // Check user status
    const user = await User.findById(session.user).select('+passwordHash');
    if (!user || !user.isActive) {
      session.isRevoked = true;
      await session.save();
      res.clearCookie(COOKIE_NAME, getClearCookieOptions());

      return res.status(401).json({
        success: false,
        error: 'UserInactive',
        message: 'User account is not active or has been removed.',
      });
    }

    // --- ROTATION ---
    // 1. Mark current session as revoked
    session.isRevoked = true;

    // 2. Generate new refresh token & hash
    const newRawToken = generateSecureToken(48);
    const newHash = hashToken(newRawToken);

    const consumed = await RefreshSession.findOneAndUpdate(
      { _id: session._id, isRevoked: false, replacedByTokenHash: null },
      { $set: { isRevoked: true, replacedByTokenHash: newHash } }
    );
    if (!consumed) {
      return res.status(409).json({ success: false, error: 'RefreshConflict', message: 'Session was already refreshed. Please retry.' });
    }

    // 3. Create successor session in the same family
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await RefreshSession.create({
      user: user._id,
      tokenHash: newHash,
      familyId: session.familyId,
      expiresAt,
      userAgent: req.headers['user-agent'] || '',
      ipAddress: req.ip || req.connection?.remoteAddress || '',
    });

    // 4. Update cookie with new refresh token
    res.cookie(COOKIE_NAME, newRawToken, getRefreshCookieOptions());

    // 5. Sign and return fresh access token
    const accessToken = signAccessToken(user);

    res.json({
      success: true,
      accessToken,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        emailVerified: user.emailVerified,
        hasPassword: user.hasPassword(),
        googleLinked: !!user.googleId,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc Logout user (revokes current session and clears cookie)
 * @route POST /api/auth/logout
 */
export const logout = async (req, res, next) => {
  try {
    const rawToken = req.cookies[COOKIE_NAME];
    if (rawToken) {
      const incomingHash = hashToken(rawToken);
      await RefreshSession.findOneAndUpdate(
        { tokenHash: incomingHash },
        { isRevoked: true }
      );
    }

    res.clearCookie(COOKIE_NAME, getClearCookieOptions());

    res.json({
      success: true,
      message: 'Signed out successfully',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc Revoke all active sessions for authenticated user
 * @route POST /api/auth/logout-all
 */
export const logoutAll = async (req, res, next) => {
  try {
    await RefreshSession.updateMany(
      { user: req.user._id, isRevoked: false },
      { isRevoked: true }
    );

    res.clearCookie(COOKIE_NAME, getClearCookieOptions());

    res.json({
      success: true,
      message: 'All active sessions have been signed out.',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc Get currently authenticated user safe profile
 * @route GET /api/auth/me
 */
export const getMe = async (req, res) => {
  res.json({
    success: true,
    user: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role,
      emailVerified: req.user.emailVerified,
      createdAt: req.user.createdAt,
      hasPassword: req.user.hasPassword(),
      googleLinked: !!req.user.googleId,
    },
  });
};

/**
 * @desc Change password for authenticated user
 * @route POST /api/auth/change-password
 */
export const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    const user = await User.findById(req.user._id).select('+passwordHash');
    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'UserNotFound',
        message: 'User account not found.',
      });
    }

    if (!user.hasPassword()) {
      return res.status(400).json({
        success: false,
        error: 'NoPasswordSet',
        message: 'This account does not have a password configured. Please use Set Password instead.',
      });
    }

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        error: 'InvalidCurrentPassword',
        message: 'Current password provided is incorrect.',
      });
    }

    // Hash new password and update timestamp
    user.passwordHash = await User.hashPassword(newPassword);
    user.passwordChangedAt = new Date();
    await user.save();

    // Invalidate all existing sessions
    await RefreshSession.updateMany(
      { user: user._id, isRevoked: false },
      { isRevoked: true }
    );

    // Issue fresh tokens for the current device
    const accessToken = signAccessToken(user);
    await createRefreshSessionAndCookie(res, user, req);

    res.json({
      success: true,
      message: 'Password changed successfully. Other devices have been logged out.',
      accessToken,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        emailVerified: user.emailVerified,
        hasPassword: true,
        googleLinked: !!user.googleId,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc Request single-use password reset token
 * @route POST /api/auth/forgot-password
 */
export const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

    // Always respond with a generic success response to prevent account enumeration
    const genericResponse = {
      success: true,
      message: 'If an account exists with that email address, password reset instructions have been sent.',
    };

    // Safe handling for non-existent, deactivated, and Google-only accounts:
    // Do not create a reset token or imply a password exists when one has never been configured
    if (!user || !user.isActive || !user.hasPassword()) {
      return res.json(genericResponse);
    }

    // Invalidate any existing unused reset tokens for this user
    await PasswordResetToken.updateMany(
      { user: user._id, isUsed: false },
      { isUsed: true }
    );

    // Generate high-entropy reset token
    const resetToken = generateSecureToken(32);
    const tokenHash = hashToken(resetToken);

    // Token expires in 15 minutes
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await PasswordResetToken.create({
      user: user._id,
      tokenHash,
      expiresAt,
    });

    // Dispatch Resend password reset email asynchronously
    sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      token: resetToken,
    }).catch((err) => console.error('Error dispatching reset email:', err));

    // In development or test environment, provide debug token in response for testing
    if (process.env.NODE_ENV === 'test' || process.env.NODE_ENV === 'development') {
      return res.json({
        ...genericResponse,
        debugResetToken: resetToken, // Exposed strictly in non-production for local testing
      });
    }

    res.json(genericResponse);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc Reset password using single-use reset token
 * @route POST /api/auth/reset-password
 */
export const resetPassword = async (req, res, next) => {
  try {
    const { token, password } = req.body;
    const incomingHash = hashToken(token);

    const resetDoc = await PasswordResetToken.findOne({ tokenHash: incomingHash });

    if (!resetDoc || !resetDoc.isValid()) {
      return res.status(400).json({
        success: false,
        error: 'InvalidToken',
        message: 'Password reset token is invalid, expired, or has already been used.',
      });
    }

    const user = await User.findById(resetDoc.user);
    if (!user || !user.isActive) {
      return res.status(400).json({
        success: false,
        error: 'UserNotFound',
        message: 'User account associated with this token was not found or is deactivated.',
      });
    }

    // Update password
    user.passwordHash = await User.hashPassword(password);
    user.passwordChangedAt = new Date();
    await user.save();

    // Consume the token (single-use)
    resetDoc.isUsed = true;
    await resetDoc.save();

    // Invalidate all existing refresh sessions
    await RefreshSession.updateMany(
      { user: user._id, isRevoked: false },
      { isRevoked: true }
    );

    res.clearCookie(COOKIE_NAME, getClearCookieOptions());

    res.json({
      success: true,
      message: 'Password has been reset successfully. Please sign in with your new password.',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc Request or resend email verification link
 * @route POST /api/auth/send-verification-email
 */
export const sendVerificationEmailHandler = async (req, res, next) => {
  try {
    let user = null;
    if (req.user) {
      user = await User.findById(req.user._id);
    } else if (req.body.email) {
      user = await User.findOne({ email: req.body.email.trim().toLowerCase() });
    }

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User account not found.',
      });
    }

    if (user.emailVerified) {
      return res.json({
        success: true,
        message: 'Your email address is already verified.',
      });
    }

    // Invalidate existing unused verification tokens
    await EmailVerificationToken.updateMany(
      { user: user._id, isUsed: false },
      { isUsed: true }
    );

    const rawToken = generateSecureToken(32);
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    await EmailVerificationToken.create({
      user: user._id,
      tokenHash,
      expiresAt,
    });

    await sendVerificationEmail({
      to: user.email,
      name: user.name,
      token: rawToken,
    });

    res.json({
      success: true,
      message: 'A verification link has been sent to your email address.',
      debugVerificationToken: process.env.NODE_ENV === 'test' || process.env.NODE_ENV === 'development' ? rawToken : undefined,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc Verify email address using single-use verification token
 * @route POST /api/auth/verify-email
 */
export const verifyEmail = async (req, res, next) => {
  try {
    const { token } = req.body;
    if (!token) {
      return res.status(400).json({
        success: false,
        error: 'MissingToken',
        message: 'Verification token is required.',
      });
    }

    const incomingHash = hashToken(token);
    const tokenDoc = await EmailVerificationToken.findOne({ tokenHash: incomingHash });

    if (!tokenDoc || !tokenDoc.isValid()) {
      return res.status(400).json({
        success: false,
        error: 'InvalidToken',
        message: 'Verification link is invalid, expired, or has already been used.',
      });
    }

    // Mark token as used
    tokenDoc.isUsed = true;
    await tokenDoc.save();

    // Mark user emailVerified = true
    const user = await User.findById(tokenDoc.user).select('+passwordHash');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User associated with this token was not found.',
      });
    }

    user.emailVerified = true;
    await user.save();

    res.json({
      success: true,
      message: 'Your email address has been successfully verified! Welcome to Yasha Naturals.',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        emailVerified: user.emailVerified,
        hasPassword: user.hasPassword(),
        googleLinked: !!user.googleId,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc Set initial password for account without a password (e.g. Google-only account)
 * @route POST /api/auth/set-password
 * @access Private (authenticated user)
 */
export const setPassword = async (req, res, next) => {
  try {
    const { password, googleCredential } = req.body;

    const user = await User.findById(req.user._id).select('+passwordHash');
    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized',
        message: 'User account not found or deactivated.',
      });
    }

    // 1. Authorization check: if account already has a password, reject
    if (user.hasPassword()) {
      return res.status(400).json({
        success: false,
        error: 'PasswordAlreadySet',
        message: 'A password is already configured for this account. Please use Change Password instead.',
      });
    }

    // 2. Reauthentication check (Google ID token verification or recent authenticated session)
    let reauthenticated = false;

    if (googleCredential) {
      try {
        const { OAuth2Client } = await import('google-auth-library');
        const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
        const client = new OAuth2Client(GOOGLE_CLIENT_ID);
        const ticket = await client.verifyIdToken({
          idToken: googleCredential,
          audience: GOOGLE_CLIENT_ID,
        });
        const payload = ticket.getPayload();
        if (payload.sub === user.googleId || payload.email?.toLowerCase() === user.email.toLowerCase()) {
          reauthenticated = true;
        }
      } catch (gErr) {
        return res.status(401).json({
          success: false,
          error: 'ReauthenticationFailed',
          message: 'Google re-authentication failed. Please try again.',
        });
      }
    } else {
      // Recent session check: token issued within 15 minutes (900 seconds)
      const nowSeconds = Math.floor(Date.now() / 1000);
      const tokenIat = req.authIat || (req.user?.createdAt ? Math.floor(req.user.createdAt.getTime() / 1000) : null);
      if (tokenIat && (nowSeconds - tokenIat) <= 900) {
        reauthenticated = true;
      }
    }

    if (!reauthenticated) {
      return res.status(401).json({
        success: false,
        error: 'ReauthenticationRequired',
        message: 'For security purposes, recent re-authentication is required to configure a password. Please sign in again.',
      });
    }

    // 3. Hash new password and update timestamp
    user.passwordHash = await User.hashPassword(password);
    user.passwordChangedAt = new Date();
    // Preserves existing googleId, googleLinkedAt, and account data
    await user.save();

    // 4. Invalidate all older refresh sessions
    await RefreshSession.updateMany(
      { user: user._id, isRevoked: false },
      { isRevoked: true }
    );

    // 5. Issue fresh tokens for the current device
    const accessToken = signAccessToken(user);
    await createRefreshSessionAndCookie(res, user, req);

    return res.json({
      success: true,
      message: 'Password configured successfully. You can now sign in using your password or Google.',
      accessToken,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        emailVerified: user.emailVerified,
        hasPassword: true,
        googleLinked: !!user.googleId,
      },
    });
  } catch (error) {
    next(error);
  }
};
