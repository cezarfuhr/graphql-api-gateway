import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Create users
  const hashedPassword = await bcrypt.hash('password123', 10);

  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@example.com' },
    update: {},
    create: {
      email: 'admin@example.com',
      name: 'Admin User',
      password: hashedPassword,
      roles: ['admin', 'user'],
      preferences: {
        create: {
          theme: 'dark',
          language: 'en',
          emailNotifications: true,
        },
      },
    },
  });

  const regularUser = await prisma.user.upsert({
    where: { email: 'user@example.com' },
    update: {},
    create: {
      email: 'user@example.com',
      name: 'Regular User',
      password: hashedPassword,
      roles: ['user'],
      preferences: {
        create: {
          theme: 'light',
          language: 'en',
          emailNotifications: false,
        },
      },
    },
  });

  console.log('✅ Users created:', { adminUser, regularUser });

  // Create products
  const product1 = await prisma.product.upsert({
    where: { sku: 'BOOK-001' },
    update: {},
    create: {
      name: 'GraphQL Book',
      description: 'Learn GraphQL the right way',
      price: 29.99,
      sku: 'BOOK-001',
      inStock: true,
      createdById: adminUser.id,
    },
  });

  const product2 = await prisma.product.upsert({
    where: { sku: 'BOOK-002' },
    update: {},
    create: {
      name: 'Apollo Server Guide',
      description: 'Master Apollo Server',
      price: 39.99,
      sku: 'BOOK-002',
      inStock: true,
      createdById: adminUser.id,
    },
  });

  const product3 = await prisma.product.upsert({
    where: { sku: 'BOOK-003' },
    update: {},
    create: {
      name: 'TypeScript Handbook',
      description: 'Complete TypeScript guide',
      price: 24.99,
      sku: 'BOOK-003',
      inStock: false,
      createdById: adminUser.id,
    },
  });

  console.log('✅ Products created:', { product1, product2, product3 });

  // Create notifications
  const notification1 = await prisma.notification.create({
    data: {
      userId: adminUser.id,
      title: 'Welcome!',
      message: 'Welcome to our GraphQL API Gateway',
      read: false,
    },
  });

  const notification2 = await prisma.notification.create({
    data: {
      userId: adminUser.id,
      title: 'New Feature',
      message: 'Check out our new federation setup',
      read: false,
    },
  });

  const notification3 = await prisma.notification.create({
    data: {
      userId: regularUser.id,
      title: 'Welcome!',
      message: 'Welcome to our GraphQL API Gateway',
      read: true,
    },
  });

  console.log('✅ Notifications created:', { notification1, notification2, notification3 });

  console.log('🎉 Database seeded successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
