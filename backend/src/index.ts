import { app } from './app.js';
import { env } from './config.js';
import prisma from './db/prisma.js';

const port = env.PORT;

// Graceful process error handlers
process.on('uncaughtException', (err) => {
  console.error('[Process uncaughtException]:', err);
});
process.on('unhandledRejection', (reason) => {
  console.error('[Process unhandledRejection]:', reason);
});

// Boot procedure: strictly connects to database first; aborts boot if database is unavailable
async function startServer() {
  try {
    console.log('[Boot] Connecting to PostgreSQL database...');
    await prisma.$connect();
    console.log('[Boot] PostgreSQL connection established.');

    // One-time startup data sanitization: backfill plannedDate = null WHERE startTime IS NULL
    const r = await prisma.task.updateMany({
      where: { startTime: null, plannedDate: { not: null } },
      data: { plannedDate: null }
    });
    if (r.count > 0) {
      console.log(`[Sanitization] Sanitized ${r.count} unscheduled task(s) with plannedDate=null`);
    }

    const server = app.listen(port, () => {
      console.log(`Cove Backend API listening on port ${port}`);
      console.log(`Health check: http://localhost:${port}/api/health`);
    });
    return server;
  } catch (error) {
    console.error('[Boot Fatal] Could not connect to database. Aborting boot:', error);
    process.exit(1);
  }
}

// Standalone / container server boot (disabled under serverless platforms like Vercel)
if (!process.env.VERCEL) {
  startServer();
}

export default app;
