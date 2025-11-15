# API Documentation

## Autenticação

A API usa JWT (JSON Web Tokens) para autenticação. Inclua o token no header `Authorization`:

```
Authorization: Bearer <seu-token>
```

## Endpoints

### GraphQL Gateway

**URL**: `http://localhost:4000/graphql`

Endpoint principal que agrega todos os subgraphs.

### Health Checks

- Gateway: `GET http://localhost:4000/health`
- Backend: `GET http://localhost:4001/health`
- Frontend: `GET http://localhost:4002/health`

### Métricas

- Gateway: `GET http://localhost:4000/metrics`
- Backend: `GET http://localhost:4001/metrics`
- Frontend: `GET http://localhost:4002/metrics`

## Schema GraphQL

### Types

#### User

```graphql
type User {
  id: ID!
  email: String!
  name: String!
  roles: [String!]!
  createdAt: String!
  preferences: UserPreferences
  notifications: [Notification!]!
}
```

#### Product

```graphql
type Product {
  id: ID!
  name: String!
  description: String!
  price: Float!
  sku: String!
  inStock: Boolean!
  createdBy: User
}
```

#### UserPreferences

```graphql
type UserPreferences {
  theme: String!
  language: String!
  emailNotifications: Boolean!
}
```

#### Notification

```graphql
type Notification {
  id: ID!
  userId: String!
  title: String!
  message: String!
  read: Boolean!
  createdAt: String!
}
```

#### UIConfig

```graphql
type UIConfig {
  appName: String!
  version: String!
  features: [String!]!
  maintenanceMode: Boolean!
}
```

## Queries

### Usuários

#### Listar todos os usuários (Admin apenas)

```graphql
query {
  users {
    id
    email
    name
    roles
    createdAt
  }
}
```

**Requer**: Autenticação + role `admin`

#### Obter usuário por ID

```graphql
query {
  user(id: "1") {
    id
    email
    name
    roles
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
    }
  }
}
```

**Requer**: Autenticação (usuários podem ver apenas seus próprios dados)

### Produtos

#### Listar todos os produtos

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
      id
      name
    }
  }
}
```

**Requer**: Nenhuma autenticação

#### Obter produto por ID

```graphql
query {
  product(id: "1") {
    id
    name
    description
    price
    sku
    inStock
  }
}
```

#### Buscar produtos por SKU

```graphql
query {
  productsBySku(sku: "BOOK-001") {
    id
    name
    price
  }
}
```

### UI

#### Obter configuração de UI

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

#### Obter notificações do usuário

```graphql
query {
  notifications(userId: "1") {
    id
    title
    message
    read
    createdAt
  }
}
```

**Requer**: Autenticação

#### Contar notificações não lidas

```graphql
query {
  unreadNotificationsCount(userId: "1")
}
```

**Requer**: Autenticação

## Mutations

### Autenticação

#### Criar usuário

```graphql
mutation {
  createUser(
    email: "user@example.com"
    name: "John Doe"
    password: "securepassword123"
  ) {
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

**Retorna**: Token JWT e dados do usuário

#### Login

```graphql
mutation {
  login(
    email: "user@example.com"
    password: "securepassword123"
  ) {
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

**Retorna**: Token JWT e dados do usuário

### Produtos

#### Criar produto

```graphql
mutation {
  createProduct(
    name: "GraphQL Guide"
    description: "Complete guide to GraphQL"
    price: 49.99
    sku: "BOOK-003"
    inStock: true
  ) {
    id
    name
    price
    createdBy {
      name
    }
  }
}
```

**Requer**: Autenticação

#### Atualizar produto

```graphql
mutation {
  updateProduct(
    id: "1"
    name: "GraphQL Guide - Updated"
    price: 39.99
    inStock: false
  ) {
    id
    name
    price
    inStock
  }
}
```

**Requer**: Autenticação + ser o criador ou admin

### Preferências de Usuário

#### Atualizar preferências

```graphql
mutation {
  updateUserPreferences(
    userId: "1"
    theme: "dark"
    language: "pt"
    emailNotifications: false
  ) {
    theme
    language
    emailNotifications
  }
}
```

**Requer**: Autenticação

### Notificações

#### Marcar notificação como lida

```graphql
mutation {
  markNotificationAsRead(notificationId: "1") {
    id
    read
  }
}
```

**Requer**: Autenticação

#### Criar notificação (Admin apenas)

```graphql
mutation {
  createNotification(
    userId: "2"
    title: "System Update"
    message: "The system will be updated tonight"
  ) {
    id
    title
    message
    createdAt
  }
}
```

**Requer**: Autenticação + role `admin`

## Códigos de Erro

### Authentication Errors

- `Authentication required` - Token não fornecido ou inválido
- `Required role: <role>` - Usuário não possui a role necessária
- `Unauthorized` - Usuário não tem permissão para a operação

### Validation Errors

- `User with this email already exists` - Email duplicado
- `Invalid credentials` - Email ou senha incorretos
- `Product not found` - Produto não encontrado
- `User not found` - Usuário não encontrado
- `Notification not found` - Notificação não encontrada

## Rate Limiting

Atualmente não implementado. Considere adicionar rate limiting para produção.

## Caching

A API usa Redis para cache com os seguintes TTLs:
- Lista de usuários: 60 segundos
- Lista de produtos: 60 segundos
- Configuração UI: 300 segundos (5 minutos)
- Preferências de usuário: 300 segundos (5 minutos)

O cache é invalidado automaticamente quando dados são modificados.

## Paginação

Atualmente não implementado. Para grandes datasets, considere adicionar paginação:

```graphql
type Query {
  products(limit: Int, offset: Int): ProductConnection
}

type ProductConnection {
  edges: [ProductEdge!]!
  pageInfo: PageInfo!
}
```

## Exemplos Completos

### Fluxo de Autenticação

```graphql
# 1. Criar usuário
mutation {
  createUser(
    email: "newuser@example.com"
    name: "New User"
    password: "password123"
  ) {
    token
    user {
      id
      email
    }
  }
}

# 2. Login (para usuários existentes)
mutation {
  login(
    email: "newuser@example.com"
    password: "password123"
  ) {
    token
    user {
      id
      roles
    }
  }
}

# 3. Usar token nas requisições subsequentes
# Headers: { "Authorization": "Bearer <token>" }
```

### Fluxo de E-commerce

```graphql
# 1. Listar produtos disponíveis
query {
  products {
    id
    name
    price
    inStock
  }
}

# 2. Ver detalhes do produto
query {
  product(id: "1") {
    id
    name
    description
    price
    sku
    createdBy {
      name
    }
  }
}

# 3. Criar novo produto (autenticado)
mutation {
  createProduct(
    name: "New Product"
    description: "Description"
    price: 29.99
    sku: "PROD-001"
  ) {
    id
    name
  }
}
```

### Gestão de Notificações

```graphql
# 1. Ver notificações não lidas
query {
  user(id: "1") {
    notifications {
      id
      title
      message
      read
    }
  }
  unreadNotificationsCount(userId: "1")
}

# 2. Marcar como lida
mutation {
  markNotificationAsRead(notificationId: "1") {
    id
    read
  }
}
```
