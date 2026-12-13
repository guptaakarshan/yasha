import express from 'express';
import {
  adminProducts, adminProduct, createVariant, updateVariant, deleteVariant, adjustInventory,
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

router.get('/manage', authenticateUser, authorizeRoles('admin'), adminProducts);
router.get('/manage/:id', authenticateUser, authorizeRoles('admin'), adminProduct);
router.post('/:id/variants', authenticateUser, authorizeRoles('admin'), createVariant);
router.patch('/:id/variants/:variantId', authenticateUser, authorizeRoles('admin'), updateVariant);
router.delete('/:id/variants/:variantId', authenticateUser, authorizeRoles('admin'), deleteVariant);
router.post('/:id/variants/:variantId/inventory', authenticateUser, authorizeRoles('admin'), adjustInventory);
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
