import { Worker, Job } from 'bullmq';
import { processOutbound, processControl } from './queues/consumer.js';
import providerConfig from './config/provider.js';
import logger from './utils/logger.js';
import * as Sentry from '@sentry/node';
import { nodeProfilingIntegration } from '@sentry/profiling-node';
import client from 'prom-client';
import http from 'http';
import { bullmqJobsTotal, bullmqJobDuration } from './utils/metrics.js';

const redisConfig = {
  host: process.env['REDIS_HOST'] || 'localhost',
  port: parseInt(process.env['REDIS_PORT'] || '6379', 10),
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
};

// Sentry Initialization
Sentry.init({
  dsn: process.env['SENTRY_DSN'],
  integrations: [
    nodeProfilingIntegration(),
  ],
  tracesSampleRate: 1.0,
  profilesSampleRate: 1.0,
});

// Prometheus setup
const collectDefaultMetrics = client.collectDefaultMetrics;
collectDefaultMetrics({ register: client.register });

const metricsServer = http.createServer(async (req, res) => {
  if (req.url === '/metrics') {
    res.setHeader('Content-Type', client.register.contentType);
    res.end(await client.register.metrics());
  } else {
    res.statusCode = 404;
    res.end();
  }
});

const METRICS_PORT = parseInt(process.env['METRICS_PORT'] || '3001', 10);
metricsServer.listen(METRICS_PORT, '0.0.0.0', () => {
  logger.info(`[WhatsApp Service] Metrics server listening on port ${METRICS_PORT}`);
});

logger.info('='.repeat(50));
logger.info('[WhatsApp Service] Starting...');
logger.info(`[WhatsApp Service] Provider config: ${JSON.stringify(providerConfig.toLog(), null, 2)}`);
logger.info('='.repeat(50));

const TIERS = ['enterprise', 'pro', 'free'];

function getWorkerConfig(tier: string) {
  const envConcurrency = `OUTBOUND_CONCURRENCY_${tier.toUpperCase()}`;
  const envLimit = `OUTBOUND_LIMIT_${tier.toUpperCase()}`;
  
  const concurrencyVal = process.env[envConcurrency];
  const limitVal = process.env[envLimit];

  const defaults: Record<string, { c: number, l: number }> = {
    enterprise: { c: 10, l: 0 },
    pro: { c: 5, l: 60 },
    free: { c: 2, l: 10 }
  };

  const tierConfig = defaults[tier] ?? { c: 2, l: 10 };
  let concurrency = tierConfig.c;
  let limit = tierConfig.l;

  if (concurrencyVal) {
    const num = parseInt(concurrencyVal, 10);
    if (isNaN(num) || num <= 0) throw new Error(`Invalid ${envConcurrency}`);
    concurrency = num;
  } else {
    logger.warn(`${envConcurrency} missing, using default ${concurrency}`);
  }

  if (limitVal) {
    const num = parseInt(limitVal, 10);
    if (isNaN(num) || num < 0) throw new Error(`Invalid ${envLimit}`);
    limit = num;
  } else if (tier !== 'enterprise') {
    logger.warn(`${envLimit} missing, using default ${limit}`);
  }

  return { concurrency, limit };
}

const workers: Worker[] = [];

for (const tier of TIERS) {
  const config = getWorkerConfig(tier);
  const outboundQueueName = `whatsapp.outbound.${tier}`;
  const controlQueueName = `whatsapp.control.${tier}`;
  
  const outboundWorkerOptions: any = {
    connection: redisConfig,
    concurrency: config.concurrency,
  };

  if (config.limit > 0) {
    outboundWorkerOptions.limiter = {
      max: config.limit,
      duration: 1000,
    };
  }

  const outboundWorker = new Worker(outboundQueueName, async (job: Job) => {
    const start = process.hrtime();
    try {
      const result = await processOutbound(job);
      const elapsed = process.hrtime(start);
      const durationSeconds = elapsed[0] + elapsed[1] / 1e9;
      bullmqJobDuration.observe({ queue: outboundQueueName, tier }, durationSeconds);
      bullmqJobsTotal.inc({ queue: outboundQueueName, status: 'completed', tier });
      return result;
    } catch (err) {
      bullmqJobsTotal.inc({ queue: outboundQueueName, status: 'failed', tier });
      throw err;
    }
  }, outboundWorkerOptions);

  outboundWorker.on('completed', (job: Job) => {
    logger.info(`[Outbound Worker][${tier}] Job ${job.id} completed. Concurrency: ${config.concurrency}, Limit: ${config.limit}/s`);
  });

  outboundWorker.on('failed', (job: Job | undefined, err: Error) => {
    logger.error(err, `[Outbound Worker][${tier}] Job ${job?.id} failed`);
    Sentry.captureException(err);
  });

  workers.push(outboundWorker);

  // Control Worker
  const controlWorker = new Worker(controlQueueName, async (job: Job) => {
    const start = process.hrtime();
    try {
      const result = await processControl(job);
      const elapsed = process.hrtime(start);
      const durationSeconds = elapsed[0] + elapsed[1] / 1e9;
      bullmqJobDuration.observe({ queue: controlQueueName, tier }, durationSeconds);
      bullmqJobsTotal.inc({ queue: controlQueueName, status: 'completed', tier });
      return result;
    } catch (err) {
      bullmqJobsTotal.inc({ queue: controlQueueName, status: 'failed', tier });
      throw err;
    }
  }, {
    connection: redisConfig,
    concurrency: Math.max(1, Math.floor(config.concurrency / 2)),
  });

  controlWorker.on('completed', (job: Job) => {
    logger.info(`[Control Worker][${tier}] Job ${job.id} completed`);
  });

  controlWorker.on('failed', (job: Job | undefined, err: Error) => {
    logger.error(err, `[Control Worker][${tier}] Job ${job?.id} failed`);
    Sentry.captureException(err);
  });

  workers.push(controlWorker);
}

logger.info('[WhatsApp Service] Tiered workers started successfully');
logger.info(`[WhatsApp Service] Listening on queues for tiers: ${TIERS.join(', ')}`);

// Graceful shutdown
const shutdown = async () => {
  logger.info('[WhatsApp Service] Shutting down...');
  await Promise.all(workers.map(w => w.close()));
  metricsServer.close();
  logger.info('[WhatsApp Service] Workers closed. Goodbye!');
  process.exit(0);
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

export { workers };
