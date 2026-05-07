import logger from '../utils/logger.js';
import { Worker, Queue, Job } from 'bullmq';
import { redisConfig } from '../config/redis.js';
import NumberModel from '../models/number.model.js';
import TenantModel from '../models/tenant.model.js';
import { sendMessage } from './producer.js';
import aiService from '../services/ai.service.js';

export const warmingQueue = new Queue('whatsapp.warming', { connection: redisConfig });

// We schedule a recurring job every 60 seconds
warmingQueue.add('process_warming', {}, {
  repeat: { every: 60000 },
  removeOnComplete: true,
  removeOnFail: true
});

async function generateAIWarmingMessage(tenant: any) {
  const systemPrompt = "Você é um usuário de WhatsApp enviando uma mensagem casual.";
  const userInput = "Gere uma mensagem muuuito curta e informal, de até 10 palavras, para simular uma troca de mensagens casual de WhatsApp (como 'bom dia sumido', 'tá por aí?', 'opa, blz?'). Aponte apenas a frase sem aspas.";
  
  const response = await aiService.generateResponse(tenant, systemPrompt, userInput);
  return response || "Oi sumido, tudo bem?"; // fallback
}

export function setupWarmingWorker() {
  const worker = new Worker('whatsapp.warming', async (job: Job) => {
    const numbers = await NumberModel.findWarmingNumbers();
    
    // Group by tenant
    const tenantNumbers: Record<string, any[]> = {};
    for (const num of numbers) {
      if (!tenantNumbers[num.tenant_id]) tenantNumbers[num.tenant_id] = [];
      tenantNumbers[num.tenant_id]!.push(num);
    }

    for (const tenantId of Object.keys(tenantNumbers)) {
      const tgNum = tenantNumbers[tenantId]!;
      if (tgNum.length < 2) continue; // Need at least 2 connected numbers to warm

      // Pick random pair
      const a = tgNum[Math.floor(Math.random() * tgNum.length)]!;
      const bOptions = tgNum.filter(n => n.id !== a.id);
      const b = bOptions[Math.floor(Math.random() * bOptions.length)]!;

      const tenant = await TenantModel.findById(tenantId);
      const messageBody = await generateAIWarmingMessage(tenant);

      await sendMessage({
        tenantId,
        numberId: a.id,
        to: b.phone,
        message: { type: 'text', body: messageBody }
      });
      logger.info(`[Warming Worker] Dispatched AI warmup message from ${a.phone} -> ${b.phone}`);
    }
  }, { connection: redisConfig });

  worker.on('error', (err) => {
    logger.error(err, '[Warming Worker] Critical error');
  });
}
