import { RateLimiterRedis } from 'rate-limiter-flexible';
import { Redis } from 'ioredis';
import logger from '../utils/logger.js';

const redisConn = new Redis({
  host: process.env['REDIS_HOST'] || 'localhost',
  port: parseInt(process.env['REDIS_PORT'] || '6379', 10),
  enableReadyCheck: true,
  maxRetriesPerRequest: null,
});

redisConn.on('error', (err: any) => {
  logger.error(err, '[RateLimiter] Redis connection error');
});

// Outbound rate limiter: controls speed per tenant
export const outboundLimiter = new RateLimiterRedis({
  storeClient: redisConn,
  keyPrefix: 'ratelimit_outbound',
  points: 120, // Max for Enterprise
  duration: 60,
});

export default outboundLimiter;
