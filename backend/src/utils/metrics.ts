import client from 'prom-client';

/**
 * Custom Prometheus Metrics for the platform
 */

// 1. HTTP Request Metrics
export const httpRequestDuration = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status'],
  buckets: [0.1, 0.3, 0.5, 0.7, 1, 3, 5, 7, 10]
});

// 2. Socket.io Metrics
export const socketActiveConnections = new client.Gauge({
  name: 'socketio_connections_active',
  help: 'Number of active socket.io connections'
});

// 3. BullMQ Metrics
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

// Helper to register all metrics (though prom-client does it automatically on creation)
export const register = client.register;
