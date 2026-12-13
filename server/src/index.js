import { validateEnvironment } from './config/env.js';
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import app from './app.js';

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    validateEnvironment();
    // 1. Connect to MongoDB
    await connectDB();

    // 2. Start HTTP server
    const server = app.listen(PORT, () => {
      console.log(`🚀 Yasha Storefront API running on http://localhost:${PORT}`);
      console.log(`📋 Health check available at http://localhost:${PORT}/api/health`);
    });

    // Handle graceful shutdown
    const handleShutdown = (signal) => {
      console.log(`\n🛑 Received ${signal}. Shutting down gracefully...`);
      server.close(async () => {
        await mongoose.disconnect();
        console.log('💤 HTTP server closed');
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => handleShutdown('SIGTERM'));
    process.on('SIGINT', () => handleShutdown('SIGINT'));
  } catch (error) {
    console.error('Server startup failed. Check environment validation and database connectivity.');
    process.exit(1);
  }
};

startServer();
