import logger from '../utils/logger.js';
import { Worker, Job } from 'bullmq';
import { redisConfig } from '../config/redis.js';
import { sendMessage } from './producer.js';
import CampaignModel from '../models/campaign.model.js';
import { outboundLimiterRedis } from '../middlewares/rateLimiter.js';

import { bullmqJobsTotal, bullmqJobDuration } from '../utils/metrics.js';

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

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

function isWithinTimeWindow(campaign: any) {
  const now = new Date();
  const day = now.getDay();
  const hour = now.getHours();
  const minutes = now.getMinutes();

  if (!campaign.schedule_days.includes(day)) return false;

  const [startHour, startMin] = campaign.schedule_hours.start.split(':').map(Number);
  const [endHour, endMin] = campaign.schedule_hours.end.split(':').map(Number);

  if (startHour === undefined || startMin === undefined || endHour === undefined || endMin === undefined) return true;

  const startTotal = startHour * 60 + startMin;
  const endTotal = endHour * 60 + endMin;
  const currentTotal = hour * 60 + minutes;

  return currentTotal >= startTotal && currentTotal <= endTotal;
}

export function setupCampaignWorker(queueName: string = 'whatsapp.campaigns', concurrency: number = 1) {
  const tier = queueName.split('.').pop() || 'unknown';
  
  const worker = new Worker(queueName, async (job: Job) => {
    const start = process.hrtime();
    const { campaignId, tenantId } = job.data;
    if (!tenantId) {
      logger.error(`[Campaign Worker][${tier}] Missing tenantId for campaign ${campaignId}`);
      return;
    }
    
    try {
      let campaign = await CampaignModel.findById(campaignId, tenantId);
      if (!campaign || campaign.status === 'cancelled' || campaign.status === 'completed' || campaign.status === 'paused') {
        return;
      }

      await CampaignModel.updateStatus(campaignId, tenantId, 'processing');

      const recipients = await CampaignModel.getPendingRecipients(campaignId, tenantId);
      logger.info(`[Campaign Worker][${tier}] Start/Resume campaign "${campaign.name}" for ${recipients.length} recipients.`);

      for (const recipient of recipients) {
        // RATE LIMIT CHECK
        try {
          const limit = TIER_LIMITS[tier] || 20;
          const rlKey = `tenant:${tenantId}:outbound_rate`;
          const res = await outboundLimiterRedis.consume(rlKey, 1);
          if (res.consumedPoints > limit) {
             logger.warn({ tenantId, tier, limit, key: rlKey }, `[Campaign Worker][${tier}] Rate limit hit for key ${rlKey}. Delaying campaign job 5s.`);
             await job.moveToDelayed(Date.now() + 5000, job.token!);
             return; 
          }
        } catch (err: any) {
           const rlKey = `tenant:${tenantId}:outbound_rate`;
           logger.warn({ tenantId, tier, key: rlKey }, `[Campaign Worker][${tier}] Hard rate limit hit for key ${rlKey}. Delaying campaign job 5s.`);
           await job.moveToDelayed(Date.now() + 5000, job.token!);
           return;
        }

        // Re-fetch campaign state each loop for reactive changes
        campaign = await CampaignModel.findById(campaignId, tenantId);
        if (!campaign || campaign.status !== 'processing') break;

        // Time Window Check
        while (!isWithinTimeWindow(campaign)) {
          logger.info(`[Campaign Worker][${tier}] Outside time window. Sleeping 5 minutes...`);
          await sleep(5 * 60 * 1000); // 5 mins
          campaign = await CampaignModel.findById(campaignId, tenantId); // refresh
          if (!campaign || campaign.status !== 'processing') break;
        }
        if (!campaign || campaign.status !== 'processing') break;

        // Daily Limit Check
        if (campaign.daily_limit > 0) {
          const sentToday = await CampaignModel.getSentCountToday(campaignId, tenantId);
          if (sentToday >= campaign.daily_limit) {
            logger.info(`[Campaign Worker][${tier}] Daily limit (${campaign.daily_limit}) reached. Pausing until tomorrow.`);
            await sleep(60 * 60 * 1000); // Sleep 1 hour and check again
            continue; 
          }
        }

        // Dispatch
        try {
          await sendMessage({
            tenantId: campaign.tenant_id,
            numberId: campaign.number_id!,
            to: recipient.phone,
            message: { type: 'text', body: campaign.message_body }
          });
          await CampaignModel.updateRecipientStatus(recipient.id, tenantId, 'sent');
        } catch (err: any) {
          logger.error(`[Campaign Worker][${tier}] Error sending to ${recipient.phone}:`, err);
          await CampaignModel.updateRecipientStatus(recipient.id, tenantId, 'failed', err.message);
        }

        // Anti-ban Delay
        const delay = Math.floor(Math.random() * ((campaign.delay_max || 30) - (campaign.delay_min || 10) + 1) + (campaign.delay_min || 10)) * 1000;
        await sleep(delay);
      }

      // Refresh one last time to see if we really finished
      const remaining = await CampaignModel.getPendingRecipients(campaignId, tenantId);
      if (remaining.length === 0) {
        await CampaignModel.updateStatus(campaignId, tenantId, 'completed');
        logger.info(`[Campaign Worker][${tier}] Campaign "${campaign?.name}" completed.`);
      }

      // Metrics
      const diff = process.hrtime(start);
      const duration = diff[0] + diff[1] / 1e9;
      bullmqJobsTotal.inc({ queue: queueName, status: 'completed', tier });
      bullmqJobDuration.observe({ queue: queueName, tier }, duration);

    } catch (err: any) {
      logger.error(err, `[Campaign Worker][${tier}] Critical inner error`);
      bullmqJobsTotal.inc({ queue: queueName, status: 'failed', tier });
      throw err;
    }

  }, { connection: redisConfig, concurrency });

  worker.on('error', (err) => {
    logger.error(err, `[CampaignWorker][${tier}] Critical error`);
  });
}
