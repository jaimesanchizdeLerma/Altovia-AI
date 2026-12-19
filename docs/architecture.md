# Architecture notes

## Request paths

The browser uses same-origin relative URLs only. `server.mjs` serves static assets and delegates `/api/*` to `src/app.mjs`.

- `POST /api/assistant/chat` validates a bounded message history and calls the configured assistant provider. The local mock is the default. When configured, the optional OpenAI-compatible request is made server-to-server.
- `POST /api/orders` validates a checkout payload and calculates `total_cents` from `src/pricing.mjs`; client-supplied totals are ignored.
- `GET /api/admin/orders` and `PATCH /api/admin/orders/:ref` require `x-admin-key` and use explicit state transitions.
- `GET /api/health` reports only demo mode and provider name.

## Data isolation

The default store is `.local/demo-store.json`, containing synthetic seed records. It is created on first run, ignored by Git, and written via temporary file + rename. It is deliberately a local showcase adapter, not a production database abstraction.

`supabase/` contains integration templates, not a connected project. Deploying them requires a user-owned Supabase project, schema migration, allowlisted web origins, and secrets configured outside source control.

## AI boundary

The server selects one of two modes:

1. `mock`: deterministic replies based on a small server-owned synthetic profile.
2. `openai`: optional Chat Completions request from the backend; the browser never sees the provider API key.

The system prompt instructs the model to use only approved profile facts, not invent unknown details, and to avoid medical advice or confirming reservations/payments. Prompt instructions are a safety layer, not a substitute for evaluation or human review.

## Production direction

A production implementation should replace the local store with a database adapter, enforce tenant isolation in the database, use a mature identity provider and role-based authorization, add durable queues/observability, and apply provider-specific data-retention controls. No production deployment is bundled or implied.
