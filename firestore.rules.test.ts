// Security Rules Verification Suite (Dirty Dozen Adversarial Payloads)
// Targets rules defined in firestore.rules against security_spec.md invariants.

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: 'create' | 'update' | 'get' | 'list';
  payload?: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Shadow Update with Ghost Field',
    collection: 'actors_public',
    operation: 'update',
    payload: { fullName: 'Test', ghostAdmin: true },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Self-Assigned Privilege Escalation on Create',
    collection: 'actors_public',
    operation: 'create',
    payload: { role: 'super_admin', accountStatus: 'verified' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Self-Verification Bypass on ANAPCIWI Status',
    collection: 'actors_public',
    operation: 'update',
    payload: { anapciwiStatus: 'membre_verifie' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Identity Spoofing on Station Creation',
    collection: 'stations_public',
    operation: 'create',
    payload: { ownerUid: 'victim_uid_999' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Unverified Email Admin Spoof',
    collection: 'news',
    operation: 'create',
    payload: { title: 'Spoofed Announcement' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Cross-User PII Read Leak',
    collection: 'actors_private',
    operation: 'get',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Unauthorized Exact GPS Coordinates Read',
    collection: 'stations_private',
    operation: 'get',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Document ID Poisoning (>128 chars or invalid chars)',
    collection: 'stations_public',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Client Timestamp Forgery',
    collection: 'implantation_projects',
    operation: 'create',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Immutable Owner Mutation',
    collection: 'stations_public',
    operation: 'update',
    payload: { ownerUid: 'attacker_uid' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Terminal State Modification by Non-Admin',
    collection: 'implantation_projects',
    operation: 'update',
    payload: { status: 'valide' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Unscoped Private Collection Scrape',
    collection: 'actors_private',
    operation: 'list',
    expectedOutcome: 'PERMISSION_DENIED',
  },
];
