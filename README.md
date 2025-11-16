# GraphQL API Gateway

[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue.svg)](https://www.typescriptlang.org/)
[![Apollo](https://img.shields.io/badge/Apollo-4.9-purple.svg)](https://www.apollographql.com/)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Gateway GraphQL moderno para arquitetura de microsserviços com Apollo Server e Federation.

## 🚀 Features

- **🔀 Federation**: Arquitetura de microsserviços com Apollo Federation v2
- **🚀 Apollo Server**: Servidor GraphQL de alta performance
- **📊 Monitoring**: Métricas com Prometheus e visualização com Grafana
- **🔒 Auth Middleware**: Autenticação JWT completa
- **💾 Redis Caching**: Cache distribuído para alta performance
- **🐳 Docker**: Containerização completa com Docker Compose
- **✅ Testes**: Cobertura de testes extensiva com Jest
- **📝 TypeScript**: Totalmente tipado para segurança e produtividade

## 📁 Estrutura do Projeto

```
graphql-api-gateway/
├── services/
│   ├── gateway/           # API Gateway (Apollo Federation)
│   ├── backend/           # Backend Subgraph (Users, Products)
│   └── frontend/          # Frontend/BFF Subgraph (UI, Notifications)
├── packages/
│   └── shared/            # Utilities compartilhadas (Auth, Redis, Logger, Metrics)
├── monitoring/
│   ├── prometheus.yml     # Configuração do Prometheus
│   └── grafana/           # Dashboards do Grafana
├── docker-compose.yml     # Orquestração de serviços
└── package.json           # Workspace raiz
```

## 🛠️ Tecnologias

- **Runtime**: Node.js 18+
- **Language**: TypeScript
- **GraphQL**: Apollo Server, Apollo Federation
- **Cache**: Redis
- **Monitoring**: Prometheus, Grafana
- **Testing**: Jest
- **Containerization**: Docker, Docker Compose

## 🏃‍♂️ Quick Start

### Pré-requisitos

- Node.js 18+
- Docker e Docker Compose
- npm ou yarn

### Instalação

1. Clone o repositório:
```bash
git clone <repository-url>
cd graphql-api-gateway
```

2. Instale as dependências:
```bash
npm install
```

3. Configure as variáveis de ambiente:
```bash
# Copie os arquivos de exemplo
cp services/gateway/.env.example services/gateway/.env
cp services/backend/.env.example services/backend/.env
cp services/frontend/.env.example services/frontend/.env
```

### Desenvolvimento Local

Execute todos os serviços em modo de desenvolvimento:

```bash
# Inicia Redis localmente (ou use Docker)
docker run -d -p 6379:6379 redis:7-alpine

# Inicia todos os serviços
npm run dev
```

Os serviços estarão disponíveis em:
- **Gateway**: http://localhost:4000/graphql
- **Backend**: http://localhost:4001/graphql
- **Frontend**: http://localhost:4002/graphql

### Docker

Execute toda a stack com Docker Compose:

```bash
# Build e start
npm run docker:build
npm run docker:up

# Ver logs
npm run docker:logs

# Stop
npm run docker:down
```

Serviços disponíveis:
- **Gateway**: http://localhost:4000/graphql
- **Prometheus**: http://localhost:9090
- **Grafana**: http://localhost:3000 (admin/admin)

## 📊 Monitoramento

### Métricas

Cada serviço expõe métricas no endpoint `/metrics`:
- Gateway: http://localhost:4000/metrics
- Backend: http://localhost:4001/metrics
- Frontend: http://localhost:4002/metrics

### Prometheus

Acesse Prometheus em http://localhost:9090 para consultar métricas.

Exemplos de queries:
```promql
# Taxa de requisições
rate(gateway_requests_total[5m])

# Duração média de requisições
rate(gateway_request_duration_seconds_sum[5m]) / rate(gateway_request_duration_seconds_count[5m])

# Taxa de erros
rate(gateway_errors_total[5m])
```

### Grafana

Acesse Grafana em http://localhost:3000 (admin/admin) para visualizar dashboards.

## 🔒 Autenticação

O sistema usa JWT para autenticação. Para obter um token:

```graphql
mutation {
  login(email: "admin@example.com", password: "hashed_password") {
    token
    user {
      id
      email
      name
      roles
    }
  }
}
```

Use o token nos headers das requisições:
```
Authorization: Bearer <seu-token-aqui>
```

## 📝 Exemplos de Queries

### Criar Usuário

```graphql
mutation {
  createUser(
    email: "user@example.com"
    name: "New User"
    password: "password123"
  ) {
    token
    user {
      id
      email
      name
    }
  }
}
```

### Listar Produtos

```graphql
query {
  products {
    id
    name
    description
    price
    sku
    inStock
    createdBy {
      name
      email
    }
  }
}
```

### Criar Produto (requer autenticação)

```graphql
mutation {
  createProduct(
    name: "GraphQL Book"
    description: "Learn GraphQL"
    price: 29.99
    sku: "BOOK-001"
    inStock: true
  ) {
    id
    name
    price
  }
}
```

### Obter Configuração de UI

```graphql
query {
  uiConfig {
    appName
    version
    features
    maintenanceMode
  }
}
```

### Notificações do Usuário (requer autenticação)

```graphql
query {
  user(id: "1") {
    name
    preferences {
      theme
      language
      emailNotifications
    }
    notifications {
      id
      title
      message
      read
      createdAt
    }
  }
}
```

## 🧪 Testes

Execute os testes:

```bash
# Todos os testes
npm test

# Com coverage
npm test -- --coverage

# Watch mode
npm run test:watch
```

## 🏗️ Arquitetura

### Apollo Federation

O gateway usa Apollo Federation para compor múltiplos subgraphs em uma API GraphQL unificada.

**Backend Subgraph**: Gerencia usuários e produtos
- Entidades: `User`, `Product`
- Queries: users, user, products, product
- Mutations: createUser, login, createProduct, updateProduct

**Frontend Subgraph**: Gerencia dados específicos de UI
- Estende: `User`
- Queries: uiConfig, notifications
- Mutations: updateUserPreferences, markNotificationAsRead

### Cache Strategy

Redis é usado para:
- Cache de queries (TTL configurável)
- Sessões de usuário
- Rate limiting (futuro)

### Segurança

- JWT para autenticação
- Role-based access control (RBAC)
- Helmet.js para headers de segurança
- CORS configurável
- Validação de input

## 🔧 Desenvolvimento

### Adicionar Novo Subgraph

1. Crie uma nova pasta em `services/`
2. Configure `package.json` com `@apollo/subgraph`
3. Defina schema com diretivas Federation
4. Implemente resolvers
5. Adicione URL ao gateway em `services/gateway/src/index.ts`

### Scripts Disponíveis

```bash
npm run dev          # Inicia todos os serviços em modo dev
npm run build        # Build de todos os serviços
npm test             # Executa testes
npm run lint         # Lint do código
npm run format       # Formata código com Prettier
```

## 📈 Performance

- **Cache Redis**: Reduz latência de queries repetidas
- **DataLoader**: Batch e cache de requisições (implementar se necessário)
- **Compression**: Responses comprimidos (adicionar middleware)
- **Query Complexity**: Limite de complexidade (adicionar se necessário)

## 🚦 Health Checks

Cada serviço expõe um endpoint `/health`:
- Gateway: http://localhost:4000/health
- Backend: http://localhost:4001/health
- Frontend: http://localhost:4002/health

## 📄 Licença

MIT

## 🤝 Contribuindo

1. Fork o projeto
2. Crie sua feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit suas mudanças (`git commit -m 'Add some AmazingFeature'`)
4. Push para a branch (`git push origin feature/AmazingFeature`)
5. Abra um Pull Request

## 📞 Suporte

Para questões e suporte, abra uma issue no GitHub.

---

Desenvolvido com ❤️ usando Apollo GraphQL