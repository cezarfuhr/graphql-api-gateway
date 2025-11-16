import { AuthService } from '../auth';

describe('AuthService', () => {
  describe('generateToken', () => {
    it('should generate a valid JWT token', () => {
      const payload = {
        userId: '1',
        email: 'test@example.com',
        roles: ['user'],
      };

      const token = AuthService.generateToken(payload);
      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
    });
  });

  describe('verifyToken', () => {
    it('should verify a valid token', () => {
      const payload = {
        userId: '1',
        email: 'test@example.com',
        roles: ['user'],
      };

      const token = AuthService.generateToken(payload);
      const decoded = AuthService.verifyToken(token);

      expect(decoded).toBeDefined();
      expect(decoded?.userId).toBe(payload.userId);
      expect(decoded?.email).toBe(payload.email);
      expect(decoded?.roles).toEqual(payload.roles);
    });

    it('should return null for invalid token', () => {
      const decoded = AuthService.verifyToken('invalid-token');
      expect(decoded).toBeNull();
    });
  });

  describe('extractTokenFromHeader', () => {
    it('should extract token from Bearer header', () => {
      const token = 'my-token';
      const header = `Bearer ${token}`;

      const extracted = AuthService.extractTokenFromHeader(header);
      expect(extracted).toBe(token);
    });

    it('should return null for invalid header format', () => {
      expect(AuthService.extractTokenFromHeader('Invalid header')).toBeNull();
      expect(AuthService.extractTokenFromHeader('Bearer')).toBeNull();
      expect(AuthService.extractTokenFromHeader('')).toBeNull();
    });

    it('should return null for undefined header', () => {
      expect(AuthService.extractTokenFromHeader(undefined)).toBeNull();
    });
  });

  describe('createAuthContext', () => {
    it('should create authenticated context with valid token', () => {
      const payload = {
        userId: '1',
        email: 'test@example.com',
        roles: ['user'],
      };

      const token = AuthService.generateToken(payload);
      const context = AuthService.createAuthContext(`Bearer ${token}`);

      expect(context.isAuthenticated).toBe(true);
      expect(context.user).toBeDefined();
      expect(context.user?.userId).toBe(payload.userId);
    });

    it('should create unauthenticated context without token', () => {
      const context = AuthService.createAuthContext(undefined);

      expect(context.isAuthenticated).toBe(false);
      expect(context.user).toBeNull();
    });
  });

  describe('hasRole', () => {
    it('should return true when user has the role', () => {
      const context = {
        isAuthenticated: true,
        user: {
          userId: '1',
          email: 'test@example.com',
          roles: ['admin', 'user'],
        },
      };

      expect(AuthService.hasRole(context, 'admin')).toBe(true);
      expect(AuthService.hasRole(context, 'user')).toBe(true);
    });

    it('should return false when user does not have the role', () => {
      const context = {
        isAuthenticated: true,
        user: {
          userId: '1',
          email: 'test@example.com',
          roles: ['user'],
        },
      };

      expect(AuthService.hasRole(context, 'admin')).toBe(false);
    });

    it('should return false when not authenticated', () => {
      const context = {
        isAuthenticated: false,
        user: null,
      };

      expect(AuthService.hasRole(context, 'admin')).toBe(false);
    });
  });

  describe('requireAuth', () => {
    it('should not throw when authenticated', () => {
      const context = {
        isAuthenticated: true,
        user: {
          userId: '1',
          email: 'test@example.com',
          roles: ['user'],
        },
      };

      expect(() => AuthService.requireAuth(context)).not.toThrow();
    });

    it('should throw when not authenticated', () => {
      const context = {
        isAuthenticated: false,
        user: null,
      };

      expect(() => AuthService.requireAuth(context)).toThrow('Authentication required');
    });
  });

  describe('requireRole', () => {
    it('should not throw when user has required role', () => {
      const context = {
        isAuthenticated: true,
        user: {
          userId: '1',
          email: 'test@example.com',
          roles: ['admin'],
        },
      };

      expect(() => AuthService.requireRole(context, 'admin')).not.toThrow();
    });

    it('should throw when user does not have required role', () => {
      const context = {
        isAuthenticated: true,
        user: {
          userId: '1',
          email: 'test@example.com',
          roles: ['user'],
        },
      };

      expect(() => AuthService.requireRole(context, 'admin')).toThrow('Required role: admin');
    });

    it('should throw when not authenticated', () => {
      const context = {
        isAuthenticated: false,
        user: null,
      };

      expect(() => AuthService.requireRole(context, 'admin')).toThrow('Authentication required');
    });
  });
});
