import { encrypt } from '../src/utils/crypto.js';
import pg from 'pg';
import dotenv from 'dotenv';
import path from 'path';

// Load environment variables manually for script
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const pool = new pg.Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  database: process.env.DB_NAME || 'crm_wpp',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
});

async function migrate() {
  console.log('[Migrator] Starting ai_token encryption migration...');
  
  const client = await pool.connect();
  
  try {
    const { rows } = await client.query('SELECT id, ai_token_encrypted FROM tenants WHERE ai_token_encrypted IS NOT NULL');
    console.log(`[Migrator] Found ${rows.length} tenants with an ai_token_encrypted set.`);

    let migratedCount = 0;
    
    for (const tenant of rows) {
      if (!tenant.ai_token_encrypted) continue;
      
      // If it already looks like our Hash (ivHex:authTagHex:encryptedContentHex) bypass
      if (/^[0-9a-fA-F]{32}:[0-9a-fA-F]{32}:[0-9a-fA-F]+$/.test(tenant.ai_token_encrypted)) {
        console.log(`[Migrator] Skipping tenant ${tenant.id} - Token already encrypted.`);
        continue;
      }
      
      // Otherwise, assume it's raw text and encrypt it
      const encryptedValue = encrypt(tenant.ai_token_encrypted);
      
      await client.query('UPDATE tenants SET ai_token_encrypted = $1 WHERE id = $2', [encryptedValue, tenant.id]);
      migratedCount++;
    }
    
    console.log(`[Migrator] Successfully encrypted ${migratedCount} plain-text tokens.`);
  } catch (err: any) {
    console.error('[Migrator] Error during migration:', err.message);
  } finally {
    client.release();
    pool.end();
  }
}

migrate();
