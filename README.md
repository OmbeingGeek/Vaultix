# VaultIX

**Live App:** [https://vaultix-rosy.vercel.app](https://vaultix-rosy.vercel.app)

VaultIX is a zero-knowledge, full-stack password manager built with React, Vite, Tailwind CSS, Express, and MongoDB. All vault secrets are encrypted and decrypted strictly on the client using the Web Crypto API (`PBKDF2` + `AES-256-GCM`) with an in-memory-only master passphrase, so the backend and database only ever store ciphertext and per-entry random IVs.

---

## Key Features

- **Zero-Knowledge Client-Side Encryption (`AES-256-GCM`)**:
  - Passwords are encrypted in the browser via `window.crypto.subtle` before leaving the client.
  - Encryption keys are derived in memory via `PBKDF2` (`SHA-256`, `250,000` iterations) using a per-user `kdfSalt` and never written to `localStorage` or `sessionStorage`.
  - Every encryption operation generates a fresh 12-byte random IV (`crypto.getRandomValues`).
  - First-time master passphrase confirmation and an encrypted `VAULTIX_CANARY_V1` verifier (`vaultCanary`) catch wrong passphrases before unlocking.
- **Unbiased Cryptographic Password Generator**:
  - Uses `window.crypto.getRandomValues()` with rejection sampling to eliminate modulo bias, guarantees all 4 character classes (lowercase, uppercase, digits, symbols), and applies an unbiased Fisher–Yates shuffle.
- **Context-Aware Password Strength Scoring**:
  - Evaluates `Weak` / `Fair` / `Strong` using length tiers, character-class diversity, repeated characters, sequential runs, keyboard-row patterns, and leetspeak-normalized similarity against the entry's `site` and `username`.
- **Privacy-Safe Live Search**:
  - Filters entries instantaneously by `site` and `username` in memory, with an opt-in **Match passwords** toggle (off by default; queries are never logged or placed in URL parameters).
- **Non-Destructive Edit & Memory Hygiene**:
  - Editing loads an entry into the form without deleting the database record until **Save** is clicked, with a **Cancel Edit** option.
  - Temporary `Uint8Array` buffers and in-memory secret fields are overwritten with zeros/empty strings on Clear, Save, Delete, Lock, `401`, and Logout.
- **Authentication & Per-User Isolation**:
  - Supports email/password registration & login (`bcryptjs`, cost 12) and Google Sign-In (`google-auth-library` server-side ID token verification).
  - Sessions use signed 7-day `HttpOnly` JWT cookies (`authToken`) with persistent session rehydration (`GET /api/auth/me`) and strict `userId` scoping on every vault route.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, Vite 8, Tailwind CSS v4, `@react-oauth/google`, `react-toastify`, `uuid`, `lucide-react`, Web Crypto API |
| **Backend** | Node.js (CommonJS), Express 4, MongoDB Driver 7, `bcryptjs`, `jsonwebtoken`, `google-auth-library`, `cookie-parser`, `cors`, `dotenv` |
| **Deployment** | Vercel (Frontend static + Backend Serverless Function via `backend/vercel.json`) |

---

## Architecture Overview

```text
+-------------------------------------------------------------------+
|                        Browser (React + Vite)                     |
|                                                                   |
|  AuthView ──► /api/auth/{register,login,google}                   |
|  App.jsx  ──► GET /api/auth/me (session rehydration)              |
|  Manager  ──► Unlock Bar ──► PBKDF2(passphrase, kdfSalt)          |
|                 └─► In-memory AES-256-GCM CryptoKey (vaultKey)    |
|                 └─► verifyVaultCanary / PUT /api/auth/vault-canary|
|                 └─► encryptVaultPassword / decryptVaultPassword   |
+----------------------------------+--------------------------------+
                                   | HTTPS + HttpOnly Cookie (authToken)
                                   v
+-------------------------------------------------------------------+
|                   Express API (backend/server.js)                 |
|                                                                   |
|  CORS (whitelist + credentials: true) ──► cookie-parser           |
|  ensureDb() (cached MongoClient connection + idempotent indexes)  |
|  authenticate middleware (jwt.verify → req.userId)                |
|  /api/auth/*       ──► users collection                           |
|  /api/passwords/*  ──► passwords collection (scoped by userId)    |
+----------------------------------+--------------------------------+
                                   |
                                   v
+-------------------------------------------------------------------+
|                         MongoDB (vaultix)                         |
|  users:     { _id, email (unique), name, passwordHash/googleId,   |
|               kdfSalt, vaultCanary, provider, createdAt }         |
|  passwords: { _id, id, site, username, encrypted { ciphertext,    |
|               iv, alg }, userId (indexed), createdAt, updatedAt } |
+-------------------------------------------------------------------+
```

---

## Folder Structure

```text
Vaultix/
├── .env.example                 # Frontend env template
├── .gitignore
├── index.html                   # App shell + Lordicon script
├── package.json                 # Frontend scripts & dependencies
├── vite.config.js               # Vite + React + Tailwind v4 config
├── public/
│   ├── favicon.png
│   └── icons/                   # eye.png, eyecross.png, github.png
├── src/
│   ├── main.jsx                 # Root render + GoogleOAuthProvider
│   ├── App.jsx                  # Auth gate + session rehydration + ToastContainer
│   ├── index.css                # Tailwind v4 + Toastify z-index overrides
│   ├── components/
│   │   ├── AuthView.jsx         # Sign In / Register / Google OAuth UI
│   │   ├── Footer.jsx           # App footer
│   │   ├── Manager.jsx          # Main vault coordinator & encryption lifecycle
│   │   ├── Navbar.jsx           # Brand, user display, Logout & GitHub link
│   │   ├── PasswordGeneratorBar.jsx
│   │   ├── PasswordInput.jsx    # Reusable masked input with eye toggle
│   │   ├── PasswordTable.jsx    # Compact vault table with StrengthBadge
│   │   ├── StrengthBadge.jsx    # Weak / Fair / Strong pill + hints
│   │   └── VaultSearchBar.jsx   # Case-insensitive search + Match passwords toggle
│   └── utils/
│       ├── api.js               # VITE_API_URL resolver
│       ├── notify.js            # Shared react-toastify helper
│       ├── passwordCrypto.js    # Rejection-sampled generator + Fisher–Yates
│       ├── passwordStrength.js  # Context-aware strength scoring
│       └── vaultCrypto.js       # PBKDF2 + AES-GCM + canary + buffer wipe
├── backend/
│   ├── .env.example             # Backend env template
│   ├── package.json             # Backend scripts & dependencies
│   ├── server.js                # Express app + Vercel export + cached MongoDB
│   ├── vercel.json              # Routes /(.*) to /server.js
│   ├── middleware/
│   │   └── authenticate.js      # JWT HttpOnly cookie verification
│   ├── routes/
│   │   ├── auth.js              # Register, Login, Google, Logout, /me, /vault-canary
│   │   └── passwords.js         # Scoped CRUD for /api/passwords
│   └── utils/
│       └── secureWipe.js        # Local file zero-overwrite + fsync + unlink helper
└── docs/                        # Local deep-dive documentation (ignored by git)
```

---

## Environment Variables

Copy the example templates before running locally:

### Frontend (`.env.example` → `.env` or `.env.local`)
| Variable | Description |
|---|---|
| `VITE_API_URL` | Backend base URL (defaults to `https://vaultix-backend-rho.vercel.app` if omitted; set to `http://localhost:3000` for local backend dev) |
| `VITE_GOOGLE_CLIENT_ID` | Google OAuth 2.0 Web Client ID (must match backend `GOOGLE_CLIENT_ID`) |

### Backend (`backend/.env.example` → `backend/.env`)
| Variable | Description |
|---|---|
| `PORT` | Express listen port in local dev (default `3000`) |
| `MONGODB_URI` | MongoDB connection URI (`mongodb://localhost:27017/` or MongoDB Atlas SRV URI) |
| `JWT_SECRET` | Secret for signing JWT session cookies |
| `GOOGLE_CLIENT_ID` | Google OAuth 2.0 Client ID for ID token verification |
| `GOOGLE_CLIENT_SECRET` | Google OAuth 2.0 Client Secret |
| `CLIENT_URL` | Comma-separated allowed CORS frontend origins (no trailing slashes) |
| `NODE_ENV` | `development` (local HTTP cookies) or `production` (`SameSite=None; Secure; trust proxy`) |

---

## Local Installation & Running

1. **Install dependencies** (frontend & backend):
   ```bash
   npm install
   cd backend && npm install
   ```

2. **Configure environment files**:
   - Copy `.env.example` to `.env.local` (set `VITE_API_URL=http://localhost:3000` for local API testing).
   - Copy `backend/.env.example` to `backend/.env` and fill `MONGODB_URI`, `JWT_SECRET`, and `GOOGLE_CLIENT_ID`.

3. **Start the backend** (runs on `http://localhost:3000`):
   ```bash
   cd backend
   npm run dev
   ```

4. **Start the frontend** (runs on `http://localhost:5173`):
   ```bash
   npm run dev
   ```

5. **Build / Lint check**:
   ```bash
   npx eslint src
   npm run build
   ```

---

