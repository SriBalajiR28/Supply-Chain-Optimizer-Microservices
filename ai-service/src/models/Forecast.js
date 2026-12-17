const mongoose = require('mongoose');

const forecastSchema = new mongoose.Schema(
  {
    sku: { type: String, required: true, uppercase: true, trim: true },
    productName: { type: String, required: true, trim: true },
    warehouseCode: { type: String, default: 'ALL', uppercase: true, trim: true },
    currentStock: { type: Number, required: true, min: 0 },
    recentSalesVolume: { type: Number, required: true, min: 0 },
    horizonDays: { type: Number, default: 30, min: 1 },
    predictedDemand: { type: Number, required: true, min: 0 },
    confidenceScore: { type: Number, required: true, min: 0, max: 100 },
    trend: {
      type: String,
      enum: ['SURGING', 'GROWING', 'STABLE', 'DECLINING'],
      default: 'STABLE',
    },
    riskLevel: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
      default: 'LOW',
    },
    dailyProjection: [
      {
        label: String,
        expectedDemand: Number,
      },
    ],
    aiSummary: { type: String, required: true },
    modelUsed: { type: String, default: 'gemini-2.5-flash' },
    createdBy: { type: String, default: 'system' },
  },
  {
    timestamps: true,
    collection: 'forecasts',
  }
);

module.exports = mongoose.model('Forecast', forecastSchema);
