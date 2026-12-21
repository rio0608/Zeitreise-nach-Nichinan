# Firestore Security Specification (Phase 0)

## 1. Data Invariants
- A `UserProfile` document at `/users/{userId}` can only be read, created, or updated by its authenticated, email-verified owner (`request.auth.uid == userId`) or read by an admin.
- An `AdminMember` document at `/admins/{adminId}` can only be created, listed, or deleted by an existing verified admin (`6051_2024_06508@g.miyazaki-c.ed.jp` with `email_verified == true`, or an existing `/admins/{uid}` member).
- A `StaffRequest` document at `/staffRequests/{requestId}` can only be created by the authenticated, email-verified user for their own UID with `status == 'pending'`, and can only be listed, updated, or deleted by an admin.
- A `Reservation` document at `/reservations/{reservationId}` can only be created by an authenticated, email-verified user with `ownerUid == request.auth.uid`, `status == 'valid'`, server timestamps matching `request.time`, and valid guest counts (`spot-sunmesse` requires `adultCount + childCount >= 15`).
- A `Reservation` contains PII (`phone`, `ownerEmail`); therefore `get` and `list` are strictly restricted to `resource.data.ownerUid == request.auth.uid || isAdmin()`.
- Updates to `Reservation` are action-based: owners can only transition their own `valid` ticket to `cancelled` (`status`, `updatedAt`); admins can update `status`, `usedAt`, `paymentMethod`, and `updatedAt` while preserving immutable fields (`id`, `ticketNumber`, `ownerUid`, `spotId`, `createdAt`).

## 2. The "Dirty Dozen" Payloads (Expected: `PERMISSION_DENIED`)
1. Unauthenticated read of `/reservations/{id}`
2. Authenticated non-owner, non-admin `get` on another user's `/reservations/{id}` (PII leak)
3. Authenticated non-owner, non-admin `list` on `/reservations` without `where('ownerUid', '==', uid)`
4. Unverified email (`email_verified: false`) spoofing admin email `6051_2024_06508@g.miyazaki-c.ed.jp`
5. Reservation `create` with spoofed `ownerUid` belonging to a different user
6. Reservation `create` with shadow/ghost field `{ isAdmin: true }` or `{ isVerified: true }`
7. Reservation `create` for `spot-sunmesse` with fewer than 15 total guests (`adultCount: 2, childCount: 0`)
8. Reservation `create` with forged client `createdAt` timestamp not equal to `request.time`
9. Reservation `update` by owner attempting to set `status: 'used'` or change `totalAmount: 0`
10. Self-promotion `create` to `/admins/{request.auth.uid}` by a regular signed-in user
11. `UserProfile` `update` containing forbidden privilege field `{ role: 'admin' }`
12. `Reservation` `create` with oversized `id` (> 64 chars) or invalid characters (`foo/../bar`)

## 3. Verification
See `firestore.rules.test.ts` for automated expectation specs matching the 12 payloads above.
