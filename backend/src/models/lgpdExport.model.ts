import { query } from '../config/database.js';
import { v4 as uuidv4 } from 'uuid';

export interface LGPDExportJob {
  id: string;
  tenant_id: string;
  requested_by?: string | null | undefined;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'deleted';
  file_path?: string;
  error_message?: string;
  expires_at: Date;
  created_at: Date;
  updated_at: Date;
}

export class LGPDExportModel {
  static async create(data: { tenant_id: string; requested_by?: string | null | undefined }): Promise<LGPDExportJob> {
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 1); // 1 hour expiry

    const sql = `
      INSERT INTO lgpd_export_jobs (id, tenant_id, requested_by, expires_at)
      VALUES ($1, $2, $3, $4)
      RETURNING *
    `;
    const values = [uuidv4(), data.tenant_id, data.requested_by, expiresAt];
    const { rows } = await query(sql, values, data.tenant_id);
    return rows[0];
  }

  static async findById(id: string, tenantId: string): Promise<LGPDExportJob | null> {
    const sql = 'SELECT * FROM lgpd_export_jobs WHERE id = $1 AND tenant_id = $2';
    const { rows } = await query(sql, [id, tenantId], tenantId);
    return rows[0] || null;
  }

  static async updateStatus(id: string, status: string, filePath?: string, error?: string): Promise<void> {
    const sql = `
      UPDATE lgpd_export_jobs 
      SET status = $1, file_path = $2, error_message = $3, updated_at = CURRENT_TIMESTAMP
      WHERE id = $4
    `;
    await query(sql, [status, filePath, error, id]);
  }

  static async findExpired(): Promise<LGPDExportJob[]> {
    const sql = "SELECT * FROM lgpd_export_jobs WHERE expires_at < CURRENT_TIMESTAMP AND status != 'deleted'";
    const { rows } = await query(sql);
    return rows;
  }

  static async markAsDeleted(id: string): Promise<void> {
    const sql = "UPDATE lgpd_export_jobs SET status = 'deleted', updated_at = CURRENT_TIMESTAMP WHERE id = $1";
    await query(sql, [id]);
  }
}

export default LGPDExportModel;

