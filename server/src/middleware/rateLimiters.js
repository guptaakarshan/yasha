import rateLimit from 'express-rate-limit';

/**
 * Strict Rate Limiter for Authentication endpoints (Login, Register, Forgot Password)
 * Helps mitigate credential stuffing and brute-force attacks
 */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 15, // Limit each IP to 15 requests per window
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: 'TooManyRequests',
    message: 'Too many authentication attempts from this IP. Please try again after 15 minutes.',
  },
  skip: (req) => process.env.NODE_ENV === 'test', // Skip in automated test suites
});

/**
 * Rate Limiter for Token Refresh requests
 */
export const refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60, // 60 refresh requests per 15 minutes
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: 'TooManyRequests',
    message: 'Too many session refresh requests. Please wait before retrying.',
  },
  skip: (req) => process.env.NODE_ENV === 'test',
});
