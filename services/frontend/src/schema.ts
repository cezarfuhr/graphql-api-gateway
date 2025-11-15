import gql from 'graphql-tag';

export const typeDefs = gql`
  extend schema
    @link(url: "https://specs.apollo.dev/federation/v2.0", import: ["@key", "@shareable", "@external"])

  extend type User @key(fields: "id") {
    id: ID! @external
    preferences: UserPreferences
    notifications: [Notification!]!
  }

  type UserPreferences {
    theme: String!
    language: String!
    emailNotifications: Boolean!
  }

  type Notification {
    id: ID!
    userId: String!
    title: String!
    message: String!
    read: Boolean!
    createdAt: String!
  }

  type UIConfig {
    appName: String!
    version: String!
    features: [String!]!
    maintenanceMode: Boolean!
  }

  type Query {
    uiConfig: UIConfig!
    notifications(userId: ID!): [Notification!]!
    unreadNotificationsCount(userId: ID!): Int!
  }

  type Mutation {
    updateUserPreferences(
      userId: ID!
      theme: String
      language: String
      emailNotifications: Boolean
    ): UserPreferences!
    markNotificationAsRead(notificationId: ID!): Notification!
    createNotification(
      userId: ID!
      title: String!
      message: String!
    ): Notification!
  }
`;
