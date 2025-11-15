import { resolvers } from '../resolvers';
import { AuthService } from '@shared/utils';

// Mock Redis client
jest.mock('@shared/utils', () => ({
  ...jest.requireActual('@shared/utils'),
  redisClient: {
    getJSON: jest.fn().mockResolvedValue(null),
    setJSON: jest.fn().mockResolvedValue(true),
    del: jest.fn().mockResolvedValue(true),
  },
}));

describe('Backend Resolvers', () => {
  describe('Query.products', () => {
    it('should return all products', async () => {
      const products = await resolvers.Query.products();

      expect(products).toBeDefined();
      expect(Array.isArray(products)).toBe(true);
      expect(products.length).toBeGreaterThan(0);
    });
  });

  describe('Query.product', () => {
    it('should return a product by id', async () => {
      const product = await resolvers.Query.product(null, { id: '1' });

      expect(product).toBeDefined();
      expect(product.id).toBe('1');
      expect(product.name).toBeDefined();
    });

    it('should throw error for non-existent product', async () => {
      await expect(
        resolvers.Query.product(null, { id: '999' })
      ).rejects.toThrow('Product not found');
    });
  });

  describe('Query.user', () => {
    it('should return user for authenticated admin', async () => {
      const context = {
        isAuthenticated: true,
        user: {
          userId: '1',
          email: 'admin@example.com',
          roles: ['admin'],
        },
      };

      const user = await resolvers.Query.user(null, { id: '1' }, context);

      expect(user).toBeDefined();
      expect(user.id).toBe('1');
      expect(user.password).toBeUndefined();
    });

    it('should allow users to view their own data', async () => {
      const context = {
        isAuthenticated: true,
        user: {
          userId: '1',
          email: 'user@example.com',
          roles: ['user'],
        },
      };

      const user = await resolvers.Query.user(null, { id: '1' }, context);

      expect(user).toBeDefined();
      expect(user.id).toBe('1');
    });

    it('should throw error when user tries to view another user', async () => {
      const context = {
        isAuthenticated: true,
        user: {
          userId: '1',
          email: 'user@example.com',
          roles: ['user'],
        },
      };

      await expect(
        resolvers.Query.user(null, { id: '2' }, context)
      ).rejects.toThrow('Unauthorized');
    });

    it('should throw error when not authenticated', async () => {
      const context = {
        isAuthenticated: false,
        user: null,
      };

      await expect(
        resolvers.Query.user(null, { id: '1' }, context)
      ).rejects.toThrow('Authentication required');
    });
  });

  describe('Mutation.createUser', () => {
    it('should create a new user and return token', async () => {
      const result = await resolvers.Mutation.createUser(null, {
        email: 'newuser@example.com',
        name: 'New User',
        password: 'password123',
      });

      expect(result).toBeDefined();
      expect(result.token).toBeDefined();
      expect(result.user).toBeDefined();
      expect(result.user.email).toBe('newuser@example.com');
      expect(result.user.name).toBe('New User');
      expect(result.user.password).toBeUndefined();
    });
  });

  describe('Mutation.login', () => {
    it('should login with valid credentials', async () => {
      const result = await resolvers.Mutation.login(null, {
        email: 'admin@example.com',
        password: 'hashed_password',
      });

      expect(result).toBeDefined();
      expect(result.token).toBeDefined();
      expect(result.user).toBeDefined();
      expect(result.user.email).toBe('admin@example.com');
    });

    it('should throw error with invalid credentials', async () => {
      await expect(
        resolvers.Mutation.login(null, {
          email: 'admin@example.com',
          password: 'wrong_password',
        })
      ).rejects.toThrow('Invalid credentials');
    });
  });

  describe('Mutation.createProduct', () => {
    it('should create product when authenticated', async () => {
      const context = {
        isAuthenticated: true,
        user: {
          userId: '1',
          email: 'admin@example.com',
          roles: ['admin'],
        },
      };

      const product = await resolvers.Mutation.createProduct(
        null,
        {
          name: 'New Product',
          description: 'A new product',
          price: 19.99,
          sku: 'PROD-001',
          inStock: true,
        },
        context
      );

      expect(product).toBeDefined();
      expect(product.name).toBe('New Product');
      expect(product.price).toBe(19.99);
      expect(product.createdBy).toBe('1');
    });

    it('should throw error when not authenticated', async () => {
      const context = {
        isAuthenticated: false,
        user: null,
      };

      await expect(
        resolvers.Mutation.createProduct(
          null,
          {
            name: 'New Product',
            description: 'A new product',
            price: 19.99,
            sku: 'PROD-001',
          },
          context
        )
      ).rejects.toThrow('Authentication required');
    });
  });

  describe('Mutation.updateProduct', () => {
    it('should update product when user is creator', async () => {
      const context = {
        isAuthenticated: true,
        user: {
          userId: '1',
          email: 'admin@example.com',
          roles: ['user'],
        },
      };

      const product = await resolvers.Mutation.updateProduct(
        null,
        {
          id: '1',
          name: 'Updated Product',
          price: 39.99,
        },
        context
      );

      expect(product).toBeDefined();
      expect(product.name).toBe('Updated Product');
      expect(product.price).toBe(39.99);
    });

    it('should throw error when user is not creator or admin', async () => {
      const context = {
        isAuthenticated: true,
        user: {
          userId: '2',
          email: 'user@example.com',
          roles: ['user'],
        },
      };

      await expect(
        resolvers.Mutation.updateProduct(
          null,
          {
            id: '1',
            name: 'Updated Product',
          },
          context
        )
      ).rejects.toThrow('Unauthorized to update this product');
    });
  });
});
