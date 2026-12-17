const axios = require('axios');
const { getServiceUrl } = require('../config/eureka');

/**
 * Resolves inventory-service and order-service base URLs via Eureka with localhost fallbacks.
 */
function resolveServiceUrls() {
  return {
    inventoryBase: getServiceUrl(
      'INVENTORY-SERVICE',
      process.env.INVENTORY_SERVICE_URL || 'http://localhost:8083'
    ),
    orderBase: getServiceUrl(
      'ORDER-SERVICE',
      process.env.ORDER_SERVICE_URL || 'http://localhost:8084'
    ),
  };
}

/**
 * Implements the "Retrieval" step of Real-Time Context-Augmented Generation:
 * fetches live inventory items, low-stock alerts, products, and order stats concurrently
 * from inventory-service and order-service via Eureka before calling Gemini.
 *
 * @param {string} authHeader Bearer JWT forwarded to downstream services
 */
async function fetchSupplyChainContext(authHeader) {
  const { inventoryBase, orderBase } = resolveServiceUrls();
  const headers = authHeader ? { Authorization: authHeader } : {};

  // Query all telemetry endpoints in parallel; Promise.allSettled prevents one failure from blocking others
  const [inventoryRes, lowStockRes, productsRes, orderStatsRes, ordersRes] = await Promise.allSettled([
    axios.get(`${inventoryBase}/api/inventory`, { headers, timeout: 5000 }),
    axios.get(`${inventoryBase}/api/inventory/low-stock`, { headers, timeout: 5000 }),
    axios.get(`${inventoryBase}/api/products`, { headers, timeout: 5000 }),
    axios.get(`${orderBase}/api/orders/stats`, { headers, timeout: 5000 }),
    axios.get(`${orderBase}/api/orders`, { headers, timeout: 5000 }),
  ]);

  return {
    inventory: inventoryRes.status === 'fulfilled' ? inventoryRes.value.data : [],
    lowStockAlerts: lowStockRes.status === 'fulfilled' ? lowStockRes.value.data : [],
    products: productsRes.status === 'fulfilled' ? productsRes.value.data : [],
    orderStats: orderStatsRes.status === 'fulfilled' ? orderStatsRes.value.data : {},
    orders: ordersRes.status === 'fulfilled' ? ordersRes.value.data : [],
  };
}

/**
 * Calls inventory-service POST /api/inventory/restock to add stock when requested via AI Copilot chat.
 */
async function restockInventoryItem({ sku, warehouseCode, quantity, reason }, authHeader) {
  const { inventoryBase } = resolveServiceUrls();
  const response = await axios.post(
    `${inventoryBase}/api/inventory/restock`,
    { sku, warehouseCode, quantity, reason },
    {
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
      timeout: 8000,
    }
  );
  return response.data;
}

module.exports = {
  fetchSupplyChainContext,
  restockInventoryItem,
};
