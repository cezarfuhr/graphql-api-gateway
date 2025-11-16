import jwt from 'jsonwebtoken';
import { logger } from './logger';

export interface JWTPayload {
  userId: string;
  email: string;
  roles: string[];
  iat?: number;
  exp?: number;
}

export interface AuthContext {
  user: JWTPayload | null;
  isAuthenticated: boolean;
}

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h';

export class AuthService {
  static generateToken(payload: Omit<JWTPayload, 'iat' | 'exp'>): string {
    try {
      return jwt.sign(payload, JWT_SECRET, {
        expiresIn: JWT_EXPIRES_IN,
      });
    } catch (error) {
      logger.error(`Error generating JWT token: ${error}`);
      throw new Error('Failed to generate authentication token');
    }
  }

  static verifyToken(token: string): JWTPayload | null {
    try {
      const decoded = jwt.verify(token, JWT_SECRET) as JWTPayload;
      return decoded;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        logger.warn('JWT token has expired');
      } else if (error instanceof jwt.JsonWebTokenError) {
        logger.warn('Invalid JWT token');
      } else {
        logger.error(`Error verifying JWT token: ${error}`);
      }
      return null;
    }
  }

  static extractTokenFromHeader(authHeader?: string): string | null {
    if (!authHeader) {
      return null;
    }

    const parts = authHeader.split(' ');
    if (parts.length !== 2 || parts[0] !== 'Bearer') {
      return null;
    }

    return parts[1];
  }

  static createAuthContext(authHeader?: string): AuthContext {
    const token = this.extractTokenFromHeader(authHeader);

    if (!token) {
      return {
        user: null,
        isAuthenticated: false,
      };
    }

    const user = this.verifyToken(token);

    return {
      user,
      isAuthenticated: user !== null,
    };
  }

  static hasRole(context: AuthContext, role: string): boolean {
    return context.isAuthenticated && context.user?.roles.includes(role) || false;
  }

  static hasAnyRole(context: AuthContext, roles: string[]): boolean {
    if (!context.isAuthenticated || !context.user) {
      return false;
    }
    return roles.some((role) => context.user!.roles.includes(role));
  }

  static requireAuth(context: AuthContext): void {
    if (!context.isAuthenticated) {
      throw new Error('Authentication required');
    }
  }

  static requireRole(context: AuthContext, role: string): void {
    this.requireAuth(context);
    if (!this.hasRole(context, role)) {
      throw new Error(`Required role: ${role}`);
    }
  }
}

export default AuthService;
