import logger from '../utils/logger.js';
import { Queue } from 'bullmq';
import { redisConfig } from '../config/redis.js';
import { setupWhatsappEventsConsumer } from './consumer.js';
import { setupWarmingWorker } from './warmingWorker.js';
import { setupCampaignWorker } from './campaignWorker.js';
import { setupLGPDWorker } from './lgpdExportWorker.js';

const TIERS = ['enterprise', 'pro', 'free'];

function getCampaignConcurrency(tier: string): number {
  const envName = `CAMPAIGN_CONCURRENCY_${tier.toUpperCase()}`;
  const val = process.env[envName];
  
  if (!val) {
    const defaults: Record<string, number> = { enterprise: 10, pro: 5, free: 2 };
    const def = defaults[tier] || 2;
    logger.warn(`[Queues] ${envName} not set. Using default: ${def}`);
    return def;
  }
  
  const num = parseInt(val, 10);
  if (isNaN(num) || num <= 0) {
    throw new Error(`[Queues] Invalid value for ${envName}: must be a positive integer.`);
  }
  
  return num;
}

export async function setupQueues() {
  logger.info('[Queues] Setting up background queue consumers...');
  
  // Setup isolated event and campaign consumers for each tier
  for (const tier of TIERS) {
    // Event Consumers (Backend events from whatsapp-service)
    await setupWhatsappEventsConsumer(`whatsapp.events.${tier}`);
    
    // Campaign Workers
    const concurrency = getCampaignConcurrency(tier);
    setupCampaignWorker(`whatsapp.campaigns.${tier}`, concurrency);
  }

  setupWarmingWorker();

  // LGPD Export & Cleanup
  setupLGPDWorker();
  const cleanupQueue = new Queue('lgpd.cleanup', { connection: redisConfig });
  await cleanupQueue.add('recurring_cleanup', {}, {
    repeat: { every: 15 * 60 * 1000 } // 15 minutes
  });

  logger.info('[Queues] Background consumers ready');
}
