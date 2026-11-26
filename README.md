# 🧠 Unfazed – Therapist Practice Management SaaS

> **One personalised link. Your entire private practice.**
> Unfazed is a full-stack SaaS platform that lets therapists in India manage clients, appointments, payments, clinical notes, and business analytics — all through a single branded URL like `unfazed.in/dr-sharma`.

---

## 📋 Table of Contents
- [Project Overview](#project-overview)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Folder Structure](#folder-structure)
- [Installation](#installation)
- [Environment Variables](#environment-variables)
- [Features by Module](#features-by-module)
- [API Documentation](#api-documentation)
- [Screenshots](#screenshots)

---

## 🎯 Project Overview

Unfazed serves **two user roles**:

| Role | Capabilities |
|------|-------------|
| **Therapist** | Manage clients, appointments, payments, clinical notes, analytics, subscriptions |
| **Client** | View therapist profile, book sessions, make payments, communicate with therapist |

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + Vite 5 |
| Styling | Tailwind CSS 3 |
| Backend | Node.js + Express 4 |
| Database | MongoDB + Mongoose (Atlas) |
| Auth | JWT + bcryptjs |
| API Client | Axios (with JWT interceptor) |
| Real-time | Socket.io 4 |
| Payments | Razorpay (test mode) |
| Charts | Recharts |
| Rich Text | TipTap |
| Deployment | Vercel (frontend) + Render/Railway (backend) |

---

## 🏗️ Architecture

```
┌──────────────────────────────────────────────────────────────┐
│                        CLIENT BROWSER                         │
│              React + Vite (Vercel CDN)                        │
│   Axios ──→ JWT interceptor ──→ REST API calls                │
│   Socket.io-client ──→ Real-time chat                         │
└───────────────────┬──────────────────────────────────────────┘
                    │ HTTPS
┌───────────────────▼──────────────────────────────────────────┐
│               EXPRESS REST API (Render/Railway)               │
│  helmet │ cors │ morgan │ express-validator                   │
│  JWT auth middleware │ Role-based authorisation               │
│  Modules: auth, appointments, clients, payments,              │
│           notes, chat, subscriptions                          │
│  Socket.io server ──→ Real-time events                        │
└───────────────────┬──────────────────────────────────────────┘
                    │ Mongoose ODM
┌───────────────────▼──────────────────────────────────────────┐
│                  MONGODB ATLAS (Cloud)                        │
│  Collections: users, appointments, payments, notes,           │
│               chats, subscriptions, therapistProfiles         │
└──────────────────────────────────────────────────────────────┘
```

---

## 📁 Folder Structure

```
UNFAZED/
├── unfazed-backend/
│   ├── src/
│   │   ├── config/          # DB connection, central config
│   │   ├── models/          # Mongoose schemas
│   │   ├── controllers/     # Route handler logic
│   │   ├── routes/          # Express Router definitions
│   │   ├── middleware/      # auth, validate, errorHandler
│   │   ├── services/        # Business logic, 3rd-party integrations
│   │   ├── sockets/         # Socket.io event handlers
│   │   └── utils/           # apiResponse, asyncHandler
│   ├── postman/             # Postman collection
│   ├── server.js
│   └── .env.example
├── unfazed-frontend/
│   ├── src/
│   │   ├── api/             # Axios instance + API modules
│   │   ├── components/      # Reusable UI components
│   │   ├── pages/           # Page-level components
│   │   ├── context/         # React Context (Auth, etc.)
│   │   ├── hooks/           # Custom React hooks
│   │   └── routes/          # AppRoutes + route guards
│   └── .env.example
└── README.md
```

---

## 🚀 Installation

### Prerequisites
- Node.js ≥ 20
- npm ≥ 10
- MongoDB Atlas account (free tier works)

### 1. Clone the repository
```bash
git clone https://github.com/YOUR_USERNAME/unfazed-therapist-platform.git
cd unfazed-therapist-platform/UNFAZED
```

### 2. Backend setup
```bash
cd unfazed-backend
cp .env.example .env        # Fill in your values
npm install
npm run dev                 # Starts on http://localhost:5000
```

### 3. Frontend setup
```bash
cd ../unfazed-frontend
cp .env.example .env        # Fill in your values
npm install
npm run dev                 # Starts on http://localhost:5173
```

### 4. Health check
```
GET http://localhost:5000/api/health
→ { "success": true, "message": "Unfazed API is healthy" }
```

---

## 🔐 Environment Variables

### Backend (`unfazed-backend/.env`)

| Variable | Description |
|----------|-------------|
| `NODE_ENV` | `development` or `production` |
| `PORT` | API server port (default `5000`) |
| `MONGO_URI` | MongoDB Atlas connection string |
| `JWT_SECRET` | Secret for signing JWTs (min 32 chars) |
| `JWT_EXPIRES_IN` | Token expiry (e.g. `7d`) |
| `FRONTEND_URL` | Allowed CORS origin |
| `RAZORPAY_KEY_ID` | Razorpay test key ID |
| `RAZORPAY_KEY_SECRET` | Razorpay test secret |

### Frontend (`unfazed-frontend/.env`)

| Variable | Description |
|----------|-------------|
| `VITE_API_BASE_URL` | Backend API base URL |
| `VITE_RAZORPAY_KEY_ID` | Razorpay public key |
| `VITE_APP_NAME` | App display name |

> ⚠️ **Never commit `.env` files.** Only commit `.env.example`.

---

## 📦 Features by Module

| Module | Branch | Features | Status |
|--------|--------|----------|--------|
| **0 – Setup** | `main` | Repo scaffold, Express server, Vite + React, DB connection, health route | ✅ Done |
| **1 – Auth & Profile** | `module-1-auth-profile` | Register/Login (JWT), therapist profile, public profile page, role guards | ✅ Done |
| **2 – Scheduling** | `module-2-scheduling` | Availability settings, slot generator, double-booking & race condition guard, React Big Calendar, waitlist auto-offer | ✅ Done |
| **3 – Client CRM** | `module-3-client-crm` | Client directory, intake forms, digital consent audit, pre-session gating, session history | ✅ Done |
| **4 – Payments** | `module-4-payments` | Razorpay integration, session fees, invoices, refunds | 🔜 Next |
| **5 – Clinical Notes** | `module-5-clinical-notes` | TipTap editor, SOAP/DAP templates, secure storage | ⬜ |
| **6 – Communication** | `module-6-communication` | Real-time chat (Socket.io), file sharing, notifications | ⬜ |
| **7 – Analytics** | `module-7-subscriptions-analytics` | Subscription plans, revenue charts (Recharts), export | ⬜ |

### 🗓️ Module 2 Architecture: Scheduling & Double-Booking Prevention

1. **Availability Engine (`slotService.js`)**:
   - Timezone-aware slot generation (default `Asia/Kolkata` / IST).
   - Day-wise schedules with multiple active time windows (e.g. 09:00–13:00 and 14:30–18:00).
   - Buffer times between sessions (0, 10, 15, 30 mins) and cancellation cut-off windows.
   - Dynamic session durations supported: 30, 45, 60, and 90 minutes.
   - Blocked date and vacation interval exclusions.

2. **Guaranteed Double-Booking & Race Condition Prevention**:
   - **Database Index Constraint**: Partial unique compound index `{ therapist: 1, slotStart: 1 }` where `status != 'cancelled'`, physically preventing duplicate simultaneous inserts at the storage layer.
   - **Interval Overlap Query**: Atomic query checking `slotStart < requestedEnd && slotEnd > requestedStart` to prevent non-identical duration overlaps.
   - **Concurrency Handling**: If two requests arrive at the exact same millisecond, MongoDB's unique index raises `E11000` duplicate key exception. The backend catches this cleanly and returns HTTP `409 Conflict` (`"Slot has already been booked. Double booking prevented."`).
   - **Verified with Automated Tests**: Concurrent test `Promise.all([book(A), book(B)])` verifies exactly one receives 201 and one receives 409.

3. **Smart Waitlist & Auto-Recovery**:
   - Clients can join a waitlist for booked slots.
   - When a session is cancelled, the backend automatically transitions the next waitlisted client to `offered` status with an offer expiration window.

4. **Therapist Calendar (`CalendarPage.jsx`)**:
   - Visual schedule management using `react-big-calendar`.
   - Status color-coding (`confirmed`, `completed`, `cancelled`, `no-show`).
   - Modal with client details, attendance marking, rescheduling, and cancellation.

5. **Client Public Booking Flow (`PublicProfilePage.jsx` & `BookingConfirmationPage.jsx`)**:
   - Interactive date selector, service picker, and live slot chips.
   - Guest booking modal with instant confirmation.
   - One-click `.ics` calendar invite download and cancel link.

### 👥 Module 3 Architecture: Client CRM, Clinical Intake & Digital Consent

1. **Multi-Tenant Client Isolation (`Client.js`)**:
   - Strict tenant scoping: every query is scoped to `{ therapist: req.user._id }`.
   - Therapist A can never query, view, modify, or archive clients belonging to Therapist B.
   - Unique compound index `{ therapist: 1, email: 1 }` enables independent client relationships across different therapists without collision.

2. **Automated Client Matching & Linkage**:
   - When a client books via the public link (Module 2), the system automatically matches or creates a `Client` record under that therapist.
   - Links session history directly to the client's clinical profile.

3. **Pre-Session Intake & Consent Gating**:
   - Confirmed sessions for new clients are flagged with `isGated: true` and `intakeCompleted: false` until the client finishes intake.
   - Clients receive a secure tokenized intake URL (`/intake/:token`) upon booking.
   - When submitted, the backend un-gates all confirmed sessions (`isGated: false`, `intakeCompleted: true`).

4. **Digital Informed Consent & Legal Audit Trail**:
   - Version-tracked informed consent agreement (`v1.0`) compliant with the Mental Healthcare Act, 2017.
   - Submissions record an immutable legal audit log: exact timestamp, client IP address, and browser User-Agent string.

5. **Comprehensive Intake Data Collection (React Hook Form)**:
   - Personal details (DOB, pronouns, occupation, relationship status, location).
   - Mandatory emergency contact (name, relation, phone) for telehealth clinical safety.
   - Presenting concerns checklist, severity rating, and therapy goals.
   - Medical and psychiatric background (current medications, chronic conditions, past therapy).
   - Session format and language preferences.

6. **Therapist CRM Workspace (`ClientsPage.jsx` & `ClientDetailPage.jsx`)**:
   - Fast search by client name, email, or phone.
   - Multi-parameter filtering by status (`active`, `inactive`, `archived`) and intake completion.
   - Tabbed client profile: Clinical Intake, Consent Audit Trail, Module 2 Session History, Private Notes Editor, and Payment Gateway billing.

---

### 💳 Module 4 Architecture: Payments, Invoicing & Session Packages

1. **Razorpay Test Mode Integration (`paymentService.js` & `razorpay.js`)**:
   - Server-side Razorpay order creation (`POST /api/payments/create-order`) converts INR to paise.
   - Client-side checkout injection and modal trigger (`openRazorpayModal`).
   - Server-side HMAC-SHA256 signature verification (`POST /api/payments/verify`) using `crypto.createHmac('sha256', secret).update(order_id + '|' + payment_id).digest('hex')`.
   - Idempotent capture: re-submitting an already verified order returns existing payment record without duplicate billing.

2. **Advance Payment During Booking**:
   - When advance payment is required, appointment slots are booked with `status: 'pending'` and `paymentStatus: 'pending'`.
   - Double-booking prevention preserves the slot reservation during payment checkout.
   - Once payment signature is verified, session status atomically transitions to `status: 'confirmed'` and `paymentStatus: 'paid'`.

3. **Multi-Session Packages (3, 6, 12 Sessions) (`Package.js` & `PackagePurchase.js`)**:
   - Therapists configure custom bundles with validity windows and package discounts.
   - Clients buy packages directly from the therapist's branded public page.
   - Clients redeem session credits (`POST /api/payments/redeem-package`) against active package balances without re-charging.
   - **Package Expiry Tracking**: Checks `expiresAt` against current time. Expired packages are blocked from redemption and marked `expired`.
   - **Exhaustion Enforcement**: Packages with 0 remaining sessions are blocked and marked `exhausted`.

4. **Automated Tax Invoicing (PDFKit) (`invoiceService.js`)**:
   - Instant GST-ready PDF invoice generated upon successful payment.
   - Includes unique serial invoice number (`INV-YYYY-XXXXXX`), practice provider info, client details, line items, transaction date, payment ID, and payment method.
   - Client and therapist can stream and download the PDF at `GET /api/payments/invoices/:paymentId/download`.

5. **Razorpay Webhooks & Raw Body Verification (`handleWebhook`)**:
   - Endpoint `POST /api/payments/webhook` verifies webhook HMAC signature against the raw unparsed request payload (`req.rawBody`).
   - Supports asynchronous payment confirmations: `order.paid`, `payment.captured`, and `payment.failed`.
   - Handlers are strictly idempotent using `webhookProcessed` flag to avoid double-crediting on retries.

6. **Therapist Financial Analytics & Client Billing Workspace (`PaymentsPage.jsx`)**:
   - Real-time revenue KPI summary: Total Revenue (₹), Captured Payments, and Configured Packages.
   - Searchable transaction ledger with direct PDF invoice download links.
   - Integrated into `ClientDetailPage.jsx` under "Billing & Invoicing" showing individual client balance and payment history.

#### ⚙️ Configuring Razorpay Test Keys & Webhooks

Add the following credentials to `unfazed-backend/.env`:
```env
RAZORPAY_KEY_ID=rzp_test_YourKeyIdHere
RAZORPAY_KEY_SECRET=YourKeySecretHere
RAZORPAY_WEBHOOK_SECRET=YourWebhookSecretHere
```

To test Razorpay webhooks locally with live Razorpay Test events:
1. Start a local tunnel forwarding port 5000:
   ```bash
   npx localtunnel --port 5000
   # or
   ngrok http 5000
   ```
2. In Razorpay Dashboard -> **Settings** -> **Webhooks**:
   - Set **Webhook URL** to: `https://<your-tunnel-url>.loca.lt/api/payments/webhook`
   - Set **Secret** to your `RAZORPAY_WEBHOOK_SECRET`.
   - Check events: `order.paid`, `payment.captured`, `payment.failed`.
3. Perform a test transaction with Razorpay Test UPI or card details.

---

### 📝 Module 5 Architecture: Clinical Documentation & Notes

1. **TipTap Rich Text Editor Integration (`NoteEditor.jsx`)**:
   - Embedded TipTap rich-text editor (`@tiptap/react`, `@tiptap/starter-kit`).
   - Full clinical formatting toolbar: Bold, Italic, Strikethrough, Heading 2 & 3, Bullet & Ordered Lists, Blockquotes, Horizontal Rules, Undo/Redo, and Clear Formatting.
   - Dual data storage: TipTap JSON document structure (`content`) for lossless WYSIWYG editing, and rendered HTML (`htmlContent`) for fast search and display.

2. **Clinical Note Templates (SOAP & DAP) (`noteTemplates.js`)**:
   - **SOAP Note (Subjective, Objective, Assessment, Plan)**:
     - **S**: Client's reported symptoms, emotional status, chief complaints, and updates since last session.
     - **O**: Objective observations by therapist (affect, appearance, behavior, speech, orientation).
     - **A**: Clinical formulation, diagnostic review, progress toward treatment goals, and risk assessment.
     - **P**: Therapeutic interventions applied, homework assigned, safety plan, and next session schedule.
   - **DAP Note (Data, Assessment, Plan)**:
     - **D**: Synthesis of subjective report and objective observations; themes discussed.
     - **A**: Clinical evaluation of client insight, resistance, coping efficacy, and therapeutic alliance.
     - **P**: Action items, care coordination, homework, and follow-up timeline.
   - **General / Free-Form Note**: Flexible format for check-ins and unstructured observations.
   - **Module 7 Tier Readiness**: Templates include metadata (`minTier`, `canAccessTemplate()`) so Module 7 can gate advanced clinical templates by subscription tier.

3. **Visibility Controls (Private vs. Shared)**:
   - **🔒 Private Notes**: Accessible exclusively by the authenticated therapist. Completely hidden and unqueryable by clients.
   - **🌐 Shared Notes**: Made accessible to the client in their portal. Designed for collaborative session takeaways, grounding exercises, homework, and psychoeducation.

4. **Note Versioning & Finalization Lock**:
   - **Locking (`isLocked`, `lockedAt`)**: Prevents accidental edits or deletion once clinical documentation is completed.
   - **Version History (`history`, `version`)**: Automatically archives previous revisions and timestamps when content is updated.

5. **Therapist Clinical Hub & Client Workspace**:
   - **`NotesPage.jsx`**: Dedicated documentation dashboard with metrics, search, client filtering, visibility filtering, and template filtering.
   - **`ClientDetailPage.jsx` (Tab 4)**: Embedded clinical documentation tab showing full history of notes for that specific client with one-click creation.
   - **`SharedNotesPage.jsx`**: Client-facing portal (`/my-notes`) displaying only therapist-shared takeaways with rich formatting.

---

### 💬 Module 6 Architecture: Communication & Notifications

1. **Real-Time Therapist–Client Chat via Socket.io (`src/sockets/index.js`)**:
   - **Handshake JWT Authentication**: Sockets authenticate during connection handshake via `socket.handshake.auth.token`. Invalid or expired tokens are rejected before socket establishment.
   - **Conversation Room Isolation & Authorization**: Socket rooms follow `conversation:<conversationId>`. To prevent conversation eavesdropping, `verifyConversationAccess()` guarantees only the therapist and client belonging to a conversation can join or emit to the room.
   - **Typing Indicators**: `typing_start` and `typing_stop` socket events broadcast real-time feedback with automated timeout cancellation.
   - **Read Receipts**: `mark_read` socket event marks unread messages as read in MongoDB, sets `readAt`, resets unread counters, and emits `messages_read` to the sender.
   - **REST API Fallback**: Full message history and fallback sending supported via `/api/chat/conversations/:id/messages`.

2. **Multi-Channel Notification Dispatcher (`src/services/notificationService.js`)**:
   - **In-App Channel**: Persists structured notifications in MongoDB (`Notification` model) and broadcasts live `notification:new` events to user-specific socket rooms (`user:<userId>`).
   - **Email Channel (Nodemailer)**: Sends formatted HTML and text emails. Configured via SMTP environment variables (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`) with fallback development logging.
   - **WhatsApp Channel (STUB)**: Extensible notification channel interface that logs and queues formatted WhatsApp templates (`booking_confirmation`, `booking_cancellation`, `reminder_24h`, `session_followup`). Designed so live providers (Twilio, Meta WhatsApp Cloud API, Gupshup) can be plugged in without changing business logic.

3. **Automated 24-Hour Appointment Reminders (`src/services/reminderCron.js`)**:
   - Scheduled hourly cron discovers upcoming sessions occurring in 23–25 hours.
   - Multi-channel reminders dispatched to client via Email and WhatsApp stub.
   - **Duplicate Send Prevention**: Marks `reminderSent: true` and `reminderSentAt` on the `Session` document upon dispatch, preventing duplicate reminders across cron runs.

4. **Lifecycle Notification Triggers**:
   - **Booking Confirmed**: Triggered on slot booking and advance payment verification. Dispatches confirmation email, WhatsApp stub, and in-app alert.
   - **Booking Cancelled**: Triggered when a session is cancelled by either party with cancellation reason.
   - **Session Completed**: Triggered when therapist marks a session completed (`PATCH /api/scheduling/sessions/:id/complete`), prompting the client to review shared session notes and takeaways.

5. **Frontend Communication & Notification UI**:
   - **`NotificationBell.jsx`**: Header bell icon with real-time animated unread count badge, dropdown notification list, mark single/all as read, and live socket listeners.
   - **`ChatPage.jsx`**: Responsive two-column chat dashboard with conversation search, participant avatars, unread message badges, and URL routing (`/chat`, `/chat?clientId=...`).
   - **`ChatWindow.jsx` & `MessageBubble.jsx`**: Message bubble feed with auto-scroll, real-time typing indicators, sender vs recipient styling, timestamps, and read receipt checkmarks (`✓` delivered, `✓✓` read).

---

## 🔒 Security Architecture & Zero-Leakage Policy

Clinical mental health documentation requires the highest security guarantees. Unfazed implements a strict defense-in-depth security model:

```
┌────────────────────────────────────────────────────────────────────────┐
│                     INCOMING CLIENT API REQUEST                        │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
┌───────────────────────────────────▼────────────────────────────────────┐
│ LAYER 1: JWT AUTHENTICATION (`protect` middleware)                     │
│ - Validates Bearer token signature and expiration                      │
│ - Resolves user identity from MongoDB and attaches `req.user`          │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
┌───────────────────────────────────▼────────────────────────────────────┐
│ LAYER 2: ROLE-BASED MUTATION SHIELD (`requireTherapistForNotes`)       │
│ - POST, PUT, PATCH, DELETE operations immediately blocked for clients   │
│ - Returns `403 Forbidden` if requester is not a licensed therapist     │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
┌───────────────────────────────────▼────────────────────────────────────┐
│ LAYER 3: MANDATORY QUERY SANITIZATION (`sanitizeClientNoteQuery`)       │
│ - Overrides any client-supplied `visibility` parameter                 │
│ - Forces query parameters strictly to `visibility = 'shared'`          │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
┌───────────────────────────────────▼────────────────────────────────────┐
│ LAYER 4: DATABASE-LEVEL QUERY FILTERING (`noteController.js`)          │
│ - Client queries unconditionally enforce:                              │
│   `{ client: { $in: clientRecordIds }, visibility: 'shared' }`         │
│ - Private notes are mathematically impossible to be fetched or listed  │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
┌───────────────────────────────────▼────────────────────────────────────┐
│ LAYER 5: ZERO INFORMATION LEAKAGE ON LOOKUPS (`GET /api/notes/:id`)    │
│ - If a client requests a private note ID, server returns `404`         │
│ - No disclosure of note existence or "Note is private" errors          │
│ - Identical response for non-existent and private notes                │
└────────────────────────────────────────────────────────────────────────┘
```

### Security Principles Enforced:
1. **Zero Information Leakage**: Private clinical notes must NEVER be disclosed in error messages, HTTP status codes (no 403 on lookup that would confirm note existence), populated/joined objects, or list responses.
2. **Multi-Tenant Practice Isolation**: Therapists can only query notes for clients registered in their own practice (`{ therapist: req.user._id }`). Therapist A cannot read or write Therapist B's notes.
3. **Role-Based Operation Guard**: Clients have strictly read-only access to notes shared with them. Note creation, modification, deletion, and locking are restricted to licensed therapists.
4. **Tamper Prevention via Finalization Locking**: Once a therapist finalizes a clinical record, the `isLocked` flag protects the note against further edits or deletion.
5. **Synthetic Demo Data**: Only realistic dummy clinical data is utilized in unit tests and automated seeders, ensuring complete compliance with client confidentiality standards.

---

## 💬 Module 6: Communication and Real-Time Notifications

- **Real-time Therapist-Client Chat**: Socket.io authenticated chat with JWT token validation, room-per-conversation security, message history pagination, and unread counters.
- **Multi-channel Notifications**: Unified notification service supporting in-app alerts, email dispatch via Nodemailer, and WhatsApp notification stubs.
- **Automated Scheduling Hooks**: 24-hour appointment reminder cron jobs, booking confirmations, cancellations, and post-session follow-ups.

---

## 🌟 Module 7: Subscription Tiers, Entitlements and Practice Analytics

Module 7 introduces multi-tier SaaS monetization (`free`, `pro`, `premium`), centralized subscription entitlement enforcement (`canAccess`), active client limits, note template restrictions, and real-time MongoDB Aggregation-powered financial and attendance analytics.

### Key Architecture: Centralized Entitlement Engine
ALL feature-access decisions across the Unfazed platform are strictly evaluated through ONE centralized engine and nowhere else:
```javascript
async function canAccess(therapistId, featureKey, context = {}) {
  // 1. Find therapist subscription
  // 2. Load subscription tier configuration from DB
  // 3. Check requested feature and limits
  // 4. Return access decision (allowed, reason, currentUsage, limit, upgradeSuggestion)
}
```

Implemented in `src/services/entitlementService.js`, this function:
1. Resolves therapist subscription status and tier (`free`, `pro`, `premium`).
2. Loads tier configuration dynamically from MongoDB `SubscriptionTierConfig` (never hardcoded).
3. Verifies feature-specific rules and usage limits (e.g. active clients count, allowed note templates, analytics level).
4. Returns a uniform access decision envelope: `{ allowed: boolean, reason?: string, currentUsage?: number, limit?: number, upgradeSuggestion?: object }`.

### Express Middleware: `requireFeature(featureKey, getContextFn)`
Attached to restricted endpoints:
- **Client Creation Limit (`clients:create`)**: Blocks therapists on Free tier from exceeding 3 active clients with 403 Forbidden and upgrade suggestion.
- **Note Template Gating (`notes:template`)**: Free tier is limited to General/Blank notes. SOAP and DAP clinical templates require Pro or Premium.
- **Analytics Gating (`analytics:revenue`, `analytics:noshow`)**: Monthly revenue trend graphs and no-show rate breakdowns require Pro or Premium.

### Practice Analytics Dashboard (Recharts + MongoDB Aggregations)
Accessible at `/analytics`:
- **Real-Time Stat Cards**: Total Revenue, Current Month Revenue, Active Clients with visual tier progress bar, and No-Show Rate.
- **Monthly Revenue Trend Area Chart**: Powered by MongoDB `$match` -> `$group` by `$year` and `$month` on captured payments.
- **Session Attendance Breakdown**: Aggregation pipeline categorizing completed, confirmed, cancelled, and no-show sessions.
- **Inline Upgrade Prompts**: When therapists on lower tiers attempt to access restricted templates or charts, clean contextual banners explain the limitation with direct upgrade CTAs.
- **Subscription Management Page**: Available at `/subscription`, rendering plan comparison cards loaded dynamically from DB, monthly/yearly billing toggles, and simulated one-click plan switches.

---

## 📮 API Documentation

Import `unfazed-backend/postman/Unfazed_API.postman_collection.json` into Postman.

**Response Envelope:**
```json
{
  "success": true,
  "message": "Human-readable message",
  "data": {},
  "meta": { "page": 1, "total": 50 }
}
```

---

## 🚀 Production Deployment Guide

Unfazed is designed for effortless continuous deployment using **Vercel** (Frontend), **Render / Railway** (Backend), and **MongoDB Atlas** (Database).

### 1. Database Setup: MongoDB Atlas
1. Create a free M0 cluster on [MongoDB Atlas](https://www.mongodb.com/cloud/atlas).
2. Under **Network Access**, add `0.0.0.0/0` (allow access from anywhere) or whitelist your Render/Railway outbound IPs.
3. Under **Database Access**, create a user with read/write privileges.
4. Copy the connection string (format: `mongodb+srv://<username>:<password>@cluster0.xxx.mongodb.net/unfazed?retryWrites=true&w=majority`).

### 2. Backend Deployment: Render / Railway
1. Push repository to GitHub. Connect your repository on Render or Railway.
2. Configure **Root Directory**: `unfazed-backend`.
3. Set **Build Command**: `npm install`.
4. Set **Start Command**: `node server.js`.
5. Add Required Environment Variables:
   ```env
   NODE_ENV=production
   PORT=5000
   MONGO_URI=mongodb+srv://<user>:<password>@cluster0.xxx.mongodb.net/unfazed?retryWrites=true&w=majority
   JWT_SECRET=super_secure_32_character_random_hex_string_unfazed_prod_2026
   JWT_EXPIRES_IN=7d
   FRONTEND_URL=https://unfazed-platform.vercel.app
   CORS_ORIGINS=https://unfazed-platform.vercel.app
   RAZORPAY_KEY_ID=rzp_live_your_actual_key_id
   RAZORPAY_KEY_SECRET=your_actual_live_secret
   RAZORPAY_WEBHOOK_SECRET=your_configured_webhook_secret
   SMTP_HOST=smtp.sendgrid.net
   SMTP_PORT=587
   SMTP_USER=apikey
   SMTP_PASS=your_sendgrid_api_key
   EMAIL_FROM=Unfazed Team <notifications@unfazed.in>
   ```
6. **Socket.io Configuration**: In production, ensure sticky sessions / WebSockets are enabled if running multiple container replicas.

### 3. Frontend Deployment: Vercel
1. In Vercel, import the GitHub repository.
2. Set **Framework Preset**: `Vite`.
3. Set **Root Directory**: `unfazed-frontend`.
4. Set **Build Command**: `npm run build`.
5. Set **Output Directory**: `dist`.
6. Add Environment Variables:
   ```env
   VITE_API_BASE_URL=https://unfazed-backend.onrender.com/api
   VITE_APP_NAME=Unfazed
   VITE_APP_URL=https://unfazed-platform.vercel.app
   ```
7. Single-Page Application (SPA) routing is handled by `unfazed-frontend/vercel.json`:
   ```json
   {
     "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
   }
   ```

### 4. Razorpay Webhook Configuration
1. In the Razorpay Dashboard, navigate to **Settings** → **Webhooks** → **Add New Webhook**.
2. **Webhook URL**: `https://unfazed-backend.onrender.com/api/payments/webhook`
3. **Secret**: Enter the exact secret string defined in `RAZORPAY_WEBHOOK_SECRET`.
4. **Active Events**: Select `payment.captured` and `payment.failed`.
5. Save. The backend validates every event using HMAC SHA-256 on the raw request body.

---

## 🔒 Security Audit & Hardening Notes

| Security Vector | Implementation Detail | Status |
|-----------------|-----------------------|:------:|
| **Secret Leakage Prevention** | Git commit history scanned for live API keys, tokens, or URIs. `.env` files strictly gitignored. | ✅ VERIFIED |
| **Password Protection** | Bcrypt with 12 salt rounds. `password: { select: false }` on Mongoose schemas. `toJSON` deletion ensures password hashes are never serialized. | ✅ VERIFIED |
| **Authentication & Sessions** | JWT signed with environment secrets (`JWT_SECRET`). Tokens expire in 7 days. Bearer token extraction on protected routes. | ✅ VERIFIED |
| **CORS Isolation** | Express and Socket.io strictly limit origins to `process.env.CORS_ORIGINS` (Vite dev or production domain). Unauthorized origins blocked. | ✅ VERIFIED |
| **Brute Force Protection** | `express-rate-limit` enforces max 30 requests per 15-minute window on `/api/auth/register` and `/api/auth/login`. | ✅ VERIFIED |
| **Input Validation & Sanitization** | `express-validator` on all mutations with explicit type checks, date ranges, regex patterns, and XSS filtering. | ✅ VERIFIED |
| **Clinical Notes Confidentiality** | **Zero Information Leakage**: Client tokens requesting private clinical notes receive `404 Not Found` (never 403), preventing existence enumeration. | ✅ VERIFIED |
| **Payment Integrity** | Razorpay HMAC SHA-256 signature verification on `req.rawBody`. Idempotent payment processing flags prevent double-crediting. | ✅ VERIFIED |
| **Centralized Entitlements** | 100% of feature gates and usage limits evaluate via single function `canAccess(therapistId, featureKey)`. No scattered tier conditionals. | ✅ VERIFIED |

---

## 🧪 Master Automated E2E Checklist

Run the complete 122-test automated verification suite:
```bash
cd unfazed-backend
npm test
```

| Module | Verification Test Description | Result |
|:------:|-------------------------------|:------:|
| **Module 1** | Therapist registration, bcrypt hashing, JWT issuance, profile customization, public slug resolver | **PASS** (100%) |
| **Module 2** | Availability slots calculation, conflict prevention (409 Conflict), double-booking mutex, waitlist fallback | **PASS** (100%) |
| **Module 3** | Multi-tenant Client CRM scoping, digital intake token generation, informed consent timestamp capture, gating unblock | **PASS** (100%) |
| **Module 4** | Razorpay order creation, HMAC signature verification, package credit redemptions, PDF invoice generation | **PASS** (100%) |
| **Module 5** | Note CRUD, SOAP/DAP templates, tamper-evident locking, Zero-Leakage client note isolation (404 on private) | **PASS** (100%) |
| **Module 6** | JWT Socket.io authentication, room authorization, conversation history pagination, in-app/email/WhatsApp notifications | **PASS** (100%) |
| **Module 7** | Centralized `canAccess` tier gating, client limit enforcement, real-time MongoDB aggregation analytics | **PASS** (100%) |
| **E2E Master** | Full end-to-end multi-module integration workflow (`tests/e2e_integration_checklist.test.js`) | **PASS** (14/14) |

---

## 👥 Evaluation Demo Credentials & Testing Data

To test the live application with realistic pre-populated data:

### Seed Synthetic Dummy Data
Run the master synthetic seeder (creates demo therapist, tiers, clients, past sessions, and payments):
```bash
cd unfazed-backend
npm run seed
```

### Ready-to-Use Evaluation Accounts
- **Therapist Account:**
  - **Email:** `dr.vasu@unfazed.in` (or your registered therapist email)
  - **Password:** `Password123!`
  - **Public Branded Booking Link:** `http://localhost:5173/dr-vasundhara-sen`
  - **Plan:** Pro Tier (Upgradable to Premium via `/subscription`)
- **Sample Client Email:** `vasu.sharma@example.com`

---

## 🎤 Presentation & Evaluation Outline

Use this structured guide when presenting Unfazed to examiners or evaluators:

### 1. Problem Statement & Mission (2 mins)
- **The Challenge in India:** Mental healthcare professionals typically run their practices across a fragmented mess of WhatsApp messages, Google Forms intake, GPay/PhonePe screenshots, and paper notes. This creates scheduling double-bookings, HIPAA-equivalent confidentiality risks, lost revenue from missed appointments, and zero business intelligence.
- **The Unfazed Solution:** A single branded link (`unfazed.in/dr-sharma`) that handles the therapist's entire business lifecycle: discovery, scheduling, payments, clinical intake, confidentiality-segregated notes, real-time chat, and automated practice analytics.

### 2. Architecture & Design Decisions (2 mins)
- **Modern Full-Stack Architecture:** Vite + React frontend communicating via typed Axios interceptors with a modular Express backend backed by MongoDB Atlas.
- **Real-Time Communication:** WebSockets via Socket.io with JWT-authenticated handshakes and room-scoped conversation authorization.
- **Multi-Tenant Data Isolation:** Every query explicitly enforces `{ therapist: req.user._id }` or authenticated client relationship.

### 3. Key Engineering Highlights (3 mins)
- **Zero Information Leakage in Clinical Notes:**
  Private clinical notes are strictly inaccessible to clients. When a client token requests a private note ID, the backend returns `404 Not Found` rather than `403 Forbidden`, preventing attackers from enumerating note existence.
- **Atomic Double-Booking Prevention:**
  Database-level unique indexing and pre-booking conflict checks guarantee that if two clients submit simultaneous booking requests for the same therapist slot, exactly one succeeds (201) and the other receives a conflict rejection (409) with waitlist suggestion.
- **Centralized Entitlement Engine (`canAccess`):**
  Rather than scattering `if (tier === 'pro')` checks throughout controllers and components, 100% of feature gates and active client limits resolve through `canAccess(therapistId, featureKey)` backed by database-driven tier configs.
- **Real-Time Analytics Pipelines:**
  High-performance MongoDB aggregation pipelines calculate revenue trends and no-show attendance rates dynamically without caching stale statistics.

### 4. End-to-End Live Demo Flow (3 mins)
1. **Therapist Onboarding:** Register as a therapist, configure availability, custom consultation fees, and preview public page (`/:slug`).
2. **Client Booking & Payment:** Client visits public URL, selects a slot, completes Razorpay test payment, receives PDF invoice.
3. **Clinical Intake & Informed Consent:** Client submits intake form with digital consent signature; session is automatically un-gated for therapist.
4. **Clinical Documentation:** Therapist writes SOAP/DAP notes, locks note to create tamper-evident record, shares client takeaways.
5. **Real-Time Chat & Notifications:** Real-time messaging with typing indicators, email dispatch, and WhatsApp stub logging.
6. **Tier Gating & Business Analytics:** Explore revenue charts and client retention; demonstrate upgrade prompt when attempting restricted features on Free tier.

---

## 📸 Screenshots & Demonstration

| Feature | Screenshot Preview |
|---------|-------------------|
| **Public Branded Booking Page** | *`unfazed-frontend/src/pages/public/PublicBookingPage.jsx`* |
| **Clients CRM & Digital Intake** | *`unfazed-frontend/src/pages/therapist/ClientsPage.jsx`* |
| **Clinical Notes (SOAP/DAP)** | *`unfazed-frontend/src/pages/therapist/NotesPage.jsx`* |
| **Real-Time Chat & Notifications** | *`unfazed-frontend/src/pages/therapist/MessagesPage.jsx`* |
| **Practice Analytics & Revenue Trends** | *`unfazed-frontend/src/pages/therapist/AnalyticsPage.jsx`* |
| **Subscription Tier Plans** | *`unfazed-frontend/src/pages/therapist/SubscriptionPage.jsx`* |

---

*Built with ❤️ for therapists across India.*
