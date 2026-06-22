import { assessGitHubRisk } from '../security/github-policies.js';
export const githubRules = [
    {
        name: 'github_search_repos',
        match: (e) => e.rpcMethod === 'tools/call' && e.normalized.toolName === 'search_repositories',
        interpret: (e) => ({
            actionType: 'search',
            intent: '搜索 GitHub 仓库',
            objects: [e.normalized.arguments?.query ?? 'unknown'],
            parameters: e.normalized.arguments ?? {},
            riskLevel: 'read',
            confidence: 0.95,
            serverFamily: 'github',
        }),
    },
    {
        name: 'github_create_repo',
        match: (e) => e.rpcMethod === 'tools/call' && e.normalized.toolName === 'create_repository',
        interpret: (e) => ({
            actionType: 'create',
            intent: '创建 GitHub 仓库',
            objects: [e.normalized.arguments?.name ?? 'unknown'],
            parameters: e.normalized.arguments ?? {},
            riskLevel: 'write',
            confidence: 0.95,
            serverFamily: 'github',
        }),
    },
    {
        name: 'github_get_file',
        match: (e) => e.rpcMethod === 'tools/call' && e.normalized.toolName === 'get_file_contents',
        interpret: (e) => ({
            actionType: 'read',
            intent: '获取文件内容',
            objects: [e.normalized.arguments?.path ?? 'unknown'],
            parameters: e.normalized.arguments ?? {},
            riskLevel: 'read',
            confidence: 0.95,
            serverFamily: 'github',
        }),
    },
    {
        name: 'github_create_issue',
        match: (e) => e.rpcMethod === 'tools/call' && e.normalized.toolName === 'create_issue',
        interpret: (e) => ({
            actionType: 'create',
            intent: '创建 GitHub Issue',
            objects: [e.normalized.arguments?.title ?? 'unknown'],
            parameters: e.normalized.arguments ?? {},
            riskLevel: 'write',
            confidence: 0.95,
            serverFamily: 'github',
        }),
    },
    {
        name: 'github_create_pr',
        match: (e) => e.rpcMethod === 'tools/call' && e.normalized.toolName === 'create_pull_request',
        interpret: (e) => ({
            actionType: 'create',
            intent: '创建 Pull Request',
            objects: [e.normalized.arguments?.title ?? 'unknown'],
            parameters: e.normalized.arguments ?? {},
            riskLevel: 'write',
            confidence: 0.95,
            serverFamily: 'github',
        }),
    },
    {
        name: 'github_merge_pr',
        match: (e) => e.rpcMethod === 'tools/call' && e.normalized.toolName === 'merge_pull_request',
        interpret: (e) => ({
            actionType: 'update',
            intent: '合并 Pull Request',
            objects: ['pull_request'],
            parameters: e.normalized.arguments ?? {},
            riskLevel: 'write',
            confidence: 0.90,
            serverFamily: 'github',
        }),
    },
    {
        name: 'github_list_issues',
        match: (e) => e.rpcMethod === 'tools/call' && e.normalized.toolName === 'list_issues',
        interpret: (e) => ({
            actionType: 'list',
            intent: '列出 Issues',
            objects: [],
            parameters: e.normalized.arguments ?? {},
            riskLevel: 'read',
            confidence: 0.95,
            serverFamily: 'github',
        }),
    },
    {
        name: 'github_trigger_workflow',
        match: (e) => e.rpcMethod === 'tools/call' && e.normalized.toolName === 'trigger_workflow',
        interpret: (e) => ({
            actionType: 'execute',
            intent: '触发 GitHub Actions 工作流',
            objects: [e.normalized.arguments?.workflow_id ?? 'unknown'],
            parameters: e.normalized.arguments ?? {},
            riskLevel: 'write',
            confidence: 0.90,
            serverFamily: 'github',
        }),
    },
    {
        name: 'github_generic',
        match: (e) => e.rpcMethod === 'tools/call' && typeof e.normalized.toolName === 'string' && e.normalized.toolName.startsWith('github_'),
        interpret: (e) => {
            const toolName = e.normalized.toolName;
            const risk = assessGitHubRisk(toolName);
            return {
                actionType: 'configure',
                intent: `GitHub 操作: ${toolName}`,
                objects: [],
                parameters: e.normalized.arguments ?? {},
                riskLevel: risk,
                confidence: 0.70,
                serverFamily: 'github',
            };
        },
    },
];
//# sourceMappingURL=github-rules.js.map