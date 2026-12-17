const crypto = require('crypto');
const Order = require('../models/Order');
const {
  deductStock,
  restockInventory,
  fetchProductBySku,
} = require('../services/inventoryClient');

/**
 * Generates a unique human-readable order reference (e.g., ORD-20261212-A1B2C3D4).
 */
function generateOrderNumber() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const shortUuid = crypto.randomUUID().split('-')[0].toUpperCase();
  return `ORD-${datePart}-${shortUuid}`;
}

/**
 * GET /api/orders — Lists orders sorted newest-first, with optional status/warehouse filters.
 */
async function getAllOrders(req, res) {
  try {
    const { status, warehouseCode } = req.query;
    const filter = {};
    if (status) filter.status = status.toUpperCase();
    if (warehouseCode) filter.warehouseCode = warehouseCode.toUpperCase();

    const orders = await Order.find(filter).sort({ createdAt: -1 });
    return res.json(orders);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

/**
 * GET /api/orders/:id — Fetches a single order document by MongoDB ObjectId.
 */
async function getOrderById(req, res) {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }
    return res.json(order);
  } catch (error) {
    return res.status(400).json({ error: 'Invalid order identifier' });
  }
}

/**
 * POST /api/orders — Creates a new fulfillment order:
 * 1) Validates fields & enriches each SKU line item from inventory-service,
 * 2) Deducts stock from the selected warehouse in inventory-service,
 * 3) Saves the order in MongoDB (rolling back any deducted items if an error occurs).
 */
async function createOrder(req, res) {
  // Tracks items already deducted so we can roll them back if a later item fails
  const deductedItems = [];
  try {
    const { customerName, customerEmail, warehouseCode, items, priority, shippingAddress, notes } = req.body;

    if (!customerName || !customerEmail || !warehouseCode || !shippingAddress || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Missing required order fields or items' });
    }

    const normalizedWarehouse = warehouseCode.trim().toUpperCase();
    const enrichedItems = [];

    // Look up product pricing and name from Spring Boot inventory-service for each ordered line
    for (const item of items) {
      const sku = String(item.sku || '').trim().toUpperCase();
      const quantity = Number(item.quantity);
      if (!sku || !Number.isFinite(quantity) || quantity < 1) {
        return res.status(400).json({ error: `Invalid item payload for SKU: ${item.sku}` });
      }

      let productInfo = null;
      try {
        productInfo = await fetchProductBySku(sku, req.authToken);
      } catch (lookupErr) {
        if (lookupErr.response && lookupErr.response.status === 404) {
          return res.status(404).json({ error: `Product not found for SKU: ${sku}` });
        }
      }

      const unitPrice = item.unitPrice != null ? Number(item.unitPrice) : Number(productInfo?.unitPrice || 0);
      const productName = item.productName || productInfo?.name || sku;
      const productId = item.productId || productInfo?.id || '';

      enrichedItems.push({
        productId,
        sku,
        productName,
        quantity,
        unitPrice,
        lineTotal: Math.round(unitPrice * quantity * 100) / 100,
      });
    }

    // Deduct stock for every line item in inventory-service before persisting the order
    for (const line of enrichedItems) {
      await deductStock(
        {
          sku: line.sku,
          warehouseCode: normalizedWarehouse,
          quantity: line.quantity,
          reason: 'Order fulfillment reservation',
        },
        req.authToken
      );
      deductedItems.push(line);
    }

    const totalAmount =
      Math.round(enrichedItems.reduce((sum, item) => sum + item.lineTotal, 0) * 100) / 100;

    const order = await Order.create({
      orderNumber: generateOrderNumber(),
      customerName: customerName.trim(),
      customerEmail: customerEmail.trim().toLowerCase(),
      warehouseCode: normalizedWarehouse,
      items: enrichedItems,
      totalAmount,
      status: 'CONFIRMED',
      priority: priority || 'STANDARD',
      shippingAddress: shippingAddress.trim(),
      notes: notes || '',
      createdBy: req.user?.email || 'system',
    });

    return res.status(201).json(order);
  } catch (error) {
    // Compensating transaction: restock any items that were deducted before the failure
    for (const item of deductedItems) {
      try {
        await restockInventory(
          {
            sku: item.sku,
            warehouseCode: String(req.body.warehouseCode || '').trim().toUpperCase(),
            quantity: item.quantity,
            reason: 'Order creation rollback',
          },
          req.authToken
        );
      } catch (rollbackErr) {
        console.error('[order-service] Stock rollback failed:', rollbackErr.message);
      }
    }

    const status = error.response?.status || 500;
    const message = error.response?.data?.error || error.message || 'Failed to create order';
    return res.status(status).json({ error: message });
  }
}

/**
 * PATCH /api/orders/:id/status — Transitions an order's fulfillment status.
 * Automatically restores stock in inventory-service if transitioned to CANCELLED.
 */
async function updateOrderStatus(req, res) {
  try {
    const { status } = req.body;
    const allowed = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'];
    if (!status || !allowed.includes(status.toUpperCase())) {
      return res.status(400).json({ error: `Invalid status. Allowed: ${allowed.join(', ')}` });
    }

    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const nextStatus = status.toUpperCase();
    if (order.status === 'CANCELLED' && nextStatus !== 'CANCELLED') {
      return res.status(400).json({ error: 'Cancelled orders cannot be reopened' });
    }

    // Restore deducted inventory units when an active order is cancelled
    if (nextStatus === 'CANCELLED' && order.status !== 'CANCELLED') {
      for (const item of order.items) {
        await restockInventory(
          {
            sku: item.sku,
            warehouseCode: order.warehouseCode,
            quantity: item.quantity,
            reason: `Order ${order.orderNumber} cancelled`,
          },
          req.authToken
        );
      }
    }

    order.status = nextStatus;
    const updated = await order.save();
    return res.json(updated);
  } catch (error) {
    const status = error.response?.status || 500;
    return res.status(status).json({ error: error.response?.data?.error || error.message });
  }
}

/**
 * POST /api/orders/:id/cancel — Convenience endpoint that delegates to updateOrderStatus with CANCELLED.
 */
async function cancelOrder(req, res) {
  req.body = { status: 'CANCELLED' };
  return updateOrderStatus(req, res);
}

/**
 * DELETE /api/orders/:id — Permanently deletes an order record (ADMIN only).
 */
async function deleteOrder(req, res) {
  try {
    const deleted = await Order.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Order not found' });
    }
    return res.status(204).send();
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

/**
 * GET /api/orders/stats — Computes aggregate order count, active orders, revenue,
 * status counts, and per-SKU sales volume (consumed by Dashboard, Inventory Feign client, and AI Service).
 */
async function getOrderStats(req, res) {
  try {
    const orders = await Order.find();
    const totalOrders = orders.length;
    const activeOrders = orders.filter((o) => !['DELIVERED', 'CANCELLED'].includes(o.status)).length;
    const totalRevenue =
      Math.round(
        orders
          .filter((o) => o.status !== 'CANCELLED')
          .reduce((sum, o) => sum + Number(o.totalAmount || 0), 0) * 100
      ) / 100;

    // Count orders grouped by lifecycle status
    const statusBreakdown = orders.reduce((acc, o) => {
      acc[o.status] = (acc[o.status] || 0) + 1;
      return acc;
    }, {});

    // Sum units sold per SKU across non-cancelled orders for AI demand forecasting
    const skuSales = {};
    for (const order of orders) {
      if (order.status === 'CANCELLED') continue;
      for (const item of order.items) {
        skuSales[item.sku] = (skuSales[item.sku] || 0) + item.quantity;
      }
    }

    return res.json({
      totalOrders,
      activeOrders,
      totalRevenue,
      statusBreakdown,
      skuSales,
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

module.exports = {
  getAllOrders,
  getOrderById,
  createOrder,
  updateOrderStatus,
  cancelOrder,
  deleteOrder,
  getOrderStats,
};
