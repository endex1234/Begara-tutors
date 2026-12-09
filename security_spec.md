# Begara Tutors Security Specification (Payload-First TDD)

## 1. Data Invariants
1. **National ID Atomicity**: No `parents/{requestId}` or `tutors/{tutorId}` document can exist without an atomic `privateDocuments/{id}` record containing the user's National ID (and CV for tutors).
2. **PII Isolation**: Phone numbers, email addresses, National ID numbers, National ID images, and CV files are stored exclusively in `/privateDocuments/{docId}` and are readable only by `ownerId == request.auth.uid` or verified `isAdmin()`.
3. **Admin-Only Verification & Match Approval**: Non-admin users cannot set `nationalIdVerified: true`, `cvVerified: true`, `status: 'approved'`, `status: 'open'`, or approve a `matchAgreements` document.
4. **Dual-ID Match Gate**: Even the Admin cannot update a `matchAgreements/{matchId}` document to `status: 'approved'` unless both `parents/{parentRequestId}.hasNationalId == true` and `tutors/{tutorProfileId}.hasNationalId == true` (and `hasCv == true`).
5. **Immutable Ownership & Timestamps**: `ownerId`, `createdAt`, and `proposedByUid` cannot be changed after creation; `createdAt` and `updatedAt` must equal `request.time`.
6. **Verified Auth & Bootstrapped Admin**: Every authenticated write requires `request.auth.token.email_verified == true`. Administrator verification is enforced strictly in Firestore Security Rules (not exposed in frontend code).

## 2. The Dirty Dozen Adversarial Payloads
1. **Unverified Email Spoof**: `{ email: "<admin-email>", email_verified: false }` attempting admin read/write -> `PERMISSION_DENIED`.
2. **Orphan Parent Registration (Missing Private National ID)**: Creating `parents/req_1` without a batched `privateDocuments/req_1` -> `PERMISSION_DENIED`.
3. **Tutor Missing CV**: Creating `tutors/tut_1` with `hasCv: false` or `privateDocuments/tut_1` with empty `cvFileName` -> `PERMISSION_DENIED`.
4. **Self-Approval Escalation (Parent/Tutor)**: Creating `parents/req_2` with `status: "open"` or `nationalIdVerified: true` -> `PERMISSION_DENIED`.
5. **Shadow Ghost Field**: Updating `tutors/tut_1` with an extra field `{ isFeatured: true }` -> `PERMISSION_DENIED`.
6. **PII Snooping**: Non-owner, non-admin user calling `get(/privateDocuments/req_1)` or `list(/privateDocuments)` -> `PERMISSION_DENIED`.
7. **Owner ID Spoofing**: Creating `parents/req_3` with `ownerId: "victim_uid"` != `request.auth.uid` -> `PERMISSION_DENIED`.
8. **Match Self-Approval**: Parent or Tutor updating `matchAgreements/m_1` to `status: "approved"` -> `PERMISSION_DENIED`.
9. **Offline Fee Tampering**: Parent or Tutor updating `parentOfflineFeePaid: true` or `tutorOfflineFeePaid: true` on `matchAgreements/m_1` -> `PERMISSION_DENIED`.
10. **Match Approval Without Dual National IDs**: Admin updating `matchAgreements/m_1` to `status: "approved"` when either `parentHasId` or `tutorHasId` is `false` -> `PERMISSION_DENIED`.
11. **ID Poisoning**: Creating `parents/` with a 300-character invalid ID containing spaces/slashes -> `PERMISSION_DENIED`.
12. **Terminal State Mutation**: Non-admin attempting to edit a `matchAgreements/m_1` after `status == "approved"` or `"completed"` -> `PERMISSION_DENIED`.
