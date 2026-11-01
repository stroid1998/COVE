import { Request, Response, NextFunction } from 'express';

interface RateLimitRecord {
  timestamps: number[];
}

/**
 * High-performance, zero-dependency in-memory sliding-window rate limiter.
 * Mitigates credential stuffing, password brute-forcing, and endpoint spam.
 */
export function createRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  message?: string;
  keyGenerator?: (req: Request) => string;
}) {
  const { windowMs, maxRequests, message = 'Too many requests. Please try again later.', keyGenerator } = options;
  const ipMap = new Map<string, RateLimitRecord>();

  // Periodic cleanup every 5 minutes to prevent memory leaks
  setInterval(() => {
    const now = Date.now();
    for (const [ip, record] of ipMap.entries()) {
      record.timestamps = record.timestamps.filter(ts => now - ts < windowMs);
      if (record.timestamps.length === 0) {
        ipMap.delete(ip);
      }
    }
  }, 5 * 60 * 1000).unref();

  return (req: Request, res: Response, next: NextFunction): void => {
    const rateLimitKey = keyGenerator ? keyGenerator(req) : (req.ip || req.socket.remoteAddress || 'unknown-ip').trim();
    const clientIp = rateLimitKey;

    const now = Date.now();
    let record = ipMap.get(clientIp);

    if (!record) {
      record = { timestamps: [] };
      ipMap.set(clientIp, record);
    }

    // Filter timestamps within sliding window
    record.timestamps = record.timestamps.filter(ts => now - ts < windowMs);

    if (record.timestamps.length >= maxRequests) {
      const oldestTimestamp = record.timestamps[0];
      const resetRemainingSec = Math.max(1, Math.ceil((windowMs - (now - oldestTimestamp)) / 1000));

      res.setHeader('Retry-After', resetRemainingSec);
      res.setHeader('X-RateLimit-Limit', maxRequests);
      res.setHeader('X-RateLimit-Remaining', 0);

      res.status(429).json({
        success: false,
        error: message,
        retryAfterSeconds: resetRemainingSec
      });
      return;
    }

    // Record request
    record.timestamps.push(now);
    res.setHeader('X-RateLimit-Limit', maxRequests);
    res.setHeader('X-RateLimit-Remaining', Math.max(0, maxRequests - record.timestamps.length));
    next();
  };
}
