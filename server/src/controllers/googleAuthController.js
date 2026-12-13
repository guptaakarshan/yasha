import { OAuth2Client } from 'google-auth-library';
import crypto from 'crypto';
import User from '../models/User.js';
import RefreshSession from '../models/RefreshSession.js';
import {
  hashToken,
  generateSecureToken,
  signAccessToken,
  getRefreshCookieOptions,
} from '../utils/tokenUtils.js';

const COOKIE_NAME = process.env.COOKIE_NAME || 'yasha_refresh_token';
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;

// Initialise OAuth2Client lazily so a missing CLIENT_ID only errors at call-time, not module load
let oauthClient = null;
const getOAuthClient = () => {
  if (!oauthClient) {
    if (!GOOGLE_CLIENT_ID || GOOGLE_CLIENT_ID === 'YOUR_GOOGLE_CLIENT_ID_HERE') {
      throw new Error('GOOGLE_CLIENT_ID environment variable is not configured.');
    }
    oauthClient = new OAuth2Client(GOOGLE_CLIENT_ID);
  }
  return oauthClient;
};

/**
 * Helper: identical to authController's createRefreshSessionAndCookie
 */
const createRefreshSessionAndCookie = async (res, user, req) => {
  const rawRefreshToken = generateSecureToken(48);
  const tokenHash = hashToken(rawRefreshToken);
  const familyId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

  await RefreshSession.create({
    user: user._id,
    tokenHash,
    familyId,
    expiresAt,
    userAgent: req.headers['user-agent'] || '',
    ipAddress: req.ip || req.connection?.remoteAddress || '',
  });

  res.cookie(COOKIE_NAME, rawRefreshToken, getRefreshCookieOptions());
};

/**
 * @desc  Google One Tap / Sign-In With Google — verify credential token and issue session
 * @route POST /api/auth/google
 * @body  { credential: <Google ID token string> }
 *
 * Account-linking policy (strict, no silent merging):
 *  1. googleId already linked  → authenticate that user (after isActive check).
 *  2. No googleId match, email matches existing password account
 *     → return 409 LINK_REQUIRED so the frontend can prompt the user
 *       to sign in with their password first, then link.
 *  3. No match at all          → create new user (auto-verified, no password).
 */
export const googleAuth = async (req, res, next) => {
  try {
    const { credential } = req.body;

    if (!credential || typeof credential !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'MissingCredential',
        message: 'Google credential token is required.',
      });
    }

    // ── Step 1: Verify the Google ID token server-side ──────────────────────
    let payload;
    try {
      const ticket = await getOAuthClient().verifyIdToken({
        idToken: credential,
        audience: GOOGLE_CLIENT_ID,
      });
      payload = ticket.getPayload();
    } catch (verifyErr) {
      console.error('Google token verification failed:', verifyErr.message);
      return res.status(401).json({
        success: false,
        error: 'InvalidGoogleToken',
        message: 'Google authentication token is invalid or has expired. Please try again.',
      });
    }

    const { sub: googleId, email, name, email_verified } = payload;

    if (!email || !googleId) {
      return res.status(400).json({
        success: false,
        error: 'InsufficientGoogleScope',
        message: 'Google account did not provide a verified email address.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // ── Step 2: Look up by googleId first ────────────────────────────────────
    let user = await User.findOne({ googleId }).select('+passwordHash');

    if (user) {
      // Google ID already linked — authenticate
      if (!user.isActive) {
        return res.status(403).json({
          success: false,
          error: 'AccountDeactivated',
          message: 'Your account has been deactivated. Please contact customer care.',
        });
      }

      const accessToken = signAccessToken(user);
      await createRefreshSessionAndCookie(res, user, req);

      return res.json({
        success: true,
        message: 'Signed in with Google successfully.',
        accessToken,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          emailVerified: user.emailVerified,
          hasPassword: user.hasPassword(),
          googleLinked: true,
        },
      });
    }

    // ── Step 3: Check for email collision (existing password-based account) ──
    const emailUser = await User.findOne({ email: normalizedEmail });

    if (emailUser && !emailUser.googleId) {
      // Email matches an existing account that is NOT yet linked to Google.
      // POLICY: Do NOT silently merge. Require the user to prove ownership first.
      return res.status(409).json({
        success: false,
        error: 'LinkRequired',
        message:
          'An account already exists with this email address. Please sign in with your password first, then link your Google account from your profile settings.',
        existingEmail: normalizedEmail,
      });
    }

    // ── Step 4: Create a new Google-only account ─────────────────────────────
    user = await User.create({
      name: name?.trim() || normalizedEmail.split('@')[0],
      email: normalizedEmail,
      passwordHash: undefined, // OAuth-only; no password
      role: 'customer',
      isActive: true,
      emailVerified: email_verified === true, // Trust Google's email verification
      googleId,
      googleLinkedAt: new Date(),
    });

    const accessToken = signAccessToken(user);
    await createRefreshSessionAndCookie(res, user, req);

    return res.status(201).json({
      success: true,
      message: 'Account created and signed in with Google.',
      accessToken,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        emailVerified: user.emailVerified,
        hasPassword: false,
        googleLinked: true,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc  Link Google account to existing authenticated email/password account
 * @route POST /api/auth/google/link
 * @auth  Required (Bearer token)
 * @body  { credential: <Google ID token string> }
 */
export const linkGoogleAccount = async (req, res, next) => {
  try {
    const { credential } = req.body;

    if (!credential || typeof credential !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'MissingCredential',
        message: 'Google credential token is required.',
      });
    }

    // Verify Google token
    let payload;
    try {
      const ticket = await getOAuthClient().verifyIdToken({
        idToken: credential,
        audience: GOOGLE_CLIENT_ID,
      });
      payload = ticket.getPayload();
    } catch {
      return res.status(401).json({
        success: false,
        error: 'InvalidGoogleToken',
        message: 'Google authentication token is invalid or has expired.',
      });
    }

    const { sub: googleId, email } = payload;
    const normalizedEmail = email?.trim().toLowerCase();

    // Confirm the Google email matches the authenticated user's email
    if (normalizedEmail !== req.user.email) {
      return res.status(409).json({
        success: false,
        error: 'EmailMismatch',
        message:
          'The Google account email does not match your Yasha account email. Please use the Google account registered with the same email address.',
      });
    }

    // Check if this googleId is already linked to a DIFFERENT account
    const existingGoogleUser = await User.findOne({ googleId });
    if (existingGoogleUser && existingGoogleUser._id.toString() !== req.user._id.toString()) {
      return res.status(409).json({
        success: false,
        error: 'GoogleIdAlreadyLinked',
        message: 'This Google account is already linked to a different Yasha account.',
      });
    }

    // Update the authenticated user's account
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { googleId, googleLinkedAt: new Date() },
      { new: true }
    ).select('+passwordHash');

    return res.json({
      success: true,
      message: 'Google account linked successfully.',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        emailVerified: user.emailVerified,
        hasPassword: user.hasPassword(),
        googleLinked: true,
      },
    });
  } catch (error) {
    next(error);
  }
};
