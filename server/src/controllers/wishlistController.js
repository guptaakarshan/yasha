import Wishlist from '../models/Wishlist.js';
import Product from '../models/Product.js';

/**
 * @desc Get user's saved wishlist items
 * @route GET /api/wishlist/:userIdentifier
 */
export const getWishlist = async (req, res, next) => {
  try {
    const { userIdentifier } = req.params;

    let wishlist = await Wishlist.findOne({ userIdentifier });

    if (!wishlist) {
      wishlist = await Wishlist.create({
        userIdentifier,
        productIds: [],
      });
    }

    // Populate full product details for the saved ids
    const products = await Product.find({
      id: { $in: wishlist.productIds },
    });

    res.json({
      success: true,
      userIdentifier,
      productIds: wishlist.productIds,
      items: products,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc Toggle a product in/out of user's wishlist
 * @route POST /api/wishlist/:userIdentifier/toggle
 */
export const toggleWishlistItem = async (req, res, next) => {
  try {
    const { userIdentifier } = req.params;
    const { productId } = req.body;

    if (!productId) {
      return res.status(400).json({
        success: false,
        message: 'productId is required',
      });
    }

    let wishlist = await Wishlist.findOne({ userIdentifier });

    if (!wishlist) {
      wishlist = new Wishlist({
        userIdentifier,
        productIds: [productId],
      });
      await wishlist.save();

      return res.json({
        success: true,
        action: 'added',
        productIds: wishlist.productIds,
      });
    }

    const exists = wishlist.productIds.includes(productId);
    if (exists) {
      wishlist.productIds = wishlist.productIds.filter((id) => id !== productId);
    } else {
      wishlist.productIds.push(productId);
    }

    await wishlist.save();

    res.json({
      success: true,
      action: exists ? 'removed' : 'added',
      productIds: wishlist.productIds,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc Sync whole wishlist from local state
 * @route PUT /api/wishlist/:userIdentifier
 */
export const syncWishlist = async (req, res, next) => {
  try {
    const { userIdentifier } = req.params;
    const { productIds } = req.body;

    if (!Array.isArray(productIds)) {
      return res.status(400).json({
        success: false,
        message: 'productIds must be an array of strings',
      });
    }

    const wishlist = await Wishlist.findOneAndUpdate(
      { userIdentifier },
      { productIds },
      { upsert: true, new: true }
    );

    res.json({
      success: true,
      productIds: wishlist.productIds,
    });
  } catch (error) {
    next(error);
  }
};
