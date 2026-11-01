import { app } from './app.js';
import { env } from './config.js';
import prisma from './db/prisma.js';

const port = env.PORT;

// Graceful process error handlers to prevent unhandled rejections from crashing the process
process.on('uncaughtException', (err) => {
  console.error('[Process uncaughtException]:', err);
});
process.on('unhandledRejection', (reason) => {
  console.error('[Process unhandledRejection]:', reason);
});

// One-time startup data sanitization: backfill plannedDate = null WHERE startTime IS NULL
async function runStartupSanitization() {
  try {
    const r = await prisma.task.updateMany({
      where: { startTime: null, plannedDate: { not: null } },
      data: { plannedDate: null }
    });
    if (r.count > 0) {
      console.log(`[Sanitization] Sanitized ${r.count} unscheduled task(s) with plannedDate=null`);
    }
  } catch (err) {
    console.warn('[Sanitization] Warning during startup backfill (database will connect on request):', (err as any)?.message || err);
  }
}
runStartupSanitization();

const server = app.listen(port, () => {
  console.log(`Cove Backend API listening on port ${port}`);
  console.log(`Health check: http://localhost:${port}/api/health`);
});

export default app;
export { server };
