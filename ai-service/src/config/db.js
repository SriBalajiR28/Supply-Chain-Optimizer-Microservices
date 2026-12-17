const mongoose = require('mongoose');

/**
 * Connects ai-service to MongoDB ("supply_chain_db") to persist AI forecasts and recommendations.
 */
async function connectDB() {
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/supply_chain_db';
  try {
    await mongoose.connect(uri);
    console.log(`[ai-service] Connected to MongoDB: ${uri}`);
  } catch (error) {
    console.error('[ai-service] MongoDB connection error:', error.message);
    process.exit(1);
  }
}

module.exports = connectDB;
