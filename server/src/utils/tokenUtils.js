import crypto from 'crypto';
import jwt from 'jsonwebtoken';

/**
 * Hash a high-entropy token using SHA-256 before database storage
 */
export const hashToken = (token) => {
  if (!token || typeof token !== 'string') return '';
  return crypto.createHash('sha256').update(token).digest('hex');
};

/**
 * Generate a cryptographically secure random token string
 */
export const generateSecureToken = (bytes = 48) => {
  return crypto.randomBytes(bytes).toString('hex');
};

/**
 * Sign a short-lived JWT Access Token
 * Explicitly sets algorithm, issuer, audience, and subject claims
 */
export const signAccessToken = (user) => {
  const secret = process.env.ACCESS_TOKEN_SECRET;
  if (!secret) {
    throw new Error('ACCESS_TOKEN_SECRET is not configured in environment variables');
  }

  const payload = {
    sub: user._id.toString(),
    role: user.role,
    name: user.name,
    email: user.email,
  };

  const options = {
    algorithm: 'HS256',
    expiresIn: process.env.ACCESS_TOKEN_EXPIRES_IN || '15m',
    issuer: process.env.JWT_ISSUER || 'yasha_naturals',
    audience: process.env.JWT_AUDIENCE || 'yasha_storefront_api',
  };

  return jwt.sign(payload, secret, options);
};

/**
 * Verify a JWT Access Token with permitted algorithms and expected claims
 */
export const verifyAccessToken = (token) => {
  const secret = process.env.ACCESS_TOKEN_SECRET;
  if (!secret) {
    throw new Error('ACCESS_TOKEN_SECRET is not configured in environment variables');
  }

  const options = {
    algorithms: ['HS256'],
    issuer: process.env.JWT_ISSUER || 'yasha_naturals',
    audience: process.env.JWT_AUDIENCE || 'yasha_storefront_api',
  };

  return jwt.verify(token, secret, options);
};

/**
 * Cookie options for the HttpOnly refresh token
 */
export const getRefreshCookieOptions = () => {
  const isProduction = process.env.NODE_ENV === 'production';
  const isSecure = process.env.COOKIE_SECURE === 'true' || isProduction;
  const sameSite = process.env.COOKIE_SAME_SITE || 'lax';

  return {
    httpOnly: true,
    secure: isSecure,
    sameSite: sameSite,
    path: '/api/auth', // Restricted to authentication endpoints
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in ms
  };
};

/**
 * Clear cookie options (must match name, path, and security flags)
 */
export const getClearCookieOptions = () => {
  const isProduction = process.env.NODE_ENV === 'production';
  const isSecure = process.env.COOKIE_SECURE === 'true' || isProduction;
  const sameSite = process.env.COOKIE_SAME_SITE || 'lax';

  return {
    httpOnly: true,
    secure: isSecure,
    sameSite: sameSite,
    path: '/api/auth',
  };
};
