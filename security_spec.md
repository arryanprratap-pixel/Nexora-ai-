# Security Specification & Payload-First Verification

## Data Invariants
1. `/users/{userId}` can be read by the matching owner (`request.auth.uid == userId`) or a verified admin (`isAdmin()`), while `list` queries on `/users` are strictly restricted to `isAdmin()` so regular users can never enumerate PII.
2. Regular users creating `/users/{userId}` can only initialize starter values (`creditTenths == 150`, `isUnlimited == false`, `banUntil == null`, `totalChatsUsed == 0`, `totalAppsBuilt == 0`) and cannot self-escalate credits, unlimited access, admin roles, or unban themselves on update (`creditTenths` can only stay equal or decrease for owners). Only `isAdmin()` can increase credits, toggle `isUnlimited`, or set `banUntil`/`banReason`.
3. `/paymentRequests/{requestId}` requires Master Gate parent existence (`exists(/databases/$(database)/documents/users/$(request.auth.uid))`), strict `uid == request.auth.uid` & `status == 'pending'` on creation, `resource.data.uid == request.auth.uid || isAdmin()` on list queries, and terminal state locking so only `isAdmin()` can resolve `'pending'` requests to `'approved'` or `'rejected'`.
4. `/users/{userId}/history/{itemId}` enforces Master Gate ownership (`exists(/databases/$(database)/documents/users/$(userId))`), strict `ownerId == request.auth.uid`, immutable `id`/`ownerId`/`createdAt`, and server `request.time` timestamps.
5. All document IDs (`userId`, `itemId`, `adminId`, `requestId`) are constrained to `^[a-zA-Z0-9_\-]+$` with `<= 128` length; all strings enforce `.size()` bounds.

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read or write on `/users/u1` -> `PERMISSION_DENIED`
2. Unverified email user (`email_verified: false`) attempting write on `/users/u1` or `/paymentRequests/p1` -> `PERMISSION_DENIED`
3. User `u1` attempting `get` on `/users/u2` or `/paymentRequests/p2` owned by `u2` -> `PERMISSION_DENIED`
4. Non-admin user attempting `list` on `/users` -> `PERMISSION_DENIED`
5. User `u1` attempting to create `/users/u1` with `creditTenths: 99999` or `isUnlimited: true` -> `PERMISSION_DENIED`
6. User `u1` attempting to update `/users/u1` to increase `creditTenths`, set `isUnlimited: true`, or clear `banUntil` -> `PERMISSION_DENIED`
7. Shadow field injection (`isAdmin: true` or `role: 'admin'`) on `/users/u1` or `/paymentRequests/p1` -> `PERMISSION_DENIED`
8. Spoofed admin email claim with `email_verified: false` attempting `list` on `/users` or `update` on `/paymentRequests/p1` -> `PERMISSION_DENIED`
9. Client-forged timestamp (`createdAt` != `request.time`) or mutating `email`/`createdAt` during update -> `PERMISSION_DENIED`
10. Creating `/paymentRequests/p1` with `status: 'approved'` or `uid: 'u2'` or without existing `/users/u1` -> `PERMISSION_DENIED`
11. Non-admin user attempting to update `/paymentRequests/p1` or admin attempting to re-open an already `'approved'` payment request -> `PERMISSION_DENIED`
12. Any client write to `/admins/u1` or oversized string / invalid document ID (`../bad`) -> `PERMISSION_DENIED`
