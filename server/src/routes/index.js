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
    status: 'healthy',
    service: 'yasha-storefront-api',
    time: new Date().toISOString(),
  });
});

// Mounted resource routes
router.use('/auth', authRoutes);
router.use('/products', productRoutes);
router.use('/wishlist', wishlistRoutes);
router.use('/orders', orderRoutes);
router.use('/subscribers', subscriberRoutes);
router.use('/contacts', contactRoutes);

export default router;
