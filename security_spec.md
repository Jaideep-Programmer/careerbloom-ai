# CareerBloom AI — Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Strict Ownership & Email Verification**: Every document under `/users/{userId}`, `/users/{userId}/private/{docId}`, and `/users/{userId}/workspaces/{workspaceId}` belongs solely to `userId` (`request.auth != null && request.auth.uid == userId && request.auth.token.email_verified == true`).
2. **Master Gate Relational Sync**: Subcollections `/private/{docId}` and `/workspaces/{workspaceId}` validate parent ownership via `existsAfter(/databases/$(database)/documents/users/$(userId))` on create and `get(/databases/$(database)/documents/users/$(userId)).data.uid == request.auth.uid` on read/update/delete.
3. **Default Deny & Zero List Scraping**: Catch-all `match /{document=**}` denies all reads and writes. `allow list` is explicitly `false` on `/users`, `/private`, and `/workspaces` to prevent enumeration or query scraping.
4. **No Raw Resumes or Sensitive Uploads**: `CareerWorkspace` strictly allows only approved keys (`hasOnly`) and explicitly excludes `lastResumeAnalysis`, `resumeText`, or binary document payloads.
5. **PII Split Collection Isolation**: Email address and provider IDs live exclusively in `/users/{userId}/private/account`, never on `/users/{userId}`.
6. **Temporal Integrity & Immutable Fields**: `createdAt == request.time` on create and `incoming().createdAt == existing().createdAt` + `incoming().uid == existing().uid` on update; `updatedAt == request.time` on every write.
7. **Resource Bounds & Path Variable Hardening**: Every path variable passes `isValidId()` (`^[a-zA-Z0-9_\\-]+$`, length `<= 128`), and every string and list enforces explicit size ceilings to prevent Denial-of-Wallet storage exhaustion.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Yield PERMISSION_DENIED)
1. **Cross-Tenant Read**: User B (`uid_b`) requests `get /users/uid_a/workspaces/primary`.
2. **Cross-Tenant PII Read**: User B (`uid_b`) requests `get /users/uid_a/private/account`.
3. **Collection Enumeration (`list`)**: Authenticated user runs `list /users` or `list /users/uid_a/workspaces`.
4. **Unverified Email Bypass (Email Spoofing)**: User with `uid == uid_a` and `email_verified == false` attempts `create` or `update` on `/users/uid_a/workspaces/primary`.
5. **UID Spoofing in Payload**: User A sets `{ uid: "uid_b", ... }` when writing `/users/uid_a`.
6. **Ghost Field / Privilege Escalation (Shadow Update)**: User A writes `/users/uid_a` with `{ ..., isAdmin: true, role: "admin" }`.
7. **Forbidden Resume Upload to Firestore**: User A writes `/users/uid_a/workspaces/primary` containing `lastResumeAnalysis` or `resumeText`.
8. **Document ID Poisoning**: User writes `/users/uid_a/workspaces/invalid$id..1234` or a 1,500-char workspace ID.
9. **Client Timestamp Forgery**: User submits `createdAt` or `updatedAt` != `request.time` (e.g., backdated ISO/Timestamp).
10. **Immortal Field Mutation**: User attempts `update` changing `createdAt` or `uid` on `/users/uid_a/workspaces/primary`.
11. **Value Poisoning / Type Mismatch**: User updates `/users/uid_a` with `displayName: 12345` or `theme: "purple"` or a 5,000-character `displayName`.
12. **Orphaned Subcollection Write**: User attempts `create` on `/users/uid_a/workspaces/primary` when parent `/users/uid_a` does not exist (`existsAfter` fails) or `docId` is not `'account'` / `workspaceId` is not `'primary'`.
