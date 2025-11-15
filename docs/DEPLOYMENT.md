# Deployment Guide

Este guia fornece instruções para deploy do GraphQL API Gateway em diferentes ambientes.

## Pré-requisitos

- Docker e Docker Compose
- Node.js 18+
- PostgreSQL 16+
- Redis 7+
- Acesso a um registry de containers (opcional)

## Variáveis de Ambiente

### Obrigatórias

```bash
DATABASE_URL=postgresql://user:password@host:port/database
JWT_SECRET=your-secret-key-must-be-at-least-32-characters-long
```

### Opcionais

```bash
NODE_ENV=production
LOG_LEVEL=info
REDIS_HOST=localhost
REDIS_PORT=6379
CORS_ORIGIN=https://yourdomain.com
RATE_LIMIT_MAX_REQUESTS=100
```

## Deploy com Docker Compose

### 1. Configurar Variáveis de Ambiente

```bash
cp .env.example .env
# Edite .env com suas configurações
```

### 2. Build e Start

```bash
# Build das imagens
make docker-build

# Iniciar serviços
make docker-up

# Ver logs
make docker-logs
```

### 3. Setup do Banco de Dados

```bash
# Executar migrations
docker-compose exec backend npm run db:migrate --workspace=@shared/utils

# Seed inicial (opcional)
docker-compose exec backend npm run db:seed --workspace=@shared/utils
```

### 4. Verificar Health

```bash
make health
```

## Deploy no Kubernetes

### 1. Create ConfigMap

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: graphql-gateway-config
data:
  NODE_ENV: "production"
  LOG_LEVEL: "info"
  CORS_ORIGIN: "*"
```

### 2. Create Secrets

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: graphql-gateway-secrets
type: Opaque
stringData:
  DATABASE_URL: "postgresql://user:password@postgres:5432/graphql_gateway"
  JWT_SECRET: "your-secret-key-must-be-at-least-32-characters-long"
  REDIS_PASSWORD: "your-redis-password"
```

### 3. Deploy Services

```yaml
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: gateway
spec:
  replicas: 3
  selector:
    matchLabels:
      app: gateway
  template:
    metadata:
      labels:
        app: gateway
    spec:
      containers:
      - name: gateway
        image: ghcr.io/your-org/graphql-gateway:latest
        ports:
        - containerPort: 4000
        envFrom:
        - configMapRef:
            name: graphql-gateway-config
        - secretRef:
            name: graphql-gateway-secrets
        env:
        - name: PORT
          value: "4000"
        - name: BACKEND_SERVICE_URL
          value: "http://backend:4001/graphql"
        - name: FRONTEND_SERVICE_URL
          value: "http://frontend:4002/graphql"
        resources:
          requests:
            memory: "256Mi"
            cpu: "250m"
          limits:
            memory: "512Mi"
            cpu: "500m"
        livenessProbe:
          httpGet:
            path: /health
            port: 4000
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /health
            port: 4000
          initialDelaySeconds: 5
          periodSeconds: 5
---
apiVersion: v1
kind: Service
metadata:
  name: gateway
spec:
  selector:
    app: gateway
  ports:
  - port: 4000
    targetPort: 4000
  type: LoadBalancer
```

## Deploy no AWS ECS

### 1. Create Task Definition

```json
{
  "family": "graphql-gateway",
  "networkMode": "awsvpc",
  "requiresCompatibilities": ["FARGATE"],
  "cpu": "512",
  "memory": "1024",
  "containerDefinitions": [
    {
      "name": "gateway",
      "image": "your-ecr-repo/graphql-gateway:latest",
      "portMappings": [
        {
          "containerPort": 4000,
          "protocol": "tcp"
        }
      ],
      "environment": [
        {
          "name": "NODE_ENV",
          "value": "production"
        },
        {
          "name": "PORT",
          "value": "4000"
        }
      ],
      "secrets": [
        {
          "name": "DATABASE_URL",
          "valueFrom": "arn:aws:secretsmanager:region:account:secret:database-url"
        },
        {
          "name": "JWT_SECRET",
          "valueFrom": "arn:aws:secretsmanager:region:account:secret:jwt-secret"
        }
      ],
      "logConfiguration": {
        "logDriver": "awslogs",
        "options": {
          "awslogs-group": "/ecs/graphql-gateway",
          "awslogs-region": "us-east-1",
          "awslogs-stream-prefix": "ecs"
        }
      },
      "healthCheck": {
        "command": ["CMD-SHELL", "wget --spider -q http://localhost:4000/health || exit 1"],
        "interval": 30,
        "timeout": 5,
        "retries": 3
      }
    }
  ]
}
```

### 2. Create Service

```bash
aws ecs create-service \
  --cluster graphql-cluster \
  --service-name graphql-gateway \
  --task-definition graphql-gateway:1 \
  --desired-count 3 \
  --launch-type FARGATE \
  --network-configuration "awsvpcConfiguration={subnets=[subnet-xxx],securityGroups=[sg-xxx],assignPublicIp=ENABLED}" \
  --load-balancers "targetGroupArn=arn:aws:elasticloadbalancing:region:account:targetgroup/xxx,containerName=gateway,containerPort=4000"
```

## Deploy no Google Cloud Run

### 1. Build e Push Image

```bash
gcloud builds submit --tag gcr.io/PROJECT_ID/graphql-gateway

gcloud builds submit --tag gcr.io/PROJECT_ID/graphql-backend

gcloud builds submit --tag gcr.io/PROJECT_ID/graphql-frontend
```

### 2. Deploy Services

```bash
# Deploy Gateway
gcloud run deploy graphql-gateway \
  --image gcr.io/PROJECT_ID/graphql-gateway \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars NODE_ENV=production \
  --set-secrets DATABASE_URL=database-url:latest,JWT_SECRET=jwt-secret:latest

# Deploy Backend
gcloud run deploy graphql-backend \
  --image gcr.io/PROJECT_ID/graphql-backend \
  --platform managed \
  --region us-central1 \
  --no-allow-unauthenticated \
  --set-env-vars NODE_ENV=production \
  --set-secrets DATABASE_URL=database-url:latest,JWT_SECRET=jwt-secret:latest

# Deploy Frontend
gcloud run deploy graphql-frontend \
  --image gcr.io/PROJECT_ID/graphql-frontend \
  --platform managed \
  --region us-central1 \
  --no-allow-unauthenticated \
  --set-env-vars NODE_ENV=production \
  --set-secrets DATABASE_URL=database-url:latest,JWT_SECRET=jwt-secret:latest
```

## Migrations

### Aplicar Migrations em Produção

```bash
# Opção 1: Via Docker Compose
docker-compose exec backend npm run db:migrate --workspace=@shared/utils

# Opção 2: Via Kubernetes Job
kubectl run prisma-migrate \
  --image=ghcr.io/your-org/graphql-backend:latest \
  --restart=Never \
  --env="DATABASE_URL=$DATABASE_URL" \
  --command -- npm run db:migrate --workspace=@shared/utils

# Opção 3: Localmente (apenas development)
npm run db:migrate --workspace=@shared/utils
```

## Monitoramento

### Prometheus

Acesse métricas em cada serviço:
- Gateway: `http://gateway:4000/metrics`
- Backend: `http://backend:4001/metrics`
- Frontend: `http://frontend:4002/metrics`

### Health Checks

Todos os serviços expõem `/health`:
- Gateway: `http://gateway:4000/health`
- Backend: `http://backend:4001/health`
- Frontend: `http://frontend:4002/health`

## Scaling

### Horizontal Scaling

#### Docker Compose

```bash
docker-compose up -d --scale backend=3 --scale frontend=2
```

#### Kubernetes

```bash
kubectl scale deployment gateway --replicas=5
kubectl scale deployment backend --replicas=3
kubectl scale deployment frontend --replicas=2
```

### Vertical Scaling

Ajuste os recursos no `docker-compose.yml` ou nas configurações do Kubernetes.

## Backup

### Database Backup

```bash
# Backup
pg_dump $DATABASE_URL > backup.sql

# Restore
psql $DATABASE_URL < backup.sql
```

### Redis Backup

```bash
# Backup
redis-cli SAVE
redis-cli --rdb dump.rdb

# Restore
# Copie dump.rdb para o diretório de dados do Redis e reinicie
```

## Rollback

### Docker Compose

```bash
# Voltar para versão anterior
docker-compose down
git checkout <previous-commit>
docker-compose build
docker-compose up -d
```

### Kubernetes

```bash
# Ver histórico
kubectl rollout history deployment/gateway

# Rollback
kubectl rollout undo deployment/gateway
kubectl rollout undo deployment/gateway --to-revision=2
```

## Security Checklist

- [ ] JWT_SECRET tem pelo menos 32 caracteres e é aleatório
- [ ] DATABASE_URL está em secrets, não em plain text
- [ ] CORS_ORIGIN está configurado adequadamente (não usar * em produção)
- [ ] Rate limiting está ativado
- [ ] Logs não expõem informações sensíveis
- [ ] HTTPS está configurado
- [ ] Firewall permite apenas portas necessárias
- [ ] Variáveis de ambiente são injetadas via secrets manager
- [ ] Images são scaneadas para vulnerabilidades
- [ ] Dependências estão atualizadas

## Troubleshooting

### Gateway não consegue conectar aos subgraphs

Verifique:
1. URLs dos serviços estão corretas
2. Subgraphs estão healthy
3. Network/DNS está configurado corretamente

### Alto uso de memória

1. Verifique DataLoader cache
2. Ajuste limites de query complexity
3. Configure connection pooling no Prisma
4. Aumente recursos do container

### Erros de autenticação

1. Verifique JWT_SECRET está igual em todos os serviços
2. Verifique formato do token
3. Verifique expiração do token

## Suporte

Para problemas, abra uma issue no GitHub ou consulte a documentação em `/docs`.
