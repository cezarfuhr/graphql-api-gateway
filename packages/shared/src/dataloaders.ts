import DataLoader from 'dataloader';
import { prisma } from './database';
import { logger } from './logger';

// User DataLoader
export const createUserLoader = () => {
  return new DataLoader(async (userIds: readonly string[]) => {
    const users = await prisma.user.findMany({
      where: {
        id: {
          in: [...userIds],
        },
      },
    });

    logger.debug(`DataLoader: Loaded ${users.length} users in batch`);

    const userMap = new Map(users.map((user) => [user.id, user]));
    return userIds.map((id) => userMap.get(id) || null);
  });
};

// Product DataLoader
export const createProductLoader = () => {
  return new DataLoader(async (productIds: readonly string[]) => {
    const products = await prisma.product.findMany({
      where: {
        id: {
          in: [...productIds],
        },
      },
    });

    logger.debug(`DataLoader: Loaded ${products.length} products in batch`);

    const productMap = new Map(products.map((product) => [product.id, product]));
    return productIds.map((id) => productMap.get(id) || null);
  });
};

// User Preferences DataLoader
export const createUserPreferencesLoader = () => {
  return new DataLoader(async (userIds: readonly string[]) => {
    const preferences = await prisma.userPreferences.findMany({
      where: {
        userId: {
          in: [...userIds],
        },
      },
    });

    logger.debug(`DataLoader: Loaded ${preferences.length} user preferences in batch`);

    const preferencesMap = new Map(preferences.map((pref) => [pref.userId, pref]));
    return userIds.map((id) => preferencesMap.get(id) || null);
  });
};

// Notifications by User DataLoader
export const createNotificationsByUserLoader = () => {
  return new DataLoader(async (userIds: readonly string[]) => {
    const notifications = await prisma.notification.findMany({
      where: {
        userId: {
          in: [...userIds],
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    logger.debug(`DataLoader: Loaded ${notifications.length} notifications in batch`);

    const notificationsByUser = new Map<string, typeof notifications>();
    userIds.forEach((userId) => {
      notificationsByUser.set(userId, []);
    });

    notifications.forEach((notification) => {
      const userNotifications = notificationsByUser.get(notification.userId) || [];
      userNotifications.push(notification);
      notificationsByUser.set(notification.userId, userNotifications);
    });

    return userIds.map((id) => notificationsByUser.get(id) || []);
  });
};

// Products by Creator DataLoader
export const createProductsByCreatorLoader = () => {
  return new DataLoader(async (creatorIds: readonly (string | null)[]) => {
    const validIds = creatorIds.filter((id): id is string => id !== null);

    const products = await prisma.product.findMany({
      where: {
        createdById: {
          in: validIds,
        },
      },
    });

    logger.debug(`DataLoader: Loaded ${products.length} products by creator in batch`);

    const productsByCreator = new Map<string, typeof products>();
    validIds.forEach((creatorId) => {
      productsByCreator.set(creatorId, []);
    });

    products.forEach((product) => {
      if (product.createdById) {
        const creatorProducts = productsByCreator.get(product.createdById) || [];
        creatorProducts.push(product);
        productsByCreator.set(product.createdById, creatorProducts);
      }
    });

    return creatorIds.map((id) => (id ? productsByCreator.get(id) || [] : []));
  });
};

export interface DataLoaders {
  userLoader: ReturnType<typeof createUserLoader>;
  productLoader: ReturnType<typeof createProductLoader>;
  userPreferencesLoader: ReturnType<typeof createUserPreferencesLoader>;
  notificationsByUserLoader: ReturnType<typeof createNotificationsByUserLoader>;
  productsByCreatorLoader: ReturnType<typeof createProductsByCreatorLoader>;
}

export function createDataLoaders(): DataLoaders {
  return {
    userLoader: createUserLoader(),
    productLoader: createProductLoader(),
    userPreferencesLoader: createUserPreferencesLoader(),
    notificationsByUserLoader: createNotificationsByUserLoader(),
    productsByCreatorLoader: createProductsByCreatorLoader(),
  };
}
