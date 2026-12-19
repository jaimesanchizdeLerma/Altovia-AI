# Supabase integration templates

These Deno Edge Functions and the SQL migration are reference templates for a user-owned Supabase project. They are **not connected to production** and do not contain any project-specific identifier or credential.

## Setup checklist

1. Create a separate Supabase project for the showcase or your own deployment.
2. Apply `migrations/202611110001_orders.sql` after reviewing the schema and access rules.
3. Set secrets in the Supabase dashboard/CLI (never in source): `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, a strong `ADMIN_KEY`, and a comma-separated `ALLOWED_ORIGINS` list.
4. If using Gmail, deploy `../integrations/google-apps-script/Code.gs` as a web app and set `GMAIL_HOOK_URL` + matching `GMAIL_HOOK_TOKEN` as Supabase secrets. Set `HOOK_TOKEN`, `NOTIFY_TO` and `SENDER_NAME` in Apps Script **Script Properties**.
5. Configure the frontend only with a public same-origin API URL. Do not put service-role, admin, Gmail or AI-provider secrets into `js/config.js`.
6. Test with synthetic data and review the functions/RLS policies before any real traffic.

The local Node showcase currently uses its own isolated demo store. This Supabase adapter is provided for code review and integration extension; the local UI is not automatically wired to it.
