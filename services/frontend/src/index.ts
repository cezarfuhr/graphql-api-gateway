import express from 'express';
import { ApolloServer } from '@apollo/server';
import { expressMiddleware } from '@apollo/server/express4';
import { buildSubgraphSchema } from '@apollo/subgraph';
import cors from 'cors';
import { json } from 'express';
import { logger, AuthService, MetricsService } from '@shared/utils';
import { typeDefs } from './schema';
import { resolvers } from './resolvers';

const PORT = process.env.PORT || 4002;

async function startServer() {
  const app = express();

  // Initialize metrics
  const metrics = new MetricsService('frontend');

  app.use(cors());
  app.use(json());

  // Health check
  app.get('/health', (req, res) => {
    res.json({ status: 'ok', service: 'frontend', timestamp: new Date().toISOString() });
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

  // Build federated schema
  const schema = buildSubgraphSchema([{ typeDefs, resolvers }]);

  // Apollo Server
  const server = new ApolloServer({
    schema,
    plugins: [
      {
        async requestDidStart() {
          const start = Date.now();
          return {
            async willSendResponse(requestContext) {
              const duration = (Date.now() - start) / 1000;
              const status = requestContext.response.http?.status || 200;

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
  logger.info('Frontend Apollo Server started');

  app.use(
    '/graphql',
    expressMiddleware(server, {
      context: async ({ req }) => {
        return AuthService.createAuthContext(req.headers.authorization);
      },
    })
  );

  app.listen(PORT, () => {
    logger.info(`🚀 Frontend service ready at http://localhost:${PORT}/graphql`);
  });
}

startServer().catch((error) => {
  logger.error(`Failed to start frontend service: ${error}`);
  process.exit(1);
});
