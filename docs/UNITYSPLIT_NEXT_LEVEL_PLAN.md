# UnitySplit: Next-Level Product and Systems Plan

## Purpose

Transform UnitySplit from a capable MERN expense-splitting portfolio project into a real-time, auditable financial-collaboration platform. The final project should demonstrate strong backend engineering, service design, reliability, and practical product thinking.

The intended balance is:

- **60% flagship differentiation:** the Live Trip Ledger, settlement collaboration, receipt import, and event-driven real-time workflows.
- **40% engineering maturity:** correctness, security, testing, operations, performance, and deployment.

## Current Assessment

### What already works well

The project has a strong starting domain and several worthwhile backend fundamentals:

- JWT authentication and password hashing.
- Groups, invite codes, group expenses, personal IOUs, and recorded settlements.
- Equal, exact, and percentage split modes.
- Pagination, request validation, rate limiting, Helmet headers, and centralized errors.
- A Min Cash Flow settlement algorithm.
- A React/Vite client with the primary group and expense flows.

This proves competent CRUD/API development, but on its own it is closer to an early portfolio application than proof of strong backend, services, and system-design ability.

### Correctness and quality issues to fix first

1. **Settlements do not affect balances.** Real-world payments are stored, but `GET /groups/:id/settle` calculates only from expenses. A paid debt can therefore still appear outstanding.
2. **Currency uses JavaScript floating-point numbers.** This can introduce rounding errors in a financial application. Store all money in integer minor units (for example, paise) or use a decimal implementation.
3. **Authorization is incomplete.** The settlement-plan endpoint must verify group membership. Every participant and the selected payer for an expense must also be a valid member of that group.
4. **Input and data integrity need strengthening.** Verify referenced users exist; constrain pagination; prevent duplicate participants; make split totals exact after rounding.
5. **The notification UI is broken.** The frontend treats the personal-IOU API response as an array although the API returns an object containing `transactions`.
6. **The frontend has lint failures.** React effect/function ordering and dependency issues, unused values, and Fast Refresh context-export warnings need resolution.
7. **Deployment and operational foundations are missing.** There is no containerized local environment, CI pipeline, OpenAPI contract, observability, robust automated test suite, or production configuration pattern.

## Product Vision: Live Trip Ledger

Build **UnitySplit Live Trip Ledger**: a real-time collaborative expense service for trips, shared homes, events, and teams.

It should feel less like a static expense tracker and more like a financial workspace: people add expenses and receipts together, discuss ambiguous charges, propose settlements, send payment confirmations, and always know which version of the plan is current.

### Core differentiator: Settlement Rooms

A group can create a named, versioned settlement snapshot, such as **“Goa Trip — Final Plan v12.”** The snapshot is calculated from one precise ledger version and is immutable after creation.

Members can:

- discuss the plan in a contextual chat;
- propose partial payments;
- request, confirm, or reject a payment;
- attach proof or a payment reference;
- see a snapshot become stale when a new ledger change occurs;
- generate a new settlement plan without losing historical plans.

This is a strong system-design story because it requires auditability, concurrency control, real-time updates, asynchronous processing, and carefully defined consistency.

## Domain Model and Financial Correctness

### Move from mutable expenses to an auditable ledger

Use immutable financial records rather than treating a `Transaction` document as the sole source of truth.

Suggested records:

```text
LedgerEntry
  id, groupId, ledgerVersion, type
  debitUserId, creditUserId, amountMinor
  sourceType, sourceId, occurredAt, createdBy
  reversalOfEntryId (optional)

Expense
  id, groupId, description, payerId, totalMinor
  category, receiptImportId, status, createdBy

Payment
  id, groupId, fromUserId, toUserId, amountMinor
  status: PROPOSED | CONFIRMED | REJECTED
  proofAttachmentId, confirmedAt

SettlementPlan
  id, groupId, ledgerVersion, status
  edges[], createdAt, staleAt
```

An expense produces balanced ledger entries. A confirmed payment produces reversing/offsetting ledger entries. Edits and deletes become an explicit correction/reversal plus a replacement rather than silent history loss.

### Financial invariants

- All amounts are integers in minor units.
- Every ledger operation balances to zero.
- Split shares add up exactly to the expense total; allocate remainder deterministically.
- A confirmed payment changes the resulting balance.
- A settlement plan includes its ledger version and cannot claim to represent later changes.
- All write commands accept an idempotency key.

## Receipt Import: Smart Receipt Processing Without Generative AI

Add **Smart Receipt Import**: users upload a bill, receipt screenshot, or PDF; UnitySplit extracts a proposed total and line items, then asks the user to confirm how to split it.

This is document processing and rule-based extraction, not a generative-AI feature. The system must never silently create a financial expense from OCR output.

### User flow

1. User uploads an image or PDF in a group.
2. The API creates a receipt-import job and immediately returns a pending draft.
3. A Python worker processes the document asynchronously.
4. The client receives status updates and displays a review screen.
5. The user corrects merchant, date, total, tax, and items if needed.
6. The user chooses one total expense or item-level splitting.
7. Only confirmed data becomes ledger entries and expenses.

### Extraction pipeline

```text
Upload → virus/file validation → object storage
       → OpenCV preprocessing → Tesseract OCR
       → rule-based receipt parser → confidence scoring
       → user review → confirmed expense(s) → ledger
```

Use Python with FastAPI for the worker/service layer, OpenCV for preprocessing, and Tesseract for OCR. Tesseract is an OCR engine; do not present this feature as generative AI.

OpenCV preprocessing should include:

- receipt-boundary detection and crop;
- deskewing/perspective correction;
- grayscale conversion, contrast normalization, and thresholding;
- denoising and orientation correction;
- PDF page rendering before OCR where necessary.

### Preventing false “total” detection

Do not select the largest or final number blindly. Score possible totals using several independent signals:

- nearby labels: `TOTAL`, `GRAND TOTAL`, `NET PAYABLE`, `AMOUNT DUE`, `BALANCE DUE`;
- currency markers such as `₹`, `Rs`, `INR`, and `$`;
- receipt position: total is commonly near the bottom/right;
- arithmetic validation: `subtotal + tax + service charge - discount ≈ total`;
- line-item validation: parsed item values approximately equal the proposed subtotal;
- duplicate detection: recognize a repeated printed total versus payment-reference amounts;
- explicit rejection of likely phone numbers, dates, GST/VAT IDs, order IDs, invoice numbers, card numbers, and table numbers.

Return a confidence level and explanation for each extracted field. Low-confidence values should be visually highlighted and require explicit user acknowledgement.

### Item-level splitting

The confirmation screen should offer:

```text
Detected total: ₹1,840.00                         [Edit]
Confidence: High

Pizza                 ₹620     Alice, Bob, You
Pasta                 ₹440     Alice, You
Drinks                ₹360     Bob
Service charge        ₹120     Proportional allocation
GST                   ₹300     Proportional allocation

(•) Add one group expense
( ) Split individual items
```

The user can assign members per item and choose how tax, service charge, and discounts are distributed. The backend should create either one expense or multiple linked expenses, never lose the original receipt context, and enforce exact allocation totals.

### Receipt data model

```text
ReceiptImport
  id, groupId, uploaderId, status
  storageKey, contentHash, rawOcrText
  merchant, receiptDate, currency
  subtotalMinor, taxMinor, discountMinor, totalMinor
  confidence, extractionWarnings, userCorrections
  items[], generatedExpenseIds[], createdAt
```

Store original files in object storage (S3, Cloudinary, or MinIO locally), not directly in the primary database. Retain a content hash for duplicate detection and an audit trail of corrections.

## Architecture Strategy

### Start with a modular monolith

Do not begin with microservices merely to use Kafka. First create clear modules in one deployable backend:

- Identity and sessions
- Groups and membership
- Ledger and expense commands
- Settlement workflow
- Receipt import
- Chat
- Notifications
- Analytics/read models

Use one well-defined database schema and domain-event interfaces. Extract services only when independent scaling, failure isolation, or ownership provides a real benefit.

### Target architecture

```text
React client
  ├─ REST API: commands and query endpoints
  └─ Socket.IO: live group rooms, chat, presence

Node backend (modular monolith)
  ├─ domain modules and command handlers
  ├─ transactional outbox
  └─ Socket.IO gateway

MongoDB or PostgreSQL
  ├─ source-of-truth data and ledger
  ├─ receipt metadata and chat history
  └─ outbox events

Redis
  ├─ cache-aside balance/group summaries
  ├─ presence and Socket.IO adapter
  ├─ distributed rate limiting
  └─ idempotency keys

Kafka or Redpanda
  ├─ ledger/domain events
  ├─ notification events
  ├─ receipt-processing events
  ├─ analytics events
  └─ retry and dead-letter topics

Workers
  ├─ receipt OCR/parser
  ├─ notifications
  ├─ analytics projections
  └─ reminder scheduler
```

### Redis and Kafka responsibilities

**Redis** should provide real operational value: cached group summaries, rate limits shared across instances, idempotency-key storage, user presence, and Socket.IO fan-out for horizontally scaled API instances.

**Kafka/Redpanda** should be introduced after the outbox design exists. Use it for durable asynchronous events, not as a replacement for transactional writes.

The transactional outbox pattern:

1. Persist the financial change and an `OutboxEvent` in the same database transaction.
2. An outbox publisher publishes the event to Kafka/Redpanda.
3. Consumers are idempotent and store processed-event IDs.
4. Failed events retry with exponential backoff and eventually enter a dead-letter topic.
5. Operators can replay events safely after a bug fix.

## Real-Time Chat and Collaboration

Chat must be connected to financial workflow rather than added as a generic feature.

### Features

- group chat;
- expense-level discussion threads;
- settlement-plan discussion threads;
- payment-confirmation messages;
- mentions, unread counts, typing indicators, presence, and read receipts;
- paginated/searchable history;
- role-aware access: only group members can read or emit events in that room.

### Reliability rules

- Socket events are delivery mechanisms, not the source of truth.
- Persist a message or command before broadcasting it.
- Reconnect clients from a cursor/event ID to avoid missed updates.
- Authorize every room join and every write using membership checks.
- Publish authoritative updates from committed domain events.

## Implementation Roadmap

### Phase 0 — Stabilize the existing project

1. Fix the listed authorization and correctness defects.
2. Convert monetary values to minor units and repair split-rounding behavior.
3. Correct the notification API/client mismatch.
4. Resolve all lint failures and make frontend build pass in a normal local/CI environment.
5. Add `.env.example`, production-safe configuration, and a single documented local startup command.
6. Add Docker Compose for frontend, backend, database, Redis, and MinIO; add Redpanda only when Phase 4 starts.

**Done when:** existing flows are correct, lint is clean, the app starts reproducibly, and the test suite covers every identified regression.

### Phase 1 — Ledger and API foundation

1. Introduce the ledger, payment, and versioned settlement-plan models.
2. Migrate the existing expense logic to generate ledger entries.
3. Make confirmed settlements affect balances and settlement plans.
4. Add request idempotency to expense, payment, receipt-confirmation, and message creation.
5. Add compound indexes for common group/time/status queries.
6. Add OpenAPI documentation and generate a typed client for the frontend.

**Done when:** every financial invariant is unit-tested and the public API contract is documented.

### Phase 2 — Production engineering

1. Split controllers into service/repository/domain layers.
2. Add refresh-token rotation, session/device management, logout/revocation, and secure cookie support.
3. Use cursor pagination for messages and high-volume expense history.
4. Add test layers: unit, API integration with an isolated database, authorization regression, WebSocket, and browser end-to-end tests.
5. Add GitHub Actions for lint, tests, coverage, build, dependency scan, and container build.

**Done when:** main flows are CI-protected and deployment artifacts are generated automatically.

### Phase 3 — Receipt Import

1. Implement upload validation, object storage, and `ReceiptImport` drafts.
2. Build the Python OpenCV/Tesseract worker and rule-based parser.
3. Create the review/correction UI with confidence indicators.
4. Implement total-only and item-level split workflows.
5. Add test fixtures for noisy images, handwritten notes, phone numbers, multiple totals, taxes, discounts, and duplicate receipts.

**Done when:** no OCR result creates a financial record without confirmation, and parser accuracy is measurable against a curated receipt set.

### Phase 4 — Live collaboration, Redis, and event processing

1. Add Socket.IO rooms, chat models, group/expense/settlement threads, and unread state.
2. Use Redis for cache, presence, idempotency, rate limiting, and multi-instance socket fan-out.
3. Add the transactional outbox and Redpanda/Kafka publisher.
4. Build idempotent notification, analytics, and receipt-processing consumers with retry/DLQ behavior.
5. Deliver Settlement Rooms and stale-plan/version UX.

**Done when:** multiple clients receive reliable live updates and a temporary worker or broker failure does not lose a financial or notification event.

### Phase 5 — System-design and operations polish

1. Add structured JSON logs and correlation IDs across API, sockets, workers, and consumers.
2. Add OpenTelemetry tracing, Prometheus metrics, dashboards, and alerts.
3. Add load tests for concurrent expense writes, active sockets, broker lag, and cache outage behavior.
4. Write architecture decision records for MongoDB versus PostgreSQL, caching, event delivery, and consistency trade-offs.
5. Add backup, restore, data-retention, and privacy policies for receipt files.

**Done when:** you can explain capacity, failures, observability, and operational response as clearly as you can explain the UI.

## Security and Reliability Checklist

- Enforce authentication and membership checks on every group-scoped route and socket event.
- Validate all object IDs, uploads, size limits, MIME type, and file signatures.
- Scan uploads before processing; use signed URLs and private object storage.
- Rate-limit login, upload, chat, and write endpoints using Redis in multi-instance deployment.
- Store secrets in environment/secret management; fail startup if required secrets are absent.
- Prefer refresh tokens in secure, `HttpOnly`, `SameSite` cookies over long-lived bearer tokens in local storage.
- Ensure every worker and consumer is idempotent.
- Use deterministic retries and dead-letter queues; provide replay tooling.
- Add backup/restore drills for financial data and receipt files.

## Portfolio and Interview Narrative

Use this concise description after implementation:

> UnitySplit Live Trip Ledger is a real-time collaborative expense platform with an immutable financial ledger, versioned settlement plans, contextual chat, rule-based receipt import, Redis-backed presence and caching, and Kafka-driven asynchronous notifications. It uses idempotent writes, optimistic concurrency, a transactional outbox, and observable worker pipelines to keep balances reliable under concurrent activity.

Be prepared to explain:

- why money is stored in minor units;
- why settlement plans are versioned;
- how an outbox prevents lost events;
- why Kafka is used for asynchronous work instead of direct synchronous side effects;
- how consumers avoid duplicate processing;
- what Redis owns and what it must not become the source of truth for;
- how OCR confidence and user confirmation protect financial correctness;
- why a modular monolith is the first architectural step.

## Success Criteria

The upgraded project is ready to showcase when it can demonstrate all of the following:

1. Correct balances under edits, payment confirmation, concurrent requests, retries, and rounding edge cases.
2. A receipt can be uploaded, intelligently parsed, corrected, and split by individual item without AI-generated financial decisions.
3. Group members see live chat, balance, receipt, and settlement updates across multiple browser sessions.
4. Notifications and receipt processing survive temporary failures without data loss or duplicate effects.
5. The repository has reproducible local setup, clean CI, tests, OpenAPI docs, observability, Docker deployment, and a clear architecture document.
