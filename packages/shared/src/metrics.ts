import { Registry, Counter, Histogram, Gauge, collectDefaultMetrics } from 'prom-client';

export class MetricsService {
  private registry: Registry;
  private requestCounter: Counter;
  private requestDuration: Histogram;
  private activeConnections: Gauge;
  private errorCounter: Counter;

  constructor(serviceName: string) {
    this.registry = new Registry();

    // Collect default metrics (CPU, memory, etc.)
    collectDefaultMetrics({
      register: this.registry,
      prefix: `${serviceName}_`,
    });

    // Custom metrics
    this.requestCounter = new Counter({
      name: `${serviceName}_requests_total`,
      help: 'Total number of requests',
      labelNames: ['method', 'route', 'status'],
      registers: [this.registry],
    });

    this.requestDuration = new Histogram({
      name: `${serviceName}_request_duration_seconds`,
      help: 'Request duration in seconds',
      labelNames: ['method', 'route', 'status'],
      buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1, 5],
      registers: [this.registry],
    });

    this.activeConnections = new Gauge({
      name: `${serviceName}_active_connections`,
      help: 'Number of active connections',
      registers: [this.registry],
    });

    this.errorCounter = new Counter({
      name: `${serviceName}_errors_total`,
      help: 'Total number of errors',
      labelNames: ['type', 'operation'],
      registers: [this.registry],
    });
  }

  incrementRequests(labels: { method: string; route: string; status: number }) {
    this.requestCounter.inc(labels);
  }

  observeRequestDuration(
    duration: number,
    labels: { method: string; route: string; status: number }
  ) {
    this.requestDuration.observe(labels, duration);
  }

  incrementActiveConnections() {
    this.activeConnections.inc();
  }

  decrementActiveConnections() {
    this.activeConnections.dec();
  }

  incrementErrors(labels: { type: string; operation: string }) {
    this.errorCounter.inc(labels);
  }

  getRegistry(): Registry {
    return this.registry;
  }

  async getMetrics(): Promise<string> {
    return this.registry.metrics();
  }
}

export default MetricsService;
