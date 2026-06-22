import type { PermissionPolicy } from '../security/permission-gate.js';

export const GITHUB_POLICIES: PermissionPolicy[] = [
  { riskLevel: 'read', autoApprove: true, requiresConfirmation: false, blocked: false },
  { riskLevel: 'write', autoApprove: false, requiresConfirmation: true, blocked: false },
  { riskLevel: 'destructive', autoApprove: false, requiresConfirmation: true, blocked: false },
  { riskLevel: 'credentialed', autoApprove: false, requiresConfirmation: false, blocked: true },
];

export function assessGitHubRisk(toolName: string): 'read' | 'write' | 'destructive' {
  const destructiveOps = ['delete_repository', 'force_push'];
  if (destructiveOps.includes(toolName)) return 'destructive';

  const writeOps = [
    'create_repository', 'create_or_update_file', 'push_files',
    'create_issue', 'update_issue', 'add_issue_comment',
    'create_pull_request', 'update_pull_request', 'merge_pull_request',
    'create_branch', 'create_tag', 'trigger_workflow', 'fork_repository',
  ];
  if (writeOps.includes(toolName)) return 'write';

  return 'read';
}
