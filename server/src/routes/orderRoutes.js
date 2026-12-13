import express from 'express';
import {
  createOrder,
  getOrderByNumber,
  getMyOrders,
  getAllOrders,
  updateOrderStatus,
} from '../controllers/orderController.js';
import {
  authenticateUser,
  optionalAuthenticateUser,
  authorizeRoles,
} from '../middleware/authMiddleware.js';

const router = express.Router();

// Customer routes
router.post('/', optionalAuthenticateUser, createOrder);
router.get('/my-orders', authenticateUser, getMyOrders);
router.get('/:orderNumber', authenticateUser, getOrderByNumber);

// Admin-only order management
router.get('/', authenticateUser, authorizeRoles('admin'), getAllOrders);
router.patch('/:orderNumber/status', authenticateUser, authorizeRoles('admin'), updateOrderStatus);

export default router;
