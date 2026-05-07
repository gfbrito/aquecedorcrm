import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import http from 'http';
import routes from './routes/index.js';
import pool from './config/database.js';
import redis from './config/redis.js';
import { initSockets } from './sockets/index.js';
import { setupQueues } from './queues/index.js';
import * as Sentry from '@sentry/node';
import { nodeProfilingIntegration } from '@sentry/profiling-node';
import client from 'prom-client';
import logger from './utils/logger.js';
import { globalLimiter } from './middlewares/rateLimiter.js';

// Security Boot Validation
const JWT_SECRET = process.env['JWT_SECRET'];
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  logger.error('[Boot] FATAL: JWT_SECRET must be at least 32 characters long. Check your .env file.');
  process.exit(1);
}

const AI_TOKEN_MASTER_KEY = process.env['AI_TOKEN_MASTER_KEY'];
if (!AI_TOKEN_MASTER_KEY || !/^[0-9a-fA-F]{64}$/.test(AI_TOKEN_MASTER_KEY)) {
  logger.error('[Boot] FATAL: AI_TOKEN_MASTER_KEY must be a 64-character hex string (32 bytes). Check your .env.');
  process.exit(1);
}

import { requestIdMiddleware } from './middlewares/request-id.middleware.js';

const app = express();
const server = http.createServer(app);

// Request tracking must be as early as possible
app.use(requestIdMiddleware);

// Sentry Initialization
Sentry.init({
  dsn: process.env['SENTRY_DSN'],
  integrations: [
    nodeProfilingIntegration(),
  ],
  tracesSampleRate: 1.0, 
  profilesSampleRate: 1.0,
});

// Sentry Request Handler must be the first middleware
Sentry.setupExpressErrorHandler(app);

// Prometheus Metrics Setup
const collectDefaultMetrics = client.collectDefaultMetrics;
collectDefaultMetrics({ register: client.register });

// Initialize WebSockets
initSockets(server);

const PORT = parseInt(process.env['BACKEND_PORT'] || '3000', 10);

let ALLOWED_ORIGINS = process.env['ALLOWED_ORIGINS'];

if (process.env['NODE_ENV'] === 'production') {
  if (!ALLOWED_ORIGINS) {
    logger.error('[Boot] FATAL: ALLOWED_ORIGINS must be defined in production. Check your .env.');
    process.exit(1);
  }
} else {
  // Development default
  ALLOWED_ORIGINS = ALLOWED_ORIGINS || 'http://localhost:5173';
}

const originsArray = ALLOWED_ORIGINS.split(',').map(o => o.trim());

// Global middlewares
app.use(helmet());
app.use(cors({
  origin: originsArray.length === 1 ? originsArray[0] : originsArray,
  credentials: true,
}));
import { httpRequestDuration } from './utils/metrics.js';

app.use(morgan('combined'));

// HTTP Metrics Middleware
app.use((req: Request, res: Response, next: NextFunction) => {
  const start = process.hrtime();
  res.on('finish', () => {
    const elapsed = process.hrtime(start);
    const durationInSeconds = elapsed[0] + elapsed[1] / 1e9;
    
    // Normalize route to avoid high cardinality (remove IDs etc.)
    const route = req.route ? req.route.path : req.path;
    
    httpRequestDuration.observe(
      { method: req.method, route, status: res.statusCode },
      durationInSeconds
    );
  });
  next();
});

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Rate Limiting
app.use('/api', globalLimiter);

// Health check
app.get('/health', async (req: Request, res: Response) => {
  try {
    await pool.query('SELECT 1');
    const redisStatus = redis.status;
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      services: {
        database: 'connected',
        redis: redisStatus === 'ready' ? 'connected' : redisStatus,
      },
    });
  } catch (err: any) {
    res.status(503).json({
      status: 'error',
      error: err.message,
    });
  }
});
// Prometheus endpoint
app.get('/metrics', async (req: Request, res: Response) => {
  try {
    res.set('Content-Type', client.register.contentType);
    res.end(await client.register.metrics());
  } catch (ex) {
    res.status(500).end(ex);
  }
});

// API routes
app.use('/api', routes);

// 404 handler
app.use((req: Request, res: Response) => {
  res.status(404).json({ error: 'Rota não encontrada' });
});

// Global error handler
app.use((err: any, req: Request, res: Response, _next: NextFunction) => {
  logger.error(err, '[Server] Unhandled error');
  res.status(500).json({ error: 'Erro interno do servidor' });
});

// Setup background queue consumers
setupQueues().then(() => {
  server.listen(PORT, '0.0.0.0', () => {
    logger.info(`[Server] Backend running on port ${PORT}`);
    logger.info(`[Server] Environment: ${process.env['NODE_ENV'] || 'development'}`);
  });
}).catch(err => {
  logger.error(err, '[Server] Failed to setup queues');
  process.exit(1);
});

export default app;
