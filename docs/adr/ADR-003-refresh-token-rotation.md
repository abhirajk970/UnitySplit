# ADR-003: Refresh Token Rotation with Family-Based Replay Detection

**Date:** 2026-07-19  
**Status:** Accepted  
**Deciders:** Engineering Team

---

## Context

The original implementation issued a single 30-day JWT access token. Problems:

1. **No revocation:** Once issued, a stolen token is valid for 30 days
2. **No session management:** Users cannot log out other devices
3. **No replay protection:** A stolen refresh token could be used indefinitely

---

## Decision

**Dual-token scheme:**
- **Access token:** Short-lived JWT (15 min). Sent in `Authorization: Bearer` header.
- **Refresh token:** Long-lived (30 days), opaque, stored server-side as SHA-256 hash. Sent as HttpOnly cookie at `/api/auth/refresh` path only.

**Token rotation:**  
On every `/api/auth/refresh` call, the old refresh token is invalidated and a new one issued.

**Family-based replay detection:**  
All tokens issued from the same login share a `familyId`. If a consumed (already rotated) token is presented again, the entire family is revoked immediately. This detects session hijacking where an attacker steals and uses a leaked refresh token.

**Security properties:**
- Refresh token never appears in `Authorization` header (not logged by proxies)
- Refresh cookie has `HttpOnly`, `SameSite=Strict`, `Secure` (production)
- Cookie path restricted to `/api/auth/refresh` — not sent on every request
- SHA-256 hash stored in DB — DB breach cannot be used to generate new tokens

---

## Implementation

- `models/RefreshToken.js` — token storage with TTL index for auto-expiry
- `services/authService.js` — token generation, rotation, replay detection
- `controllers/authController.js` — thin controller, calls authService
- `routes/auth.js` — new `POST /api/auth/refresh` and `POST /api/auth/logout`

---

## Consequences

**Positive:**
- Stolen access tokens expire in ≤15 minutes
- Session hijacking via refresh token replay is detected
- Users can see and revoke all active sessions
- Password change revokes all sessions

**Negative:**
- Silent refresh must run before access token expiry (frontend responsibility)
- Requires cookie support — does not work in mobile apps without WebView
