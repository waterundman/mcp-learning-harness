import type { ExecutionEvent, SecurityDecision, RiskLevel } from '../types.js';

export interface PermissionPolicy {
  riskLevel: RiskLevel;
  autoApprove: boolean;
  requiresConfirmation: boolean;
  blocked: boolean;
}

const DEFAULT_POLICIES: PermissionPolicy[] = [
  { riskLevel: 'read', autoApprove: true, requiresConfirmation: false, blocked: false },
  { riskLevel: 'write', autoApprove: false, requiresConfirmation: true, blocked: false },
  { riskLevel: 'destructive', autoApprove: false, requiresConfirmation: true, blocked: false },
  { riskLevel: 'credentialed', autoApprove: false, requiresConfirmation: true, blocked: false },
];

export class PermissionGate {
  private policies: Map<RiskLevel, PermissionPolicy>;
  private approvalCallbacks: Array<(event: ExecutionEvent) => Promise<boolean>> = [];

  constructor(policies: PermissionPolicy[] = DEFAULT_POLICIES) {
    this.policies = new Map(policies.map((p) => [p.riskLevel, p]));
  }

  async evaluate(event: ExecutionEvent): Promise<SecurityDecision> {
    const riskLevel = event.riskLevel ?? 'read';
    const policy = this.policies.get(riskLevel);

    if (!policy) {
      return {
        decision: 'deny',
        reason: `No policy defined for risk level: ${riskLevel}`,
        requiredScopes: [],
        policyRefs: ['default'],
      };
    }

    if (policy.blocked) {
      return {
        decision: 'deny',
        reason: `Operations with risk level '${riskLevel}' are blocked by policy`,
        requiredScopes: [],
        policyRefs: ['default'],
      };
    }

    if (policy.autoApprove) {
      return {
        decision: 'allow',
        reason: `Auto-approved: risk level '${riskLevel}' is within safe bounds`,
        requiredScopes: [],
        policyRefs: ['default'],
      };
    }

    if (policy.requiresConfirmation) {
      for (const callback of this.approvalCallbacks) {
        const approved = await callback(event);
        if (approved) {
          return {
            decision: 'allow',
            reason: 'User approved',
            requiredScopes: [],
            policyRefs: ['default'],
          };
        }
      }

      return {
        decision: 'allow_with_prompt',
        reason: `Risk level '${riskLevel}' requires user confirmation`,
        requiredScopes: [],
        policyRefs: ['default'],
      };
    }

    return {
      decision: 'allow',
      reason: 'Default allow',
      requiredScopes: [],
      policyRefs: ['default'],
    };
  }

  onApprovalRequest(callback: (event: ExecutionEvent) => Promise<boolean>): void {
    this.approvalCallbacks.push(callback);
  }

  setPolicy(riskLevel: RiskLevel, policy: PermissionPolicy): void {
    this.policies.set(riskLevel, policy);
  }
}
