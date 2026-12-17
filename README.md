# LOSTLINK – Cloud-Based Smart Lost and Found Management System

**Tagline:** *Lost Something? Found Something? Let's Reunite!*

LOSTLINK is a centralized full-stack Lost and Found web application designed as a Computer Science & Engineering (CSE) mini-project. It connects individuals who have lost belongings with finders through weighted smart matching, privacy-protected verification claims, and end-to-end recovery tracking.

---

## Technology Stack & Architecture

Because Google AI Studio runs a Node.js/TypeScript web runtime (rather than Python Flask), and Firebase provisioning was skipped, this implementation runs on a unified, production-ready TypeScript stack supported natively in AI Studio and standard cloud containers:

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Vite
- **Backend API:** Node.js + Express (`server.ts`)
- **Persistent Database:** SQLite (`node:sqlite` / `lostlink.db` with foreign keys and WAL mode)
- **Authentication & Security:** `crypto.scryptSync` per-user salted password hashing, `timingSafeEqual` verification, HMAC-SHA256 Bearer session tokens, input sanitization, and role-based access control (`user` / `admin`)
- **Image Storage:** Verified multipart image uploads (`multer` + magic-byte signature validation) stored safely in `/uploads`

---

## Database Schema (`lostlink.db`)

- `users`: `user_id`, `name`, `email`, `phone`, `password_hash`, `role` (`user` | `admin`), `created_at`
- `items`: `item_id`, `user_id`, `item_name`, `category`, `description`, `item_type` (`Lost` | `Found`), `date`, `location`, `image_url`, `identifying_features`, `status` (`Available` | `Claim Pending` | `Approved` | `Returned`), `created_at`
- `claims`: `claim_id`, `item_id`, `claimant_id`, `claim_description`, `claim_status` (`Pending` | `Approved` | `Rejected`), `created_at`
- `notifications`: `notification_id`, `user_id`, `message`, `related_item_id`, `is_read`, `created_at`
- `contact_messages`: `message_id`, `name`, `email`, `subject`, `message`, `created_at`

---

## Key Features

1. **Home Page:** Live platform statistics (Total Lost, Total Found, Returned, Active Smart Matches), recent reports, About Us workflow overview, and persistent Contact inquiry form.
2. **Registration & Login:** Strong password validation (8+ characters, uppercase, lowercase, number), user registration, sign-in, and dedicated Admin Access (supports `ADMIN_PASSCODE` or one-time inline First-Run Admin Setup).
3. **Report Lost / Found Item:** Complete intake forms with category, date, location, identifying features, image upload (JPEG/PNG/WebP/GIF up to 5 MB), and instant Smart Match alerts upon submission.
4. **Browse & Search Items:** Keyword search, Lost/Found toggle, category/status/location/date filters, sorting, and resilient item cards.
5. **Smart Matching System:** 5-factor weighted scoring comparing Item Name (35%), Category (20%), Description Keywords (25%), Location (12%), and Date Proximity (8%), plus automatic user notifications.
6. **Claim & Recovery System:** Ownership verification claims, reporter/admin Approve or Reject review, privacy shielding (contact details unlocked only after claim approval), and Returned status lifecycle closure.
7. **User & Admin Dashboards:** Personal report editing/deletion, notifications inbox, incoming/outgoing claims, and system-wide Admin moderation console.

---

## Setup & Running Locally

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables (optional):**
   Copy `.env.example` to `.env` and optionally set `ADMIN_PASSCODE`. If `ADMIN_PASSCODE` is left empty, the first administrator can claim access using the **Admin Access** tab on the Sign In page.

3. **Run in development mode (port 3000):**
   ```bash
   npm run dev
   ```

4. **Build and run in production:**
   ```bash
   npm run build
   npm start
   ```

---

## Sample Account for Quick Testing

The database automatically seeds sample Lost & Found items and student accounts on first boot:
- **Student Account:** `aarav.sharma@campus.edu` / `Student#2026`
- Or register any new user account from the **Sign In -> Register** tab.
- To test **Admin Dashboard**, open **Sign In -> Admin Access** and complete the one-time First-Run Admin Setup (or configure `ADMIN_PASSCODE` in environment secrets).

---

## Deployment Requirements

- **Runtime:** Node.js 22+ (required for built-in `node:sqlite` and native TypeScript execution on `node server.ts`).
- **Port:** Exposes HTTP server on port `3000`.
- **Persistent Disk (Optional for Cloud Run / VPS):** Mount persistent storage for `lostlink.db` and `/uploads` if retaining data across container restarts, or connect an external cloud database/storage bucket for multi-instance scaling.
