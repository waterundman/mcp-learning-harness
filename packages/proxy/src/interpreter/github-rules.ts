import type { ExecutionEvent, CanonicalAction, ActionType, RiskLevel } from '../types.js';
import type { ActionRule } from './rules.js';
import { assessGitHubRisk } from '../security/github-policies.js';

export const githubRules: ActionRule[] = [
  {
    name: 'github_search_repos',
    match: (e) => e.rpcMethod === 'tools/call' && e.normalized.toolName === 'search_repositories',
    interpret: (e) => ({
      actionType: 'search' as ActionType,
      intent: '搜索 GitHub 仓库',
      objects: [(e.normalized.arguments as Record<string, unknown>)?.query as string ?? 'unknown'],
      parameters: e.normalized.arguments as Record<string, unknown> ?? {},
      riskLevel: 'read' as RiskLevel,
      confidence: 0.95,
      serverFamily: 'github',
    }),
  },
  {
    name: 'github_create_repo',
    match: (e) => e.rpcMethod === 'tools/call' && e.normalized.toolName === 'create_repository',
    interpret: (e) => ({
      actionType: 'create' as ActionType,
      intent: '创建 GitHub 仓库',
      objects: [(e.normalized.arguments as Record<string, unknown>)?.name as string ?? 'unknown'],
      parameters: e.normalized.arguments as Record<string, unknown> ?? {},
      riskLevel: 'write' as RiskLevel,
      confidence: 0.95,
      serverFamily: 'github',
    }),
  },
  {
    name: 'github_get_file',
    match: (e) => e.rpcMethod === 'tools/call' && e.normalized.toolName === 'get_file_contents',
    interpret: (e) => ({
      actionType: 'read' as ActionType,
      intent: '获取文件内容',
      objects: [(e.normalized.arguments as Record<string, unknown>)?.path as string ?? 'unknown'],
      parameters: e.normalized.arguments as Record<string, unknown> ?? {},
      riskLevel: 'read' as RiskLevel,
      confidence: 0.95,
      serverFamily: 'github',
    }),
  },
  {
    name: 'github_create_issue',
    match: (e) => e.rpcMethod === 'tools/call' && e.normalized.toolName === 'create_issue',
    interpret: (e) => ({
      actionType: 'create' as ActionType,
      intent: '创建 GitHub Issue',
      objects: [(e.normalized.arguments as Record<string, unknown>)?.title as string ?? 'unknown'],
      parameters: e.normalized.arguments as Record<string, unknown> ?? {},
      riskLevel: 'write' as RiskLevel,
      confidence: 0.95,
      serverFamily: 'github',
    }),
  },
  {
    name: 'github_create_pr',
    match: (e) => e.rpcMethod === 'tools/call' && e.normalized.toolName === 'create_pull_request',
    interpret: (e) => ({
      actionType: 'create' as ActionType,
      intent: '创建 Pull Request',
      objects: [(e.normalized.arguments as Record<string, unknown>)?.title as string ?? 'unknown'],
      parameters: e.normalized.arguments as Record<string, unknown> ?? {},
      riskLevel: 'write' as RiskLevel,
      confidence: 0.95,
      serverFamily: 'github',
    }),
  },
  {
    name: 'github_merge_pr',
    match: (e) => e.rpcMethod === 'tools/call' && e.normalized.toolName === 'merge_pull_request',
    interpret: (e) => ({
      actionType: 'update' as ActionType,
      intent: '合并 Pull Request',
      objects: ['pull_request'],
      parameters: e.normalized.arguments as Record<string, unknown> ?? {},
      riskLevel: 'write' as RiskLevel,
      confidence: 0.90,
      serverFamily: 'github',
    }),
  },
  {
    name: 'github_list_issues',
    match: (e) => e.rpcMethod === 'tools/call' && e.normalized.toolName === 'list_issues',
    interpret: (e) => ({
      actionType: 'list' as ActionType,
      intent: '列出 Issues',
      objects: [],
      parameters: e.normalized.arguments as Record<string, unknown> ?? {},
      riskLevel: 'read' as RiskLevel,
      confidence: 0.95,
      serverFamily: 'github',
    }),
  },
  {
    name: 'github_trigger_workflow',
    match: (e) => e.rpcMethod === 'tools/call' && e.normalized.toolName === 'trigger_workflow',
    interpret: (e) => ({
      actionType: 'execute' as ActionType,
      intent: '触发 GitHub Actions 工作流',
      objects: [(e.normalized.arguments as Record<string, unknown>)?.workflow_id as string ?? 'unknown'],
      parameters: e.normalized.arguments as Record<string, unknown> ?? {},
      riskLevel: 'write' as RiskLevel,
      confidence: 0.90,
      serverFamily: 'github',
    }),
  },
  {
    name: 'github_generic',
    match: (e) => e.rpcMethod === 'tools/call' && typeof e.normalized.toolName === 'string' && e.normalized.toolName.startsWith('github_'),
    interpret: (e) => {
      const toolName = e.normalized.toolName as string;
      const risk = assessGitHubRisk(toolName);
      return {
        actionType: 'configure' as ActionType,
        intent: `GitHub 操作: ${toolName}`,
        objects: [],
        parameters: e.normalized.arguments as Record<string, unknown> ?? {},
        riskLevel: risk,
        confidence: 0.70,
        serverFamily: 'github',
      };
    },
  },
];
