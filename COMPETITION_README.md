# ETIMS 2027 — Official Conference Portal

**1st National Conference on Emerging Technologies, Innovation and Multidisciplinary Studies (ETIMS 2027)**  
**Host Institution:** Netaji Subhas Institute of Technology (NSIT), Amhara, Bihta, Patna, Bihar – 801106  
**Conference Dates:** 23–24 July 2027 (Physical Mode)

---

## Developer
- **Author:** `kingsksinha`

---

## Tech Stack
- **Frontend:** React 19, TypeScript (Strict Mode), Vite 8, Tailwind CSS v4, Framer Motion, React Router v7, Lucide React, `qrcode` (client-side ISO/IEC 18004 QR generation)
- **Backend:** Node.js, Express, TypeScript, Zod (request validation), Multer (strict `.pdf` / 5 MB upload middleware), Prisma ORM (PostgreSQL schema + graceful offline fallback)

---

## Key Features
- **Full Conference Navigation:** Dedicated pages for Home, About (Conference & NSIT), Committees, 8 Research Tracks (with Smart Track Matcher), Important Dates (with `.ics` calendar downloads), Paper Submission, Delegate Registration, Venue (with Campus Lightbox & Transit Radar), and Contact.
- **Interactive Paper Submission & Delegate Registration:** Live QR-coded printable passes (`Print / Save PDF`), `.txt` slip downloads, and UPI QR + strict 12-character UTR capture.
- **Mobile-First Responsive Design:** Sticky maroon-and-gold header with mobile drawer, reading progress bar, and responsive grids across all viewports.
- **Secretariat & Finance Desk (`/admin-preview` or `/secretariat-desk`):** Hidden from the public header navbar; accessible via direct URL or the footer Secretariat link for live manuscript review toggling, UTR reconciliation, and CSV export.

---

## How to Run Locally

### 1. Install Dependencies
```bash
# Install root/client/server dependencies
cd client && npm install
cd ../server && npm install
```

### 2. Run the Frontend (Development)
```bash
cd client
npm run dev
```
Open the local Vite URL shown in the terminal (typically `http://localhost:5173`).

### 3. Build for Production
```bash
# Frontend production build
cd client && npm run build

# Backend TypeScript build
cd ../server && npm run build
```
