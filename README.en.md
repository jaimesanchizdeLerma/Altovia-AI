# Altovia AI — Intelligent customer operations SaaS (portfolio showcase)

A runnable, local-first full-stack SaaS demo for local businesses: a conversational assistant with a swappable provider, a server-priced order flow, and an authenticated operations dashboard.

> **Transparency:** this repository is isolated from production. It contains no production credentials, real Supabase project URL, customer records, or personal inboxes. The assistant defaults to a deterministic **local mock** with no external AI calls. Checkout, orders, bookings, and payments are demonstrations only; no money is moved and no email is sent.

## Run locally

Requires **Node.js 20+**. No third-party packages are needed.

```bash
cd altovia-ai-saas-showcase
cp .env.example .env # optional
npm start
```

Open [http://localhost:8787](http://localhost:8787). For a hosted preview, use `HOST=0.0.0.0 npm start`.

- `/` — product and architecture overview
- `/demo.html` — assistant UI; try hours, sample prices, or booking questions
- `/pago.html?plan=negocio` — local order flow; server calculates the amount
- `/admin.html` — local operations dashboard; demo key: `local-demo-only`
- `/api/health` — API health and active provider name

The first run seeds `.local/demo-store.json` with synthetic records. `.local/` is Git-ignored; delete it with the server stopped to reset the demo.

## Optional LLM provider

The default `AI_PROVIDER=mock` is deterministic, grounded in synthetic server-side profiles, and makes no external calls. To test an OpenAI-compatible Chat Completions provider, add a key to ignored `.env`, set `AI_PROVIDER=openai`, `OPENAI_API_KEY`, `OPENAI_MODEL`, and optionally `OPENAI_BASE_URL`, then restart. The key stays on the server. External calls can incur cost and transmit chat messages to the provider; do not enter personal or confidential data.

## Tests

```bash
npm test
npm run check
```

The built-in `node:test` suite covers validation, server-side pricing, the assistant adapter, HTTP API, authentication, and order-state transitions. GitHub Actions runs tests and syntax checks on pushes and pull requests.

## Engineering highlights

- Native Node.js HTTP API with same-origin static serving.
- Provider adapter: offline mock by default; optional server-side LLM with timeout and normalized errors.
- Server-authoritative pricing, bounded input validation, URL normalization, consent checks, and honeypot.
- Cryptographically random order references, time-constant admin-key comparison, explicit state transitions, and rate limiting.
- Atomic local demo persistence; Supabase/Deno functions, SQL/RLS migration, and Gmail Apps Script template for integration review.
- Responsive, dependency-free frontend; CI, bilingual documentation, and no secrets in client bundles.

## Important limitations

The JSON store and sample admin key are **not production-grade**. This showcase does not implement Stripe, real payments, actual bookings, real notifications, multi-user accounts, or production multi-tenancy. Production requires a database, robust auth, distributed rate limits, monitoring, backups, configured secrets and legal review. See `docs/` for architecture and security notes.
