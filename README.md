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
| **2 – Scheduling** | `module-2-scheduling` | Availability, booking, calendar view, reschedule/cancel | 🔜 Next |
| **3 – Client CRM** | `module-3-client-crm` | Client directory, intake forms, session history, search | ⬜ |
| **4 – Payments** | `module-4-payments` | Razorpay integration, session fees, invoices, refunds | ⬜ |
| **5 – Clinical Notes** | `module-5-clinical-notes` | TipTap editor, SOAP/DAP templates, secure storage | ⬜ |
| **6 – Communication** | `module-6-communication` | Real-time chat (Socket.io), file sharing, notifications | ⬜ |
| **7 – Analytics** | `module-7-subscriptions-analytics` | Subscription plans, revenue charts (Recharts), export | ⬜ |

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

## 📸 Screenshots

> _Screenshots will be added as each module is completed._

---

*Built with ❤️ for therapists across India.*
