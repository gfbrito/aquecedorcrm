import { query } from '../config/database.js';

export interface Conversation {
  id: string;
  tenant_id: string;
  number_id: string;
  contact_phone: string;
  contact_name: string | null;
  status: 'open' | 'closed' | 'archived';
  assigned_user_id: string | null;
  tags: string[];
  kanban_column: string;
  last_message_at: Date | null;
  created_at: Date;
}

export interface ConversationListData {
  data: Conversation[];
  total: number;
  page: number;
  limit: number;
}

const ConversationModel = {
  async findById(id: string, tenantId: string): Promise<Conversation | null> {
    const result = await query(
      'SELECT * FROM conversations WHERE id = $1 AND tenant_id = $2',
      [id, tenantId],
      tenantId
    );
    return (result.rows[0] as Conversation) || null;
  },

  async findByContactPhone(numberId: string, tenantId: string, contactPhone: string): Promise<Conversation | null> {
    const result = await query(
      'SELECT * FROM conversations WHERE number_id = $1 AND tenant_id = $2 AND contact_phone = $3 LIMIT 1',
      [numberId, tenantId, contactPhone],
      tenantId
    );
    return (result.rows[0] as Conversation) || null;
  },

  async findAllByTenant(
    tenantId: string, 
    { status, kanbanColumn, page = 1, limit = 20 }: { status?: string; kanbanColumn?: string; page?: number; limit?: number } = {}
  ): Promise<ConversationListData> {
    const conditions = ['tenant_id = $1'];
    const params: any[] = [tenantId];
    let paramIndex = 2;

    if (status) {
      conditions.push(`status = $${paramIndex}`);
      params.push(status);
      paramIndex++;
    }

    if (kanbanColumn) {
      conditions.push(`kanban_column = $${paramIndex}`);
      params.push(kanbanColumn);
      paramIndex++;
    }

    const offset = (page - 1) * limit;
    params.push(limit, offset);

    const whereClause = conditions.join(' AND ');
    const result = await query(
      `SELECT * FROM conversations
       WHERE ${whereClause}
       ORDER BY last_message_at DESC NULLS LAST, created_at DESC
       LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
      params,
      tenantId
    );

    const countResult = await query(
      `SELECT COUNT(*) as total FROM conversations WHERE ${whereClause}`,
      params.slice(0, paramIndex - 1),
      tenantId
    );

    return {
      data: result.rows as Conversation[],
      total: parseInt(countResult.rows[0].total, 10),
      page,
      limit,
    };
  },

  async create({ 
    tenantId, 
    numberId, 
    contactPhone, 
    contactName = null 
  }: { 
    tenantId: string; 
    numberId: string; 
    contactPhone: string; 
    contactName?: string | null 
  }): Promise<Conversation> {
    const result = await query(
      `INSERT INTO conversations (tenant_id, number_id, contact_phone, contact_name, last_message_at)
       VALUES ($1, $2, $3, $4, NOW())
       RETURNING *`,
      [tenantId, numberId, contactPhone, contactName],
      tenantId
    );
    return result.rows[0] as Conversation;
  },

  async update(id: string, tenantId: string, fields: Partial<Pick<Conversation, 'status' | 'kanban_column' | 'assigned_user_id' | 'tags' | 'contact_name'>>): Promise<Conversation | null> {
    const allowedFields: (keyof typeof fields)[] = ['status', 'kanban_column', 'assigned_user_id', 'tags', 'contact_name'];
    const keys = (Object.keys(fields) as (keyof typeof fields)[]).filter((k) => allowedFields.includes(k));

    if (keys.length === 0) return null;

    const values = keys.map((k) => {
      if (k === 'tags') return JSON.stringify(fields[k]);
      return fields[k];
    });

    const setClause = keys.map((k, i) => `${k} = $${i + 3}`).join(', ');
    const result = await query(
      `UPDATE conversations SET ${setClause} WHERE id = $1 AND tenant_id = $2 RETURNING *`,
      [id, tenantId, ...values],
      tenantId
    );
    return (result.rows[0] as Conversation) || null;
  },

  async updateLastMessageAt(id: string, tenantId: string): Promise<void> {
    await query(
      'UPDATE conversations SET last_message_at = NOW() WHERE id = $1 AND tenant_id = $2',
      [id, tenantId],
      tenantId
    );
  },

  async findOldestByContact(tenantId: string, contactPhone: string): Promise<(Conversation & { number_phone: string }) | null> {
    const result = await query(
      `SELECT c.*, n.phone as number_phone
       FROM conversations c
       JOIN numbers n ON c.number_id = n.id
       WHERE c.tenant_id = $1 AND c.contact_phone = $2
       ORDER BY c.created_at ASC
       LIMIT 1`,
      [tenantId, contactPhone],
      tenantId
    );
    return (result.rows[0] as (Conversation & { number_phone: string })) || null;
  },
};

export default ConversationModel;
