import logger from '../utils/logger.js';
import pg from 'pg';

const { Pool } = pg;

// Use a more privileged user for migrations and auth queries if needed
// or stick to one pool and use SET ROLE if necessary.
// For this SaaS, we will use the main pool for everything, 
// but RLS will only be enforced for 'app_user'.
// If POSTGRES_USER is 'postgres', RLS is bypassed by default.
const pool = new Pool({
  user: process.env['POSTGRES_USER'] ?? 'postgres',
  password: process.env['POSTGRES_PASSWORD'] ?? 'postgres',
  host: process.env['POSTGRES_HOST'] ?? 'localhost',
  port: parseInt(process.env['POSTGRES_PORT'] ?? '5432', 10),
  database: process.env['POSTGRES_DB'] ?? 'saas_whatsapp',
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => {
  logger.error(err, '[DB] Unexpected error on idle client');
});

/**
 * Standard query function.
 * If tenantId is provided, it executes the query within a transaction 
 * after setting the app.current_tenant_id context for RLS.
 * 
 * IMPORTANT: If the database is accessed via a superuser (like 'postgres'),
 * RLS policies are BYPASSED. To test RLS, the pool must use 'app_user'.
 */
export async function query(
  text: string, 
  params?: unknown[], 
  tenantId?: string
): Promise<pg.QueryResult> {
  const start = Date.now();
  
  if (tenantId) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      // Use set_config to set the tenant context for RLS
      await client.query('SELECT set_config($1, $2, true)', ['app.current_tenant_id', tenantId]);
      const res = await client.query(text, params);
      await client.query('COMMIT');
      logSlowQuery(start, text);
      return res;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  // Admin/Internal query (bypass RLS context or run as superuser)
  const result = await pool.query(text, params);
  logSlowQuery(start, text);
  return result;
}

function logSlowQuery(start: number, text: string) {
  const duration = Date.now() - start;
  if (duration > 1000) {
    console.warn(`[DB] Slow query (${duration}ms):`, text);
  }
}

export async function getClient(): Promise<pg.PoolClient> {
  return pool.connect();
}

/**
 * Helper for transactions with tenant context
 */
export async function withTransaction<T>(
  tenantId: string | null,
  callback: (client: pg.PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    if (tenantId) {
       await client.query('SELECT set_config($1, $2, true)', ['app.current_tenant_id', tenantId]);
    }
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export default pool;
