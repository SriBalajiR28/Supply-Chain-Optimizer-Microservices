const mongoose = require('mongoose');

/**
 * Connects order-service to the shared MongoDB database ("supply_chain_db")
 * using Mongoose. Exits the process if the initial database connection fails.
 */
async function connectDB() {
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/supply_chain_db';
  try {
    await mongoose.connect(uri);
    console.log(`[order-service] Connected to MongoDB: ${uri}`);
  } catch (error) {
    console.error('[order-service] MongoDB connection error:', error.message);
    process.exit(1);
  }
}

module.exports = connectDB;
