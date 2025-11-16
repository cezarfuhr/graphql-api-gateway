import rateLimit from 'express-rate-limit';
import { redisClient } from './redis';
import { logger } from './logger';

export interface RateLimitConfig {
  windowMs?: number;
  max?: number;
  message?: string;
  standardHeaders?: boolean;
  legacyHeaders?: boolean;
}

// Redis-based rate limiter store
class RedisStore {
  private windowMs: number;

  constructor(windowMs: number) {
    this.windowMs = windowMs;
  }

  async increment(key: string): Promise<{ totalHits: number; resetTime: Date }> {
    const redisKey = `rate-limit:${key}`;
    const now = Date.now();
    const windowStart = now - this.windowMs;

    try {
      // Remove old entries
      await redisClient.getClient().zremrangebyscore(redisKey, 0, windowStart);

      // Add current request
      await redisClient.getClient().zadd(redisKey, now, `${now}`);

      // Count requests in window
      const totalHits = await redisClient.getClient().zcard(redisKey);

      // Set expiry
      await redisClient.getClient().expire(redisKey, Math.ceil(this.windowMs / 1000));

      const resetTime = new Date(now + this.windowMs);

      return { totalHits, resetTime };
    } catch (error) {
      logger.error(`Rate limit error: ${error}`);
      // Fallback: allow request on error
      return { totalHits: 0, resetTime: new Date(now + this.windowMs) };
    }
  }

  async decrement(key: string): Promise<void> {
    const redisKey = `rate-limit:${key}`;
    try {
      await redisClient.getClient().del(redisKey);
    } catch (error) {
      logger.error(`Rate limit decrement error: ${error}`);
    }
  }

  async resetKey(key: string): Promise<void> {
    const redisKey = `rate-limit:${key}`;
    try {
      await redisClient.getClient().del(redisKey);
    } catch (error) {
      logger.error(`Rate limit reset error: ${error}`);
    }
  }
}

export function createRateLimiter(config: RateLimitConfig = {}) {
  const {
    windowMs = 15 * 60 * 1000, // 15 minutes
    max = 100, // limit each IP to 100 requests per windowMs
    message = 'Too many requests, please try again later.',
    standardHeaders = true,
    legacyHeaders = false,
  } = config;

  return rateLimit({
    windowMs,
    max,
    message,
    standardHeaders,
    legacyHeaders,
    store: new RedisStore(windowMs) as any,
    keyGenerator: (req) => {
      // Use user ID if authenticated, otherwise use IP
      return (req as any).user?.userId || req.ip || 'unknown';
    },
    handler: (req, res) => {
      logger.warn(`Rate limit exceeded for ${req.ip}`);
      res.status(429).json({
        error: message,
        retryAfter: res.getHeader('Retry-After'),
      });
    },
  });
}

// Specific rate limiters for different use cases
export const apiRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  message: 'Too many API requests, please try again later.',
});

export const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // Stricter limit for auth endpoints
  message: 'Too many authentication attempts, please try again later.',
});

export const graphqlRateLimiter = createRateLimiter({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 60, // 60 requests per minute
  message: 'Too many GraphQL requests, please try again later.',
});
