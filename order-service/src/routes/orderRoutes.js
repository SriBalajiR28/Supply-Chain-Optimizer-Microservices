const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const requireRoles = require('../middleware/roleMiddleware');
const {
  getAllOrders,
  getOrderById,
  createOrder,
  updateOrderStatus,
  cancelOrder,
  deleteOrder,
  getOrderStats,
} = require('../controllers/orderController');

const router = express.Router();

// All order routes require a valid JWT token
router.use(authMiddleware);

router.get('/stats', getOrderStats);                                                      // Read-only KPI stats for all roles
router.get('/', getAllOrders);                                                           // List orders for all roles
router.get('/:id', getOrderById);                                                        // View order details for all roles
router.post('/', requireRoles('ADMIN', 'SUPPLY_CHAIN_MANAGER'), createOrder);            // Only Admin & SCM can create orders
router.patch('/:id/status', requireRoles('ADMIN', 'SUPPLY_CHAIN_MANAGER', 'WAREHOUSE_MANAGER'), updateOrderStatus); // Warehouse Mgr can update shipping status
router.post('/:id/cancel', requireRoles('ADMIN', 'SUPPLY_CHAIN_MANAGER'), cancelOrder);  // Only Admin & SCM can cancel orders
router.delete('/:id', requireRoles('ADMIN'), deleteOrder);                               // Strictly Admin only

module.exports = router;
