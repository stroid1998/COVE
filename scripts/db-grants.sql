-- scripts/db-grants.sql
-- Enforces strict principle of least privilege for the runtime application user (cove_app).
--
-- ENVIRONMENT NOTE:
-- 1. Local Development / Test Runner:
--    REVOKE CONNECT ON DATABASE capacity_db FROM PUBLIC, cove_app;
--    GRANT CONNECT ON DATABASE capacity_test TO cove_app;
--    (Guarantees local test runners strictly cannot contaminate the dev database).
--
-- 2. Staging / Production Deployment:
--    GRANT CONNECT ON DATABASE cove_production TO cove_app;
--
-- DML LEAST-PRIVILEGE RULES (run on the target database after migrations):
REVOKE CREATE ON SCHEMA public FROM PUBLIC, cove_app;
GRANT USAGE ON SCHEMA public TO cove_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON "User", "Task" TO cove_app;
REVOKE ALL ON "_prisma_migrations" FROM cove_app;
