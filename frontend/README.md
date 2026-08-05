Frontend scaffold (Next.js)

This directory is a placeholder for the dashboard UI built with Next.js + TypeScript.

Next steps:
- Initialize Next.js app here (npx create-next-app@latest frontend --typescript)
- Implement pages:
  - / (dashboard)
  - /login (Discord OAuth)
  - /shop (list items & purchase flow)
  - /wallet (show balance & transactions)
  - /deposits/submit (submit claim)
  - /admin/dlq (admin view)
  - /subscriptions (manage subscription tiers)

The backend API endpoints are under backend/src. Use Axios to call the API from the frontend.
