import express from 'express';
import { ApolloServer } from '@apollo/server';
import { expressMiddleware } from '@apollo/server/express4';
import { ApolloGateway, IntrospectAndCompose } from '@apollo/gateway';
import cors from 'cors';
import helmet from 'helmet';
import { json } from 'express';
import { logger, AuthService, MetricsService, redisClient } from '@shared/utils';

const PORT = process.env.PORT || 4000;
const BACKEND_SERVICE_URL = process.env.BACKEND_SERVICE_URL || 'http://localhost:4001';
const FRONTEND_SERVICE_URL = process.env.FRONTEND_SERVICE_URL || 'http://localhost:4002';

async function startServer() {
  const app = express();

  // Initialize metrics
  const metrics = new MetricsService('gateway');

  // Security middleware
  app.use(
    helmet({
      contentSecurityPolicy: process.env.NODE_ENV === 'production',
      crossOriginEmbedderPolicy: false,
    })
  );

  // CORS configuration
  app.use(
    cors({
      origin: process.env.CORS_ORIGIN || '*',
      credentials: true,
    })
  );

  // Body parser
  app.use(json());

  // Health check endpoint
  app.get('/health', (req, res) => {
    const health = {
      status: 'ok',
      timestamp: new Date().toISOString(),
      redis: redisClient.isReady(),
    };
    res.json(health);
  });

  // Metrics endpoint
  app.get('/metrics', async (req, res) => {
    try {
      const metricsData = await metrics.getMetrics();
      res.set('Content-Type', metrics.getRegistry().contentType);
      res.end(metricsData);
    } catch (error) {
      logger.error(`Error fetching metrics: ${error}`);
      res.status(500).send('Error fetching metrics');
    }
  });

  // Apollo Gateway configuration
  const gateway = new ApolloGateway({
    supergraphSdl: new IntrospectAndCompose({
      subgraphs: [
        { name: 'backend', url: BACKEND_SERVICE_URL },
        { name: 'frontend', url: FRONTEND_SERVICE_URL },
      ],
      pollIntervalInMs: 10000, // Poll for schema changes every 10 seconds
    }),
  });

  // Apollo Server configuration
  const server = new ApolloServer({
    gateway,
    plugins: [
      {
        async requestDidStart() {
          const start = Date.now();
          return {
            async willSendResponse(requestContext) {
              const duration = (Date.now() - start) / 1000;
              const status = requestContext.response.http?.status || 200;

              metrics.incrementRequests({
                method: 'POST',
                route: '/graphql',
                status,
              });

              metrics.observeRequestDuration(duration, {
                method: 'POST',
                route: '/graphql',
                status,
              });

              if (requestContext.errors && requestContext.errors.length > 0) {
                metrics.incrementErrors({
                  type: 'graphql',
                  operation: requestContext.operationName || 'unknown',
                });
              }
            },
          };
        },
      },
    ],
  });

  await server.start();
  logger.info('Apollo Server started');

  // GraphQL endpoint with authentication context
  app.use(
    '/graphql',
    expressMiddleware(server, {
      context: async ({ req }) => {
        metrics.incrementActiveConnections();

        const authContext = AuthService.createAuthContext(req.headers.authorization);

        return {
          ...authContext,
          headers: req.headers,
          metrics,
        };
      },
    })
  );

  // Error handling middleware
  app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
    logger.error(`Unhandled error: ${err.message}`);
    metrics.incrementErrors({
      type: 'server',
      operation: req.path,
    });
    res.status(500).json({ error: 'Internal server error' });
  });

  app.listen(PORT, () => {
    logger.info(`🚀 Gateway ready at http://localhost:${PORT}/graphql`);
    logger.info(`📊 Metrics available at http://localhost:${PORT}/metrics`);
    logger.info(`❤️  Health check at http://localhost:${PORT}/health`);
  });
}

startServer().catch((error) => {
  logger.error(`Failed to start server: ${error}`);
  process.exit(1);
});
