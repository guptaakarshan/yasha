import { validWishlist } from '../services/shopping.js';
import express from 'express';
import {
  getWishlist,
  toggleWishlistItem,
  syncWishlist,
} from '../controllers/wishlistController.js';

import { authenticateUser } from '../middleware/authMiddleware.js';

const router = express.Router();
router.post('/validate', async(req,res,next)=>{try{res.json({success:true,productIds:await validWishlist(req.body.productIds)});}catch(e){if(e.name==='ZodError'){e.status=400;e.message='Invalid wishlist';}next(e);}});
router.use((_req,res,next)=>{res.set('Cache-Control','no-store');next();},authenticateUser);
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
