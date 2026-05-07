import logger from '../utils/logger.js';
import { Redis } from 'ioredis';

export const redisConfig = {
  host: process.env['REDIS_HOST'] ?? 'localhost',
  port: parseInt(process.env['REDIS_PORT'] ?? '6379', 10),
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
};

const redis = new Redis(redisConfig);

redis.on('connect', () => {
  logger.info('[Redis] Connected successfully');
});

redis.on('error', (err: any) => {
  logger.error(err, '[Redis] Connection error');
});

export default redis;
