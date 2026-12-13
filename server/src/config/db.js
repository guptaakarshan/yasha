import mongoose from 'mongoose';

/**
 * Connect to MongoDB database (Atlas or local fallback)
 */
export const connectDB = async () => {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/yasha_storefront';
  const dbName = process.env.MONGODB_DB_NAME || 'yasha_storefront';

  try {
    const conn = await mongoose.connect(uri, {
      dbName,
      autoIndex: true,
      serverSelectionTimeoutMS: 8000,
    });

    console.log(`🌿 MongoDB Connected: ${conn.connection.host}/${conn.connection.name}`);
    return conn;
  } catch (error) {
    console.error(`❌ MongoDB Connection Error: ${error.message}`);
    // If Atlas connection fails (e.g. offline/network), provide clear feedback
    throw error;
  }
};

mongoose.connection.on('disconnected', () => {
  console.warn('⚠️  MongoDB connection lost. Reconnecting...');
});

mongoose.connection.on('error', (err) => {
  console.error('❌ MongoDB event error:', err);
});
