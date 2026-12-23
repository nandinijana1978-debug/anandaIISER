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

## 3. Internship Hunt & Organization Logo Inventory Invariants
1. **Public Read Isolation**: Public visitors can only read `internships` where `status == 'published'` AND `expiryDate > request.time`, and `organizationLogos` where `isActive == true`. Drafts, unpublished, and expired internships, as well as inactive logos, are readable only by `isAdmin()`.
2. **Admin-Only Mutations**: Only `isAdmin()` (verified Google email `ajana2006@gmail.com`) can create, update, or delete `/internships/{internshipId}` and `/organizationLogos/{orgId}`.
3. **Publish Completeness Gate**: Publishing (`status == 'published'`) requires non-empty `title`, valid `organizationId` referencing an existing `/organizationLogos/{orgId}` document, `mentorName`, `description`, `https://` `applicationUrl`, and a non-null `expiryDate` timestamp.
4. **Immutable Audit & Listing Dates**: `createdBy`, `listingDate` (internships), and `createdAt` (organizationLogos) must equal `request.time` on creation and cannot be modified on update; `lastUpdated` must equal `request.time` on every write.
5. **External HTTPS URLs Only**: `logoUrl`, `officialWebsite`, and `applicationUrl` only accept `https://` URLs (or `''` where optional) up to 512 chars — never `data:` base64 URIs or `javascript:` URLs.
6. **Bounded Arrays & Strings**: `subjects <= 12` and `aliases <= 15` with strict element type/length checks and strict `hasAll`/`hasOnly` field allowlists.

### Internship Hunt Dirty Dozen Checks (All Must Fail with PERMISSION_DENIED)
1. Non-admin visitor attempts `list` on `/internships` without `status == 'published'` and `expiryDate > request.time`.
2. Non-admin visitor attempts `get` on a `draft`, `unpublished`, or expired internship document.
3. Non-admin visitor attempts `list` on `/organizationLogos` without `isActive == true`.
4. Non-admin authenticated user attempts to create/update/delete `/internships/{id}` or `/organizationLogos/{id}`.
5. Admin with unverified email (`email_verified: false`) attempts any write.
6. Shadow field injection (`featuredHack: true`) on `/internships/{id}` or `/organizationLogos/{id}`.
7. Publishing an internship (`status: 'published'`) with an empty `applicationUrl` or `http://` (non-HTTPS) URL or `data:image/png;base64,...` logo URL.
8. Publishing an internship referencing a non-existent `organizationId`.
9. Tampering with `listingDate` or `createdBy` during an internship update.
10. Client-forged `lastUpdated` timestamp not equal to `request.time`.
11. ID poisoning (`../bad_id` or 300-char ID) on `/internships/{id}` or `/organizationLogos/{id}`.
12. Array flooding (`subjects` with 20 items or `aliases` with 30 items).

