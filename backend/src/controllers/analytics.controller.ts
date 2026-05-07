import logger from '../utils/logger.js';
import { Request, Response } from 'express';
import { query } from '../config/database.js';

/**
 * GET /analytics/overview
 * Returns aggregated metrics for the tenant dashboard.
 */
export async function getOverview(req: Request, res: Response) {
  try {
    const tenantId = req.tenantId!;

    const [
      convStats,
      msgVolume,
      campaignStats,
      topAgents,
      responseTime,
    ] = await Promise.all([
      // Conversation stats
      query(
        `SELECT
          COUNT(*) as total,
          COUNT(*) FILTER (WHERE status = 'open') as open,
          COUNT(*) FILTER (WHERE status = 'closed') as closed,
          COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '7 days') as new_this_week
         FROM conversations WHERE tenant_id = $1`,
        [tenantId], tenantId
      ),

      // Messages per day (last 30 days)
      query(
        `SELECT
          DATE_TRUNC('day', created_at) as day,
          COUNT(*) FILTER (WHERE direction = 'outbound') as sent,
          COUNT(*) FILTER (WHERE direction = 'inbound') as received
         FROM messages
         WHERE tenant_id = $1 AND created_at >= NOW() - INTERVAL '30 days'
         GROUP BY 1
         ORDER BY 1 ASC`,
        [tenantId], tenantId
      ),

      // Campaign overview
      query(
        `SELECT
          c.id, c.name, c.status, c.created_at,
          COUNT(r.id) as total,
          COUNT(r.id) FILTER (WHERE r.status = 'sent') as sent,
          COUNT(r.id) FILTER (WHERE r.status = 'failed') as failed
         FROM campaigns c
         LEFT JOIN campaign_recipients r ON r.campaign_id = c.id
         WHERE c.tenant_id = $1
         GROUP BY c.id
         ORDER BY c.created_at DESC
         LIMIT 10`,
        [tenantId], tenantId
      ),

      // Top agents by messages sent
      query(
        `SELECT
          u.id, u.name,
          COUNT(m.id) as messages_sent
         FROM users u
         LEFT JOIN messages m ON m.sender_id = u.id AND m.direction = 'outbound' AND m.created_at >= NOW() - INTERVAL '30 days'
         WHERE u.tenant_id = $1 AND u.active = true
         GROUP BY u.id, u.name
         ORDER BY messages_sent DESC
         LIMIT 5`,
        [tenantId], tenantId
      ),

      // Avg first response time (in minutes)
      query(
        `SELECT
          ROUND(AVG(
            EXTRACT(EPOCH FROM (
              SELECT MIN(m2.created_at) FROM messages m2
              WHERE m2.conversation_id = c.id AND m2.direction = 'outbound'
            ) - c.created_at
          ) / 60)::numeric, 1) as avg_response_minutes
         FROM conversations c
         WHERE c.tenant_id = $1 AND c.created_at >= NOW() - INTERVAL '30 days'`,
        [tenantId], tenantId
      ),
    ]);

    const conversations = convStats.rows[0];
    const campaigns = campaignStats.rows.map(r => ({
      id: r.id,
      name: r.name,
      status: r.status,
      created_at: r.created_at,
      stats: {
        total: parseInt(r.total, 10),
        sent: parseInt(r.sent, 10),
        failed: parseInt(r.failed, 10),
        delivery_rate: r.total > 0 ? Math.round((parseInt(r.sent, 10) / parseInt(r.total, 10)) * 100) : 0,
      }
    }));

    return res.json({
      data: {
        conversations: {
          total: parseInt(conversations.total, 10),
          open: parseInt(conversations.open, 10),
          closed: parseInt(conversations.closed, 10),
          new_this_week: parseInt(conversations.new_this_week, 10),
        },
        message_volume: msgVolume.rows.map(r => ({
          day: r.day,
          sent: parseInt(r.sent, 10),
          received: parseInt(r.received, 10),
        })),
        campaigns,
        top_agents: topAgents.rows.map(r => ({
          id: r.id,
          name: r.name,
          messages_sent: parseInt(r.messages_sent, 10),
        })),
        avg_response_minutes: parseFloat(responseTime.rows[0]?.avg_response_minutes ?? 0) || 0,
      }
    });
  } catch (err) {
    logger.error(err, '[Analytics] Overview error');
    return res.status(500).json({ error: 'Erro ao buscar métricas' });
  }
}

export default { getOverview };
