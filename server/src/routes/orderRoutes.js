import express from 'express';
import rateLimit from 'express-rate-limit';
import {
  cancelOrder, createOrder, getOrderByNumber, getMyOrders, getAllOrders, retryConfirmationEmail, updateOrderStatus, verifyCollection,
} from '../controllers/orderController.js';
import { authenticateUser, authorizeRoles } from '../middleware/authMiddleware.js';

const router = express.Router();
const optionalAuth = (req, res, next) => req.headers.authorization ? authenticateUser(req, res, next) : next();
const admin = [authenticateUser, authorizeRoles('admin')];
router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
router.use(rateLimit({ windowMs: 60000, limit: 60, standardHeaders: true, legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { success: false, error: 'TooManyRequests', message: 'Too many order requests. Please wait a minute.' } }));

router.post('/', authenticateUser, createOrder);
router.get('/my-orders', authenticateUser, getMyOrders);
router.get('/:orderNumber', optionalAuth, getOrderByNumber);
router.post('/:orderNumber/cancel', optionalAuth, cancelOrder);

router.get('/', ...admin, getAllOrders);
router.patch('/:orderNumber/status', ...admin, updateOrderStatus);
router.patch('/:orderNumber/payment', ...admin, verifyCollection);
router.post('/:orderNumber/confirmation-email/retry', ...admin, retryConfirmationEmail);

export default router;
