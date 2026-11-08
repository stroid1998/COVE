import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config.js';
import authRouter from './routes/auth.js';
import tasksRouter from './routes/tasks.js';
import userRouter from './routes/user.js';
import aiRouter from './routes/ai.js';
import founderRouter from './routes/founder.js';
import { authenticate, requireAccount } from './middleware/auth.js';
import { createRateLimiter } from './middleware/rateLimit.js';
import prisma from './db/prisma.js';
import path from 'path';

const publicDir = path.resolve(process.cwd(), 'public');

export const app = express();

// Configure trusted proxy hops (0 by default to prevent client spoofing via X-Forwarded-For)
app.set('trust proxy', env.TRUST_PROXY_HOPS);
app.disable('x-powered-by');

// Global security headers via Helmet (vault provides its own granular nonce-based CSP)
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:"],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"]
    }
  },
  crossOriginEmbedderPolicy: false
}));

// Enforce fail-closed CORS (reject all origins unless explicitly configured via CORS_ORIGINS)
app.use(cors({
  origin: env.CORS_ORIGINS ? env.CORS_ORIGINS.split(',') : false,
  methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json({ limit: '100kb' }));

// Request logging in development
app.use((req, res, next) => {
  if (env.NODE_ENV === 'development') {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  }
  next();
});

// Root status endpoint
app.get('/', (_req: Request, res: Response) => {
  res.json({
    app: 'Cove Backend API',
    status: 'online',
    version: '1.0.0',
    endpoints: {
      health: '/api/health',
      privacy: '/privacy',
      terms: '/terms',
      deleteAccount: '/delete-account'
    }
  });
});

// Static liveness probe for orchestrators / container HEALTHCHECK (zero database overhead)
app.get('/livez', (_req: Request, res: Response) => {
  res.status(200).send('OK');
});

// Cached readiness probe / health check (probes database with 5-second cooldown to avoid load amplification)
let lastDbCheck = 0;
let lastDbHealthy = false;

app.get(['/readyz', '/api/health'], async (_req: Request, res: Response) => {
  const now = Date.now();
  if (now - lastDbCheck < 5000 && lastDbHealthy) {
    res.json({
      status: 'ok',
      database: 'connected',
      cached: true,
      app: 'Cove Backend API',
      version: '1.0.0',
      timestamp: new Date().toISOString()
    });
    return;
  }

  try {
    await prisma.$queryRaw`SELECT 1`;
    lastDbCheck = now;
    lastDbHealthy = true;
    res.json({
      status: 'ok',
      database: 'connected',
      cached: false,
      app: 'Cove Backend API',
      version: '1.0.0',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    lastDbHealthy = false;
    res.status(503).json({
      status: 'degraded',
      database: 'disconnected',
      error: 'Database unavailable'
    });
  }
});

// Public Legal & Store Compliance Web Pages
app.use(express.static(publicDir));
app.get('/privacy', (_req: Request, res: Response) => res.sendFile(path.join(publicDir, 'privacy.html')));
app.get('/terms', (_req: Request, res: Response) => res.sendFile(path.join(publicDir, 'terms.html')));
app.get('/delete-account', (_req: Request, res: Response) => res.sendFile(path.join(publicDir, 'delete-account.html')));

// Global rate limiter across all /api endpoints (120 req/min per IP)
const globalApiLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 120,
  message: 'Too many API requests. Please slow down.'
});
app.use('/api', globalApiLimiter);

// Mount modular routes
app.use('/api/auth', authRouter);
app.use('/api/tasks', authenticate, requireAccount, tasksRouter);
app.use('/api/user', authenticate, requireAccount, userRouter);
app.use('/api/ai', aiRouter);

// Completely isolated, secret Founder Vault & Command Center
app.use('/founder-vault', founderRouter);

// Safe Global Error Handler (Never leak uncaught crashes or database internals to client)
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[Unhandled Express Error]:', err);
  const s = Number.isInteger(err?.status) && err.status >= 400 && err.status < 500 ? err.status : 500;
  res.status(s).json({
    success: false,
    error: s === 500 ? 'Internal server error' : (err.message || 'An error occurred'),
    timestamp: new Date().toISOString()
  });
});

export default app;
