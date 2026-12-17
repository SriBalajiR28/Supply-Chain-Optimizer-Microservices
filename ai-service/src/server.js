require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const morgan = require('morgan');

const connectDB = require('./config/db');
const { startEurekaClient } = require('./config/eureka');
const seedAiDataIfEmpty = require('./config/seedAiData');
const aiRoutes = require('./routes/aiRoutes');

const app = express();
const PORT = Number(process.env.PORT || 8085);

// Security headers, JSON parsing, and request logging (CORS is centralized in api-gateway)
app.use(helmet());
app.use(express.json());
app.use(morgan('dev'));

/** Health probe polled by Eureka and the launcher script. */
app.get('/health', (req, res) => {
  res.json({ status: 'UP', service: 'ai-service', port: PORT });
});

// Mount AI endpoints at /ai (api-gateway rewrites /api/ai/* -> /ai/*)
app.use('/ai', aiRoutes);

/**
 * Connects to MongoDB, seeds initial AI records, starts Express on port 8085,
 * and registers ai-service with Eureka.
 */
async function bootstrap() {
  await connectDB();
  await seedAiDataIfEmpty();

  app.listen(PORT, () => {
    console.log(`[ai-service] Running on http://localhost:${PORT}`);
    startEurekaClient(PORT);
  });
}

bootstrap();
