import { AuthService, redisClient, logger } from '@shared/utils';
import type { AuthContext } from '@shared/utils';

// In-memory data stores (replace with real database in production)
interface User {
  id: string;
  email: string;
  name: string;
  password: string;
  roles: string[];
  createdAt: string;
}

interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  sku: string;
  inStock: boolean;
  createdBy?: string;
}

const users: User[] = [
  {
    id: '1',
    email: 'admin@example.com',
    name: 'Admin User',
    password: 'hashed_password', // In production, use bcrypt
    roles: ['admin', 'user'],
    createdAt: new Date().toISOString(),
  },
  {
    id: '2',
    email: 'user@example.com',
    name: 'Regular User',
    password: 'hashed_password',
    roles: ['user'],
    createdAt: new Date().toISOString(),
  },
];

const products: Product[] = [
  {
    id: '1',
    name: 'GraphQL Book',
    description: 'Learn GraphQL the right way',
    price: 29.99,
    sku: 'BOOK-001',
    inStock: true,
    createdBy: '1',
  },
  {
    id: '2',
    name: 'Apollo Server Guide',
    description: 'Master Apollo Server',
    price: 39.99,
    sku: 'BOOK-002',
    inStock: true,
    createdBy: '1',
  },
];

let userIdCounter = users.length;
let productIdCounter = products.length;

export const resolvers = {
  Query: {
    users: async (_: unknown, __: unknown, context: AuthContext) => {
      AuthService.requireRole(context, 'admin');

      // Try to get from cache
      const cached = await redisClient.getJSON<User[]>('users:all');
      if (cached) {
        logger.info('Users fetched from cache');
        return cached.map((u) => ({ ...u, password: undefined }));
      }

      // Cache the result
      await redisClient.setJSON('users:all', users, 60); // Cache for 60 seconds

      return users.map((u) => ({ ...u, password: undefined }));
    },

    user: async (_: unknown, { id }: { id: string }, context: AuthContext) => {
      AuthService.requireAuth(context);

      // Users can only view their own data unless they're admin
      if (context.user?.userId !== id && !AuthService.hasRole(context, 'admin')) {
        throw new Error('Unauthorized');
      }

      const user = users.find((u) => u.id === id);
      if (!user) {
        throw new Error('User not found');
      }

      return { ...user, password: undefined };
    },

    products: async () => {
      // Try to get from cache
      const cached = await redisClient.getJSON<Product[]>('products:all');
      if (cached) {
        logger.info('Products fetched from cache');
        return cached;
      }

      // Cache the result
      await redisClient.setJSON('products:all', products, 60);

      return products;
    },

    product: async (_: unknown, { id }: { id: string }) => {
      const product = products.find((p) => p.id === id);
      if (!product) {
        throw new Error('Product not found');
      }
      return product;
    },

    productsBySku: async (_: unknown, { sku }: { sku: string }) => {
      return products.filter((p) => p.sku === sku);
    },
  },

  Mutation: {
    createUser: async (
      _: unknown,
      {
        email,
        name,
        password,
      }: { email: string; name: string; password: string }
    ) => {
      // Check if user already exists
      if (users.find((u) => u.email === email)) {
        throw new Error('User with this email already exists');
      }

      const newUser: User = {
        id: String(++userIdCounter),
        email,
        name,
        password, // In production, hash this with bcrypt
        roles: ['user'],
        createdAt: new Date().toISOString(),
      };

      users.push(newUser);

      // Invalidate cache
      await redisClient.del('users:all');

      // Generate token
      const token = AuthService.generateToken({
        userId: newUser.id,
        email: newUser.email,
        roles: newUser.roles,
      });

      return {
        token,
        user: { ...newUser, password: undefined },
      };
    },

    login: async (
      _: unknown,
      { email, password }: { email: string; password: string }
    ) => {
      const user = users.find((u) => u.email === email);

      if (!user || user.password !== password) {
        throw new Error('Invalid credentials');
      }

      const token = AuthService.generateToken({
        userId: user.id,
        email: user.email,
        roles: user.roles,
      });

      return {
        token,
        user: { ...user, password: undefined },
      };
    },

    createProduct: async (
      _: unknown,
      {
        name,
        description,
        price,
        sku,
        inStock = true,
      }: {
        name: string;
        description: string;
        price: number;
        sku: string;
        inStock?: boolean;
      },
      context: AuthContext
    ) => {
      AuthService.requireAuth(context);

      const newProduct: Product = {
        id: String(++productIdCounter),
        name,
        description,
        price,
        sku,
        inStock,
        createdBy: context.user?.userId,
      };

      products.push(newProduct);

      // Invalidate cache
      await redisClient.del('products:all');

      return newProduct;
    },

    updateProduct: async (
      _: unknown,
      {
        id,
        name,
        description,
        price,
        inStock,
      }: {
        id: string;
        name?: string;
        description?: string;
        price?: number;
        inStock?: boolean;
      },
      context: AuthContext
    ) => {
      AuthService.requireAuth(context);

      const product = products.find((p) => p.id === id);
      if (!product) {
        throw new Error('Product not found');
      }

      // Only the creator or admin can update
      if (
        product.createdBy !== context.user?.userId &&
        !AuthService.hasRole(context, 'admin')
      ) {
        throw new Error('Unauthorized to update this product');
      }

      if (name !== undefined) product.name = name;
      if (description !== undefined) product.description = description;
      if (price !== undefined) product.price = price;
      if (inStock !== undefined) product.inStock = inStock;

      // Invalidate cache
      await redisClient.del('products:all');

      return product;
    },
  },

  User: {
    __resolveReference: async (reference: { id: string }) => {
      const user = users.find((u) => u.id === reference.id);
      return user ? { ...user, password: undefined } : null;
    },
  },

  Product: {
    __resolveReference: async (reference: { id: string }) => {
      return products.find((p) => p.id === reference.id) || null;
    },
    createdBy: async (product: Product) => {
      if (!product.createdBy) return null;
      return { __typename: 'User', id: product.createdBy };
    },
  },
};
