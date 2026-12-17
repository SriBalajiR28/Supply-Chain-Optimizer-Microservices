const Recommendation = require('../models/Recommendation');
const { restockInventoryItem } = require('./contextFetcher');

/**
 * Ranks all inventory items by units sold from order-service stats so the AI Copilot
 * and AI Reorder Recommendations panel can highlight which products sell the most.
 */
function computeTopSellingProducts(supplyContext) {
  const skuSales = supplyContext.orderStats?.skuSales || {};
  const inventory = supplyContext.inventory || [];
  const products = supplyContext.products || [];

  const productBySku = new Map(products.map((p) => [p.sku, p]));

  return inventory
    .map((item) => {
      const unitsSold = Number(skuSales[item.sku] || 0);
      const product = productBySku.get(item.sku);
      return {
        sku: item.sku,
        productName: item.productName,
        warehouseCode: item.warehouseCode,
        unitsSold,
        quantityAvailable: item.quantityAvailable,
        reorderPoint: item.reorderPoint,
        safetyStock: item.safetyStock,
        status: item.status,
        unitPrice: item.unitPrice,
        revenueEstimate: Math.round(unitsSold * Number(item.unitPrice || 0) * 100) / 100,
        leadTimeDays: product?.leadTimeDays || 7,
        supplierName: product?.supplierName || 'Primary Supplier',
      };
    })
    .sort((a, b) => b.unitsSold - a.unitsSold || a.quantityAvailable - b.quantityAvailable);
}

/**
 * Extracts an explicit restock quantity from natural-language text while ignoring
 * numbers embedded in SKUs (e.g., SKU-1002) or model names (e.g., iPhone 16, S25, 55", 60", M4).
 */
function extractRestockQuantity(message) {
  const cleaned = message
    .replace(/sku[-\s]*\d+/gi, ' ')
    .replace(/\b(iphone\s*\d+|s\d+|m\d+|15-inch|256gb|5g|4k|55"|60")\b/gi, ' ');

  const explicitMatch =
    cleaned.match(/(?:by|add|with|qty|quantity|order|restock|refill|replenish)\s*(\d{1,4})\b/i) ||
    cleaned.match(/\b(\d{1,4})\s*(?:units?|pcs|items?|qty)\b/i);

  if (explicitMatch) {
    const qty = Number(explicitMatch[1]);
    if (Number.isFinite(qty) && qty >= 1 && qty <= 5000) {
      return qty;
    }
  }
  return null;
}

/**
 * Finds which inventory items the user's chat message targets (by SKU, product keywords, or all low stock).
 */
function resolveTargetItems(message, inventory, lowStockAlerts) {
  const lower = message.toLowerCase();

  // Check explicit SKU match first (e.g., SKU-1002 or 1002)
  const skuMatch = message.match(/sku[-\s]*(\d{4})/i);
  if (skuMatch) {
    const targetSku = `SKU-${skuMatch[1]}`;
    const exact = inventory.filter((i) => i.sku === targetSku);
    if (exact.length > 0) return exact;
  }

  // Check product name keyword match (e.g., "iphone", "samsung", "galaxy", "chair", "desk", "macbook", "sony", "tv", "phone", "furniture")
  const matchedByName = inventory.filter((item) => {
    const words = item.productName
      .toLowerCase()
      .split(/[\s()"'-]+/)
      .filter((w) => w.length >= 4 && !['inch', '256gb', 'smart'].includes(w));
    return words.some((w) => lower.includes(w));
  });
  if (matchedByName.length > 0) return matchedByName;

  // Category fallback for "phone" / "furniture"
  if (/\b(phone|phones|smartphone|mobile)\b/i.test(lower)) {
    const phones = inventory.filter((i) => /smartphone/i.test(i.category || '') || /iphone|samsung/i.test(i.productName));
    if (phones.length > 0) return phones;
  }
  if (/\b(furniture|chair|desk)\b/i.test(lower)) {
    const furn = inventory.filter((i) => /furniture/i.test(i.category || '') || /chair|desk/i.test(i.productName));
    if (furn.length > 0) return furn;
  }

  // Default to all low-stock / out-of-stock items when user says "restock low stock" or "restock all"
  return lowStockAlerts.length > 0 ? lowStockAlerts : [];
}

/**
 * Syncs Recommendation documents in MongoDB with live sales velocity and low-stock urgency,
 * and executes real restocks against inventory-service when requested in chat.
 */
async function processChatActions(message, supplyContext, authHeader, userEmail) {
  const lower = message.toLowerCase();
  const topSellingProducts = computeTopSellingProducts(supplyContext);
  const topSellerSkus = new Set(topSellingProducts.slice(0, 2).map((p) => p.sku));
  const salesMap = new Map(topSellingProducts.map((p) => [p.sku, p]));

  const actionsTaken = [];
  const restockedItems = [];

  // Keep existing recommendations enriched with live sales velocity & top-seller flags
  const existingRecs = await Recommendation.find();
  for (const rec of existingRecs) {
    const stats = salesMap.get(rec.sku);
    if (stats) {
      rec.totalUnitsSold = stats.unitsSold;
      rec.isTopSeller = topSellerSkus.has(rec.sku);
      await rec.save();
    }
  }

  const wantsRestock = /\b(restock|replenish|refill|add stock|order stock|restock low)\b/i.test(lower);
  const wantsTopOrRec = /\b(sell\s*more|sells?\s*more|best\s*sell|top\s*sell|most\s*sold|popular|recommend|suggestion|reorder|low\s*stock|priority)\b/i.test(
    lower
  );

  if (wantsRestock) {
    const targets = resolveTargetItems(message, supplyContext.inventory || [], supplyContext.lowStockAlerts || []);
    const explicitQty = extractRestockQuantity(message);

    for (const item of targets) {
      const stats = salesMap.get(item.sku);
      const existingPending = await Recommendation.findOne({ sku: item.sku, warehouseCode: item.warehouseCode }).sort({
        createdAt: -1,
      });

      const qtyToAdd =
        explicitQty ||
        existingPending?.recommendedOrderQty ||
        Math.max(30, item.reorderPoint * 2 - item.quantityAvailable);

      try {
        const updatedInv = await restockInventoryItem(
          {
            sku: item.sku,
            warehouseCode: item.warehouseCode,
            quantity: qtyToAdd,
            reason: `Restocked via Gemini Copilot chat by ${userEmail || 'operator'}`,
          },
          authHeader
        );

        restockedItems.push({
          sku: item.sku,
          productName: item.productName,
          warehouseCode: item.warehouseCode,
          addedQty: qtyToAdd,
          newQuantity: updatedInv.quantityAvailable,
          newStatus: updatedInv.status,
        });

        const nextStatus = updatedInv.status === 'IN_STOCK' ? 'RESTOCKED' : 'PENDING';
        const nextUrgency = updatedInv.status === 'IN_STOCK' ? 'LOW' : 'MEDIUM';
        const unitsSold = stats?.unitsSold || 0;
        const estDays = Math.max(1, Math.floor(updatedInv.quantityAvailable / Math.max(1, Math.ceil(unitsSold / 30) || 2)));

        if (existingPending) {
          existingPending.currentStock = updatedInv.quantityAvailable;
          existingPending.restockedQty = (existingPending.restockedQty || 0) + qtyToAdd;
          existingPending.status = nextStatus;
          existingPending.urgency = nextUrgency;
          existingPending.estimatedStockoutDays = estDays;
          existingPending.totalUnitsSold = unitsSold;
          existingPending.isTopSeller = topSellerSkus.has(item.sku);
          existingPending.rationale = `Restocked +${qtyToAdd} units in ${item.warehouseCode} via Copilot Chat. Updated stock is ${updatedInv.quantityAvailable} units (${updatedInv.status}).`;
          await existingPending.save();
        } else {
          await Recommendation.create({
            sku: item.sku,
            productName: item.productName,
            warehouseCode: item.warehouseCode,
            currentStock: updatedInv.quantityAvailable,
            reorderPoint: item.reorderPoint,
            recommendedOrderQty: qtyToAdd,
            recommendedSafetyStock: item.safetyStock || 15,
            estimatedStockoutDays: estDays,
            totalUnitsSold: unitsSold,
            isTopSeller: topSellerSkus.has(item.sku),
            restockedQty: qtyToAdd,
            urgency: nextUrgency,
            rationale: `Restocked +${qtyToAdd} units in ${item.warehouseCode} via Copilot Chat. Updated stock is ${updatedInv.quantityAvailable} units (${updatedInv.status}).`,
            actionPlan: [
              `Restocked +${qtyToAdd} units into ${item.warehouseCode} via Copilot`,
              `Verified updated stock level (${updatedInv.quantityAvailable} units - ${updatedInv.status})`,
            ],
            status: nextStatus,
            modelUsed: 'copilot-action',
            createdBy: userEmail || 'system',
          });
        }

        if (!actionsTaken.includes('RESTOCKED')) actionsTaken.push('RESTOCKED');
        if (!actionsTaken.includes('UPDATED_RECOMMENDATIONS')) actionsTaken.push('UPDATED_RECOMMENDATIONS');
      } catch (err) {
        console.warn(`[ai-service] Copilot restock failed for ${item.sku}:`, err.response?.data?.error || err.message);
      }
    }
  } else if (wantsTopOrRec) {
    // Ensure top-selling & low-stock items have up-to-date AI Reorder Recommendations in MongoDB
    const candidates = [
      ...topSellingProducts.filter((p) => p.status !== 'IN_STOCK' || topSellerSkus.has(p.sku)),
    ].slice(0, 4);

    for (const item of candidates) {
      const existing = await Recommendation.findOne({
        sku: item.sku,
        warehouseCode: item.warehouseCode,
        status: 'PENDING',
      });

      const dailyDemand = Math.max(1, Math.round(item.unitsSold / 15) || 2);
      const targetOrderQty = Math.max(20, item.reorderPoint * 2 + item.safetyStock - item.quantityAvailable);
      const stockoutDays = Math.max(1, Math.floor(item.quantityAvailable / dailyDemand));
      const urgency =
        item.status === 'OUT_OF_STOCK'
          ? 'CRITICAL'
          : item.status === 'LOW_STOCK'
            ? 'HIGH'
            : 'MEDIUM';

      if (existing) {
        existing.currentStock = item.quantityAvailable;
        existing.totalUnitsSold = item.unitsSold;
        existing.isTopSeller = topSellerSkus.has(item.sku);
        await existing.save();
      } else if (item.status !== 'IN_STOCK' || topSellerSkus.has(item.sku)) {
        await Recommendation.create({
          sku: item.sku,
          productName: item.productName,
          warehouseCode: item.warehouseCode,
          currentStock: item.quantityAvailable,
          reorderPoint: item.reorderPoint,
          recommendedOrderQty: targetOrderQty,
          recommendedSafetyStock: Math.max(item.safetyStock || 15, dailyDemand * 5),
          estimatedStockoutDays: stockoutDays,
          totalUnitsSold: item.unitsSold,
          isTopSeller: topSellerSkus.has(item.sku),
          urgency,
          rationale: `${topSellerSkus.has(item.sku) ? 'High-selling SKU' : 'Tracked SKU'} (${item.unitsSold} units sold) in ${item.warehouseCode} with ${item.quantityAvailable} units left vs reorder point ${item.reorderPoint}.`,
          actionPlan: [
            `Prioritize PO of ${targetOrderQty} units with ${item.supplierName}`,
            `Monitor ${item.warehouseCode} stock against ${item.leadTimeDays}-day supplier lead time`,
          ],
          status: 'PENDING',
          modelUsed: 'copilot-top-seller-sync',
          createdBy: userEmail || 'system',
        });
      }
    }
    if (!actionsTaken.includes('UPDATED_RECOMMENDATIONS')) {
      actionsTaken.push('UPDATED_RECOMMENDATIONS');
    }
  }

  return {
    actionsTaken,
    restockedItems,
    topSellingProducts,
  };
}

module.exports = {
  computeTopSellingProducts,
  processChatActions,
};
