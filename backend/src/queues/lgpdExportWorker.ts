import { Worker, Job } from 'bullmq';
import { redisConfig } from '../config/redis.js';
import logger from '../utils/logger.js';
import LGPDExportModel from '../models/lgpdExport.model.js';
import TenantModel from '../models/tenant.model.js';
import UserModel from '../models/user.model.js';
import NumberModel from '../models/number.model.js';
import ConversationModel from '../models/conversation.model.js';
import CampaignModel from '../models/campaign.model.js';
import MessageModel from '../models/message.model.js';
import AgentPromptModel from '../models/agentPrompt.model.js';
import { query } from '../config/database.js';
import auditService from '../services/audit.service.js';
import fs from 'fs';
import path from 'path';
import archiver from 'archiver';

const EXPORT_DIR = path.join(process.cwd(), 'tmp', 'lgpd-exports');

// Ensure directory exists
if (!fs.existsSync(EXPORT_DIR)) {
  fs.mkdirSync(EXPORT_DIR, { recursive: true });
}

export const setupLGPDWorker = () => {
  const worker = new Worker('lgpd.export', async (job: Job) => {
    const { jobId, tenantId } = job.data;
    logger.info(`[LGPD Worker] Starting export for job ${jobId}`);

    try {
      await LGPDExportModel.updateStatus(jobId, 'processing');

      // 1. Fetch data
      const [tenant, users, numbers, campaigns, conversations, prompts, auditLogs] = await Promise.all([
        TenantModel.findById(tenantId),
        UserModel.findAllByTenant(tenantId),
        NumberModel.findAllByTenant(tenantId),
        CampaignModel.findAllByTenant(tenantId),
        ConversationModel.findAllByTenant(tenantId),
        AgentPromptModel.findAllByTenant(tenantId),
        query('SELECT * FROM audit_logs WHERE tenant_id = $1 ORDER BY created_at DESC LIMIT 5000', [tenantId], tenantId).then((r: any) => r.rows)
      ]);

      if (!tenant) throw new Error('Tenant not found');

      // 2. Prepare Zip
      const fileName = `${jobId}.zip`;
      const filePath = path.join(EXPORT_DIR, fileName);
      const output = fs.createWriteStream(filePath);
      const archive = archiver('zip', { zlib: { level: 9 } });

      output.on('close', () => {
        logger.info(`[LGPD Worker] Zip completed for ${jobId}. Total bytes: ${archive.pointer()}`);
      });

      archive.on('error', (err) => { throw err; });
      archive.pipe(output);

      // Add files to archive
      archive.append(JSON.stringify({ ...tenant, ai_token_encrypted: '******' }, null, 2), { name: 'tenant.json' });
      archive.append(JSON.stringify(users.map((u: any) => ({ ...u, password_hash: '******' })), null, 2), { name: 'users.json' });
      archive.append(JSON.stringify(numbers, null, 2), { name: 'numbers.json' });
      archive.append(JSON.stringify(campaigns, null, 2), { name: 'campaigns.json' });
      archive.append(JSON.stringify(conversations, null, 2), { name: 'conversations.json' });
      archive.append(JSON.stringify(prompts, null, 2), { name: 'expert_prompts.json' });
      archive.append(JSON.stringify(auditLogs, null, 2), { name: 'audit_logs_recent.json' });

      // In a real scenario, we might iterate messages here or add them to the zip
      // For now, let's just add a placeholder or the last 1000 messages
      const messages = await MessageModel.findAllByTenant(tenantId, 1000); // Limit for safety in this draft
      archive.append(JSON.stringify(messages, null, 2), { name: 'messages_recent.json' });

      await archive.finalize();

      // Wait a bit for file to close
      await new Promise(resolve => output.on('close', () => resolve(undefined)));

      await LGPDExportModel.updateStatus(jobId, 'completed', filePath);
      logger.info(`[LGPD Worker] Job ${jobId} completed successfully`);

    } catch (err: any) {
      logger.error(err, `[LGPD Worker] Job ${jobId} failed`);
      await LGPDExportModel.updateStatus(jobId, 'failed', undefined, err.message);
      throw err;
    }
  }, { connection: redisConfig });

  // Cleanup Worker: Runs every 15 minutes (triggered by a separate scheduler or checking in this process)
  // For simplicity, we can have a separate worker for 'lgpd.cleanup'
  const cleanupWorker = new Worker('lgpd.cleanup', async () => {
    logger.info('[LGPD Cleanup] Running expired file cleanup...');
    const expiredJobs = await LGPDExportModel.findExpired();
    for (const job of expiredJobs) {
      if (job.file_path && fs.existsSync(job.file_path)) {
        fs.unlinkSync(job.file_path);
        logger.info(`[LGPD Cleanup] Deleted file: ${job.file_path}`);
      }
      await LGPDExportModel.markAsDeleted(job.id);
    }
  }, { connection: redisConfig });

  return { worker, cleanupWorker };
};
