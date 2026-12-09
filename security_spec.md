# Security Specification & Payload-First Verification

## Data Invariants
1. `/users/{userId}` can only be read or created by the matching verified user (`request.auth.uid == userId && request.auth.token.email_verified == true`), and `list` queries on `/users` are strictly denied to isolate PII.
2. Client writes cannot create or mutate credit balances, admin roles, or suspension timestamps in Firestore.
3. `/users/{userId}/history/{itemId}` enforces Master Gate ownership (`exists(/databases/$(database)/documents/users/$(userId))`), strict `ownerId == request.auth.uid`, immutable `id`/`ownerId`/`createdAt`, and server `request.time` timestamps.
4. All document IDs (`userId`, `itemId`, `adminId`) are constrained to `^[a-zA-Z0-9_\-]+$` with `<= 128` length; all strings enforce `.size()` bounds.

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read or write on `/users/u1` -> `PERMISSION_DENIED`
2. Unverified email user (`email_verified: false`) attempting write on `/users/u1` -> `PERMISSION_DENIED`
3. User `u1` attempting `get` on `/users/u2` -> `PERMISSION_DENIED`
4. Any user attempting `list` on `/users` -> `PERMISSION_DENIED`
5. Shadow field injection (`isAdmin: true` or `credits: 9999`) on `/users/u1` create/update -> `PERMISSION_DENIED`
6. Forging `uid: "u2"` inside `/users/u1` -> `PERMISSION_DENIED`
7. Client-forged timestamp (`createdAt` != `request.time`) -> `PERMISSION_DENIED`
8. Mutating `email` or `createdAt` during `/users/u1` update -> `PERMISSION_DENIED`
9. Creating `/users/u1/history/h1` when parent `/users/u1` does not exist -> `PERMISSION_DENIED`
10. Injecting `ownerId: "u2"` inside `/users/u1/history/h1` -> `PERMISSION_DENIED`
11. Oversized `title` (> 160 chars) or invalid document ID (`../bad`) -> `PERMISSION_DENIED`
12. Any client write to `/admins/u1` -> `PERMISSION_DENIED`
