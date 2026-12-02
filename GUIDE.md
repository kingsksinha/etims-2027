# ETIMS 2027 — Public Conference Website & Setup Guide

This guide covers how the **ETIMS 2027 Public Conference Website** (`etims-2027`) works, how it syncs registrations and manuscript submissions with the **Standalone Admin Portal** (`etims-2027-admin`), and how to deploy or transfer it to the college's own domain (`nsiterp.in`).

---

## 1. Architecture Overview

The conference system is split into **two independent repositories** sharing **one Upstash Redis database**:

* **Public Website (`etims-2027`):** Conference pages, track details, delegate registration, manuscript submission, and single-ID status lookup (`GET /api/contact?delegateId=...` or `?trackingId=...`).
* **Standalone Admin Portal (`etims-2027-admin`):** Password-protected Secretariat & Finance Desk (`https://github.com/kingsksinha/etims-2027-admin`) for verifying UTRs, reviewing manuscripts, QR check-in, and CSV exports.
* **Shared Database (Upstash Redis):** Stores `etims2027:delegates`, `etims2027:submissions`, and `etims2027:audit_log`.

> **Security Note:** All admin-only routes (`GET`-all, `PATCH`, and `X-Admin-Secret`) were removed from the public site's `/api/contact` and `/api/registrations` endpoints. Public `POST` rejects duplicate `delegateId` / `trackingId` values with `409 Conflict`.

---

## 2. Environment Variables (Public Website)

| Variable | Purpose |
| :--- | :--- |
| `KV_REST_API_URL` | Shared Upstash Redis REST URL |
| `KV_REST_API_TOKEN` | Shared Upstash Redis REST Token |

*(Optional Supabase fallback: `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` if using PostgreSQL instead of Upstash Redis.)*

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
