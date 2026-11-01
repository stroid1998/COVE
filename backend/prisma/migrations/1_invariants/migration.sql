-- Kill M-1 class vulnerability permanently at schema level
ALTER TABLE "User" ALTER COLUMN "passwordHash" SET NOT NULL;

-- Enforce start time / planned date invariants
UPDATE "Task" SET "plannedDate" = NULL WHERE "startTime" IS NULL AND "plannedDate" IS NOT NULL;
ALTER TABLE "Task" ADD CONSTRAINT planned_iff_start CHECK (("startTime" IS NULL) = ("plannedDate" IS NULL));

-- Client task ID oracle / outbox idempotency support
ALTER TABLE "Task" ADD COLUMN IF NOT EXISTS "clientId" TEXT;
UPDATE "Task" SET "clientId" = id WHERE "clientId" IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS task_user_client ON "Task"("userId","clientId");

-- Index for Snowplow rollover query performance
CREATE INDEX IF NOT EXISTS idx_task_snowplow ON "Task"("userId","isCompleted","startTime");
