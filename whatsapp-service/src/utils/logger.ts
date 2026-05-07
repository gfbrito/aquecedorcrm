import { pino } from 'pino';

// Define the transport based on the environment
const transport =
  process.env['NODE_ENV'] !== 'production'
    ? {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:standard',
          ignore: 'pid,hostname',
        },
      }
    : undefined;

// Instantiate and export the logger
export const logger = pino({
  level: process.env['LOG_LEVEL'] || 'info',
  ...(transport ? { transport } : {}),
});

export default logger;
