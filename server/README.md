# Backend

See the [root README](../README.md) for installation, isolated testing, environment configuration, seeding and startup.

Architecture: `src/config` configuration/database, `models` Mongoose documents, `routes` HTTP routing, `controllers` business handlers, `middleware` auth/rate limits/errors, `services` email, `utils` tokens, `validators` auth schemas.

## Phase 6 Cash on Delivery

Use a MongoDB 8 replica set for placement and the full test suite. [ORDER_API.md](../ORDER_API.md) documents local setup, HTTP endpoints, required production indexes, and stock and payment transitions. The tests use a local replica set and an isolated database selected by the runner.
