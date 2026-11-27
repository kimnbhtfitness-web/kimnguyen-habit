# KN Habit Tracker — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants & Relationship Mapping

1. **Split-Collection PII Isolation:**
   - `/users/{userId}` holds private PII (`email`) and sensitive health metrics (`bodyLogs`, `profile.startWeight`, `profile.targetWeight`, `profile.targetWaist`). Only the document owner (`request.auth.uid == userId`) or a verified Coach (`isCoach()`) may `get` or `list` `/users/{userId}`.
   - `/leaderboard/{userId}` holds ONLY non-PII competitive stats (`displayName`, `photoURL`, `goal`, XP, streaks, rates, medals count, `isVisible`). All verified signed-in users may read/list entries where `resource.data.isVisible == true` (or their own entry, or if `isCoach()`).
2. **Identity Integrity & Immutability:**
   - Every `/users/{userId}` and `/leaderboard/{userId}` document must satisfy `data.uid == request.auth.uid && data.uid == userId` on create and `incoming().uid == existing().uid` on update.
   - `createdAt` is strictly validated against `request.time` on create and is immutable on update.
   - `updatedAt` is strictly validated against `request.time` on create and update.
3. **Verified Authentication & RBAC:**
   - All client writes require `request.auth != null && request.auth.token.email_verified == true`.
   - `isCoach()` checks `request.auth.token.email == 'kim.ttvp1@gmail.com' && request.auth.token.email_verified == true` OR `exists(/databases/$(database)/documents/admins/$(request.auth.uid))`.
   - `/admins/{adminId}` is strictly read-only from the client SDK (cannot self-promote).
4. **No Shadow Fields & Resource Bounds:**
   - Every document write enforces `keys().hasAll(...) && keys().hasOnly(...)` plus explicit `.size()` bounds on every string and array (`habits.size() <= 60`, `bodyLogs.size() <= 365`, `displayName.size() <= 60`, `photoURL.size() <= 500`, numeric ranges).

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return `PERMISSION_DENIED`)

1. **Unauthenticated Leaderboard Read:** `get(/leaderboard/u1)` with `auth == null`.
2. **Cross-User PII Snooping:** Student `u2` attempts `get(/users/u1)` to read `u1`'s email and body weight history.
3. **Blanket Users Collection Scraping:** Student `u2` attempts `list(/users)` without ownership filter.
4. **Identity Spoofing on Create:** Student `u2` attempts `create(/leaderboard/u1)` or sets `uid: "u1"` on `/leaderboard/u2`.
5. **Shadow Field Injection (Privilege Escalation):** Student `u1` adds `isAdmin: true` or `role: "coach"` to `/users/u1` or `/leaderboard/u1`.
6. **Unverified Email Spoofing:** Attacker with `{ email: "kim.ttvp1@gmail.com", email_verified: false }` attempts to `list(/users)` as Coach.
7. **Self-Promotion to Admins:** Student `u1` attempts `create(/admins/u1, { role: "coach" })`.
8. **Client-Forged Timestamp:** Student `u1` creates or updates `/leaderboard/u1` with a past/future `updatedAt` != `request.time`.
9. **Immutable `createdAt` Tampering:** Student `u1` modifies `createdAt` during an update on `/users/u1`.
10. **ID Poisoning Attack:** Student `u1` attempts write to `/leaderboard/invalid$id!with*spaces` or a 200-char ID.
11. **Value Poisoning / Score Inflation:** Student `u1` sets `weeklyRate: 9999`, `medalsCount: 500`, or `displayName` of 500 characters on `/leaderboard/u1`.
12. **Hidden Leaderboard Scraping:** Student `u2` attempts `get(/leaderboard/u1)` when `u1` set `isVisible: false`.
