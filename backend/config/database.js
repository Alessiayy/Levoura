import mongoose from 'mongoose';
export async function connectDatabase(uri=process.env.MONGODB_URI){if(!uri)throw new Error('MONGODB_URI is required. Copy .env.example to .env and add your MongoDB Atlas connection string.');mongoose.set('strictQuery',true);await mongoose.connect(uri,{serverSelectionTimeoutMS:10000,maxPoolSize:10,autoIndex:process.env.NODE_ENV!=='production'});return mongoose.connection;}
export async function disconnectDatabase(){await mongoose.disconnect();}
