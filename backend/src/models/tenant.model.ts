import { query } from '../config/database.js';
import { encrypt, decrypt } from '../utils/crypto.js';

export interface Tenant {
  id: string;
  name: string;
  plan: string;
  active: boolean;
  ai_provider: string | null;
  ai_token_encrypted: string | null;
  redirect_active: boolean;
  redirect_message: string;
  created_at: Date;
}

type TenantUpdateFields = Partial<
  Pick<Tenant, 'name' | 'plan' | 'active' | 'ai_provider' | 'ai_token_encrypted' | 'redirect_active' | 'redirect_message'>
>;

const ALLOWED_UPDATE_FIELDS: (keyof TenantUpdateFields)[] = [
  'name', 'plan', 'active', 'ai_provider', 'ai_token_encrypted', 'redirect_active', 'redirect_message',
];

const TenantModel = {
  async findById(id: string): Promise<Tenant | null> {
    const result = await query('SELECT * FROM tenants WHERE id = $1', [id], id);
    const tenant = result.rows[0] as Tenant | undefined;
    if (tenant && tenant.ai_token_encrypted) {
      tenant.ai_token_encrypted = decrypt(tenant.ai_token_encrypted);
    }
    return tenant ?? null;
  },

  async create({ name, plan = 'basic' }: { name: string; plan?: string }): Promise<Tenant> {
    const result = await query(
      'INSERT INTO tenants (name, plan) VALUES ($1, $2) RETURNING *',
      [name, plan],
    );
    return result.rows[0] as Tenant;
  },

  async update(id: string, fields: TenantUpdateFields): Promise<Tenant | null> {
    const keys = (Object.keys(fields) as (keyof TenantUpdateFields)[]).filter((k) =>
      ALLOWED_UPDATE_FIELDS.includes(k),
    );
    if (keys.length === 0) return null;

    if (fields.ai_token_encrypted) {
      fields.ai_token_encrypted = encrypt(fields.ai_token_encrypted);
    }

    const values = keys.map((k) => fields[k]);
    const setClause = keys.map((k, i) => `${k} = $${i + 2}`).join(', ');
    const result = await query(
      `UPDATE tenants SET ${setClause} WHERE id = $1 RETURNING *`,
      [id, ...values],
      id
    );
    
    const updatedTenant = result.rows[0] as Tenant | undefined;
    if (updatedTenant && updatedTenant.ai_token_encrypted) {
      updatedTenant.ai_token_encrypted = decrypt(updatedTenant.ai_token_encrypted);
    }
    return updatedTenant ?? null;
  },
};

export default TenantModel;
