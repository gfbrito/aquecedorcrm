import { query } from '../config/database.js';

export interface Campaign {
  id: string;
  tenant_id: string;
  number_id: string | null;
  name: string;
  message_body: string;
  media_url: string | null;
  status: 'pending' | 'processing' | 'completed' | 'cancelled' | 'paused';
  delay_min: number;
  delay_max: number;
  schedule_days: number[];
  schedule_hours: { start: string; end: string };
  daily_limit: number;
  created_at: Date;
}

export interface CampaignRecipient {
  id: string;
  campaign_id: string;
  phone: string;
  status: 'pending' | 'sent' | 'failed';
  error_message: string | null;
  sent_at: Date | null;
  created_at: Date;
}

const CampaignModel = {
  async create({ 
    tenantId, 
    numberId, 
    name, 
    messageBody, 
    delayMin = 10, 
    delayMax = 30, 
    scheduleDays = [0,1,2,3,4,5,6], 
    scheduleHours = { start: '00:00', end: '23:59' }, 
    dailyLimit = 0 
  }: {
    tenantId: string;
    numberId: string | null;
    name: string;
    messageBody: string;
    delayMin?: number;
    delayMax?: number;
    scheduleDays?: number[];
    scheduleHours?: { start: string; end: string };
    dailyLimit?: number;
  }): Promise<Campaign> {
    const result = await query(
      `INSERT INTO campaigns (tenant_id, number_id, name, message_body, delay_min, delay_max, schedule_days, schedule_hours, daily_limit)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [tenantId, numberId, name, messageBody, delayMin, delayMax, JSON.stringify(scheduleDays), JSON.stringify(scheduleHours), dailyLimit],
      tenantId
    );
    return result.rows[0] as Campaign;
  },

  async addRecipients(campaignId: string, tenantId: string, phones: string[]): Promise<CampaignRecipient[]> {
    // Note: Applying the fix for SQL Injection as per Step 1 of the implementation plan
    const result = await query(
      `INSERT INTO campaign_recipients (campaign_id, phone)
       SELECT $1, unnest($2::text[])
       RETURNING *`,
      [campaignId, phones],
      tenantId
    );
    return result.rows as CampaignRecipient[];
  },

  async findById(id: string, tenantId: string): Promise<Campaign | null> {
    const result = await query('SELECT * FROM campaigns WHERE id = $1 AND tenant_id = $2', [id, tenantId], tenantId);
    return (result.rows[0] as Campaign) || null;
  },

  async findAllByTenant(tenantId: string): Promise<Campaign[]> {
    const result = await query(
      'SELECT * FROM campaigns WHERE tenant_id = $1 ORDER BY created_at DESC',
      [tenantId],
      tenantId
    );
    return result.rows as Campaign[];
  },

  async updateStatus(id: string, tenantId: string, status: Campaign['status']): Promise<Campaign | null> {
    const result = await query(
      'UPDATE campaigns SET status = $1 WHERE id = $2 AND tenant_id = $3 RETURNING *',
      [status, id, tenantId],
      tenantId
    );
    return (result.rows[0] as Campaign) || null;
  },

  async getPendingRecipients(campaignId: string, tenantId: string): Promise<CampaignRecipient[]> {
    const result = await query(
      "SELECT * FROM campaign_recipients WHERE campaign_id = $1 AND status = 'pending'",
      [campaignId],
      tenantId
    );
    return result.rows as CampaignRecipient[];
  },

  async updateRecipientStatus(recipientId: string, tenantId: string, status: CampaignRecipient['status'], errorMessage: string | null = null): Promise<void> {
    await query(
      'UPDATE campaign_recipients SET status = $1, error_message = $2, sent_at = NOW() WHERE id = $3',
      [status, errorMessage, recipientId],
      tenantId
    );
  },

  async getCampaignStats(campaignId: string, tenantId: string): Promise<{ total: number; sent: number; failed: number; pending: number }> {
    const result = await query(
      `SELECT 
        COUNT(*) as total,
        COUNT(*) FILTER (WHERE status = 'sent') as sent,
        COUNT(*) FILTER (WHERE status = 'failed') as failed,
        COUNT(*) FILTER (WHERE status = 'pending') as pending
       FROM campaign_recipients 
       WHERE campaign_id = $1`,
      [campaignId],
      tenantId
    );
    const row = result.rows[0];
    return {
      total: parseInt(row.total, 10),
      sent: parseInt(row.sent, 10),
      failed: parseInt(row.failed, 10),
      pending: parseInt(row.pending, 10)
    };
  },

  async getSentCountToday(campaignId: string, tenantId: string): Promise<number> {
    const result = await query(
      `SELECT COUNT(*) as count 
       FROM campaign_recipients 
       WHERE campaign_id = $1 AND status = 'sent' 
       AND sent_at >= CURRENT_DATE`,
      [campaignId],
      tenantId
    );
    return parseInt(result.rows[0].count, 10);
  },

  async getRecipients(campaignId: string, tenantId: string): Promise<CampaignRecipient[]> {
    const result = await query(
      'SELECT phone, status, sent_at, error_message, attempts FROM campaign_recipients WHERE campaign_id = $1 ORDER BY created_at ASC',
      [campaignId],
      tenantId
    );
    return result.rows as CampaignRecipient[];
  },

  async pauseAllByNumber(numberId: string, tenantId: string): Promise<void> {
    await query(
      `UPDATE campaigns SET status = 'paused' 
       WHERE number_id = $1 AND tenant_id = $2 AND status = 'processing'`,
      [numberId, tenantId],
      tenantId
    );
  },
};

export default CampaignModel;
