import client from 'prom-client';

/**
 * Custom Prometheus Metrics for the WhatsApp Service
 */

// 1. BullMQ Metrics
export const bullmqJobsTotal = new client.Counter({
  name: 'bullmq_jobs_total',
  help: 'Total number of BullMQ jobs processed',
  labelNames: ['queue', 'status', 'tier']
});

export const bullmqJobDuration = new client.Histogram({
  name: 'bullmq_job_duration_seconds',
  help: 'Duration of BullMQ job processing',
  labelNames: ['queue', 'tier'],
  buckets: [0.5, 1, 2, 5, 10, 30, 60]
});

// 2. WhatsApp Provider Metrics (Optional but useful)
export const whatsappActiveSessions = new client.Gauge({
  name: 'whatsapp_sessions_active',
  help: 'Number of active WhatsApp sessions'
});

export const register = client.register;
