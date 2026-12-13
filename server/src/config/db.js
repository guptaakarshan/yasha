import { setServers } from 'node:dns/promises';
import mongoose from 'mongoose';
import { databaseConfig } from './env.js';

export async function connectDB({autoIndex=process.env.NODE_ENV!=='production',autoCreate=true}={}) {
  const { uri, dbName } = databaseConfig();
  if(process.env.NODE_ENV!=='test' && process.env.MONGODB_DNS_SERVERS){
    setServers(process.env.MONGODB_DNS_SERVERS.split(',').map(value=>value.trim()));
  }
  return mongoose.connect(uri, { dbName, autoIndex, autoCreate, serverSelectionTimeoutMS: 8000 });
}
