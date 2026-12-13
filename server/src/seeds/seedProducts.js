import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { databaseConfig } from '../config/env.js';
import Product from '../models/Product.js';
import Variant from '../models/Variant.js';
import { seedDevelopmentCatalog,seedOptions } from '../services/developmentSeed.js';
try {
 if(process.env.NODE_ENV!=='development')throw new Error('Seed requires explicit NODE_ENV=development');
 const {dbName}=databaseConfig();
 if(/prod|production|live/i.test(dbName)||process.env.SEED_DEVELOPMENT_DB!==dbName)throw new Error('Set SEED_DEVELOPMENT_DB to the verified development database name');
 const options=seedOptions();const dryRun=process.argv.includes('--dry-run');
 await connectDB({autoIndex:false,autoCreate:false});
 if(mongoose.connection.name!==process.env.SEED_DEVELOPMENT_DB)throw new Error('Connected database differs from confirmation');
 if(!dryRun){await Product.createIndexes();await Variant.createIndexes();}
 console.log(JSON.stringify({database:mongoose.connection.name,dryRun,...await seedDevelopmentCatalog({...options,dryRun})},null,2));
}catch(error){console.error(`Development seed failed: ${['MongoServerSelectionError','MongoParseError'].includes(error.name)||error.code==='ETIMEOUT'?'Database connection unavailable':error.code===11000?'Duplicate catalog identifier; no existing record was overwritten':error.message}`);process.exitCode=1;}
finally{await mongoose.disconnect();}
