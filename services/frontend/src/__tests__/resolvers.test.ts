import { resolvers } from '../resolvers';

// Mock Redis client
jest.mock('@shared/utils', () => ({
  ...jest.requireActual('@shared/utils'),
  redisClient: {
    getJSON: jest.fn().mockResolvedValue(null),
    setJSON: jest.fn().mockResolvedValue(true),
    del: jest.fn().mockResolvedValue(true),
  },
}));

describe('Frontend Resolvers', () => {
  describe('Query.uiConfig', () => {
    it('should return UI configuration', async () => {
      const config = await resolvers.Query.uiConfig();

      expect(config).toBeDefined();
      expect(config.appName).toBeDefined();
      expect(config.version).toBeDefined();
      expect(Array.isArray(config.features)).toBe(true);
      expect(typeof config.maintenanceMode).toBe('boolean');
    });
  });

  describe('Query.notifications', () => {
    it('should return notifications for authenticated user', async () => {
      const context = {
        isAuthenticated: true,
        user: {
          userId: '1',
          email: 'user@example.com',
          roles: ['user'],
        },
      };

      const notifications = await resolvers.Query.notifications(
        null,
        { userId: '1' },
        context
      );

      expect(notifications).toBeDefined();
      expect(Array.isArray(notifications)).toBe(true);
      expect(notifications.every((n) => n.userId === '1')).toBe(true);
    });

    it('should throw error when trying to access other user notifications', async () => {
      const context = {
        isAuthenticated: true,
        user: {
          userId: '1',
          email: 'user@example.com',
          roles: ['user'],
        },
      };

      await expect(
        resolvers.Query.notifications(null, { userId: '2' }, context)
      ).rejects.toThrow('Unauthorized');
    });

    it('should throw error when not authenticated', async () => {
      const context = {
        isAuthenticated: false,
        user: null,
      };

      await expect(
        resolvers.Query.notifications(null, { userId: '1' }, context)
      ).rejects.toThrow('Authentication required');
    });
  });

  describe('Query.unreadNotificationsCount', () => {
    it('should return count of unread notifications', async () => {
      const context = {
        isAuthenticated: true,
        user: {
          userId: '1',
          email: 'user@example.com',
          roles: ['user'],
        },
      };

      const count = await resolvers.Query.unreadNotificationsCount(
        null,
        { userId: '1' },
        context
      );

      expect(typeof count).toBe('number');
      expect(count).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Mutation.updateUserPreferences', () => {
    it('should update user preferences', async () => {
      const context = {
        isAuthenticated: true,
        user: {
          userId: '1',
          email: 'user@example.com',
          roles: ['user'],
        },
      };

      const prefs = await resolvers.Mutation.updateUserPreferences(
        null,
        {
          userId: '1',
          theme: 'dark',
          language: 'pt',
          emailNotifications: false,
        },
        context
      );

      expect(prefs).toBeDefined();
      expect(prefs.theme).toBe('dark');
      expect(prefs.language).toBe('pt');
      expect(prefs.emailNotifications).toBe(false);
    });

    it('should throw error when trying to update another user preferences', async () => {
      const context = {
        isAuthenticated: true,
        user: {
          userId: '1',
          email: 'user@example.com',
          roles: ['user'],
        },
      };

      await expect(
        resolvers.Mutation.updateUserPreferences(
          null,
          {
            userId: '2',
            theme: 'dark',
          },
          context
        )
      ).rejects.toThrow('Unauthorized');
    });
  });

  describe('Mutation.markNotificationAsRead', () => {
    it('should mark notification as read', async () => {
      const context = {
        isAuthenticated: true,
        user: {
          userId: '1',
          email: 'user@example.com',
          roles: ['user'],
        },
      };

      const notification = await resolvers.Mutation.markNotificationAsRead(
        null,
        { notificationId: '1' },
        context
      );

      expect(notification).toBeDefined();
      expect(notification.id).toBe('1');
      expect(notification.read).toBe(true);
    });

    it('should throw error for non-existent notification', async () => {
      const context = {
        isAuthenticated: true,
        user: {
          userId: '1',
          email: 'user@example.com',
          roles: ['user'],
        },
      };

      await expect(
        resolvers.Mutation.markNotificationAsRead(
          null,
          { notificationId: '999' },
          context
        )
      ).rejects.toThrow('Notification not found');
    });
  });

  describe('Mutation.createNotification', () => {
    it('should create notification for admin', async () => {
      const context = {
        isAuthenticated: true,
        user: {
          userId: '1',
          email: 'admin@example.com',
          roles: ['admin'],
        },
      };

      const notification = await resolvers.Mutation.createNotification(
        null,
        {
          userId: '1',
          title: 'Test Notification',
          message: 'This is a test',
        },
        context
      );

      expect(notification).toBeDefined();
      expect(notification.title).toBe('Test Notification');
      expect(notification.message).toBe('This is a test');
      expect(notification.read).toBe(false);
    });

    it('should throw error for non-admin', async () => {
      const context = {
        isAuthenticated: true,
        user: {
          userId: '1',
          email: 'user@example.com',
          roles: ['user'],
        },
      };

      await expect(
        resolvers.Mutation.createNotification(
          null,
          {
            userId: '1',
            title: 'Test',
            message: 'Test',
          },
          context
        )
      ).rejects.toThrow('Required role: admin');
    });
  });

  describe('User.preferences', () => {
    it('should return user preferences', async () => {
      const prefs = await resolvers.User.preferences({ id: '1' });

      expect(prefs).toBeDefined();
      expect(prefs.theme).toBeDefined();
      expect(prefs.language).toBeDefined();
      expect(typeof prefs.emailNotifications).toBe('boolean');
    });
  });

  describe('User.notifications', () => {
    it('should return user notifications when authenticated as same user', async () => {
      const context = {
        isAuthenticated: true,
        user: {
          userId: '1',
          email: 'user@example.com',
          roles: ['user'],
        },
      };

      const notifications = await resolvers.User.notifications(
        { id: '1' },
        null,
        context
      );

      expect(Array.isArray(notifications)).toBe(true);
    });

    it('should return empty array when trying to access other user notifications', async () => {
      const context = {
        isAuthenticated: true,
        user: {
          userId: '1',
          email: 'user@example.com',
          roles: ['user'],
        },
      };

      const notifications = await resolvers.User.notifications(
        { id: '2' },
        null,
        context
      );

      expect(notifications).toEqual([]);
    });
  });
});
