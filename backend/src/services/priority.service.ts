import logger from '../utils/logger.js';
import TenantModel from '../models/tenant.model.js';
import redis from '../config/redis.js';

/**
 * Mapeamento de planos para prioridades do BullMQ.
 * Menor número = maior prioridade.
 * Assegura que campanhas de tenants Free/Basic não enfileirem atrás
 * de mensagens críticas de tenants Premium/Enterprise.
 */
const PLAN_PRIORITIES: Record<string, number> = {
  'enterprise': 1,
  'premium': 2,
  'pro': 3,
  'basic': 4,
  'free': 5,
};

const DEFAULT_PRIORITY = 5;
const PRIORITY_CACHE_TTL = 3600; // 1 hour in seconds

class PriorityService {
  /**
   * Obtém a prioridade de um tenant buscando primeiro no Redis
   * e fazendo fallback para o banco de dados.
   * Utilizado pelos producers do BullMQ.
   */
  async getTenantPriority(tenantId: string): Promise<number> {
    if (!tenantId) return DEFAULT_PRIORITY;

    const cacheKey = `tenant:${tenantId}:priority`;

    try {
      // 1. Tentar ler do Cache Redis
      const cached = await redis.get(cacheKey);
      if (cached) {
        return parseInt(cached, 10);
      }

      // 2. Fallback para Database
      const tenant = await TenantModel.findById(tenantId);
      let plan = 'basic';
      if (tenant && tenant.plan) {
        plan = tenant.plan.toLowerCase();
      }

      // 3. Determinar a prioridade
      // Se não mapeado, cai no Default.
      const priority = PLAN_PRIORITIES[plan] || DEFAULT_PRIORITY;

      // 4. Salvar no Cache
      await redis.setex(cacheKey, PRIORITY_CACHE_TTL, priority.toString());

      return priority;
    } catch (err) {
      logger.error(err, `[PriorityService] Erro ao buscar prioridade para tenant ${tenantId}`);
      // Fail open to lowest priority so queues don't stop
      return DEFAULT_PRIORITY;
    }
  }

  /**
   * Obtém o Tier do tenant para isolamento de filas.
   */
  async getTenantTier(tenantId: string): Promise<string> {
    if (!tenantId) return 'free';
    try {
      const tenant = await TenantModel.findById(tenantId);
      return tenant?.plan?.toLowerCase() || 'free';
    } catch {
      return 'free';
    }
  }

  /**
   * Remove ativamente a prioridade cacheada. 
   * Útil para ser chamado caso um tenant sofra Upgrade/Downgrade de plano.
   */
  async invalidateTenantPriority(tenantId: string): Promise<void> {
    if (!tenantId) return;
    try {
      await redis.del(`tenant:${tenantId}:priority`);
    } catch (err) {
      logger.error(err, `[PriorityService] Erro ao invalidar cache de prioridade para ${tenantId}`);
    }
  }
}

export default new PriorityService();
