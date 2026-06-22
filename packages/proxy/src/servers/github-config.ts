export interface GitHubServerConfig {
  serverId: string;
  transport: 'stdio' | 'http';
  command?: string;
  url?: string;
  token?: string;
  allowedOperations: string[];
  requireApproval: boolean;
}

export function createGitHubConfig(options?: {
  transport?: 'stdio' | 'http';
  token?: string;
  requireApproval?: boolean;
}): GitHubServerConfig {
  const transport = options?.transport ?? 'stdio';

  return {
    serverId: 'github',
    transport,
    ...(transport === 'stdio'
      ? { command: 'npx', args: ['-y', '@modelcontextprotocol/server-github'] }
      : { url: 'https://api.githubcopilot.com/mcp' }),
    token: options?.token ?? process.env.GITHUB_TOKEN,
    allowedOperations: [
      'search_repositories',
      'create_repository',
      'get_file_contents',
      'create_or_update_file',
      'list_issues',
      'get_issue',
      'create_issue',
      'update_issue',
      'add_issue_comment',
      'list_pull_requests',
      'get_pull_request',
      'create_pull_request',
      'update_pull_request',
      'merge_pull_request',
      'list_commits',
      'get_commit',
      'list_branches',
      'create_branch',
      'list_tags',
      'create_tag',
      'list_workflows',
      'get_workflow_run',
      'trigger_workflow',
      'fork_repository',
      'search_code',
      'search_issues',
      'search_users',
    ],
    requireApproval: options?.requireApproval ?? true,
  };
}

export const GITHUB_TOOLS = [
  'search_repositories',
  'create_repository',
  'get_file_contents',
  'create_or_update_file',
  'push_files',
  'list_issues',
  'get_issue',
  'create_issue',
  'update_issue',
  'add_issue_comment',
  'list_pull_requests',
  'get_pull_request',
  'create_pull_request',
  'update_pull_request',
  'merge_pull_request',
  'list_commits',
  'get_commit',
  'list_branches',
  'create_branch',
  'list_tags',
  'create_tag',
  'list_workflows',
  'get_workflow_run',
  'trigger_workflow',
  'fork_repository',
  'search_code',
  'search_issues',
  'search_users',
] as const;
