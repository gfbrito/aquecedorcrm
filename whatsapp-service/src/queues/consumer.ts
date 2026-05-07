import { Job } from 'bullmq';
import { handleOutboundMessage, handleControlCommand } from '../events/messageHandler.js';
import outboundLimiter from '../config/rateLimiter.js';
import logger from '../utils/logger.js';

function getRateLimit(tier: string): number {
  const envName = `RATE_LIMIT_${tier.toUpperCase()}`;
  const val = process.env[envName];
  if (!val) {
    const defaults: Record<string, number> = { enterprise: 120, pro: 60, free: 20 };
    return defaults[tier] || 20;
  }
  const num = parseInt(val, 10);
  if (isNaN(num) || num <= 0) {
    throw new Error(`[Config] Invalid value for ${envName}: must be a positive integer.`);
  }
  return num;
}

const TIER_LIMITS: Record<string, number> = {
  enterprise: getRateLimit('enterprise'),
  pro: getRateLimit('pro'),
  free: getRateLimit('free')
};

/**
 * Process outbound message jobs (send_message)
 */
export async function processOutbound(job: Job) {
  const { tenantId, tier = 'free' } = job.data;

  if (tenantId) {
    try {
      const limit = TIER_LIMITS[tier] || 20;
      const rlKey = `tenant:${tenantId}:outbound_rate`;
      const res = await outboundLimiter.consume(rlKey, 1); 
      
      if (res.consumedPoints > limit) {
        logger.warn({ tenantId, tier, limit, key: rlKey }, `[Consumer] Rate limit exceeded for key ${rlKey}. Delaying job 5s.`);
        await job.moveToDelayed(Date.now() + 5000, job.token!);
        return;
      }
    } catch (err: any) {
      // Catching the case where it hits the absolute max and throws
      const rlKey = `tenant:${tenantId}:outbound_rate`;
      logger.warn({ tenantId, tier, key: rlKey }, `[Consumer] Hard rate limit hit for key ${rlKey}. Delaying job 5s.`);
      await job.moveToDelayed(Date.now() + 5000, job.token!);
      return;
    }
  }

  try {
    await handleOutboundMessage(job.data);
    return { status: 'queued', jobId: job.id };
  } catch (err: any) {
    logger.error(`[Consumer] Outbound job ${job.id} failed: ${err.message}`);
    throw err;
  }
}

/**
 * Process control jobs (connect / disconnect)
 */
export async function processControl(job: Job) {
  try {
    await handleControlCommand(job.data);
    return { status: 'queued', jobId: job.id };
  } catch (err: any) {
    logger.error(`[Consumer] Control job ${job.id} failed: ${err.message}`);
    throw err;
  }
}

export default { processOutbound, processControl };
