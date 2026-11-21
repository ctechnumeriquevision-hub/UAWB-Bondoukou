# Security Specification & Payload-First TDD — UAWB Platform

## 1. Data Invariants
1. **Identity Integrity**: Every user-owned document (`actors_public/{uid}`, `actors_private/{uid}`, `stations_public/{stationId}`, `stations_private/{stationId}`, `implantation_projects/{projectId}`) MUST bind `uid` / `ownerUid` to `request.auth.uid` on creation and keep it immutable on update.
2. **No Self-Assigned Privileges**: A user registering via `actors_public/{uid}` MUST ONLY create with `role == 'member'` and `accountStatus == 'pending_verification'`, and CANNOT set `anapciwiStatus == 'membre_verifie'` or `isVerified == true`.
3. **PII Isolation**: `actors_private/{uid}` and `stations_private/{stationId}` (phones, exact GPS, ANAPCIWI member numbers, proof documents) MUST NEVER be readable by unauthenticated visitors or unrelated members.
4. **Master Gate on Subcollections**: `/implantation_projects/{projectId}/history/{eventId}` MUST verify existence of parent `/implantation_projects/{projectId}` via `get()` and enforce creator/admin authority.
5. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps MUST equal `request.time`, and `createdAt` MUST be immutable on update.
6. **Terminal State Locking**: Once an `implantation_projects` document reaches `'archive'`, members cannot mutate it (admin override allowed for corrections).
7. **Secure List Queries**: `allow list` rules NEVER use `get()`/`exists()` and ALWAYS filter `resource.data` against `request.auth.uid`, public flags, or verified bootstrapped admin email.
8. **Strict Key & Size Guards**: Every `create` uses `hasAll()` + `hasOnly()`, every `update` uses `affectedKeys().hasOnly()`, every `is string` has `.size()`, and every ID matches `^[a-zA-Z0-9_\\-]+$`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Ghost Field Injection (Shadow Update)** on `actors_public`: `{ ..., role: 'super_admin', ghostAdmin: true }` -> `PERMISSION_DENIED`.
2. **Privilege Escalation on Create** (`actors_public`): Member registers with `role: 'local_admin'` or `accountStatus: 'verified'` -> `PERMISSION_DENIED`.
3. **Self-Verification Bypass** (`actors_public` update): Member updates own doc to set `anapciwiStatus: 'membre_verifie'` -> `PERMISSION_DENIED`.
4. **Identity Spoofing** (`stations_public` create): User A sets `ownerUid: 'user_B'` -> `PERMISSION_DENIED`.
5. **Email Spoof Admin Attack**: Unverified email token (`email_verified: false`) matching admin email attempts admin write -> `PERMISSION_DENIED`.
6. **PII Read Leak** (`actors_private/{otherUid}`): Member A attempts `get` on Member B's private doc -> `PERMISSION_DENIED`.
7. **Exact GPS Leak** (`stations_private/{otherStationId}`): Visitor or Member A attempts `get` on Member B's exact GPS coordinates -> `PERMISSION_DENIED`.
8. **ID Poisoning**: Document ID of 200+ characters or containing `/` or `$` -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: `createdAt: '2020-01-01T00:00:00Z'` instead of `request.time` -> `PERMISSION_DENIED`.
10. **Immutable Field Mutation**: Updating `ownerUid` or `createdAt` on an existing `stations_public` doc -> `PERMISSION_DENIED`.
11. **Terminal State Bypass**: Member updates an `implantation_projects` doc whose status is `'archive'` or `'valide'` -> `PERMISSION_DENIED`.
12. **Unscoped List Scrape**: Non-admin user calls `list` on `actors_private` or `audit_logs` without owner filter -> `PERMISSION_DENIED`.
