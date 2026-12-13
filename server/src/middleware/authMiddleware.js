import User from '../models/User.js';
import { verifyAccessToken } from '../utils/tokenUtils.js';

/**
 * Authentication Middleware: Protects endpoints by validating JWT Access Token
 */
export const authenticateUser = async (req, res, next) => {
  try {
    let token = null;

    // 1. Extract Bearer Token from Authorization Header
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized',
        message: 'Authentication token missing. Please sign in.',
      });
    }

    // 2. Verify token signature & required claims
    let decoded;
    try {
      decoded = verifyAccessToken(token);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return res.status(401).json({
          success: false,
          error: 'TokenExpired',
          message: 'Access token expired. Please refresh your session.',
        });
      }
      return res.status(401).json({
        success: false,
        error: 'InvalidToken',
        message: 'Invalid authentication token.',
      });
    }

    // 3. Verify user still exists & is active
    const user = await User.findById(decoded.sub).select('+passwordHash');
    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'UserNotFound',
        message: 'The user belonging to this token no longer exists.',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        error: 'AccountDeactivated',
        message: 'Your account has been deactivated. Please contact support.',
      });
    }

    // 4. Check if user changed password after the token was issued
    if (decoded.iat && user.changedPasswordAfter(decoded.iat)) {
      return res.status(401).json({
        success: false,
        error: 'TokenInvalidated',
        message: 'User recently changed password. Please sign in again.',
      });
    }

    // 5. Attach user object and token issued timestamp to request context
    req.user = user;
    req.authIat = decoded.iat;
    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Optional Authentication: Attaches req.user if a valid token is provided,
 * otherwise proceeds as unauthenticated/guest without failing.
 */
export const optionalAuthenticateUser = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      try {
        const decoded = verifyAccessToken(token);
        const user = await User.findById(decoded.sub);
        if (user && user.isActive && (!decoded.iat || !user.changedPasswordAfter(decoded.iat))) {
          req.user = user;
        }
      } catch (err) {
        // Silently continue for optional auth
      }
    }
    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Role-based Authorization Middleware: Enforces permissions based on user role
 */
export const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized',
        message: 'Authentication required for this resource.',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: 'Forbidden',
        message: `Forbidden: Access restricted to [${allowedRoles.join(', ')}] role(s).`,
      });
    }

    next();
  };
};
