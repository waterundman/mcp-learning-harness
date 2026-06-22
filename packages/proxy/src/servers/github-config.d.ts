export interface GitHubServerConfig {
    serverId: string;
    transport: 'stdio' | 'http';
    command?: string;
    url?: string;
    token?: string;
    allowedOperations: string[];
    requireApproval: boolean;
}
export declare function createGitHubConfig(options?: {
    transport?: 'stdio' | 'http';
    token?: string;
    requireApproval?: boolean;
}): GitHubServerConfig;
export declare const GITHUB_TOOLS: readonly ["search_repositories", "create_repository", "get_file_contents", "create_or_update_file", "push_files", "list_issues", "get_issue", "create_issue", "update_issue", "add_issue_comment", "list_pull_requests", "get_pull_request", "create_pull_request", "update_pull_request", "merge_pull_request", "list_commits", "get_commit", "list_branches", "create_branch", "list_tags", "create_tag", "list_workflows", "get_workflow_run", "trigger_workflow", "fork_repository", "search_code", "search_issues", "search_users"];
//# sourceMappingURL=github-config.d.ts.map