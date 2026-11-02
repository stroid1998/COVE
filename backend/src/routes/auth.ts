import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import crypto from 'crypto';
import prisma from '../db/prisma.js';
import { env } from '../config.js';
import { hashPassword, verifyPassword } from '../utils/security.js';
import { authenticate, AuthenticatedRequest, invalidateSessionCache } from '../middleware/auth.js';
import { createRateLimiter } from '../middleware/rateLimit.js';

const router = Router();

const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15-minute sliding window
  maxRequests: 20,           // 20 requests per (IP, email) per window
  message: 'Too many authentication attempts. Please pause for a few minutes.',
  keyGenerator: (req) => {
    const ip = (req.ip || req.socket.remoteAddress || 'unknown-ip').trim();
    const email = req.body?.email ? String(req.body.email).toLowerCase().trim() : '';
    return email ? `${ip}:${email}` : ip;
  }
});

const GUEST_DOMAIN = '@guest.cove.app';
const FAIL_AUTH = { success: false, error: 'Invalid email or password' };
let dummyHash: string | undefined;

const loginSchema = z.object({
  email: z.string().email().max(254, 'Email cannot exceed 254 characters').transform(v => v.toLowerCase().trim()),
  password: z.string().min(1, 'Password is required').max(128, 'Password cannot exceed 128 characters')
});

const registerSchema = z.object({
  email: z.string().email().max(254, 'Email cannot exceed 254 characters').transform(v => v.toLowerCase().trim()),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128, 'Password cannot exceed 128 characters'),
  name: z.string().max(100, 'Name cannot exceed 100 characters').optional()
});

function issueSession(user: { id: string; email: string; name: string | null; tokenVersion: number }) {
  const token = jwt.sign(
    {
      sub: user.id,
      email: user.email,
      name: user.name,
      tokenVersion: user.tokenVersion
    },
    env.JWT_SECRET,
    { algorithm: 'HS256', expiresIn: '7d' }
  );
  return token;
}

/**
 * POST /api/auth/login
 * Strict authentication: verifies existing password, never auto-creates, never auto-upgrades null hashes.
 * Equalizes timing against user enumeration using a pre-computed dummy hash.
 */
router.post('/login', authRateLimiter, async (req, res) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: parsed.error.format() });
    }
    const { email, password } = parsed.data;

    // Reject guest domain logins
    if (email.endsWith(GUEST_DOMAIN)) {
      return res.status(401).json(FAIL_AUTH);
    }

    const user = await prisma.user.findUnique({ where: { email } });

    // Equalize timing against timing-based user enumeration attacks
    if (!dummyHash) {
      dummyHash = await hashPassword(crypto.randomBytes(16).toString('hex'));
    }

    const isMatch = await verifyPassword(password, user?.passwordHash ?? dummyHash);

    // M-1 Patch: If user has no passwordHash or password doesn't match, strictly reject
    if (!user || !user.passwordHash || !isMatch) {
      return res.status(401).json(FAIL_AUTH);
    }

    const token = issueSession(user);
    const { passwordHash: _, ...safeUser } = user;
    res.json({ success: true, token, user: safeUser });
  } catch (error) {
    console.error('[POST /api/auth/login] error:', error);
    res.status(500).json({ success: false, error: 'Authentication failed' });
  }
});

/**
 * POST /api/auth/register
 * Explicit registration route. Returns 409 Conflict if email is already registered.
 */
router.post('/register', authRateLimiter, async (req, res) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: parsed.error.format() });
    }
    const { email, password, name } = parsed.data;

    if (email.endsWith(GUEST_DOMAIN)) {
      return res.status(400).json({ success: false, error: 'Invalid email domain' });
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json({ success: false, error: 'An account with this email already exists' });
    }

    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({
      data: {
        email,
        name: name ? name.trim() : null,
        passwordHash,
        tokenVersion: 0,
        totalMentalRam: 16,
        xpPoints: 0
      }
    });

    const token = issueSession(user);
    const { passwordHash: _, ...safeUser } = user;
    res.status(201).json({ success: true, token, user: safeUser });
  } catch (error: any) {
    if (error?.code === 'P2002') {
      return res.status(409).json({ success: false, error: 'An account with this email already exists' });
    }
    console.error('[POST /api/auth/register] error:', error);
    res.status(500).json({ success: false, error: 'Registration failed' });
  }
});

/**
 * POST /api/auth/logout
 * Revokes all active JWT sessions worldwide by incrementing user's tokenVersion in DB.
 */
router.post('/logout', authenticate, async (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.user!.id;
    invalidateSessionCache(userId);
    await prisma.user.update({
      where: { id: userId },
      data: { tokenVersion: { increment: 1 } }
    });

    res.json({
      success: true,
      message: 'Logged out successfully. All active sessions have been revoked.'
    });
  } catch (error) {
    console.error('[POST /api/auth/logout] error:', error);
    res.status(500).json({ success: false, error: 'Failed to logout' });
  }
});

export default router;
