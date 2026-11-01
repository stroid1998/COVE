-- scripts/db-grants.sql
-- Enforces strict principle of least privilege for the runtime application user (cove_app).
-- This script must be executed against the database after each migration deployment.

REVOKE CREATE ON SCHEMA public FROM PUBLIC, cove_app;
GRANT USAGE ON SCHEMA public TO cove_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON "User", "Task" TO cove_app;
REVOKE ALL ON "_prisma_migrations" FROM cove_app;
