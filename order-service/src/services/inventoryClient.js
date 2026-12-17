const axios = require('axios');
const { getServiceUrl } = require('../config/eureka');

/**
 * Resolves the Spring Boot inventory-service URL dynamically via Eureka,
 * falling back to http://localhost:8083 if needed.
 */
function resolveInventoryUrl() {
  const fallback = process.env.INVENTORY_SERVICE_URL || 'http://localhost:8083';
  return getServiceUrl('INVENTORY-SERVICE', fallback);
}

/**
 * Calls Spring Boot inventory-service POST /api/inventory/deduct to reserve/subtract ordered units.
 *
 * @param {{ sku: string, warehouseCode: string, quantity: number, reason: string }} payload
 * @param {string} authHeader Bearer JWT header forwarded from the user request
 */
async function deductStock({ sku, warehouseCode, quantity, reason }, authHeader) {
  const baseUrl = resolveInventoryUrl();
  const response = await axios.post(
    `${baseUrl}/api/inventory/deduct`,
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

/**
 * Calls Spring Boot inventory-service POST /api/inventory/restock to restore stock
 * when an order is cancelled or rolled back after a partial failure.
 */
async function restockInventory({ sku, warehouseCode, quantity, reason }, authHeader) {
  const baseUrl = resolveInventoryUrl();
  const response = await axios.post(
    `${baseUrl}/api/inventory/restock`,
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

/**
 * Fetches master product metadata (name, unitPrice, id) by SKU from inventory-service.
 */
async function fetchProductBySku(sku, authHeader) {
  const baseUrl = resolveInventoryUrl();
  const response = await axios.get(`${baseUrl}/api/products/sku/${encodeURIComponent(sku)}`, {
    headers: { Authorization: authHeader },
    timeout: 8000,
  });
  return response.data;
}

module.exports = {
  deductStock,
  restockInventory,
  fetchProductBySku,
};
