import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import apiRoutes from './routes/index.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';

const app = express();

// 1. Security Headers Middleware (Helmet)
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' }, // Allows Google OAuth popup postMessage communication
    contentSecurityPolicy: false, // Disabled for API server so React client can fetch
  })
);

// 2. CORS Configuration
const allowedOrigins = process.env.CLIENT_ORIGIN
  ? process.env.CLIENT_ORIGIN.split(',').map((o) => o.trim())
  : ['http://localhost:5173', 'http://localhost:5174'];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps, curl, tests, Postman)
      if (!origin) return callback(null, true);
      if (
        allowedOrigins.indexOf(origin) !== -1
      ) {
        return callback(null, true);
      }
      return callback(Object.assign(new Error('Origin not allowed'), { status: 403 }));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Idempotency-Key'],
  })
);

app.use((req, res, next) => {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    const origin = req.headers.origin;
    if ((origin && !allowedOrigins.includes(origin)) || (!origin && req.headers['sec-fetch-site'] === 'cross-site')) {
      return res.status(403).json({ success: false, error: 'Forbidden', message: 'Request origin is not allowed' });
    }
  }
  next();
});

// 3. Cookie Parser Middleware
app.use(cookieParser());

// 4. Body Parser Middleware with reasonable request-size limits
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// 5. Logger Middleware
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// 6. Root Welcome Route
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Welcome to Yasha Naturals Storefront Backend API',
    docs: '/api/health',
    endpoints: {
      health: 'GET /api/health',
      auth: {
        register: 'POST /api/auth/register',
        login: 'POST /api/auth/login',
        refresh: 'POST /api/auth/refresh',
        logout: 'POST /api/auth/logout',
        logoutAll: 'POST /api/auth/logout-all',
        me: 'GET /api/auth/me',
        forgotPassword: 'POST /api/auth/forgot-password',
        resetPassword: 'POST /api/auth/reset-password',
        changePassword: 'POST /api/auth/change-password',
      },
      products: 'GET /api/products',
      singleProduct: 'GET /api/products/:id',
      orders: 'POST /api/orders',
      myOrders: 'GET /api/orders/my-orders',
      wishlist: 'GET /api/wishlist/:userIdentifier',
    },
  });
});

// 7. Mount API Routes
app.use('/api', apiRoutes);

// 8. 404 & Centralized Error Handlers
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
