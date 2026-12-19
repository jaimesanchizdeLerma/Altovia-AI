# Gmail Apps Script template

`Code.gs` is a sanitized webhook template. It contains no real token, recipient address, deployment URL, or personal account.

For an intentionally configured test deployment:

1. Create a script in a Gmail account you control.
2. Add `HOOK_TOKEN`, `NOTIFY_TO` and `SENDER_NAME` under **Project Settings → Script Properties**.
3. Deploy as a web app, executing as the account owner. Set access according to the test environment.
4. Put the deployment URL and matching token into your server-side secret manager (e.g. Supabase Function Secrets), never into the browser bundle.
5. Use synthetic order data and verify the recipient before enabling any traffic.

A public Apps Script endpoint is protected by the shared token; keep it secret and rotate it if it is exposed. This template is not configured or deployed by this repository.
