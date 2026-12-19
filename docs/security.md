# Security and privacy notes

This is an educational portfolio build, not a security certification or a production-ready SaaS.

## Implemented in the local showcase

- No API key, admin key, Gmail token, service-role key, or real project URL is embedded in browser code.
- API request size and user-input lengths are bounded; checkout fields use allowlists and server-side price lookup.
- Admin access is checked on the server with a constant-time digest comparison. The local key `local-demo-only` is intentionally public and must never be reused outside a private demo.
- The assistant has a timeout and returns normalized provider errors. Its default mock does not call external services.
- Static responses include common security headers; HTML output in the admin panel is escaped by the client.
- A basic per-IP limiter protects the local demo endpoints. It is in-memory and resets at server restart.

## Not implemented / production requirements

- The local JSON store is not designed for concurrent multi-instance use, backups, or regulated data.
- The sample admin key is not an identity system. Use strong authentication, authorization, key rotation and audit logs for production.
- In-memory rate limiting is not distributed and must be replaced at scale.
- When the optional LLM provider is enabled, chat content leaves the local process and is sent to that configured provider. Review its retention, data processing terms and region before use.
- The Apps Script integration requires a public web-app URL. Store its token in Script Properties and Supabase Secrets; protect deployment access and rotate the token if exposed.
- Review CORS origins, database RLS, abuse controls, monitoring, backups, privacy notice and legal requirements before serving real users.

Never commit `.env`, `.local/`, service-role keys, provider keys, production identifiers or customer data.
