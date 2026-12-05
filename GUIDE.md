# ETIMS 2027 — Public Conference Website & Setup Guide

This guide covers how the **ETIMS 2027 Public Conference Website** (`etims-2027`) works, how it syncs registrations and manuscript submissions with the **Standalone Admin Portal** (`etims-2027-admin`), and how to deploy or transfer it to the college's own domain (`nsiterp.in`).

---

## 1. Architecture Overview

The conference system is split into **two independent repositories** sharing **one Upstash Redis database**:

* **Public Website (`etims-2027`):** Conference pages, track details, delegate registration, manuscript submission (files up to 3 MB stored in `etims2027:file:<trackingId>`), and live single-ID status lookup (`GET /api/contact?delegateId=...` or `?trackingId=...`) synced with the Admin/Reviewer Portal.
* **Standalone Admin & Reviewer Portal (`etims-2027-admin`):** Role-separated console (`https://github.com/kingsksinha/etims-2027-admin`) — Finance Admins verify UTRs & manage QR Check-In, while TPC Reviewers inspect abstracts/files & update review stages (`Submitted → Under Review → Accepted`).
* **Shared Database (Upstash Redis):** Stores `etims2027:delegates`, `etims2027:submissions`, `etims2027:file:<trackingId>`, `etims2027:audit_log`, and `etims2027:reviewer_audit_log`.

> **Security & Quota Note:** All admin-only routes (`GET`-all, `PATCH`, and `X-Admin-Secret`) were removed from the public site's `/api/contact` and `/api/registrations` endpoints. Public `POST` rejects duplicate IDs with `409 Conflict`, enforces per-IP rate limiting (`429`), and uses `guardedFetch` (zero background polling).

---

## 2. Environment Variables (Public Website)

| Variable | Purpose |
| :--- | :--- |
| `KV_REST_API_URL` | Shared Upstash Redis REST URL |
| `KV_REST_API_TOKEN` | Shared Upstash Redis REST Token |
| `RESEND_API_KEY` | *(Live OTP)* Resend API key for delegate email verification (runs in Demo Simulation mode if unset) |
| `OTP_FROM_EMAIL` | *(Optional)* Sender address (defaults to `ETIMS 2027 <noreply@nsiterp.in>`) |
| `OTP_PEPPER` | *(Live OTP)* 32+ char secret for OTP hashing and HMAC registration tokens |
| `OTP_DEMO_MODE` | *(Optional)* `true` forces Demo Simulation mode; `false` forces strict live Resend mode |

*(Optional Supabase fallback: `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` if using PostgreSQL instead of Upstash Redis.)*

### Email OTP Verification & Demo Simulation
* **3-Step Registration:** Delegates complete **Details → Verify Email (6-digit OTP) → Payment & UTR**. UPI QR and bank details remain hidden until email ownership is verified (`POST /api/otp`), and `POST /api/contact?resource=registrations` consumes a single-use HMAC `verificationToken`.
* **Demo Simulation Mode:** When `RESEND_API_KEY` is not yet configured (or `OTP_DEMO_MODE=true`), the full OTP pipeline (rate limits, hashing, Redis TTLs, 5-attempt lockout) still executes, and Step 2 displays a **Demo Simulation Active** banner with the generated 6-digit code and an **Auto-fill & Verify** button. Adding `RESEND_API_KEY` and `OTP_PEPPER` in Vercel automatically switches to live email delivery.

---

## 3. Deploying on College Domain (`nsiterp.in`) + Vercel + Upstash

1. **Upstash Database:** Create one Redis database at `console.upstash.com` (or via Vercel **Storage**).
2. **Public Website (`etims-2027`):**
   * Import `etims-2027` in Vercel with **Root Directory** set to `client`.
   * Connect the Upstash database so `KV_REST_API_URL` and `KV_REST_API_TOKEN` are injected.
   * Under **Settings → Domains**, add `etims2027.nsiterp.in` and point a `CNAME` record in your domain DNS to `cname.vercel-dns.com`.
3. **Admin Portal (`etims-2027-admin`):**
   * Import `etims-2027-admin` in Vercel with **Root Directory** set to `.`.
   * Connect the **same** Upstash database.
   * Add `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `JWT_SECRET` as **Secret** environment variables.
   * Add `admin-etims2027.nsiterp.in` via `CNAME` → `cname.vercel-dns.com`.

---

## 4. Local Development

```bash
cd client
npm install
npm run dev
```

For production builds:

```bash
cd client
npm run build
```

---

## 5. Committee Operations

See **`GUIDE.md`** in the **`etims-2027-admin`** repository for the full day-to-day Secretariat & Finance Desk operations guide (UTR verification, duplicate UTR alerts, manuscript review workflow, event-day QR check-in, and CSV exports).
