<h1 align="center">
  ✨ 💰 UnitySplit API 💰 ✨
</h1>

<p align="center">
  <b>A High-Performance Expense-Splitting REST API & Real-Time Engine</b><br/>
  Powered by Node.js, Express 5, MongoDB, Redis, and the Minimum Cash Flow Algorithm. 🍃⚡
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-v20%2B-green?style=for-the-badge&logo=node.js" />
  <img src="https://img.shields.io/badge/Express-v5.2-000000?style=for-the-badge&logo=express" />
  <img src="https://img.shields.io/badge/MongoDB-Atlas-47A248?style=for-the-badge&logo=mongodb" />
  <img src="https://img.shields.io/badge/Redis-Upstash-DC382D?style=for-the-badge&logo=redis" />
  <img src="https://img.shields.io/badge/Auth-JWT%20%2B%20OAuth2.0-blue?style=for-the-badge&logo=jsonwebtokens" />
  <img src="https://img.shields.io/badge/Docs-Swagger%20OpenAPI-85EA2D?style=for-the-badge&logo=swagger" />
</p>

---

## 🌟 Overview

**UnitySplit API** is an enterprise-grade backend service designed to simplify group expenses, calculate optimal debt settlements, and process real-time financial updates.

Engineered with a focus on **algorithmic efficiency**, **security**, and **event-driven background workers**, it reduces $N^2$ debt chains down to $\le N-1$ transactions using a greedy Minimum Cash Flow solver.

> 📖 **Interactive API Documentation**: Run locally and visit `http://localhost:5000/api/docs` to explore live Swagger UI endpoints!

---

## 🚀 Key Backend Capabilities

### 🧮 1. Algorithmic Debt Solver (Min Cash Flow)
- Computes optimal settlement plans to minimize net financial transfers within a group.
- Preserves exact integer precision in paise (minor units) to prevent floating-point rounding errors.
- Reduces complex payment webs to minimal direct transfers in $\mathcal{O}(V \log V)$ time complexity.

### 🛡️ 2. Security & Refresh Token Rotation
- **Dual-Token Auth**: Short-lived JWT Access Tokens + Opaque Refresh Tokens persisted in MongoDB.
- **Refresh Family Revocation**: Automatic detection of token reuse / replay attacks that instantly revokes the compromised token family.
- **Social OAuth 2.0**: Built-in Google OAuth 2.0 ID Token verification.
- **Hardened Middleware**: Helmet security headers (`same-origin-allow-popups`), rate-limiting, and express-validator request sanitization.

### ⚡ 3. Real-Time WebSockets & Event Architecture
- **Socket.io Sync**: Real-time broadcast for group messages, live typing indicators, and instant debt settlement notifications.
- **Background Workers**: Redis / BullMQ workers for asynchronous receipt processing (OCR) and PDF report generation.
- **Database Indexing**: Optimized MongoDB schemas with TTL (Time-To-Live) auto-expiry indexes for temporary guest workspaces.

---

## 🗂️ Backend Architecture

```text
backend/
├── controllers/            # Route handler logic & HTTP response formatting
│   ├── authController.js   # User registration, login, refresh, & Google OAuth
│   ├── groupController.js  # Group creation, invite codes, member management
│   ├── transactionController.js # Expenses, split modes & IOUs
│   ├── settlementController.js  # Real-world debt settlement records
│   └── receiptController.js     # Receipt uploads & Mindee OCR integration
├── middleware/
│   ├── authMiddleware.js   # JWT verification & role authorization
│   ├── errorHandler.js     # Centralized AppError handling & log formatting
│   └── validate.js         # Request payload validator runner
├── models/                 # Mongoose schemas & database indexes
│   ├── User.js             # User profiles, preferences, & OAuth fields
│   ├── Group.js            # Groups, invite codes, & currency settings
│   ├── Transaction.js      # Expenses with EQUAL, EXACT, & PERCENTAGE splits
│   ├── Settlement.js       # Verified settlement payment audit log
│   └── RefreshToken.js     # Refresh token families & hash storage
├── routes/                 # Express router definitions
├── services/               # Core business logic layer
│   ├── authService.js      # Session management & OAuth verification
│   ├── ledgerService.js    # Double-entry ledger audit trailing
│   └── demoService.js      # Auto-seeded sandbox demo workspace generator
├── utils/
│   └── solver.js           # Min Cash Flow algorithm engine
├── docs/                   # Swagger OpenAPI 3.0 specs
├── test/                   # Jest test suites & end-to-end smoke tests
└── server.js               # Application bootstrapper & socket initialization
```

---

## 📡 API Reference

### 🔐 Authentication (`/api/auth`)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/register` | ❌ | Register new account |
| `POST` | `/login` | ❌ | Authenticate email & password |
| `POST` | `/google` | ❌ | Authenticate via Google OAuth 2.0 ID Token |
| `POST` | `/refresh` | 🍪 | Silently rotate refresh token cookie |
| `POST` | `/demo-session` | ❌ | Launch auto-seeded guest workspace |
| `GET` | `/me` | ✅ | Get authenticated profile |
| `PUT` | `/me` | ✅ | Update profile preferences & avatar |
| `POST` | `/logout` | ✅ | Revoke all active sessions |

### 👥 Groups & Expenses (`/api/groups`)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/` | ✅ | Create new expense group |
| `GET` | `/` | ✅ | List user groups (paginated) |
| `GET` | `/:id` | ✅ | Fetch group details & expenses |
| `POST` | `/join` | ✅ | Join group via invite code |
| `POST` | `/:id/expenses` | ✅ | Add group expense (`EQUAL`, `EXACT`, `PERCENTAGE`) |
| `GET` | `/:id/settle` | ✅ | Calculate Minimum Cash Flow settlement plan |

### 💳 Personal IOUs & Settlements (`/api/transactions` & `/api/settlements`)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/transactions` | ✅ | Create personal peer-to-peer IOU |
| `GET` | `/transactions` | ✅ | Filter personal IOUs by status |
| `PUT` | `/transactions/:id/approve` | ✅ | Approve pending IOU |
| `POST` | `/settlements` | ✅ | Record verified real-world debt payment |

---

## 🧮 Debt Solver Implementation

The greedy Minimum Cash Flow algorithm (`utils/solver.js`) processes net balances as follows:

$$\text{Net Balance}_i = \sum \text{Paid}_i - \sum \text{Owed}_i$$

1. Calculate net financial balance for every participant.
2. Separate into sets of **Debtors** ($\text{Net} < 0$) and **Creditors** ($\text{Net} > 0$).
3. Settles maximal debts iteratively by matching the largest debtor to the largest creditor, guaranteeing $\le N-1$ transactions.

---

## ⚙️ Environment & Setup

### Prerequisites
- **Node.js**: `v18.0.0` or higher
- **MongoDB**: Local instance or MongoDB Atlas URI

### 1. Clone & Configure
```bash
git clone https://github.com/abhirajk970/UnitySplit.git
cd UnitySplit/backend
```

Create `.env` file in `backend/`:
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/unitysplit
JWT_SECRET=your_strong_jwt_secret
GOOGLE_CLIENT_ID=your_google_client_id.apps.googleusercontent.com
CLIENT_ORIGIN=http://localhost:5173
```

### 2. Install & Start
```bash
npm install

# Development mode with Nodemon
npm run dev

# Run automated test suites
npm test
```

---

## 🧪 Testing & Verification

Includes unit test coverage for algorithmic correctness, OAuth verification, and end-to-end integration:

```bash
# Run Jest test suites
npm test

# Run API health check
curl http://localhost:5000/health
```

---

## 🛠️ Tech Stack & Middleware

- **Runtime**: Node.js & Express 5
- **Database**: MongoDB Atlas + Mongoose 9
- **Caching & Queues**: Upstash Redis & BullMQ
- **Authentication**: JWT, OAuth 2.0, bcryptjs
- **Security**: Helmet, Express Rate Limit, Cookie Parser
- **Real-Time**: Socket.IO
- **Testing**: Jest

---

<p align="center">
  Made with 💚 for clean code, robust backend engineering, and algorithmic efficiency.
</p>
