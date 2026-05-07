import { query } from '../config/database.js';

export interface User {
  id: string;
  tenant_id: string;
  name: string;
  email: string;
  password_hash?: string;
  role: 'admin' | 'agent' | 'super_admin';
  active: boolean;
  created_at: Date;
}

type UserUpdateFields = Partial<Pick<User, 'name' | 'email' | 'role' | 'active'>>;

const ALLOWED_UPDATE_FIELDS: (keyof UserUpdateFields)[] = ['name', 'email', 'role', 'active'];

const UserModel = {
  async findById(id: string, tenantId: string): Promise<Omit<User, 'password_hash'> | null> {
    const result = await query(
      'SELECT id, tenant_id, name, email, role, active, created_at FROM users WHERE id = $1 AND tenant_id = $2',
      [id, tenantId],
      tenantId
    );
    return (result.rows[0] as Omit<User, 'password_hash'> | undefined) ?? null;
  },

  async findByEmail(email: string, tenantId: string): Promise<User | null> {
    const result = await query(
      'SELECT * FROM users WHERE email = $1 AND tenant_id = $2',
      [email, tenantId],
      tenantId
    );
    return (result.rows[0] as User | undefined) ?? null;
  },

  async findByEmailGlobal(email: string): Promise<User | null> {
    const result = await query(
      'SELECT * FROM users WHERE email = $1 AND active = true',
      [email],
    );
    return (result.rows[0] as User | undefined) ?? null;
  },

  async findAllByTenant(tenantId: string): Promise<Omit<User, 'password_hash'>[]> {
    const result = await query(
      'SELECT id, tenant_id, name, email, role, active, created_at FROM users WHERE tenant_id = $1 ORDER BY created_at DESC',
      [tenantId],
      tenantId
    );
    return result.rows as Omit<User, 'password_hash'>[];
  },

  async create({
    tenantId,
    name,
    email,
    passwordHash,
    role = 'agent',
  }: {
    tenantId: string;
    name: string;
    email: string;
    passwordHash: string;
    role?: User['role'];
  }): Promise<Omit<User, 'password_hash'>> {
    const result = await query(
      `INSERT INTO users (tenant_id, name, email, password_hash, role)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, tenant_id, name, email, role, active, created_at`,
      [tenantId, name, email, passwordHash, role],
      tenantId
    );
    return result.rows[0] as Omit<User, 'password_hash'>;
  },

  async update(
    id: string,
    tenantId: string,
    fields: UserUpdateFields,
  ): Promise<Omit<User, 'password_hash'> | null> {
    const keys = (Object.keys(fields) as (keyof UserUpdateFields)[]).filter((k) =>
      ALLOWED_UPDATE_FIELDS.includes(k),
    );
    if (keys.length === 0) return null;

    const values = keys.map((k) => fields[k]);
    const setClause = keys.map((k, i) => `${k} = $${i + 3}`).join(', ');
    const result = await query(
      `UPDATE users SET ${setClause} WHERE id = $1 AND tenant_id = $2
       RETURNING id, tenant_id, name, email, role, active, created_at`,
      [id, tenantId, ...values],
      tenantId
    );
    return (result.rows[0] as Omit<User, 'password_hash'> | undefined) ?? null;
  },

  async softDelete(id: string, tenantId: string): Promise<Omit<User, 'password_hash'> | null> {
    const result = await query(
      `UPDATE users SET active = false WHERE id = $1 AND tenant_id = $2
       RETURNING id, tenant_id, name, email, role, active, created_at`,
      [id, tenantId],
      tenantId
    );
    return (result.rows[0] as Omit<User, 'password_hash'> | undefined) ?? null;
  },
};

export default UserModel;
