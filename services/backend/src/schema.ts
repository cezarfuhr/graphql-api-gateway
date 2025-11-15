import gql from 'graphql-tag';

export const typeDefs = gql`
  extend schema
    @link(url: "https://specs.apollo.dev/federation/v2.0", import: ["@key", "@shareable"])

  type User @key(fields: "id") {
    id: ID!
    email: String!
    name: String!
    roles: [String!]!
    createdAt: String!
  }

  type Product @key(fields: "id") {
    id: ID!
    name: String!
    description: String!
    price: Float!
    sku: String!
    inStock: Boolean!
    createdBy: User
  }

  type Query {
    users: [User!]!
    user(id: ID!): User
    products: [Product!]!
    product(id: ID!): Product
    productsBySku(sku: String!): [Product!]!
  }

  type Mutation {
    createUser(email: String!, name: String!, password: String!): AuthPayload!
    login(email: String!, password: String!): AuthPayload!
    createProduct(
      name: String!
      description: String!
      price: Float!
      sku: String!
      inStock: Boolean
    ): Product!
    updateProduct(
      id: ID!
      name: String
      description: String
      price: Float
      inStock: Boolean
    ): Product!
  }

  type AuthPayload {
    token: String!
    user: User!
  }
`;
