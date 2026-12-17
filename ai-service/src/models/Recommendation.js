const mongoose = require('mongoose');

const recommendationSchema = new mongoose.Schema(
  {
    sku: { type: String, required: true, uppercase: true, trim: true },
    productName: { type: String, required: true, trim: true },
    warehouseCode: { type: String, required: true, uppercase: true, trim: true },
    currentStock: { type: Number, required: true, min: 0 },
    reorderPoint: { type: Number, required: true, min: 0 },
    recommendedOrderQty: { type: Number, required: true, min: 0 },
    recommendedSafetyStock: { type: Number, required: true, min: 0 },
    estimatedStockoutDays: { type: Number, required: true, min: 0 },
    totalUnitsSold: { type: Number, default: 0 },
    isTopSeller: { type: Boolean, default: false },
    restockedQty: { type: Number, default: 0 },
    urgency: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
      default: 'MEDIUM',
    },
    rationale: { type: String, required: true },
    actionPlan: { type: [String], default: [] },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'DISMISSED', 'RESTOCKED'],
      default: 'PENDING',
    },
    modelUsed: { type: String, default: 'gemini-2.5-flash' },
    createdBy: { type: String, default: 'system' },
  },
  {
    timestamps: true,
    collection: 'recommendations',
  }
);

module.exports = mongoose.model('Recommendation', recommendationSchema);
