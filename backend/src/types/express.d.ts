import { Request, Response, NextFunction } from 'express';

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        tenantId: string;
        role: 'admin' | 'agent' | 'super_admin';
      };
      tenantId?: string;
    }
  }
}
