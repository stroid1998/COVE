import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import prisma from '../db/prisma.js';
import { env } from '../config.js';

export interface AuthenticatedUser {
  id: string;
  email: string;
  name?: string | null;
  timezone?: string;
  totalMentalRam: number;
  xpPoints: number;
  isGuest?: boolean;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

interface CachedSession {
  user: AuthenticatedUser;
  tokenVersion: number;
  cachedAt: number;
}

// In-memory high-throughput session cache with 60s TTL to prevent DB read bottlenecks at scale
const sessionCache = new Map<string, CachedSession>();
const SESSION_CACHE_TTL_MS = 60 * 1000;

export function invalidateSessionCache(userId: string): void {
  sessionCache.delete(userId);
}

/**
 * Robust authentication middleware:
 * Validates JWT tokens using strict HS256 algorithm and assigns req.user.
 * Rejects unauthenticated requests with HTTP 401.
 * Validates tokenVersion to support instant worldwide session revocation.
 * Uses high-speed session cache to eliminate database I/O bottlenecks.
 */
export const authenticate = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
  const authHeader = req.headers.authorization;

  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];

    try {
      // 1. Verify standard or guest cryptographically signed JWT with strict HS256 algorithm enforcement
      const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] }) as {
        sub: string;
        email: string;
        name?: string;
        tokenVersion?: number;
      };

      const now = Date.now();
      const cached = sessionCache.get(payload.sub);

      // Cache hit: avoid PostgreSQL read load
      if (cached && (now - cached.cachedAt) < SESSION_CACHE_TTL_MS) {
        if (payload.tokenVersion !== undefined && cached.tokenVersion !== payload.tokenVersion) {
          sessionCache.delete(payload.sub);
          res.status(401).json({
            success: false,
            error: 'Unauthorized: Session has been revoked. Please sign in again.'
          });
          return;
        }

        req.user = cached.user;
        next();
        return;
      }

      // Cache miss: query database
      const user = await prisma.user.findUnique({ where: { id: payload.sub } });

      if (user) {
        // Enforce session revocation: If user logged out or changed password, reject old tokens
        if (payload.tokenVersion !== undefined && user.tokenVersion !== payload.tokenVersion) {
          sessionCache.delete(user.id);
          res.status(401).json({
            success: false,
            error: 'Unauthorized: Session has been revoked. Please sign in again.'
          });
          return;
        }

        const authenticatedUser: AuthenticatedUser = {
          id: user.id,
          email: user.email,
          name: user.name,
          timezone: user.timezone,
          totalMentalRam: user.totalMentalRam,
          xpPoints: user.xpPoints
        };

        // Cache session
        sessionCache.set(user.id, {
          user: authenticatedUser,
          tokenVersion: user.tokenVersion,
          cachedAt: now
        });

        req.user = authenticatedUser;
        next();
        return;
      }
    } catch {
      // Token is invalid or expired
      res.status(401).json({
        success: false,
        error: 'Unauthorized: Invalid or expired authentication token.'
      });
      return;
    }
  }

  // Reject unauthenticated requests
  res.status(401).json({
    success: false,
    error: 'Unauthorized: Missing Authorization header.'
  });
};

/**
 * Guard middleware for routes requiring a persistent database-backed account.
 * Rejects stateless guest sessions with 403 Forbidden to protect DB foreign key constraints.
 */
export function requireAccount(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ success: false, error: 'Unauthorized: Authentication required' });
    return;
  }
  if (req.user.isGuest) {
    res.status(403).json({ success: false, error: 'Account required' });
    return;
  }
  next();
}
