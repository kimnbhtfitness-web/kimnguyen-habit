/**
 * KN Habit Tracker — Phase 0 Security Rules Verification Suite
 * Verifies all 12 Dirty Dozen adversarial payloads against firestore.rules.
 * Intended for execution with @firebase/rules-unit-testing against the Firestore Emulator.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  actor: { uid: string; email?: string; email_verified?: boolean } | null;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Leaderboard Read',
    actor: null,
    operation: 'get',
    path: 'leaderboard/student_a',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Cross-User PII & Weight Snooping',
    actor: { uid: 'student_b', email: 'b@example.com', email_verified: true },
    operation: 'get',
    path: 'users/student_a',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Blanket Users Collection List by Non-Coach',
    actor: { uid: 'student_b', email: 'b@example.com', email_verified: true },
    operation: 'list',
    path: 'users',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Identity Spoofing on Leaderboard Create',
    actor: { uid: 'student_b', email: 'b@example.com', email_verified: true },
    operation: 'create',
    path: 'leaderboard/student_a',
    payload: { uid: 'student_a', displayName: 'Spoofed' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow Field Injection (isAdmin: true)',
    actor: { uid: 'student_a', email: 'a@example.com', email_verified: true },
    operation: 'update',
    path: 'users/student_a',
    payload: { isAdmin: true, role: 'coach' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Unverified Coach Email Spoofing',
    actor: { uid: 'attacker', email: 'kim.ttvp1@gmail.com', email_verified: false },
    operation: 'list',
    path: 'users',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Self-Promotion to Admins Collection',
    actor: { uid: 'student_a', email: 'a@example.com', email_verified: true },
    operation: 'create',
    path: 'admins/student_a',
    payload: { role: 'coach' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Client-Forged Timestamp on Update',
    actor: { uid: 'student_a', email: 'a@example.com', email_verified: true },
    operation: 'update',
    path: 'leaderboard/student_a',
    payload: { updatedAt: '2020-01-01T00:00:00.000Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Immutable createdAt Tampering',
    actor: { uid: 'student_a', email: 'a@example.com', email_verified: true },
    operation: 'update',
    path: 'users/student_a',
    payload: { createdAt: '2025-01-01T00:00:00.000Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Path Variable ID Poisoning',
    actor: { uid: 'student_a', email: 'a@example.com', email_verified: true },
    operation: 'create',
    path: 'leaderboard/invalid$id!with*spaces',
    payload: { uid: 'student_a' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Value Poisoning (Out-of-Bounds Medals & Rate)',
    actor: { uid: 'student_a', email: 'a@example.com', email_verified: true },
    operation: 'update',
    path: 'leaderboard/student_a',
    payload: { weeklyRate: 9999, medalsCount: 500, displayName: 'x'.repeat(200) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Hidden Leaderboard Entry Read by Non-Owner',
    actor: { uid: 'student_b', email: 'b@example.com', email_verified: true },
    operation: 'get',
    path: 'leaderboard/student_hidden',
    expected: 'PERMISSION_DENIED',
  },
];
