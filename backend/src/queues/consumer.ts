import logger from '../utils/logger.js';
import { Worker, Job } from 'bullmq';
import { getIO } from '../sockets/index.js';
import NumberModel from '../models/number.model.js';
import ConversationModel from '../models/conversation.model.js';
import MessageModel from '../models/message.model.js';
import CampaignModel from '../models/campaign.model.js';
import AgentPromptModel from '../models/agentPrompt.model.js';
import TenantModel from '../models/tenant.model.js';
import aiService from '../services/ai.service.js';
import { sendMessage } from './producer.js';
import { requestStorage } from '../middlewares/request-id.middleware.js';
import { bullmqJobsTotal, bullmqJobDuration } from '../utils/metrics.js';

const redisConfig = {
  host: process.env['REDIS_HOST'] || 'localhost',
  port: parseInt(process.env['REDIS_PORT'] || '6379', 10),
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
};

export async function setupWhatsappEventsConsumer(queueName: string = 'whatsapp.events') {
  const tier = queueName.split('.').pop() || 'unknown';
  const worker = new Worker(queueName, async (job: Job) => {
    const { type, tenantId, numberId, payload, requestId } = job.data;
    const start = process.hrtime();
    
    return requestStorage.run(requestId, async () => {
      try {
        logger.info(`[Consumer] Processing event ${type} from ${queueName} for tenant ${tenantId}, number ${numberId}`);

    const io = getIO();
    const room = `tenant:${tenantId}`;

      if (type === 'session_status') {
        const { status, qr_code, timestamp } = payload;
        
        // Update number connection status in DB if needed
        if (['connected', 'disconnected', 'deleted'].includes(status)) {
          await NumberModel.updateStatus(numberId, tenantId, status === 'deleted' ? 'disconnected' : status);
        }

        // Emit via WebSocket to frontend
        io.to(room).emit('session_update', {
          numberId,
          status,
          qr_code,
          timestamp,
        });
      }
      else if (type === 'message_received') {
        const { from, senderName, messageType, body, timestamp, rawMsgId } = payload;

        // 1. Find or create conversation for this number and contact
        let conversation = await ConversationModel.findByContactPhone(numberId, tenantId, from);
        
        if (!conversation) {
          conversation = await ConversationModel.create({
            tenantId,
            numberId,
            contactName: senderName,
            contactPhone: from,
          });
        }

        // 2. Insert message into DB
        const message = await MessageModel.create({
          tenantId,
          conversationId: conversation.id,
          type: messageType === 'conversation' || messageType === 'extendedTextMessage' ? 'text' : messageType,
          body: body || '',
          direction: 'inbound',
          status: 'received',
          metadata: { rawMsgId },
        });

        // 3. Update conversation last_message_at
        await ConversationModel.updateLastMessageAt(conversation.id, tenantId);

        // 4. Emit via WebSocket
        io.to(room).emit('message_received', {
          conversationId: conversation.id,
          message,
        });

        // 5. Check for Sticky Chip Redirection (Number Affinity)
        const tenant = await TenantModel.findById(tenantId);
        if (tenant?.redirect_active) {
            const oldest = await ConversationModel.findOldestByContact(tenantId, from);
            // If contact belongs to another chip
            if (oldest && String(oldest.number_id) !== String(numberId)) {
                logger.info(`[Sticky Chip] Redirecting contact ${from} from ${numberId} to ${oldest.number_id}`);
                const cleanPhone = oldest.number_phone.replace(/\D/g, '');
                const redirectMsg = tenant.redirect_message.replace('{{number}}', cleanPhone);

                await sendMessage({
                    tenantId,
                    numberId,
                    to: from,
                    message: { type: 'text', body: redirectMsg }
                });
                return { success: true, redirected: true };
            }
        }

        // 6. Check for AI Auto-Responder (Expert Prompts per Tag)
        await handleAIAutoResponse(tenantId, numberId, conversation, body);
      }
      else if (type === 'message_status') {
        const { to, status, timestamp, error } = payload;
        
        if (status === 'failed' && error) {
          const connectionErrors = ['connection closed', 'session closed', 'not connected', 'timed out', 'conflict'];
          if (connectionErrors.some(e => error.toLowerCase().includes(e))) {
            logger.info(`[Consumer] Connection error detected: "${error}". Pausing campaigns for number ${numberId}`);
            await NumberModel.updateStatus(numberId, tenantId, 'disconnected');
            await CampaignModel.pauseAllByNumber(numberId, tenantId);
          }
        }

        io.to(room).emit('message_status_update', {
          numberId,
          to,
          status,
          error,
          timestamp,
        });
      }

      const elapsed = process.hrtime(start);
      const durationSeconds = elapsed[0] + elapsed[1] / 1e9;
      bullmqJobDuration.observe({ queue: queueName, tier }, durationSeconds);
      bullmqJobsTotal.inc({ queue: queueName, status: 'completed', tier });

      return { success: true };
    } catch (err) {
      bullmqJobsTotal.inc({ queue: queueName, status: 'failed', tier });
      logger.error(err, `[Queue Consumer] Error processing job ${job.name} from ${queueName}`);
      throw err;
    }
    }); // end requestStorage.run
  }, {
    connection: redisConfig,
    concurrency: 5,
  });

  worker.on('failed', (job, err) => {
    logger.error(err, `[Consumer] Job ${job?.id} of type ${job?.name} failed`);
  });

  return worker;
}

/**
 * Handles AI Auto-Response logic based on tags.
 */
async function handleAIAutoResponse(tenantId: string, numberId: string, conversation: any, body: string) {
  if (!conversation.tags || conversation.tags.length === 0) return;

  try {
    // 1. Find if any of the tags have an active expert prompt
    let selectedPrompt = null;
    for (const tag of conversation.tags) {
      const prompt = await AgentPromptModel.findByTag(numberId, tenantId, tag);
      if (prompt) {
        selectedPrompt = prompt;
        break; // Use the first match
      }
    }

    if (!selectedPrompt) return;

    logger.info(`[AI Auto-Responder] Matching tag found: ${selectedPrompt.tag_name}. Generating response...`);

    // 2. Fetch tenant for AI credentials
    const tenant = await TenantModel.findById(tenantId);
    if (!tenant) return;

    // 3. Fetch recent history (context)
    const recentMessages = await MessageModel.findByConversation(conversation.id, tenantId, 11);
    // Chronological order
    const history = recentMessages
      .filter(m => m.body !== body) 
      .slice(0, 10)
      .reverse()
      .map(m => ({
        role: (m.direction === 'inbound' ? 'user' : 'assistant') as 'user' | 'assistant',
        content: m.body || ''
      }));

    // 4. Generate AI completion
    const aiResponse = await aiService.generateResponse(tenant, selectedPrompt.prompt_text, history.concat([{ role: 'user', content: body }]));

    if (aiResponse) {
      // 5. Simulate human delay (3-7 seconds)
      const delay = Math.floor(Math.random() * (7000 - 3000 + 1)) + 3000;
      await new Promise(resolve => setTimeout(resolve, delay));

      // 6. Send the response
      await sendMessage({
        tenantId,
        numberId,
        to: conversation.contact_phone,
        message: { type: 'text', body: aiResponse }
      });
      logger.info(`[AI Auto-Responder] Response sent to ${conversation.contact_phone}`);
    }
  } catch (err: any) {
    logger.error(`[AI Auto-Responder] Error:`, err.message);
  }
}
