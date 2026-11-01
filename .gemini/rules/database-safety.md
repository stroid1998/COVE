# Database Safety & Isolation Rules

- NEVER run `DELETE`, `TRUNCATE`, or `DROP` statements or commands on `capacity_db` or any production/development database.
- Destructive database commands are strictly isolated to `capacity_test` during automated testing.
- No destructive database operation outside `capacity_test` may ever be performed without explicit, prior user confirmation.
- All test suites must only target `capacity_test` via `.env.test` and must never mutate `capacity_db`.
