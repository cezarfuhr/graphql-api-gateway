# Performance & Optimization Guide

Este guia fornece estratégias e práticas recomendadas para otimizar o desempenho do GraphQL API Gateway.

## Índice

- [Caching](#caching)
- [DataLoader](#dataloader)
- [Query Complexity](#query-complexity)
- [Rate Limiting](#rate-limiting)
- [Database Optimization](#database-optimization)
- [Monitoring](#monitoring)

## Caching

### Redis Caching

O projeto usa Redis para cache distribuído com TTL configurável.

**Exemplo de uso:**

```typescript
// Cache por 5 minutos
await redisClient.setJSON('users:all', users, 300);

// Recuperar do cache
const cached = await redisClient.getJSON<User[]>('users:all');
```

**Estratégias de Cache:**

1. **Cache-Aside (Lazy Loading)**
   - Verifica cache primeiro
   - Se miss, busca do banco
   - Popula cache com resultado

2. **Write-Through**
   - Escreve no cache e banco simultaneamente
   - Garante consistência

3. **Write-Behind**
   - Escreve no cache imediatamente
   - Escreve no banco de forma assíncrona

**TTL Recomendados:**

| Tipo de Dado | TTL | Razão |
|--------------|-----|-------|
| Configurações de UI | 5-15 min | Raramente muda |
| Lista de produtos | 1-5 min | Muda frequentemente |
| Preferências de usuário | 5-10 min | Muda ocasionalmente |
| Dados de autenticação | N/A | Não cachear |

### Cache Invalidation

```typescript
// Invalidar cache após mutação
async updateProduct(id: string, data: UpdateProductInput) {
  const product = await prisma.product.update({
    where: { id },
    data,
  });

  // Invalidar caches relacionados
  await redisClient.del('products:all');
  await redisClient.del(`product:${id}`);

  return product;
}
```

## DataLoader

O DataLoader resolve o problema N+1 batching múltiplas requisições.

### Como Funciona

**Sem DataLoader:**
```typescript
// N+1 Problem
const products = await getProducts(); // 1 query
for (const product of products) {
  const creator = await getUser(product.createdById); // N queries
}
```

**Com DataLoader:**
```typescript
// Apenas 2 queries
const products = await getProducts(); // 1 query
const creators = await Promise.all(
  products.map(p => userLoader.load(p.createdById))
); // 1 batched query
```

### Criando DataLoaders

```typescript
import { createDataLoaders } from '@shared/utils';

// No contexto de cada request
const loaders = createDataLoaders();

// Usar nos resolvers
const user = await loaders.userLoader.load(userId);
```

### Best Practices

1. **Criar novos loaders por request** - Evita compartilhar cache entre requests
2. **Usar cache estrategicamente** - DataLoader cacheia dentro do request
3. **Batch relacionamentos** - Sempre use loaders para relações 1:N

## Query Complexity

Limita a complexidade de queries para prevenir queries caras.

### Configuração

```typescript
import { createQueryComplexityPlugin } from '@shared/utils';

const server = new ApolloServer({
  schema,
  plugins: [
    createQueryComplexityPlugin(schema, {
      maximumComplexity: 1000,
      onComplete: (complexity) => {
        logger.info(`Query complexity: ${complexity}`);
      },
    }),
  ],
});
```

### Complexidade por Campo

```typescript
const typeDefs = gql`
  type Query {
    # Complexidade: 1
    user(id: ID!): User

    # Complexidade: args.first ou 10
    users(first: Int = 10): [User!]!
  }

  type User {
    id: ID! # Complexidade: 0
    email: String! # Complexidade: 1
    products: [Product!]! # Complexidade: 10 (relação)
  }
`;
```

### Exemplo de Cálculo

```graphql
query {
  users(first: 100) {      # 100
    id                     # 0 (scalar simple)
    email                  # 100
    products {             # 100 * 10 = 1000
      name                 # 1000
      price                # 1000
    }
  }
}
# Total: 100 + 100 + 1000 + 1000 + 1000 = 3200 (rejeitado se max = 1000)
```

## Rate Limiting

Previne abuso da API limitando requisições por cliente.

### Configuração

```typescript
import { apiRateLimiter, authRateLimiter, graphqlRateLimiter } from '@shared/utils';

// Rate limit geral
app.use('/graphql', graphqlRateLimiter);

// Rate limit específico para auth
app.use('/auth', authRateLimiter);
```

### Estratégias

1. **Por IP** - Para usuários não autenticados
2. **Por User ID** - Para usuários autenticados
3. **Por API Key** - Para aplicações third-party

### Limites Recomendados

| Endpoint | Limite | Window |
|----------|--------|--------|
| GraphQL | 60 req/min | 1 minuto |
| Auth | 5 req/15min | 15 minutos |
| API Geral | 100 req/15min | 15 minutos |

## Database Optimization

### Connection Pooling

Configure o Prisma para otimizar conexões:

```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
  previewFeatures = ["connectionPooling"]
}
```

**Variáveis de ambiente:**

```bash
# Connection pooling
DATABASE_URL="postgresql://user:password@host:5432/db?connection_limit=10&pool_timeout=10"
```

### Indexes

Adicione índices para queries frequentes:

```prisma
model Product {
  id    String @id
  sku   String @unique
  name  String

  @@index([sku])
  @@index([name])
}
```

### Paginação

Use paginação para limitar resultados:

**Cursor-based (recomendado):**

```typescript
import { paginate } from '@shared/utils';

const connection = paginate({
  items: products,
  totalCount,
  getCursor: (p) => p.id,
  first: 20,
  after: cursor,
});
```

**Offset-based:**

```typescript
const products = await prisma.product.findMany({
  take: limit,
  skip: offset,
});
```

### Query Optimization

**Ruim:**
```typescript
// N+1 problem
const users = await prisma.user.findMany();
for (const user of users) {
  user.products = await prisma.product.findMany({
    where: { createdById: user.id }
  });
}
```

**Bom:**
```typescript
// Usar include
const users = await prisma.user.findMany({
  include: {
    products: true,
  },
});
```

**Melhor:**
```typescript
// Usar DataLoader
const users = await prisma.user.findMany();
const productsPromises = users.map(u =>
  productsByCreatorLoader.load(u.id)
);
const productsArrays = await Promise.all(productsPromises);
```

## Monitoring

### Métricas para Monitorar

1. **Latência**
   - P50, P95, P99 dos tempos de resposta
   - Tempo de queries no banco

2. **Throughput**
   - Requisições por segundo
   - Queries por segundo

3. **Errors**
   - Taxa de erro
   - Tipos de erro

4. **Resources**
   - CPU usage
   - Memory usage
   - Connection pool utilization

### Prometheus Queries

```promql
# Latência P95
histogram_quantile(0.95, rate(gateway_request_duration_seconds_bucket[5m]))

# Taxa de erro
rate(gateway_errors_total[5m])

# Requisições por segundo
rate(gateway_requests_total[1m])

# Cache hit rate
rate(redis_keyspace_hits_total[5m]) /
  (rate(redis_keyspace_hits_total[5m]) + rate(redis_keyspace_misses_total[5m]))
```

### Grafana Dashboards

Crie dashboards para:

1. **Overview**
   - Request rate
   - Error rate
   - P95 latency

2. **Database**
   - Query duration
   - Connection pool
   - Slow queries

3. **Cache**
   - Hit/miss rate
   - Eviction rate
   - Memory usage

## Performance Benchmarks

### Objetivos

| Métrica | Target |
|---------|--------|
| P50 Latency | < 100ms |
| P95 Latency | < 500ms |
| P99 Latency | < 1s |
| Throughput | > 1000 req/s |
| Error Rate | < 0.1% |
| Uptime | > 99.9% |

### Load Testing

Use Artillery ou k6 para load testing:

```bash
# Install k6
brew install k6

# Run load test
k6 run load-test.js
```

**Exemplo load-test.js:**

```javascript
import http from 'k6/http';
import { check } from 'k6';

export const options = {
  stages: [
    { duration: '1m', target: 100 },
    { duration: '3m', target: 100 },
    { duration: '1m', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.01'],
  },
};

export default function () {
  const query = `
    query {
      products(first: 10) {
        edges {
          node {
            id
            name
            price
          }
        }
      }
    }
  `;

  const res = http.post('http://localhost:4000/graphql',
    JSON.stringify({ query }),
    {
      headers: { 'Content-Type': 'application/json' },
    }
  );

  check(res, {
    'status is 200': (r) => r.status === 200,
    'no errors': (r) => !JSON.parse(r.body).errors,
  });
}
```

## Best Practices Checklist

- [ ] DataLoader para todas relações
- [ ] Cache com TTL apropriado
- [ ] Query complexity limits configurado
- [ ] Rate limiting em produção
- [ ] Indexes em campos frequentes
- [ ] Paginação em listas
- [ ] Connection pooling configurado
- [ ] Monitoring e alertas ativos
- [ ] Load testing regular
- [ ] Logs estruturados

## Troubleshooting

### Alto uso de memória

1. Verifique cache do Redis - limpe se necessário
2. Revise DataLoader cache
3. Verifique connection pool leaks
4. Profile com `node --inspect`

### Queries lentas

1. Use EXPLAIN ANALYZE no PostgreSQL
2. Adicione índices apropriados
3. Use DataLoader
4. Implemente paginação

### Rate limit sendo atingido

1. Revise limites configurados
2. Implemente backoff exponencial no cliente
3. Use webhooks ao invés de polling
4. Cache agressivamente no cliente
