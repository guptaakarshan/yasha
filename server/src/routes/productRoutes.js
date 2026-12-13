import express from 'express';
import {
  getProducts,
  getProductById,
  getSimilarProducts,
  getCategoryStats,
  createProduct,
  updateProduct,
  deleteProduct,
} from '../controllers/productController.js';
import { authenticateUser, authorizeRoles } from '../middleware/authMiddleware.js';

const router = express.Router();

// Public catalog viewing
router.get('/', getProducts);
router.get('/stats/categories', getCategoryStats);
router.get('/:id', getProductById);
router.get('/:id/similar', getSimilarProducts);

// Admin-protected product management
router.post('/', authenticateUser, authorizeRoles('admin'), createProduct);
router.put('/:id', authenticateUser, authorizeRoles('admin'), updateProduct);
router.delete('/:id', authenticateUser, authorizeRoles('admin'), deleteProduct);

export default router;
