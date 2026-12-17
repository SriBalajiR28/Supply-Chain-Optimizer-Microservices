require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const morgan = require('morgan');

const connectDB = require('./config/db');
const { startEurekaClient } = require('./config/eureka');
const seedOrdersIfEmpty = require('./config/seedOrders');
const orderRoutes = require('./routes/orderRoutes');

const app = express();
const PORT = Number(process.env.PORT || 8084);

// Security headers, JSON body parsing, and HTTP request logging
// (CORS is intentionally omitted here because api-gateway handles CORS centrally)
app.use(helmet());
app.use(express.json());
app.use(morgan('dev'));

/**
 * Health check endpoint polled by Eureka and the startup launcher.
 */
app.get('/health', (req, res) => {
  res.json({ status: 'UP', service: 'order-service', port: PORT });
});

// Mount all /api/orders routes
app.use('/api/orders', orderRoutes);

/**
 * Connects to MongoDB, seeds sample orders if empty, starts Express on port 8084,
 * and registers order-service with the Eureka discovery server.
 */
async function bootstrap() {
  await connectDB();
  await seedOrdersIfEmpty();

  app.listen(PORT, () => {
    console.log(`[order-service] Running on http://localhost:${PORT}`);
    startEurekaClient(PORT);
  });
}

bootstrap();
