import mongoose from 'mongoose';
import {connectDB} from '../src/config/db.js';
import {databaseConfig} from '../src/config/env.js';
import StoreSettings from '../src/models/StoreSettings.js';
import {settingsSchema} from '../src/validators/checkoutValidators.js';
import {developmentCheckoutRules} from '../src/seeds/checkoutDevelopmentRules.js';
try{
 if(process.env.NODE_ENV!=='development')throw new Error('Development settings seed only');
 const {dbName}=databaseConfig();if(/prod|live/i.test(dbName)||process.env.SEED_DEVELOPMENT_DB!==dbName)throw new Error('Confirm the development database with SEED_DEVELOPMENT_DB');
 const rules=settingsSchema.parse(developmentCheckoutRules);
 await connectDB({autoIndex:false,autoCreate:false});
 if(mongoose.connection.name!==process.env.SEED_DEVELOPMENT_DB)throw new Error('Database confirmation mismatch');
 await StoreSettings.createIndexes();
 const result=await StoreSettings.updateOne({environment:'development'},{$setOnInsert:{environment:'development',approvedForProduction:false,source:'development-example',rules,revision:0}},{upsert:true});
 const current=await StoreSettings.findOne({environment:'development'}).lean();
 console.log(JSON.stringify({database:mongoose.connection.name,environment:'development',created:result.upsertedCount===1,preserved:result.upsertedCount!==1,pins:current.rules.serviceablePins,shippingPaise:current.rules.methods[0]?.shippingPaise,freeShippingAbovePaise:current.rules.methods[0]?.freeShippingAbovePaise}));
}catch{console.error('Development checkout settings seed failed; verify environment/database connectivity.');process.exitCode=1;}finally{await mongoose.disconnect();}
