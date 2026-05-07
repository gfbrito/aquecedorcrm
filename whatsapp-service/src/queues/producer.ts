import { Queue, Job } from 'bullmq';
import { Redis } from 'ioredis';
import logger from '../utils/logger.js';

const redisConfig = {
  host: process.env['REDIS_HOST'] || 'localhost',
  port: parseInt(process.env['REDIS_PORT'] || '6379', 10),
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
};

const redisClient = new Redis(redisConfig);

const TIERS = ['enterprise', 'pro', 'free'];
const queues: Record<string, Queue> = {};

function getQueue(base: string, tier: string): Queue {
  const name = `${base}.${tier}`;
  if (!queues[name]) {
    queues[name] = new Queue(name, { connection: redisConfig });
  }
  return queues[name]!;
}

async function getTier(tenantId: string): Promise<string> {
  try {
    const plan = await redisClient.get(`tenant:${tenantId}:plan`);
    return plan?.toLowerCase() || 'free';
  } catch {
    return 'free';
  }
}

async function getPriority(tenantId: string): Promise<number> {
  const DEFAULT_PRIORITY = 5;
  try {
    const cached = await redisClient.get(`tenant:${tenantId}:priority`);
    if (cached) {
      return parseInt(cached, 10);
    }
    return DEFAULT_PRIORITY;
  } catch (err) {
    return DEFAULT_PRIORITY;
  }
}

export interface EventPayload {
  tenantId: string;
  numberId: string;
  payload: Record<string, any>;
}

/**
 * Publish a message_received event
 */
export async function publishMessageReceived({ tenantId, numberId, payload }: EventPayload): Promise<Job> {
  const tier = await getTier(tenantId);
  const queue = getQueue('whatsapp.events', tier);

  const job = await queue.add('message_received', {
    type: 'message_received',
    tenantId,
    numberId,
    payload,
  }, {
    attempts: 3,
    backoff: { type: 'exponential', delay: 2000 },
    removeOnComplete: 100,
    removeOnFail: 500,
    priority: await getPriority(tenantId),
  });

  logger.info({ jobId: job.id, type: 'message_received' }, '[Producer] Event published');
  return job;
}

/**
 * Publish a message_status event (delivered, read, failed)
 */
export async function publishMessageStatus({ tenantId, numberId, payload }: EventPayload): Promise<Job> {
  const tier = await getTier(tenantId);
  const queue = getQueue('whatsapp.events', tier);

  const job = await queue.add('message_status', {
    type: 'message_status',
    tenantId,
    numberId,
    payload,
  }, {
    attempts: 3,
    backoff: { type: 'exponential', delay: 2000 },
    removeOnComplete: 100,
    removeOnFail: 500,
    priority: await getPriority(tenantId),
  });

  logger.info({ jobId: job.id, type: 'message_status' }, '[Producer] Event published');
  return job;
}

/**
 * Publish a session_status event (connected, disconnected, banned)
 */
export async function publishSessionStatus({ tenantId, numberId, payload }: EventPayload): Promise<Job> {
  const tier = await getTier(tenantId);
  const queue = getQueue('whatsapp.events', tier);

  const job = await queue.add('session_status', {
    type: 'session_status',
    tenantId,
    numberId,
    payload,
  }, {
    attempts: 3,
    backoff: { type: 'exponential', delay: 2000 },
    removeOnComplete: 100,
    removeOnFail: 500,
    priority: await getPriority(tenantId),
  });

  logger.info({ jobId: job.id, type: 'session_status' }, '[Producer] Event published');
  return job;
}

export default { publishMessageReceived, publishMessageStatus, publishSessionStatus };
