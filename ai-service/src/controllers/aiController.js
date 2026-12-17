const Forecast = require('../models/Forecast');
const Recommendation = require('../models/Recommendation');
const { fetchSupplyChainContext } = require('../services/contextFetcher');
const {
  computeTopSellingProducts,
  processChatActions,
} = require('../services/chatActionService');
const {
  generateDemandForecast,
  generateReorderRecommendation,
  generateChatResponse,
} = require('../services/geminiService');

/**
 * POST /ai/forecast — Fetches live supply chain context, generates a demand forecast,
 * and saves the result in the MongoDB "forecasts" collection.
 */
async function createForecast(req, res) {
  try {
    const { sku, productName, warehouseCode, currentStock, recentSalesVolume, horizonDays, seasonalityFactor } =
      req.body;

    if (!sku || !productName || currentStock == null || recentSalesVolume == null) {
      return res.status(400).json({
        error: 'sku, productName, currentStock, and recentSalesVolume are required',
      });
    }

    const supplyContext = await fetchSupplyChainContext(req.authToken);
    const aiResult = await generateDemandForecast(
      {
        sku: sku.trim().toUpperCase(),
        productName: productName.trim(),
        warehouseCode: warehouseCode || 'ALL',
        currentStock: Number(currentStock),
        recentSalesVolume: Number(recentSalesVolume),
        horizonDays: Number(horizonDays || 30),
        seasonalityFactor: seasonalityFactor || 'Normal',
      },
      supplyContext
    );

    const saved = await Forecast.create({
      sku: sku.trim().toUpperCase(),
      productName: productName.trim(),
      warehouseCode: (warehouseCode || 'ALL').toUpperCase(),
      currentStock: Number(currentStock),
      recentSalesVolume: Number(recentSalesVolume),
      horizonDays: Number(horizonDays || 30),
      predictedDemand: aiResult.predictedDemand,
      confidenceScore: aiResult.confidenceScore,
      trend: aiResult.trend,
      riskLevel: aiResult.riskLevel,
      dailyProjection: aiResult.dailyProjection || [],
      aiSummary: aiResult.aiSummary,
      modelUsed: aiResult.modelUsed,
      createdBy: req.user?.email || 'system',
    });

    return res.status(201).json(saved);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

/**
 * GET /ai/forecasts — Returns the 30 most recent saved demand forecasts.
 */
async function getForecasts(req, res) {
  try {
    const forecasts = await Forecast.find().sort({ createdAt: -1 }).limit(30);
    return res.json(forecasts);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

/**
 * POST /ai/recommendation — Evaluates stock levels + supplier lead time via Gemini AI
 * and persists a reorder recommendation in the "recommendations" collection.
 */
async function createRecommendation(req, res) {
  try {
    const {
      sku,
      productName,
      warehouseCode,
      currentStock,
      reorderPoint,
      safetyStock,
      leadTimeDays,
      averageDailyDemand,
    } = req.body;

    if (!sku || !productName || !warehouseCode || currentStock == null || reorderPoint == null) {
      return res.status(400).json({
        error: 'sku, productName, warehouseCode, currentStock, and reorderPoint are required',
      });
    }

    const supplyContext = await fetchSupplyChainContext(req.authToken);
    const normalizedSku = sku.trim().toUpperCase();
    const topSelling = computeTopSellingProducts(supplyContext);
    const topSellerSkus = new Set(topSelling.slice(0, 2).map((p) => p.sku));
    const totalUnitsSold = Number(supplyContext.orderStats?.skuSales?.[normalizedSku] || 0);

    const aiResult = await generateReorderRecommendation(
      {
        sku: normalizedSku,
        productName: productName.trim(),
        warehouseCode: warehouseCode.trim().toUpperCase(),
        currentStock: Number(currentStock),
        reorderPoint: Number(reorderPoint),
        safetyStock: Number(safetyStock || 15),
        leadTimeDays: Number(leadTimeDays || 7),
        averageDailyDemand: averageDailyDemand != null ? Number(averageDailyDemand) : undefined,
      },
      supplyContext
    );

    const saved = await Recommendation.create({
      sku: normalizedSku,
      productName: productName.trim(),
      warehouseCode: warehouseCode.trim().toUpperCase(),
      currentStock: Number(currentStock),
      reorderPoint: Number(reorderPoint),
      recommendedOrderQty: aiResult.recommendedOrderQty,
      recommendedSafetyStock: aiResult.recommendedSafetyStock,
      estimatedStockoutDays: aiResult.estimatedStockoutDays,
      totalUnitsSold,
      isTopSeller: topSellerSkus.has(normalizedSku),
      urgency: aiResult.urgency,
      rationale: aiResult.rationale,
      actionPlan: aiResult.actionPlan || [],
      status: 'PENDING',
      modelUsed: aiResult.modelUsed,
      createdBy: req.user?.email || 'system',
    });

    return res.status(201).json(saved);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

/**
 * GET /ai/recommendations — Lists the 30 most recent reorder recommendations,
 * prioritized with pending & top-selling items first.
 */
async function getRecommendations(req, res) {
  try {
    const recommendations = await Recommendation.find()
      .sort({ isTopSeller: -1, totalUnitsSold: -1, updatedAt: -1 })
      .limit(30);
    return res.json(recommendations);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

/**
 * GET /ai/top-sellers — Returns products ranked by live order units sold alongside stock health.
 */
async function getTopSellers(req, res) {
  try {
    const supplyContext = await fetchSupplyChainContext(req.authToken);
    const ranked = computeTopSellingProducts(supplyContext);
    return res.json(ranked);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

/**
 * PATCH /ai/recommendations/:id/status — Approves, restocks, or dismisses an AI reorder plan (ADMIN/SCM only).
 */
async function updateRecommendationStatus(req, res) {
  try {
    const { status } = req.body;
    const allowed = ['PENDING', 'APPROVED', 'DISMISSED', 'RESTOCKED'];
    if (!status || !allowed.includes(status.toUpperCase())) {
      return res.status(400).json({ error: `Invalid status. Allowed: ${allowed.join(', ')}` });
    }

    const updated = await Recommendation.findByIdAndUpdate(
      req.params.id,
      { status: status.toUpperCase() },
      { new: true }
    );
    if (!updated) {
      return res.status(404).json({ error: 'Recommendation not found' });
    }
    return res.json(updated);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

/**
 * POST /ai/chat — Conversational Supply Chain Copilot endpoint grounded in live DB telemetry.
 * Executes requested restocks, syncs AI Reorder Recommendations with top-selling demand, and returns live updates.
 */
async function chatWithSupplyChainAi(req, res) {
  try {
    const { message, history = [] } = req.body;
    if (!message || !String(message).trim()) {
      return res.status(400).json({ error: 'Message is required' });
    }

    const cleanMessage = String(message).trim();
    let supplyContext = await fetchSupplyChainContext(req.authToken);

    const actionSummary = await processChatActions(
      cleanMessage,
      supplyContext,
      req.authToken,
      req.user?.email
    );

    // Refresh inventory snapshot if a restock occurred so Gemini sees the updated stock counts
    if (actionSummary.restockedItems.length > 0) {
      supplyContext = await fetchSupplyChainContext(req.authToken);
    }

    const result = await generateChatResponse(cleanMessage, history, supplyContext, actionSummary);
    const latestRecommendations = await Recommendation.find()
      .sort({ isTopSeller: -1, totalUnitsSold: -1, updatedAt: -1 })
      .limit(30);

    return res.json({
      reply: result.reply,
      modelUsed: result.modelUsed,
      actionsTaken: actionSummary.actionsTaken,
      restockedItems: actionSummary.restockedItems,
      topSellingProducts: actionSummary.topSellingProducts,
      recommendations: latestRecommendations,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

module.exports = {
  createForecast,
  getForecasts,
  createRecommendation,
  getRecommendations,
  getTopSellers,
  updateRecommendationStatus,
  chatWithSupplyChainAi,
};
