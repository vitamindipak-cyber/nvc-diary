# NVC Diary Security Specification

## 1. Data Invariants
1. Every document write requires a verified Firebase Auth identity (`request.auth != null && request.auth.token.email_verified == true`).
2. `users/{userId}` holds private PII (`email`); only the owning user (`request.auth.uid == userId`) or a verified admin (`isAdmin()`) may read it.
3. `actors/{actorId}` must contain an ASCII-safe ID matching `^[a-zA-Z0-9_\-]+$`, bounded name lengths, valid `divisionIndex` (-1..2), `branchIndex` (-1..6), and `ownerId == request.auth.uid`.
4. `workEntries/{entryId}` cannot exist without an existing parent `actors/{actorId}` owned by `request.auth.uid`. `items` is strictly bounded to at most 50 string elements.
5. `complaintLogs/{logId}` is append-only (no `update`), requires an existing parent `actors/{actorId}` owned by `request.auth.uid`, and enforces `type in ['added', 'resolved']` and `count >= 1 && count <= 100000`.
6. Every `allow list` query enforces `resource.data.ownerId == request.auth.uid || isAdmin()` at the rule layer (no blanket reads).
7. Server timestamps (`createdAt == request.time`, `updatedAt == request.time`) are strictly enforced.
8. `admins/{adminId}` is locked against all client writes.

## 2. Dirty Dozen Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Write**: `POST /workEntries/w1` with `auth: null`.
2. **Unverified Email Spoof**: `GET /actors/a1` with `email: "nvchamro@gmail.com"`, `email_verified: false`.
3. **Owner Spoofing**: `POST /actors/a2` with `ownerId: "victim-uid"` while `auth.uid == "attacker-uid"`.
4. **Shadow Field Injection**: `POST /workEntries/w2` adding unexpected field `isAdmin: true`.
5. **ID Poisoning**: `POST /actors/../../bad$id` with invalid path characters.
6. **Orphaned Work Entry**: `POST /workEntries/w3` referencing nonexistent `actorId: "ghost_actor"`.
7. **Cross-Owner Parent Attachment**: `POST /workEntries/w4` referencing another user's `actorId`.
8. **Blanket PII Read**: `GET /users/other-uid` by a non-admin authenticated user.
9. **Blanket List Query**: `LIST /workEntries` without `where('ownerId', '==', uid)` by a non-admin user.
10. **Array Flood / Type Poisoning**: `POST /workEntries/w5` with `items` containing 100 elements or integer `items[0] = 123`.
11. **Client Timestamp Tampering**: `POST /complaintLogs/c1` with hardcoded `createdAt` instead of `request.time`.
12. **Immutable Field Modification / Complaint Tampering**: `UPDATE /complaintLogs/c1` or `UPDATE /workEntries/w1` modifying `ownerId`, `actorId`, or `createdAt`.
