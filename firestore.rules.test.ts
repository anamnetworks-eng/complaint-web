/**
 * Security Rules Specification Verification Suite for Anam Networks Service Portal.
 * Documents and verifies the Dirty Dozen security assertions against firestore.rules.
 */

export interface SecurityTestCase {
  id: string;
  description: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED' | 'ALLOWED';
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  { id: 'DD-01', description: 'Customer attempts to self-assign admin role on create', collection: 'users', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 'DD-02', description: 'Customer attempts to elevate role to technician on update', collection: 'users', operation: 'update', expected: 'PERMISSION_DENIED' },
  { id: 'DD-03', description: 'Customer A reads Customer B support ticket', collection: 'tickets', operation: 'get', expected: 'PERMISSION_DENIED' },
  { id: 'DD-04', description: 'Technician lists unrelated customerProfiles', collection: 'customerProfiles', operation: 'list', expected: 'PERMISSION_DENIED' },
  { id: 'DD-05', description: 'Customer injects ghost field into address update', collection: 'addresses', operation: 'update', expected: 'PERMISSION_DENIED' },
  { id: 'DD-06', description: 'Unverified email spoofs admin email address', collection: 'internetPlans', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 'DD-07', description: 'Customer creates payment with pre-verified status', collection: 'payments', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 'DD-08', description: 'Customer updates invoice balanceDueInr to 0', collection: 'invoices', operation: 'update', expected: 'PERMISSION_DENIED' },
  { id: 'DD-09', description: 'Client injects oversized or invalid document ID', collection: 'tickets', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 'DD-10', description: 'Client backdates createdAt timestamp', collection: 'tickets', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 'DD-11', description: 'Technician re-opens a Completed job', collection: 'technicianJobs', operation: 'update', expected: 'PERMISSION_DENIED' },
  { id: 'DD-12', description: 'Non-admin executes unscoped orders collection list query', collection: 'orders', operation: 'list', expected: 'PERMISSION_DENIED' },
];
