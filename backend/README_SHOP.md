# Discord-dash backend additions

This commit added shop, payments, and auth scaffolding to the backend.

Key points:
- Items use GBP prices stored as pricePence (integer pence). Frontend should display pricePence / 100 as GBP.
- A simple custom payment adapter stub is included (backend/src/payments/adapter.ts). It simulates payment sessions and a webhook endpoint (POST /payments/webhook) that marks payments as paid for testing.
- Shop routes: GET /shop/items and POST /shop/purchase (requires Authorization: Bearer <token> from /auth/login).
- Auth: simple dev login at POST /auth/login { discordId, email } that returns a JWT for testing.

Next steps:
- Add frontend integration (Next.js) to call the shop and payments endpoints and allow purchases.
- Flesh out payment adapter to integrate with your custom payment processor or merchant gateway.
- Add more item types and fulfillment workflows (e.g., physical items, gems, subscriptions).
