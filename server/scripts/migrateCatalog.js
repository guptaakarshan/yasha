import { connectDB } from '../src/config/db.js';
import mongoose from 'mongoose';
import { migrateCatalog } from '../src/services/catalogMigration.js';
try {
 if (process.env.NODE_ENV === 'production') throw new Error('Production migration requires a separately reviewed deployment');
 await connectDB();
 console.log(JSON.stringify(await migrateCatalog({ apply: process.argv.includes('--apply') }), null, 2));
} catch { console.error('Catalog migration failed; review database configuration and duplicate slugs/SKUs'); process.exitCode = 1; }
finally { await mongoose.disconnect(); }
