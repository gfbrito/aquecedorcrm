import logger from '../utils/logger.js';
import { Queue } from 'bullmq';
import { redisConfig } from '../config/redis.js';
import priorityService from '../services/priority.service.js';
import { getRequestId } from '../middlewares/request-id.middleware.js';

export interface SendMessageData {
  tenantId: string;
  numberId: string;
  to: string;
  message: {
    type: string;
    body?: string;
    mediaData?: any;
  };
  requestId?: string;
}

export interface ConnectNumberData {
  tenantId: string;
  numberId: string;
  sessionPath: string | null;
  requestId?: string;
}

const queues: Record<string, Queue> = {};

function getQueue(base: string, tier: string): Queue {
  const name = `${base}.${tier}`;
  if (!queues[name]) {
    queues[name] = new Queue(name, { connection: redisConfig });
  }
  return queues[name]!;
}

export async function sendMessage({ tenantId, numberId, to, message, requestId }: SendMessageData) {
  const tier = await priorityService.getTenantTier(tenantId);
  const queue = getQueue('whatsapp.outbound', tier);
  
  const job = await queue.add('send_message', {
    type: 'send_message',
    tenantId,
    numberId,
    to,
    message,
    tier,
    requestId: requestId || getRequestId(),
  }, {
    attempts: 3,
    backoff: { type: 'exponential', delay: 2000 },
    removeOnComplete: 100,
    removeOnFail: 500,
    priority: await priorityService.getTenantPriority(tenantId),
  });

  logger.info(`[Queue] Outbound message job ${job.id} added for tenant ${tenantId}`);
  return job;
}

export async function connectNumber({ tenantId, numberId, sessionPath, requestId }: ConnectNumberData) {
  const tier = await priorityService.getTenantTier(tenantId);
  const queue = getQueue('whatsapp.control', tier);

  const job = await queue.add('connect', {
    type: 'connect',
    tenantId,
    numberId,
    sessionPath,
    tier,
    requestId: requestId || getRequestId(),
  }, {
    attempts: 3,
    backoff: { type: 'exponential', delay: 3000 },
    removeOnComplete: 50,
    removeOnFail: 200,
    priority: await priorityService.getTenantPriority(tenantId),
  });

  logger.info(`[Queue] Connect job ${job.id} added for number ${numberId}`);
  return job;
}

export async function disconnectNumber({ tenantId, numberId, sessionPath, requestId }: ConnectNumberData) {
  const tier = await priorityService.getTenantTier(tenantId);
  const queue = getQueue('whatsapp.control', tier);

  const job = await queue.add('disconnect', {
    type: 'disconnect',
    tenantId,
    numberId,
    sessionPath,
    tier,
    requestId: requestId || getRequestId(),
  }, {
    attempts: 3,
    backoff: { type: 'exponential', delay: 3000 },
    removeOnComplete: 50,
    removeOnFail: 200,
    priority: await priorityService.getTenantPriority(tenantId),
  });

  logger.info(`[Queue] Disconnect job ${job.id} added for number ${numberId}`);
  return job;
}

export async function startCampaign({ tenantId, campaignId, requestId }: { tenantId: string, campaignId: string, requestId?: string }) {
  const tier = await priorityService.getTenantTier(tenantId);
  const queue = getQueue('whatsapp.campaigns', tier);

  const job = await queue.add('process_campaign', {
    campaignId,
    tenantId,
    tier,
    requestId: requestId || getRequestId(),
  }, {
    attempts: 1,
    removeOnComplete: true,
    priority: await priorityService.getTenantPriority(tenantId),
  });

  logger.info(`[Queue] Campaign ${campaignId} started for tenant ${tenantId} [Tier: ${tier}]`);
  return job;
}

export default { sendMessage, connectNumber, disconnectNumber, startCampaign };
