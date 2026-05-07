import { query } from '../config/database.js';

export interface Message {
  id: string;
  conversation_id: string;
  tenant_id: string;
  body: string | null;
  type: 'text' | 'image' | 'audio' | 'document' | string;
  direction: 'inbound' | 'outbound';
  status: 'pending' | 'sent' | 'received' | 'failed' | 'read';
  metadata: Record<string, any>;
  created_at: Date;
}

const MessageModel = {
  async findByConversation(conversationId: string, tenantId: string, limit = 50, offset = 0): Promise<Message[]> {
    const result = await query(
      `SELECT * FROM messages
       WHERE conversation_id = $1 AND tenant_id = $2
       ORDER BY created_at DESC
       LIMIT $3 OFFSET $4`,
      [conversationId, tenantId, limit, offset],
      tenantId
    );
    return result.rows as Message[];
  },

  async create({ 
    conversationId, 
    tenantId, 
    body, 
    type = 'text', 
    direction, 
    status = 'sent', 
    metadata = {} 
  }: {
    conversationId: string;
    tenantId: string;
    body: string | null;
    type?: string;
    direction: Message['direction'];
    status?: Message['status'];
    metadata?: Record<string, any>;
  }): Promise<Message> {
    const result = await query(
      `INSERT INTO messages (conversation_id, tenant_id, body, type, direction, status, metadata)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [conversationId, tenantId, body, type, direction, status, JSON.stringify(metadata)],
      tenantId
    );
    return result.rows[0] as Message;
  },

  async updateStatus(id: string, tenantId: string, status: Message['status']): Promise<Message | null> {
    const result = await query(
      'UPDATE messages SET status = $3 WHERE id = $1 AND tenant_id = $2 RETURNING *',
      [id, tenantId, status],
      tenantId
    );
    return (result.rows[0] as Message) || null;
  },

  async findAllByTenant(tenantId: string, limit = 1000): Promise<Message[]> {
    const result = await query(
      'SELECT * FROM messages WHERE tenant_id = $1 ORDER BY created_at DESC LIMIT $2',
      [tenantId, limit],
      tenantId
    );
    return result.rows as Message[];
  },
};

export default MessageModel;
