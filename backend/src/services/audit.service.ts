import { query } from '../config/database.js';
import logger from '../utils/logger.js';

export interface AuditLogEntry {
  tenantId: string;
  userId?: string | null | undefined;
  action: string;
  resource: string;
  entityId?: string | null | undefined;
  changes?: any;
  ipAddress?: string | null | undefined;
  userAgent?: string | null | undefined;
}

class AuditService {
  /**
   * Grava uma entrada de auditoria de forma assíncrona (fire-and-forget logic).
   */
  async logAction(entry: AuditLogEntry): Promise<void> {
    const {
      tenantId,
      userId,
      action,
      resource,
      entityId,
      changes,
      ipAddress,
      userAgent
    } = entry;

    try {
      // Usamos a função query com tenantId para respeitar o contexto de RLS na inserção
      await query(
        `INSERT INTO audit_logs 
        (tenant_id, user_id, action, resource, entity_id, changes, ip_address, user_agent) 
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          tenantId,
          userId || null,
          action,
          resource,
          entityId || null,
          changes ? JSON.stringify(changes) : null,
          ipAddress || null,
          userAgent || null
        ],
        tenantId
      );
    } catch (err: any) {
      // Falha na auditoria não deve derrubar a requisição principal, mas deve ser logada
      logger.error(err, `[AuditService] Erro ao gravar log de auditoria para tenant ${tenantId}`);
    }
  }
}

export default new AuditService();
