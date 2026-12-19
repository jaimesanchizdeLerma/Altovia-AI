# Recruiter brief — Altovia AI

## One-line project description

**Altovia AI** is a portfolio-ready full-stack SaaS demo combining a grounded customer-support assistant, a secure order workflow and an operations dashboard, with a local-first default and optional server-side LLM integration.

## What to inspect first

- `src/app.mjs` — HTTP API routing, bounded request parsing, auth checks, security headers, static path handling and normalized errors.
- `src/assistant.mjs` — provider adapter, server-owned knowledge profiles, grounding instructions, timeout, and safe fallbacks.
- `src/validation.mjs` + `src/pricing.mjs` — server-authoritative amounts, allowlists, URL normalization and checkout validation.
- `src/store.mjs` — synthetic seed data, serialized writes and atomic local persistence.
- `js/demo.js`, `js/checkout.js`, `js/admin.js` — browser flows, accessible chat messages and protected operations panel.
- `supabase/` — Deno Edge Function templates, RLS-oriented SQL migration and deployment configuration.
- `test/` + `.github/workflows/ci.yml` — offline test coverage and automated CI.

## Suggested 90-second walkthrough

1. Run `npm start` and open `/`.
2. Open **Probar asistente IA**. Use a fictitious business and ask for hours or prices; show that the mock labels sample facts and refuses to invent unknown data.
3. Open the demo checkout and submit synthetic contact details. Point out the API-calculated total and generated `ALT-XXXXXX` reference.
4. Open the operations panel with `local-demo-only`, update a pending record, and show that invalid state changes are rejected.
5. Show `npm test` and the architecture/security notes.

## Skills evidenced (without overclaiming)

| Area | Evidence |
|---|---|
| Full-stack product work | Responsive frontend, same-origin API, checkout and dashboard |
| AI integration | Local provider interface plus optional OpenAI-compatible adapter; no key in browser |
| Security-minded design | Server-side validation/pricing, admin-key check, input bounds, rate limiting and security headers |
| Data and API design | Order schema, state transitions, synthetic persistence and Supabase/RLS templates |
| Testing and delivery | Built-in Node test suite, GitHub Actions CI, bilingual docs and no runtime dependencies |

This is a portfolio prototype. It does **not** claim production deployment, real customers, paid transactions, multi-user authentication, or a fully managed multi-tenant service.
