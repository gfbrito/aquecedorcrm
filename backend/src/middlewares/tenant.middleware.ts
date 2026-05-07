import { Request, Response, NextFunction } from 'express';

/**
 * Tenant isolation middleware.
 * Ensures req.user.tenantId is always present and can be
 * used by controllers to scope all queries.
 *
 * This middleware runs AFTER authMiddleware, so req.user is guaranteed.
 */
export function tenantMiddleware(req: Request, res: Response, next: NextFunction) {
  if (!req.user || !req.user.tenantId) {
    return res.status(403).json({ error: 'Tenant não identificado' });
  }

  // Attach tenantId at the top level for convenience
  req.tenantId = req.user.tenantId;

  // Prevent tenant spoofing via query/body params
  if (req.body && req.body.tenant_id && req.body.tenant_id !== req.user.tenantId) {
    return res.status(403).json({ error: 'Não é permitido acessar dados de outro tenant' });
  }

  if (req.query && req.query.tenant_id && req.query.tenant_id !== req.user.tenantId) {
    return res.status(403).json({ error: 'Não é permitido acessar dados de outro tenant' });
  }

  return next();
}

export default tenantMiddleware;
