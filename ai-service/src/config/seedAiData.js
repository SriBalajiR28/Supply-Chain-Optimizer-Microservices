const Forecast = require('../models/Forecast');
const Recommendation = require('../models/Recommendation');

/**
 * Seeds initial AI forecasts and reorder recommendations on first startup
 * so the Dashboard and AI Optimizer pages render sample insights right away.
 */
async function seedAiDataIfEmpty() {
  const forecastCount = await Forecast.countDocuments();
  if (forecastCount === 0) {
    await Forecast.insertMany([
      {
        sku: 'SKU-1002',
        productName: 'Samsung Galaxy S25 Ultra',
        warehouseCode: 'WH-WEST',
        currentStock: 22,
        recentSalesVolume: 75,
        horizonDays: 30,
        predictedDemand: 84,
        confidenceScore: 89,
        trend: 'GROWING',
        riskLevel: 'CRITICAL',
        dailyProjection: [
          { label: 'Week 1', expectedDemand: 19 },
          { label: 'Week 2', expectedDemand: 21 },
          { label: 'Week 3', expectedDemand: 22 },
          { label: 'Week 4', expectedDemand: 22 },
        ],
        aiSummary:
          'Samsung Galaxy S25 Ultra in WH-WEST is projected to require 84 units over 30 days against only 22 units on hand, creating an imminent stockout risk within 8 days.',
        modelUsed: 'gemini-2.5-flash',
        createdBy: 'scm@supplychain.ai',
      },
      {
        sku: 'SKU-1005',
        productName: 'MacBook Air M4 (15-inch)',
        warehouseCode: 'WH-EAST',
        currentStock: 9,
        recentSalesVolume: 18,
        horizonDays: 30,
        predictedDemand: 21,
        confidenceScore: 86,
        trend: 'STABLE',
        riskLevel: 'HIGH',
        dailyProjection: [
          { label: 'Week 1', expectedDemand: 5 },
          { label: 'Week 2', expectedDemand: 5 },
          { label: 'Week 3', expectedDemand: 5 },
          { label: 'Week 4', expectedDemand: 6 },
        ],
        aiSummary:
          '12-day supplier lead time combined with 9 remaining units puts WH-EAST at high risk of fulfillment delay for MacBook Air M4 (15-inch).',
        modelUsed: 'gemini-2.5-flash',
        createdBy: 'scm@supplychain.ai',
      },
    ]);
  }

  const recCount = await Recommendation.countDocuments();
  if (recCount === 0) {
    await Recommendation.insertMany([
      {
        sku: 'SKU-1002',
        productName: 'Samsung Galaxy S25 Ultra',
        warehouseCode: 'WH-WEST',
        currentStock: 22,
        reorderPoint: 35,
        recommendedOrderQty: 95,
        recommendedSafetyStock: 25,
        estimatedStockoutDays: 8,
        totalUnitsSold: 8,
        isTopSeller: true,
        urgency: 'CRITICAL',
        rationale:
          'Current stock (22) is below the 35-unit reorder point with a 4-day lead time and strong smartphone retail demand.',
        actionPlan: [
          'Place expedite PO for 95 units with Samsung Electronics',
          'Raise safety stock buffer in WH-WEST from 20 to 25 units',
          'Review pending EXPRESS orders containing SKU-1002',
        ],
        status: 'PENDING',
        modelUsed: 'gemini-2.5-flash',
        createdBy: 'scm@supplychain.ai',
      },
      {
        sku: 'SKU-1005',
        productName: 'MacBook Air M4 (15-inch)',
        warehouseCode: 'WH-EAST',
        currentStock: 9,
        reorderPoint: 15,
        recommendedOrderQty: 28,
        recommendedSafetyStock: 12,
        estimatedStockoutDays: 12,
        totalUnitsSold: 4,
        isTopSeller: false,
        urgency: 'HIGH',
        rationale:
          'Supplier Apple Distribution Inc has a 12-day lead time matching the remaining 12-day stockout runway.',
        actionPlan: [
          'Initiate immediate PO for 28 units for WH-EAST',
          'Allocate temporary transfer from safety reserve if urgent order arrives',
        ],
        status: 'PENDING',
        modelUsed: 'gemini-2.5-flash',
        createdBy: 'admin@supplychain.ai',
      },
    ]);
  }
}

module.exports = seedAiDataIfEmpty;
