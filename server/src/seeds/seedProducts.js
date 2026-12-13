import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import Product from '../models/Product.js';
import { SEED_PRODUCTS } from './data.js';

const seedDatabase = async () => {
  try {
    await connectDB();

    console.log('🌱 Starting MongoDB database seeding...');

    // Clean existing products
    await Product.deleteMany({});
    console.log('🧹 Cleaned existing products collection');

    // Enrich products with gallery images if missing
    const enrichedProducts = SEED_PRODUCTS.map((prod) => {
      const gallery = [
        { id: 'overview', label: 'OVERVIEW', src: prod.image },
        {
          id: 'harvest',
          label: 'RAW HARVEST',
          src: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBxLAOTTjmhBa06d1BqsxPYyogAwbDhkrY55mVnQwyHNiwYkPB0DR6iq1JGI1UF95SnGXSXXbjX054ez3U31iXWti8SBhGQ5trpOGGiphVPBCOWsi2LncOpqa3YC5pFz_iOKIP6wjD2gg5X8Jans7DVmNIprLoSa-15op5JMH6GUmf1Cj77x7gkfpcA3nLCkyvYbH3bj61olXszQVcTb8Q5RU6lOJgL7mqQh29hTeFiSgpYP4CLuxab',
        },
        {
          id: 'granite',
          label: 'STONE CRUSH',
          src: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAwGVZkQqh6a76cJpbBl8kwy0SGnfcQuUID7iHmI33xoBdWEcBlgK_vOARq_2BRqYAnj-RaCSW5N5j1brxD4G_h_yoIX7xRzuF625GMk2yR0hyKdgAreAqnJ4Kl8HLXyFdoqVi5QNpQ8T2kA73M_9eD5tqnVTHSJpzf3kbB_93Tdg4n_MJp5D-_TjRglPo-CBpQHHpUzgHrzWboUfy7ukZfc5aubxhiHNXnrxGbmzyfvupuYK1tr-HR',
        },
        {
          id: 'culinary',
          label: 'CULINARY USE',
          src: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDShuENREWs3FTnIa3qB08-JGrqul3yWoJzQ-_fxWySlsI7C2PM3_u6LtrNrTEmeTW2PJhT-xRpIsKSuLQjaZjgbDvX58CwILGdhdTHISR8UZo1bfERrc92Ri0V8WVhJdTWdv8RzNJbIgvIrP0KX2-ZDtt5SFToXGNHd2pKZXdUsGM1tf7rv9QvjGj6dYF8WJJATgvgt8oTZMZfMjiNxovq_7COveOSmzYmz8qzvy83L7HVutoC4P7S1wl0PWa280-sgg',
        },
      ];

      return {
        ...prod,
        galleryImages: prod.galleryImages || gallery,
      };
    });

    const inserted = await Product.insertMany(enrichedProducts);
    console.log(`✅ Successfully seeded ${inserted.length} artisanal products into MongoDB!`);

    const stats = await Product.aggregate([
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]);
    console.log('📊 Category Breakdown in MongoDB:', stats);

    await mongoose.connection.close();
    console.log('🔒 Database connection closed. Seeding complete!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Seeding failed with error:', error);
    process.exit(1);
  }
};

seedDatabase();
