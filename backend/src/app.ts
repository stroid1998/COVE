import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { env } from './config.js';
import authRouter from './routes/auth.js';
import tasksRouter from './routes/tasks.js';
import userRouter from './routes/user.js';
import aiRouter from './routes/ai.js';
import founderRouter from './routes/founder.js';
import { authenticate, requireAccount } from './middleware/auth.js';
import prisma from './db/prisma.js';

export const app = express();

// Configure trusted proxy for accurate client IP resolution behind load balancers/reverse proxies
app.set('trust proxy', 1);

// Enable CORS for Expo / React Native
app.use(cors({
  origin: env.CORS_ORIGINS?.split(',') || '*',
  methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json());

// Request logging in development
app.use((req, res, next) => {
  if (env.NODE_ENV === 'development') {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  }
  next();
});

// Health check endpoint (Verifies live database connectivity)
app.get('/api/health', async (_req: Request, res: Response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      status: 'ok',
      database: 'connected',
      app: 'Cove Backend API',
      version: '1.0.0',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(503).json({
      status: 'degraded',
      database: 'disconnected',
      error: 'Database unavailable'
    });
  }
});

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
