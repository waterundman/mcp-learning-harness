import type { PermissionPolicy } from './permission-gate.js';

export const STRICT_POLICIES: PermissionPolicy[] = [
  { riskLevel: 'read', autoApprove: true, requiresConfirmation: false, blocked: false },
  { riskLevel: 'write', autoApprove: false, requiresConfirmation: true, blocked: false },
  { riskLevel: 'destructive', autoApprove: false, requiresConfirmation: true, blocked: false },
  { riskLevel: 'credentialed', autoApprove: false, requiresConfirmation: false, blocked: true },
];

export const PERMISSIVE_POLICIES: PermissionPolicy[] = [
  { riskLevel: 'read', autoApprove: true, requiresConfirmation: false, blocked: false },
  { riskLevel: 'write', autoApprove: true, requiresConfirmation: false, blocked: false },
  { riskLevel: 'destructive', autoApprove: false, requiresConfirmation: true, blocked: false },
  { riskLevel: 'credentialed', autoApprove: false, requiresConfirmation: true, blocked: false },
];

export const LEARNING_POLICIES: PermissionPolicy[] = [
  { riskLevel: 'read', autoApprove: true, requiresConfirmation: false, blocked: false },
  { riskLevel: 'write', autoApprove: false, requiresConfirmation: true, blocked: false },
  { riskLevel: 'destructive', autoApprove: false, requiresConfirmation: true, blocked: false },
  { riskLevel: 'credentialed', autoApprove: false, requiresConfirmation: true, blocked: false },
];
