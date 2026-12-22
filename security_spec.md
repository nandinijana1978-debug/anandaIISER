# Security Specification — IATX Edge™ Firestore Rules

## 1. Data Invariants
1. **Default Deny**: All unspecified paths (including `test/connection`) deny reads and writes.
2. **Owner-Only PII Isolation**: `users/{userId}` stores email addresses and is strictly readable/writable only by `request.auth.uid == userId` with a verified email (`request.auth.token.email_verified == true` for writes). No `list` rules are enabled on any collection.
3. **Master Gate Relational Sync**: Subcollection docs (`users/{userId}/preferences/workspace` and `users/{userId}/cgpa/default`) require the parent `users/{userId}` document to exist with `ownerId == request.auth.uid` on every mutation.
4. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` cannot change after creation; `createdAt` must equal `request.time` on create and `updatedAt` must equal `request.time` on every write.
5. **Bounded Payloads**: Arrays are strictly capped (`savedResourceIds <= 200`, `checkedSkillIds <= 200`, `subjects <= 30`, `semesters <= 16`) and strings have explicit max lengths matching `firebase-blueprint.json`.
6. **Path Variable Hardening**: Document IDs must match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), and subcollection singletons are restricted to exact IDs (`workspace` and `default`).

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Cross-user profile read**: User B runs `get` on `/users/userA`.
2. **Collection scraping (`list`)**: Any user runs `list` on `/users`, `/users/userA/preferences`, or `/users/userA/cgpa`.
3. **Spoofed ownerId on create**: User A creates `/users/userA` with `{ ownerId: "userB", ... }`.
4. **Unverified email write**: User A with `email_verified: false` attempts to write `/users/userA`.
5. **Shadow field injection**: User A creates `/users/userA` with extra field `isAdmin: true`.
6. **Orphaned subcollection write**: User A creates `/users/userA/preferences/workspace` before `/users/userA` exists.
7. **Immutable field tampering**: User A updates `/users/userA` changing `ownerId` or `createdAt`.
8. **Client-forged timestamp**: User A creates `/users/userA/cgpa/default` with `updatedAt: new Date('2099-01-01')`.
9. **ID poisoning**: User A writes to `/users/userA/preferences/../../bad_id` or a 1,500-char doc ID.
10. **Array flooding (DoW)**: User A saves 250 items in `savedResourceIds` or 50 rows in `subjects`.
11. **Value poisoning on update**: User A updates `scaleMax` to `"999"` or `displayName` to a 500-char string.
12. **Wrong singleton ID**: User A writes to `/users/userA/cgpa/arbitrary_id` instead of `default`.
