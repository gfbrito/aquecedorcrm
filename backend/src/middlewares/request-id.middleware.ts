import { Request, Response, NextFunction } from 'express';
import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';

// Export the storage to be used by the logger and other services
export const requestStorage = new AsyncLocalStorage<string>();

/**
 * Middleware to generate a unique requestId for each request.
 * Stores the ID in AsyncLocalStorage for downstream access (like logging).
 */
export function requestIdMiddleware(req: Request, res: Response, next: NextFunction) {
  const requestId = (req.headers['x-request-id'] as string) || randomUUID();
  
  // Set the header in the response
  res.setHeader('X-Request-Id', requestId);
  
  // Attach to request object for convenience
  (req as any).requestId = requestId;

  // Run the rest of the pipeline within the store context
  requestStorage.run(requestId, () => {
    next();
  });
}

/**
 * Helper to get the current requestId from storage
 */
export function getRequestId(): string | undefined {
  return requestStorage.getStore();
}
