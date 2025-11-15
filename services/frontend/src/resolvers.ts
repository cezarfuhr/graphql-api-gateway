import { AuthService, redisClient, logger } from '@shared/utils';
import type { AuthContext } from '@shared/utils';

// In-memory data stores
interface UserPreferences {
  userId: string;
  theme: string;
  language: string;
  emailNotifications: boolean;
}

interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

const userPreferences: Map<string, UserPreferences> = new Map([
  [
    '1',
    {
      userId: '1',
      theme: 'dark',
      language: 'en',
      emailNotifications: true,
    },
  ],
  [
    '2',
    {
      userId: '2',
      theme: 'light',
      language: 'en',
      emailNotifications: false,
    },
  ],
]);

const notifications: Notification[] = [
  {
    id: '1',
    userId: '1',
    title: 'Welcome!',
    message: 'Welcome to our GraphQL API Gateway',
    read: false,
    createdAt: new Date().toISOString(),
  },
  {
    id: '2',
    userId: '1',
    title: 'New Feature',
    message: 'Check out our new federation setup',
    read: false,
    createdAt: new Date().toISOString(),
  },
  {
    id: '3',
    userId: '2',
    title: 'Welcome!',
    message: 'Welcome to our GraphQL API Gateway',
    read: true,
    createdAt: new Date().toISOString(),
  },
];

let notificationIdCounter = notifications.length;

export const resolvers = {
  Query: {
    uiConfig: async () => {
      // Try to get from cache
      const cached = await redisClient.getJSON('ui:config');
      if (cached) {
        logger.info('UI config fetched from cache');
        return cached;
      }

      const config = {
        appName: 'GraphQL API Gateway',
        version: '1.0.0',
        features: ['federation', 'authentication', 'caching', 'monitoring'],
        maintenanceMode: false,
      };

      // Cache for 5 minutes
      await redisClient.setJSON('ui:config', config, 300);

      return config;
    },

    notifications: async (
      _: unknown,
      { userId }: { userId: string },
      context: AuthContext
    ) => {
      AuthService.requireAuth(context);

      // Users can only view their own notifications
      if (context.user?.userId !== userId && !AuthService.hasRole(context, 'admin')) {
        throw new Error('Unauthorized');
      }

      return notifications.filter((n) => n.userId === userId);
    },

    unreadNotificationsCount: async (
      _: unknown,
      { userId }: { userId: string },
      context: AuthContext
    ) => {
      AuthService.requireAuth(context);

      if (context.user?.userId !== userId && !AuthService.hasRole(context, 'admin')) {
        throw new Error('Unauthorized');
      }

      return notifications.filter((n) => n.userId === userId && !n.read).length;
    },
  },

  Mutation: {
    updateUserPreferences: async (
      _: unknown,
      {
        userId,
        theme,
        language,
        emailNotifications,
      }: {
        userId: string;
        theme?: string;
        language?: string;
        emailNotifications?: boolean;
      },
      context: AuthContext
    ) => {
      AuthService.requireAuth(context);

      if (context.user?.userId !== userId) {
        throw new Error('Unauthorized');
      }

      let prefs = userPreferences.get(userId);

      if (!prefs) {
        prefs = {
          userId,
          theme: 'light',
          language: 'en',
          emailNotifications: true,
        };
      }

      if (theme !== undefined) prefs.theme = theme;
      if (language !== undefined) prefs.language = language;
      if (emailNotifications !== undefined) prefs.emailNotifications = emailNotifications;

      userPreferences.set(userId, prefs);

      // Invalidate cache
      await redisClient.del(`user:${userId}:preferences`);

      return prefs;
    },

    markNotificationAsRead: async (
      _: unknown,
      { notificationId }: { notificationId: string },
      context: AuthContext
    ) => {
      AuthService.requireAuth(context);

      const notification = notifications.find((n) => n.id === notificationId);

      if (!notification) {
        throw new Error('Notification not found');
      }

      // Users can only mark their own notifications as read
      if (
        notification.userId !== context.user?.userId &&
        !AuthService.hasRole(context, 'admin')
      ) {
        throw new Error('Unauthorized');
      }

      notification.read = true;

      return notification;
    },

    createNotification: async (
      _: unknown,
      {
        userId,
        title,
        message,
      }: {
        userId: string;
        title: string;
        message: string;
      },
      context: AuthContext
    ) => {
      AuthService.requireRole(context, 'admin');

      const notification: Notification = {
        id: String(++notificationIdCounter),
        userId,
        title,
        message,
        read: false,
        createdAt: new Date().toISOString(),
      };

      notifications.push(notification);

      return notification;
    },
  },

  User: {
    preferences: async (user: { id: string }) => {
      // Try cache first
      const cached = await redisClient.getJSON(`user:${user.id}:preferences`);
      if (cached) {
        return cached;
      }

      const prefs = userPreferences.get(user.id) || {
        userId: user.id,
        theme: 'light',
        language: 'en',
        emailNotifications: true,
      };

      // Cache for 5 minutes
      await redisClient.setJSON(`user:${user.id}:preferences`, prefs, 300);

      return prefs;
    },

    notifications: async (user: { id: string }, _: unknown, context: AuthContext) => {
      AuthService.requireAuth(context);

      if (context.user?.userId !== user.id && !AuthService.hasRole(context, 'admin')) {
        return [];
      }

      return notifications.filter((n) => n.userId === user.id);
    },
  },
};
