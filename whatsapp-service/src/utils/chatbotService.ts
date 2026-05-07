import { Redis } from 'ioredis';
import logger from '../utils/logger.js';
import pg from 'pg';

const { Pool } = pg;

const redisClient = new Redis({
  host: process.env['REDIS_HOST'] || 'localhost',
  port: parseInt(process.env['REDIS_PORT'] || '6379', 10),
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
});

const pool = new Pool({
  user: process.env['POSTGRES_USER'] ?? 'postgres',
  password: process.env['POSTGRES_PASSWORD'] ?? 'postgres',
  host: process.env['POSTGRES_HOST'] ?? 'localhost',
  port: parseInt(process.env['POSTGRES_PORT'] ?? '5432', 10),
  database: process.env['POSTGRES_DB'] ?? 'saas_whatsapp',
  max: 5,
});

const CACHE_TTL = 60; // seconds

interface ChatbotRule {
  id: string;
  keyword: string;
  match_type: 'contains' | 'exact' | 'starts_with';
  response_text: string;
  priority: number;
  only_outside_hours: boolean;
}

async function getRulesFromDb(tenantId: string): Promise<ChatbotRule[]> {
  const result = await pool.query(
    `SELECT id, keyword, match_type, response_text, priority, only_outside_hours
     FROM chatbot_rules
     WHERE tenant_id = $1 AND active = true
     ORDER BY priority DESC`,
    [tenantId]
  );
  return result.rows;
}

async function getCachedRules(tenantId: string): Promise<ChatbotRule[]> {
  const cacheKey = `chatbot:rules:${tenantId}`;
  try {
    const cached = await redisClient.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const rules = await getRulesFromDb(tenantId);
    await redisClient.setex(cacheKey, CACHE_TTL, JSON.stringify(rules));
    return rules;
  } catch (err) {
    logger.warn({ tenantId }, '[ChatbotService] Cache error, falling back to DB');
    return getRulesFromDb(tenantId);
  }
}

function isOutsideBusinessHours(): boolean {
  const now = new Date();
  const hour = now.getHours();
  const day = now.getDay(); // 0 = Sunday, 6 = Saturday
  return day === 0 || day === 6 || hour < 8 || hour >= 18;
}

function matchesRule(messageText: string, rule: ChatbotRule): boolean {
  const text = messageText.toLowerCase().trim();
  const keyword = rule.keyword.toLowerCase().trim();

  switch (rule.match_type) {
    case 'exact':      return text === keyword;
    case 'starts_with': return text.startsWith(keyword);
    case 'contains':
    default:           return text.includes(keyword);
  }
}

/**
 * Finds the first matching chatbot rule for a given message.
 * Returns the response text or null if no rule matches.
 */
export async function findMatchingResponse(tenantId: string, messageText: string): Promise<string | null> {
  if (!messageText?.trim()) return null;

  try {
    const rules = await getCachedRules(tenantId);
    for (const rule of rules) {
      if (rule.only_outside_hours && !isOutsideBusinessHours()) continue;
      if (matchesRule(messageText, rule)) {
        logger.info({ tenantId, ruleId: rule.id, keyword: rule.keyword }, '[ChatbotService] Rule matched');
        return rule.response_text;
      }
    }
    return null;
  } catch (err) {
    logger.error(err, '[ChatbotService] Error checking rules');
    return null;
  }
}

/** Invalidate cache when rules are updated (call from backend if needed, or rely on TTL) */
export async function invalidateRulesCache(tenantId: string): Promise<void> {
  await redisClient.del(`chatbot:rules:${tenantId}`);
}

export default { findMatchingResponse, invalidateRulesCache };
