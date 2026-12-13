import express from 'express';
import {
  getWishlist,
  toggleWishlistItem,
  syncWishlist,
} from '../controllers/wishlistController.js';

import { authenticateUser } from '../middleware/authMiddleware.js';

const router = express.Router();
router.use(authenticateUser);
router.param('userIdentifier', (req, res, next, identifier) => {
  if (identifier !== req.user._id.toString()) {
    return res.status(403).json({ success: false, message: 'You cannot access this wishlist.' });
  }
  next();
});

router.get('/:userIdentifier', getWishlist);
router.post('/:userIdentifier/toggle', toggleWishlistItem);
router.put('/:userIdentifier', syncWishlist);

export default router;
