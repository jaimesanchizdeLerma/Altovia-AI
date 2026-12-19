# Demo walkthrough

## Assistant

1. Start the project with `npm start`.
2. Open `/demo.html`, enter synthetic business details and complete the illustrative scan.
3. In the assistant tab, ask about hours, prices, bookings, address or a person.
4. By default the API uses the local deterministic provider. It uses only synthetic server-owned facts and labels them as examples.
5. Set `AI_PROVIDER=openai` plus a server-side key only if you intentionally want to test an external provider. Never type secrets into chat.

## Checkout and operations

1. Open `/pago.html?plan=negocio` and use synthetic contact information such as `reviewer@example.test`.
2. Submit the form. The API returns a unique `ALT-XXXXXX` reference and computes the amount from the server price table.
3. Open `/admin.html`, enter the local demo key from `.env.example`, and inspect the seeded orders plus the new order.
4. Move a pending order to paid, then in production and delivered. Invalid state changes are rejected by the server.

All orders are local demo records. No payment, email, booking, or customer-facing notification is sent.
