const { GoogleGenerativeAI } = require('@google/generative-ai');

/**
 * Initializes and returns the configured Google Gemini generative model client.
 * Returns null if GEMINI_API_KEY is missing or left as the sample placeholder,
 * allowing callers to switch seamlessly to the statistical fallback engine.
 */
function getGeminiModel() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'your_google_gemini_api_key_here') {
    return null;
  }
  const genAI = new GoogleGenerativeAI(apiKey);
  const modelName = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  return {
    modelName,
    model: genAI.getGenerativeModel({ model: modelName }),
  };
}

/**
 * Strips optional Markdown code fences (```json ... ```) from LLM output and parses JSON.
 *
 * @param {string} text raw Gemini response string
 * @returns {Object} parsed JSON payload
 */
function extractJson(text) {
  const cleaned = text.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
  return JSON.parse(cleaned);
}

/**
 * Generates a structured multi-week demand forecast for a SKU using Google Gemini
 * augmented with live low-stock and order-sales telemetry (with statistical fallback).
 *
 * @param {Object} input SKU, currentStock, recentSalesVolume, horizonDays, seasonalityFactor
 * @param {Object} supplyContext live inventory and order data from contextFetcher
 */
async function generateDemandForecast(input, supplyContext) {
  const {
    sku,
    productName,
    warehouseCode = 'ALL',
    currentStock,
    recentSalesVolume,
    horizonDays = 30,
    seasonalityFactor = 'Normal',
  } = input;

  const gemini = getGeminiModel();
  if (gemini) {
    try {
      const prompt = `You are an expert AI Supply Chain Demand Planner.
Analyze the following SKU metrics and live warehouse context, then return ONLY valid JSON (no markdown fences) matching the exact schema below.

SKU: ${sku}
Product Name: ${productName}
Warehouse: ${warehouseCode}
Current Available Stock: ${currentStock} units
Recent 30-day Sales Volume: ${recentSalesVolume} units
Forecast Horizon: ${horizonDays} days
Seasonality / Market Signal: ${seasonalityFactor}
Live Low-Stock Items Count: ${supplyContext.lowStockAlerts?.length || 0}
Order SKU Sales Map: ${JSON.stringify(supplyContext.orderStats?.skuSales || {})}

Required JSON schema:
{
  "predictedDemand": <integer>,
  "confidenceScore": <integer 50-99>,
  "trend": "SURGING" | "GROWING" | "STABLE" | "DECLINING",
  "riskLevel": "LOW" | "MEDIUM" | "HIGH" | "CRITICAL",
  "dailyProjection": [
    { "label": "Week 1", "expectedDemand": <integer> },
    { "label": "Week 2", "expectedDemand": <integer> },
    { "label": "Week 3", "expectedDemand": <integer> },
    { "label": "Week 4", "expectedDemand": <integer> }
  ],
  "aiSummary": "<concise 2-3 sentence actionable explanation>"
}`;

      const result = await gemini.model.generateContent(prompt);
      const parsed = extractJson(result.response.text());
      return {
        ...parsed,
        modelUsed: gemini.modelName,
      };
    } catch (error) {
      console.warn('[ai-service] Gemini forecast fallback triggered:', error.message);
    }
  }

  // Deterministic analytical fallback when GEMINI_API_KEY is not configured or unavailable
  const multiplier =
    seasonalityFactor.toLowerCase().includes('peak') || seasonalityFactor.toLowerCase().includes('high')
      ? 1.25
      : seasonalityFactor.toLowerCase().includes('low')
        ? 0.85
        : 1.08;
  const dailyRate = Math.max(1, recentSalesVolume / 30);
  const predictedDemand = Math.max(1, Math.round(dailyRate * horizonDays * multiplier));
  const coverageRatio = currentStock / Math.max(1, predictedDemand);

  let riskLevel = 'LOW';
  if (coverageRatio < 0.35) riskLevel = 'CRITICAL';
  else if (coverageRatio < 0.7) riskLevel = 'HIGH';
  else if (coverageRatio < 1.05) riskLevel = 'MEDIUM';

  const trend = multiplier > 1.15 ? 'SURGING' : multiplier > 1.0 ? 'GROWING' : 'STABLE';
  const weeklyBase = Math.max(1, Math.round(predictedDemand / 4));

  return {
    predictedDemand,
    confidenceScore: 84,
    trend,
    riskLevel,
    dailyProjection: [
      { label: 'Week 1', expectedDemand: Math.round(weeklyBase * 0.92) },
      { label: 'Week 2', expectedDemand: weeklyBase },
      { label: 'Week 3', expectedDemand: Math.round(weeklyBase * 1.04) },
      { label: 'Week 4', expectedDemand: Math.max(1, predictedDemand - weeklyBase * 3 + Math.round(weeklyBase * 0.04)) },
    ],
    aiSummary: `Projected ${predictedDemand} units of demand over the next ${horizonDays} days for ${productName} (${sku}) based on ${recentSalesVolume} recent units sold and ${seasonalityFactor} market conditions. Current stock (${currentStock} units) indicates ${riskLevel} stockout risk.`,
    modelUsed: 'statistical-fallback',
  };
}

/**
 * Computes optimal reorder quantity, target safety stock, estimated stockout days,
 * urgency level, and an actionable replenishment plan using Gemini or statistical fallback.
 */
async function generateReorderRecommendation(input, supplyContext) {
  const {
    sku,
    productName,
    warehouseCode,
    currentStock,
    reorderPoint,
    safetyStock = 15,
    leadTimeDays = 7,
    averageDailyDemand,
  } = input;

  const estDailyDemand = Number(averageDailyDemand) > 0 ? Number(averageDailyDemand) : Math.max(2, Math.round((reorderPoint || 20) / 7));
  const gemini = getGeminiModel();

  if (gemini) {
    try {
      const prompt = `You are a Senior Supply Chain Inventory Optimization AI.
Evaluate the following inventory item and return ONLY valid JSON (no markdown fences).

SKU: ${sku}
Product Name: ${productName}
Warehouse: ${warehouseCode}
Current Stock: ${currentStock}
Current Reorder Point: ${reorderPoint}
Current Safety Stock: ${safetyStock}
Supplier Lead Time (days): ${leadTimeDays}
Estimated Daily Demand: ${estDailyDemand} units/day
Total Active Orders in System: ${supplyContext.orderStats?.activeOrders || 0}

Required JSON schema:
{
  "recommendedOrderQty": <integer>,
  "recommendedSafetyStock": <integer>,
  "estimatedStockoutDays": <integer>,
  "urgency": "LOW" | "MEDIUM" | "HIGH" | "CRITICAL",
  "rationale": "<2 sentence rationale referencing lead time, demand velocity, and buffer>",
  "actionPlan": ["<step 1>", "<step 2>", "<step 3>"]
}`;

      const result = await gemini.model.generateContent(prompt);
      const parsed = extractJson(result.response.text());
      return {
        ...parsed,
        modelUsed: gemini.modelName,
      };
    } catch (error) {
      console.warn('[ai-service] Gemini recommendation fallback triggered:', error.message);
    }
  }

  const estimatedStockoutDays = Math.max(0, Math.floor(currentStock / Math.max(1, estDailyDemand)));
  const leadTimeDemand = estDailyDemand * leadTimeDays;
  const recommendedSafetyStock = Math.max(safetyStock, Math.round(leadTimeDemand * 0.5));
  const targetStock = leadTimeDemand * 2 + recommendedSafetyStock;
  const recommendedOrderQty = Math.max(0, Math.round(targetStock - currentStock));

  let urgency = 'LOW';
  if (currentStock <= 0 || estimatedStockoutDays <= Math.max(2, Math.floor(leadTimeDays / 2))) {
    urgency = 'CRITICAL';
  } else if (currentStock <= reorderPoint || estimatedStockoutDays <= leadTimeDays) {
    urgency = 'HIGH';
  } else if (currentStock <= reorderPoint * 1.4) {
    urgency = 'MEDIUM';
  }

  return {
    recommendedOrderQty,
    recommendedSafetyStock,
    estimatedStockoutDays,
    urgency,
    rationale: `At an estimated burn rate of ${estDailyDemand} units/day and a ${leadTimeDays}-day supplier lead time, ${warehouseCode} has ${estimatedStockoutDays} days of runway for ${sku}. Ordering ${recommendedOrderQty} units restores cycle stock plus a ${recommendedSafetyStock}-unit safety buffer.`,
    actionPlan: [
      `Issue purchase order for ${recommendedOrderQty} units of ${sku} to supplier immediately`,
      `Adjust safety stock threshold in ${warehouseCode} to ${recommendedSafetyStock} units`,
      `Monitor inbound shipment ETA against the ${estimatedStockoutDays}-day stockout window`,
    ],
    modelUsed: 'statistical-fallback',
  };
}

/**
 * Answers natural-language Supply Chain Copilot questions grounded in real-time
 * warehouse inventory, low-stock alerts, order stats, and the last 6 chat messages.
 *
 * @param {string} message user's natural-language question
 * @param {Array<{ role: string, content: string }>} history recent chat turns
 * @param {Object} supplyContext live telemetry fetched from peer microservices
 */
async function generateChatResponse(message, history, supplyContext, actionSummary = {}) {
  const gemini = getGeminiModel();
  const { actionsTaken = [], restockedItems = [], topSellingProducts = [] } = actionSummary;

  const inventorySnapshot = (supplyContext.inventory || []).slice(0, 12).map((i) => ({
    sku: i.sku,
    productName: i.productName,
    warehouse: i.warehouseCode,
    qty: i.quantityAvailable,
    reorderPoint: i.reorderPoint,
    status: i.status,
  }));

  const lowStockSnapshot = (supplyContext.lowStockAlerts || []).map((i) => ({
    sku: i.sku,
    productName: i.productName,
    warehouse: i.warehouseCode,
    qty: i.quantityAvailable,
    reorderPoint: i.reorderPoint,
    status: i.status,
  }));

  const orders = Array.isArray(supplyContext.orders) ? supplyContext.orders : [];
  const warehouseDemand = {};
  for (const inv of supplyContext.inventory || []) {
    const wh = inv.warehouseCode || 'UNKNOWN';
    if (!warehouseDemand[wh]) {
      warehouseDemand[wh] = {
        warehouse: wh,
        totalUnitsInStock: 0,
        lowStockCount: 0,
        activeOrders: 0,
        totalOrders: 0,
        orderedUnits: 0,
        orderRevenue: 0,
      };
    }
    warehouseDemand[wh].totalUnitsInStock += Number(inv.quantityAvailable || 0);
    if (inv.status && inv.status !== 'IN_STOCK') {
      warehouseDemand[wh].lowStockCount += 1;
    }
  }
  for (const order of orders) {
    const wh = order.warehouseCode || 'UNKNOWN';
    if (!warehouseDemand[wh]) {
      warehouseDemand[wh] = {
        warehouse: wh,
        totalUnitsInStock: 0,
        lowStockCount: 0,
        activeOrders: 0,
        totalOrders: 0,
        orderedUnits: 0,
        orderRevenue: 0,
      };
    }
    warehouseDemand[wh].totalOrders += 1;
    if (order.status !== 'CANCELLED') {
      warehouseDemand[wh].orderRevenue =
        Math.round((warehouseDemand[wh].orderRevenue + Number(order.totalAmount || 0)) * 100) / 100;
      for (const item of order.items || []) {
        warehouseDemand[wh].orderedUnits += Number(item.quantity || 0);
      }
      if (order.status !== 'DELIVERED') {
        warehouseDemand[wh].activeOrders += 1;
      }
    }
  }

  if (gemini) {
    try {
      const conversationLines = (history || [])
        .slice(-6)
        .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
        .join('\n');

      const prompt = `You are the AI Supply Chain Copilot for the "AI-Driven Supply Chain Optimizer" platform.
Answer concisely, accurately, and operationally using the live telemetry and executed actions below.
If items were restocked or AI Reorder Recommendations were updated, confirm those exact numbers clearly.
If asked which product sells more, rank the top sellers by unitsSold and highlight any low-stock top seller that needs replenishment.

Executed Backend Actions This Turn:
${JSON.stringify({ actionsTaken, restockedItems }, null, 2)}

Top-Selling Products (Ranked by Order Units Sold):
${JSON.stringify(topSellingProducts.slice(0, 6), null, 2)}

Warehouse Order & Stock Demand Summary:
${JSON.stringify(Object.values(warehouseDemand), null, 2)}

Live Inventory Snapshot:
${JSON.stringify(inventorySnapshot, null, 2)}

Low-Stock & Out-of-Stock Alerts:
${JSON.stringify(lowStockSnapshot, null, 2)}

Order Telemetry:
${JSON.stringify(supplyContext.orderStats || {}, null, 2)}

Recent Conversation:
${conversationLines}

User Question: ${message}`;

      const result = await gemini.model.generateContent(prompt);
      return {
        reply: result.response.text(),
        modelUsed: gemini.modelName,
      };
    } catch (error) {
      console.warn('[ai-service] Gemini chat fallback triggered:', error.message);
    }
  }

  const parts = [];
  const lowerMsg = String(message || '').toLowerCase();
  const isOrderWarehouseQuery =
    /\b(order|orders|warehouse|warehouses|demand|revenue|active|shipping|fulfillment)\b/i.test(lowerMsg) &&
    !/\brestock\b/i.test(lowerMsg);
  const isLowStockQuery =
    /\b(low|critical|out of stock|out-of-stock|alert|alerts|threshold|stockout)\b/i.test(lowerMsg) &&
    !/\bsell(s|ing)?\s+more\b|\btop\s+sell|\brestock\b|\breplenish\b/i.test(lowerMsg);
  const isTopSellerOrRestockQuery =
    /\b(sell|sells|selling|top|best|popular|most|reorder|restock|replenish)\b/i.test(lowerMsg);

  const lowCount = lowStockSnapshot.length;
  const totalOrders = supplyContext.orderStats?.totalOrders ?? orders.length;
  const activeOrders = supplyContext.orderStats?.activeOrders ?? 0;
  const totalRevenue = Number(supplyContext.orderStats?.totalRevenue || 0);

  if (restockedItems.length > 0) {
    const restockSummary = restockedItems
      .map((r) => `${r.sku} (${r.productName} in ${r.warehouseCode}): +${r.addedQty} units added -> now ${r.newQuantity} units (${r.newStatus})`)
      .join('; ');
    parts.push(`Restock Completed & AI Reorder Recommendations Updated: ${restockSummary}.`);
  } else if (actionsTaken.includes('UPDATED_RECOMMENDATIONS')) {
    parts.push('AI Reorder Recommendations have been synced with the latest sales demand and low-stock priorities.');
  }

  if (isOrderWarehouseQuery) {
    const whLines = Object.values(warehouseDemand)
      .sort((a, b) => b.activeOrders - a.activeOrders || b.orderedUnits - a.orderedUnits)
      .map(
        (w) =>
          `• ${w.warehouse}: ${w.activeOrders} active order(s) (${w.totalOrders} total), ${w.orderedUnits} units ordered ($${w.orderRevenue.toLocaleString()}), ${w.totalUnitsInStock} units currently in stock (${w.lowStockCount} low-stock)`
      );
    const statusText = Object.entries(supplyContext.orderStats?.statusBreakdown || {})
      .map(([st, cnt]) => `${st}: ${cnt}`)
      .join(', ');

    parts.push(
      `Warehouse Order Demand Summary (${activeOrders} active of ${totalOrders} total orders, $${totalRevenue.toLocaleString()} revenue${statusText ? ` | ${statusText}` : ''}):\n${
        whLines.length ? whLines.join('\n') : 'No warehouse order records found.'
      }`
    );
  } else if (isLowStockQuery) {
    if (lowCount > 0) {
      const alertLines = lowStockSnapshot.map(
        (a) => `• ${a.sku} (${a.productName}) in ${a.warehouse}: ${a.qty} left (reorder at ${a.reorderPoint}, status: ${a.status})`
      );
      parts.push(`Low / Critical Stock Alerts (${lowCount}):\n${alertLines.join('\n')}`);
    } else {
      const tightestMargin = [...inventorySnapshot]
        .sort((a, b) => (a.qty - a.reorderPoint) - (b.qty - b.reorderPoint))
        .slice(0, 3)
        .map(
          (i) =>
            `• ${i.sku} (${i.productName}, ${i.warehouse}): ${i.qty} in stock (reorder point ${i.reorderPoint}, buffer +${i.qty - i.reorderPoint})`
        );
      parts.push(
        `No SKUs are currently below reorder thresholds (all ${inventorySnapshot.length} records are IN_STOCK).\nClosest SKUs to reorder threshold:\n${tightestMargin.join('\n')}`
      );
    }
  } else {
    if (topSellingProducts.length > 0) {
      const topLines = topSellingProducts
        .slice(0, 3)
        .map(
          (p, idx) =>
            `#${idx + 1} ${p.sku} ${p.productName} (${p.unitsSold} sold, $${Number(p.revenueEstimate || 0).toLocaleString()}, ${p.quantityAvailable} left in ${p.warehouseCode} — ${p.status})`
        )
        .join('\n');
      parts.push(`Top-Selling Products by Order Volume:\n${topLines}`);
    }

    if (lowCount > 0) {
      const topAlerts = lowStockSnapshot
        .slice(0, 3)
        .map((a) => `${a.sku} (${a.productName} in ${a.warehouse}: ${a.qty} left, reorder at ${a.reorderPoint})`)
        .join('; ');
      parts.push(`Needs Restock (${lowCount} low-stock alert(s)): ${topAlerts}.`);
    } else if (isTopSellerOrRestockQuery) {
      const tightestTop = [...topSellingProducts]
        .filter((p) => p.unitsSold > 0)
        .sort((a, b) => (a.quantityAvailable - a.reorderPoint) - (b.quantityAvailable - b.reorderPoint))[0];
      parts.push(
        `Restock Check: All ${inventorySnapshot.length} tracked SKUs are currently IN_STOCK.${
          tightestTop
            ? ` Closest fast-mover to its threshold is ${tightestTop.sku} (${tightestTop.productName}) with ${tightestTop.quantityAvailable} units vs reorder point ${tightestTop.reorderPoint}.`
            : ''
        }`
      );
    } else {
      parts.push(
        `Inventory & Orders Snapshot: All ${inventorySnapshot.length} tracked records are IN_STOCK (${activeOrders} active orders out of ${totalOrders} total, $${totalRevenue.toLocaleString()} revenue).`
      );
    }
  }

  return {
    reply: parts.join('\n\n'),
    modelUsed: 'statistical-fallback',
  };
}

module.exports = {
  generateDemandForecast,
  generateReorderRecommendation,
  generateChatResponse,
};
