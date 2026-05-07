import { query } from '../config/database.js';

export interface WhatsAppNumber {
  id: string;
  tenant_id: string;
  phone: string;
  status: 'connected' | 'disconnected' | 'qr';
  session_path: string | null;
  metadata: Record<string, any>;
  warming_active: boolean;
  created_at: Date;
}

const NumberModel = {
  async findById(id: string, tenantId: string): Promise<WhatsAppNumber | null> {
    const result = await query(
      'SELECT * FROM numbers WHERE id = $1 AND tenant_id = $2',
      [id, tenantId],
      tenantId
    );
    return (result.rows[0] as WhatsAppNumber) || null;
  },

  async findAllByTenant(tenantId: string): Promise<WhatsAppNumber[]> {
    const result = await query(
      'SELECT * FROM numbers WHERE tenant_id = $1 ORDER BY created_at DESC',
      [tenantId],
      tenantId
    );
    return result.rows as WhatsAppNumber[];
  },

  async create({ 
    tenantId, 
    phone, 
    sessionPath = null, 
    metadata = {} 
  }: { 
    tenantId: string; 
    phone: string; 
    sessionPath?: string | null; 
    metadata?: Record<string, any> 
  }): Promise<WhatsAppNumber> {
    const result = await query(
      `INSERT INTO numbers (tenant_id, phone, session_path, metadata)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [tenantId, phone, sessionPath, JSON.stringify(metadata)],
      tenantId
    );
    return result.rows[0] as WhatsAppNumber;
  },

  async updateWarming(id: string, tenantId: string, warmingActive: boolean): Promise<WhatsAppNumber | null> {
    const result = await query(
      `UPDATE numbers SET warming_active = $3 WHERE id = $1 AND tenant_id = $2 RETURNING *`,
      [id, tenantId, warmingActive],
      tenantId
    );
    return (result.rows[0] as WhatsAppNumber) || null;
  },

  async findWarmingNumbers(): Promise<Pick<WhatsAppNumber, 'id' | 'tenant_id' | 'phone'>[]> {
    const result = await query(
      "SELECT id, tenant_id, phone FROM numbers WHERE warming_active = true AND status = 'connected'"
    );
    return result.rows as Pick<WhatsAppNumber, 'id' | 'tenant_id' | 'phone'>[];
  },

  async updateStatus(id: string, tenantId: string, status: WhatsAppNumber['status']): Promise<WhatsAppNumber | null> {
    const result = await query(
      `UPDATE numbers SET status = $3 WHERE id = $1 AND tenant_id = $2 RETURNING *`,
      [id, tenantId, status],
      tenantId
    );
    return (result.rows[0] as WhatsAppNumber) || null;
  },

  async delete(id: string, tenantId: string): Promise<WhatsAppNumber | null> {
    const result = await query(
      'DELETE FROM numbers WHERE id = $1 AND tenant_id = $2 RETURNING *',
      [id, tenantId],
      tenantId
    );
    return (result.rows[0] as WhatsAppNumber) || null;
  },
};

export default NumberModel;
