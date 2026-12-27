import mongoose from 'mongoose';
import logger from './logger.js';

const connectDB = async (uri = process.env.MONGO_URI) => {
  const { connection } = await mongoose.connect(uri, { serverSelectionTimeoutMS: 15_000 });
  logger.info({ host: connection.host, database: connection.name }, 'MongoDB connected');
  return connection;
};

export default connectDB;
