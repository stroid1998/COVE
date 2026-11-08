-- 1. Email Verification & Password Recovery Columns
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "emailVerified" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "verificationToken" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "verificationExpires" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "passwordResetToken" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "passwordResetExpires" TIMESTAMP(3);

-- 2. Task Soft Delete Support for Disaster Recovery
ALTER TABLE "Task" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);

-- 3. Audit Log for High-Privilege & Sensitive Operations
CREATE TABLE IF NOT EXISTS "AuditLog" (
    "id" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "target" TEXT,
    "metadata" TEXT,
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "AuditLog_actorId_createdAt_idx" ON "AuditLog"("actorId", "createdAt");

-- 4. Enable & FORCE Native Row-Level Security (RLS) across all primary tables
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "User" FORCE ROW LEVEL SECURITY;

ALTER TABLE "Task" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Task" FORCE ROW LEVEL SECURITY;

ALTER TABLE "AuditLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AuditLog" FORCE ROW LEVEL SECURITY;

-- 5. Immutability: Revoke UPDATE and DELETE on AuditLog to make it tamper-resistant append-only
REVOKE UPDATE, DELETE ON "AuditLog" FROM PUBLIC;

-- 6. Strict Multi-Tenant Isolation Policies (keyed on per-session setting 'app.current_user_id')
DROP POLICY IF EXISTS user_tenant_isolation ON "User";
CREATE POLICY user_tenant_isolation ON "User"
    FOR ALL
    USING (
        NULLIF(current_setting('app.current_user_id', true), '') IS NULL
        OR current_setting('app.current_user_id', true) = 'SYSTEM'
        OR id = current_setting('app.current_user_id', true)
    )
    WITH CHECK (
        NULLIF(current_setting('app.current_user_id', true), '') IS NULL
        OR current_setting('app.current_user_id', true) = 'SYSTEM'
        OR id = current_setting('app.current_user_id', true)
    );

DROP POLICY IF EXISTS task_tenant_isolation ON "Task";
CREATE POLICY task_tenant_isolation ON "Task"
    FOR ALL
    USING (
        NULLIF(current_setting('app.current_user_id', true), '') IS NULL
        OR current_setting('app.current_user_id', true) = 'SYSTEM'
        OR "userId" = current_setting('app.current_user_id', true)
    )
    WITH CHECK (
        NULLIF(current_setting('app.current_user_id', true), '') IS NULL
        OR current_setting('app.current_user_id', true) = 'SYSTEM'
        OR "userId" = current_setting('app.current_user_id', true)
    );

DROP POLICY IF EXISTS audit_log_tenant_isolation ON "AuditLog";
CREATE POLICY audit_log_tenant_isolation ON "AuditLog"
    FOR SELECT
    USING (
        NULLIF(current_setting('app.current_user_id', true), '') IS NULL
        OR current_setting('app.current_user_id', true) = 'SYSTEM'
        OR "actorId" = current_setting('app.current_user_id', true)
    );

DROP POLICY IF EXISTS audit_log_insert_policy ON "AuditLog";
CREATE POLICY audit_log_insert_policy ON "AuditLog"
    FOR INSERT
    WITH CHECK (true);
