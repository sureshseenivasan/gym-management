# F and F Gym Management System (Admin-Only)

Full-stack Gym Management Portal built with React, Tailwind CSS, Node.js, Express, and MongoDB (Mongoose). Restricted exclusively to authenticated administrators.

## Folder Structure

- `server.ts` — Express + Vite full-stack server entry point (port `3000`)
- `server/db.ts` — MongoDB/Mongoose connection with automatic local persistent fallback when `MONGODB_URI` is unset
- `server/models/` — Mongoose schemas (`Admin.ts`, `Client.ts`, `MembershipPlan.ts`, `MembershipHistory.ts`, `Payment.ts`, `Notification.ts`)
- `server/routes/` — Protected REST API endpoints (`auth.ts`, `clients.ts`, `plans.ts`, `renewals.ts`, `payments.ts`, `notifications.ts`, `dashboard.ts`, `reports.ts`)
- `server/utils/` — Authoritative calendar-month date utilities (`dates.ts`) and JWT/bcrypt security helpers (`security.ts`)
- `server/services/` — Expiry notification sync & client status enrichment (`notificationSync.ts`)
- `src/` — React TypeScript SPA (`components/`, `context/`, `types/`, `utils/`)

## Environment Variables (`.env.example`)

- `MONGODB_URI`: MongoDB connection URI (optional in preview; uses local persistent store when omitted)
- `ADMIN_USERNAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD`: Optional environment-based admin credentials
- `ADMIN_RECOVERY_KEY`: Optional recovery passphrase for Forgot Password reset

## Commands

- Install dependencies: `npm install`
- Run full-stack (single terminal, port `3000`): `npm run dev`
- Run backend only (Terminal 1, port `5000`): `npm run dev:backend`
- Run frontend only (Terminal 2, port `5173`): `npm run dev:frontend`
- Type-check: `npm run lint`
- Build production bundle: `npm run build`
- Start production server: `npm start`

## Sample Admin Setup

1. Open the application in the browser.
2. If `ADMIN_PASSWORD` is not configured in environment secrets, the inline **Claim Admin Workspace** setup form appears automatically on first launch.
3. Enter your administrator username, email, club name, password (min 8 characters), and a recovery passphrase (used for Forgot Password).
4. Once claimed, public registration is permanently locked and only authenticated administrators can access the portal.

## REST API Reference

- `GET /api/auth/status` — Check first-run setup status
- `POST /api/auth/setup` — One-time initial admin provisioning
- `POST /api/auth/login` — Authenticate admin and issue JWT (`Authorization: Bearer`)
- `POST /api/auth/forgot-password` — Reset password using recovery passphrase
- `GET /api/auth/me`, `PUT /api/auth/profile`, `PUT /api/auth/password` — Admin profile & security
- `GET /api/dashboard/stats` — Live KPIs, 6-month charts, recent & expired lists
- `GET /api/clients`, `GET /api/clients/preview-dates`, `GET /api/clients/:id`, `POST /api/clients`, `PUT /api/clients/:id`, `DELETE /api/clients/:id` — Client CRUD (server-enforced immutable `joiningDate` and `membershipEndDate`)
- `POST /api/clients/:id/renew`, `GET /api/renewals` — Membership renewal & preserved history
- `GET /api/plans`, `POST /api/plans`, `PUT /api/plans/:id`, `DELETE /api/plans/:id` — Membership plans
- `GET /api/payments`, `POST /api/payments`, `PATCH /api/payments/:id/settle` — Payment ledger & receipts
- `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `POST /api/notifications/read-all` — Expiry alerts
- `GET /api/reports` — Analytical report datasets for PDF, Excel, and CSV export
