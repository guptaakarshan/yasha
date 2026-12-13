import checkoutRoutes,{settingsRouter} from './checkoutRoutes.js';
import addressRoutes from './addressRoutes.js';
import cartRoutes from './cartRoutes.js';
import mongoose from 'mongoose';
import express from 'express';
import authRoutes from './authRoutes.js';
import productRoutes from './productRoutes.js';
import wishlistRoutes from './wishlistRoutes.js';
import orderRoutes from './orderRoutes.js';
import subscriberRoutes from './subscriberRoutes.js';
import contactRoutes from './contactRoutes.js';

const router = express.Router();

// Health check endpoint
router.get('/health', (req, res) => {
  res.json({
    success: true,
    status: 'healthy',
    service: 'yasha-storefront-api',
    time: new Date().toISOString(),
  });
});

router.get('/ready', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) throw new Error('Disconnected');
    await mongoose.connection.db.admin().ping({ maxTimeMS: 1000 });
    res.json({ success: true, status: 'ready' });
  } catch {
    res.status(503).json({ success: false, error: 'DatabaseUnavailable', message: 'Database is not ready' });
  }
});
// Mounted resource routes
router.use('/auth', authRoutes);
router.use('/products', productRoutes);
router.use('/cart', cartRoutes);
router.use('/wishlist', wishlistRoutes);
router.use('/addresses', addressRoutes);
router.use('/checkout', checkoutRoutes);
router.use('/store-settings', settingsRouter);
router.use('/orders', orderRoutes);
router.use('/subscribers', subscriberRoutes);
router.use('/contacts', contactRoutes);

export default router;
