const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const requireRoles = require('../middleware/roleMiddleware');
const {
  createForecast,
  getForecasts,
  createRecommendation,
  getRecommendations,
  getTopSellers,
  updateRecommendationStatus,
  chatWithSupplyChainAi,
} = require('../controllers/aiController');

const router = express.Router();

// Protect every /ai/* route with JWT verification
router.use(authMiddleware);

router.post('/forecast', requireRoles('ADMIN', 'SUPPLY_CHAIN_MANAGER', 'INVENTORY_MANAGER'), createForecast);            // Run demand forecast
router.get('/forecasts', getForecasts);                                                                                  // List saved forecasts
router.post('/recommendation', requireRoles('ADMIN', 'SUPPLY_CHAIN_MANAGER', 'INVENTORY_MANAGER'), createRecommendation); // Generate reorder plan
router.get('/recommendations', getRecommendations);                                                                      // List recommendations
router.get('/top-sellers', getTopSellers);                                                                               // Ranked top-selling SKUs
router.patch('/recommendations/:id/status', requireRoles('ADMIN', 'SUPPLY_CHAIN_MANAGER'), updateRecommendationStatus);   // Approve/dismiss PO plan
router.post('/chat', chatWithSupplyChainAi);                                                                             // Gemini Copilot chat

module.exports = router;
