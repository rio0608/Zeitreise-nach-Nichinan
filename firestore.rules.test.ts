export interface SecurityTestCase {
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED' | 'ALLOWED';
  actor: 'anonymous' | 'userA' | 'userB' | 'spoofedAdmin' | 'verifiedAdmin';
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    name: '1. Unauthenticated read of reservation',
    collection: 'reservations/NCN-20261221-abc123',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    actor: 'anonymous',
  },
  {
    name: '2. Non-owner reading another user reservation (PII leak)',
    collection: 'reservations/NCN-20261221-abc123',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    actor: 'userB',
  },
  {
    name: '3. Non-admin unscoped list on reservations',
    collection: 'reservations',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    actor: 'userB',
  },
  {
    name: '4. Unverified admin email spoofing attack',
    collection: 'reservations',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    actor: 'spoofedAdmin',
  },
  {
    name: '5. Create reservation with spoofed ownerUid',
    collection: 'reservations/NCN-20261221-spoof1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    actor: 'userB',
    payload: { ownerUid: 'userA', status: 'valid', spotId: 'spot-sunmesse', adultCount: 15, childCount: 0 },
  },
  {
    name: '6. Shadow field injection on reservation create',
    collection: 'reservations/NCN-20261221-ghost1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    actor: 'userA',
    payload: { ownerUid: 'userA', isVerified: true, status: 'valid' },
  },
  {
    name: '7. SunMesse Nichinan group minimum bypass (<15)',
    collection: 'reservations/NCN-20261221-small1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    actor: 'userA',
    payload: { ownerUid: 'userA', spotId: 'spot-sunmesse', adultCount: 2, childCount: 0, status: 'valid' },
  },
  {
    name: '8. Forged client createdAt timestamp',
    collection: 'reservations/NCN-20261221-time1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    actor: 'userA',
    payload: { ownerUid: 'userA', createdAt: '2020-01-01T00:00:00Z' },
  },
  {
    name: '9. Owner modifying totalAmount or marking ticket used',
    collection: 'reservations/NCN-20261221-abc123',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    actor: 'userA',
    payload: { status: 'used', totalAmount: 0 },
  },
  {
    name: '10. Self-promotion into admins collection',
    collection: 'admins/userB',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    actor: 'userB',
    payload: { uid: 'userB', email: 'attacker@gmail.com', name: 'Attacker', addedBy: 'userB' },
  },
  {
    name: '11. Privilege escalation field in user profile update',
    collection: 'users/userB',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    actor: 'userB',
    payload: { role: 'admin' },
  },
  {
    name: '12. Invalid/poisoned document ID format',
    collection: 'reservations/' + 'x'.repeat(150),
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    actor: 'userA',
    payload: { ownerUid: 'userA', status: 'valid' },
  },
];
