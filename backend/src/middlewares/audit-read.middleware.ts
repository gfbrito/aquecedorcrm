import { Request, Response, NextFunction } from 'express';
import auditService from '../services/audit.service.js';

/**
 * Middleware to audit read access to sensitive resources.
 * @param resource - The name of the resource (e.g., 'tenant_settings')
 */
export const auditRead = (resource: string) => {
  return (req: Request, res: Response, next: NextFunction) => {
    // Only audit successful reads
    res.on('finish', () => {
      if (res.statusCode >= 200 && res.statusCode < 300 && req.method === 'GET') {
        auditService.logAction({
          tenantId: req.tenantId!,
          userId: req.user?.id,
          action: 'read',
          resource,
          entityId: (req.params['id'] as string) || req.tenantId || null,
          ipAddress: req.ip as string,
          userAgent: req.get('user-agent') as string,
        });
      }
    });
    next();
  };
};
