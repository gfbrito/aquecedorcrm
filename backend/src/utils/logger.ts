import { pino } from 'pino';
import { requestStorage } from '../middlewares/request-id.middleware.js';

const isProduction = process.env['NODE_ENV'] === 'production';

// Instantiate and export the logger
export const logger = pino({
  level: process.env['LOG_LEVEL'] || 'info',
  mixin() {
    const requestId = requestStorage.getStore();
    return requestId ? { requestId } : {};
  },
  ...(isProduction ? {} : {
    transport: {
      target: 'pino-pretty',
      options: {
        colorize: true,
        translateTime: 'SYS:standard',
        ignore: 'pid,hostname',
      },
    }
  }),
});

export default logger;
