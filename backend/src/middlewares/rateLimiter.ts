import { RateLimiterRedis } from 'rate-limiter-flexible';
import redis from '../config/redis.js';
import { Request, Response, NextFunction } from 'express';
import logger from '../utils/logger.js';

// 1. Global IP Limiter (Protection against basic DoS)
const globalLimiterRedis = new RateLimiterRedis({
  storeClient: redis,
  keyPrefix: 'ratelimit_global',
  points: 100, // 100 requests
  duration: 60 * 15, // per 15 minutes
});

export const globalLimiter = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await globalLimiterRedis.consume(req.ip as string);
    next();
  } catch (rejRes) {
    res.status(429).json({ error: 'Muitas requisições. Tente novamente mais tarde.' });
  }
};

// 2. Auth Limiter (Login/Register protection)
const authLimiterRedis = new RateLimiterRedis({
  storeClient: redis,
  keyPrefix: 'ratelimit_auth',
  points: 5, // 5 attempts
  duration: 60, // per 1 minute
});

export const authLimiter = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await authLimiterRedis.consume(req.ip as string);
    next();
  } catch (rejRes) {
    logger.warn({ ip: req.ip }, '[RateLimit] Auth limit exceeded');
    res.status(429).json({ error: 'Muitas tentativas de login. Tente novamente em 1 minuto.' });
  }
};

// 3. API Tenant Limiter (Multi-tenant resource isolation)
const apiLimiterRedis = new RateLimiterRedis({
  storeClient: redis,
  keyPrefix: 'ratelimit_api',
  points: 300, // 300 requests
  duration: 60, // per 1 minute
});

export const apiLimiter = async (req: Request, res: Response, next: NextFunction) => {
  // Use tenantId if authenticated, otherwise fallback to IP
  const key = req.tenantId || req.ip;
  try {
    await apiLimiterRedis.consume(key as string);
    next();
  } catch (rejRes) {
    res.status(429).json({ error: 'Limite de cota da API excedido para este tenant.' });
  }
};

// 4. Outbound Worker Limiter (Campaigns / Messages)
export const outboundLimiterRedis = new RateLimiterRedis({
  storeClient: redis,
  keyPrefix: 'ratelimit_outbound',
  points: 120, // Max for Enterprise
  duration: 60,
});

export default { globalLimiter, authLimiter, apiLimiter, outboundLimiterRedis };
