import { describe, it, expect } from 'vitest';
import { assessGitHubRisk } from '../../packages/proxy/src/security/github-policies.js';
import { githubRules } from '../../packages/proxy/src/interpreter/github-rules.js';
import { lookupGitHubTerm, searchGitHubTerms, githubTerms } from '../../packages/proxy/src/term-scanner/github-dictionary.js';
import { GITHUB_TOOLS } from '../../packages/proxy/src/servers/github-config.js';
import type { ExecutionEvent } from '@mcp-learning/shared';
import { randomUUID } from 'node:crypto';

function createMockGitHubEvent(toolName: string, args: Record<string, unknown> = {}): ExecutionEvent {
  return {
    eventId: randomUUID(),
    timestamp: new Date().toISOString(),
    rpcMethod: 'tools/call',
    serverId: 'github',
    requestId: null,
    taskId: null,
    parentEventId: null,
    transport: 'stdio',
    direction: 'request_out',
    sessionId: randomUUID(),
    traceId: randomUUID(),
    normalized: { toolName, arguments: args },
    rawFrame: {},
    riskLevel: null,
  };
}

describe('GitHub Adapter', () => {
  describe('Security Policies', () => {
    it('should detect read operations', () => {
      expect(assessGitHubRisk('search_repositories')).toBe('read');
      expect(assessGitHubRisk('get_file_contents')).toBe('read');
      expect(assessGitHubRisk('list_issues')).toBe('read');
    });

    it('should detect write operations', () => {
      expect(assessGitHubRisk('create_repository')).toBe('write');
      expect(assessGitHubRisk('create_issue')).toBe('write');
      expect(assessGitHubRisk('create_pull_request')).toBe('write');
      expect(assessGitHubRisk('merge_pull_request')).toBe('write');
    });

    it('should detect destructive operations', () => {
      expect(assessGitHubRisk('delete_repository')).toBe('destructive');
      expect(assessGitHubRisk('force_push')).toBe('destructive');
    });
  });

  describe('GitHub Rules', () => {
    it('should match search_repositories', () => {
      const event = createMockGitHubEvent('search_repositories', { query: 'mcp server' });
      const rule = githubRules.find((r) => r.match(event));
      expect(rule).toBeDefined();
      expect(rule!.name).toBe('github_search_repos');
    });

    it('should match create_issue', () => {
      const event = createMockGitHubEvent('create_issue', { title: 'Bug report' });
      const rule = githubRules.find((r) => r.match(event));
      expect(rule).toBeDefined();
      expect(rule!.name).toBe('github_create_issue');
    });

    it('should match create_pull_request', () => {
      const event = createMockGitHubEvent('create_pull_request', { title: 'Feature' });
      const rule = githubRules.find((r) => r.match(event));
      expect(rule).toBeDefined();
      expect(rule!.name).toBe('github_create_pr');
    });

    it('should fall back to generic rule', () => {
      const event = createMockGitHubEvent('github_unknown_tool');
      const rule = githubRules.find((r) => r.match(event));
      expect(rule).toBeDefined();
      expect(rule!.name).toBe('github_generic');
    });

    it('should interpret search as read', () => {
      const event = createMockGitHubEvent('search_repositories', { query: 'test' });
      const rule = githubRules.find((r) => r.match(event))!;
      const action = rule.interpret(event);
      expect(action.actionType).toBe('search');
      expect(action.riskLevel).toBe('read');
      expect(action.serverFamily).toBe('github');
    });
  });

  describe('GitHub Terms', () => {
    it('should have 15+ terms', () => {
      expect(githubTerms.length).toBeGreaterThanOrEqual(15);
    });

    it('should lookup terms correctly', () => {
      const repo = lookupGitHubTerm('repository');
      expect(repo).toBeDefined();
      expect(repo!.l1_concept).toBeTruthy();
      expect(repo!.l4_principle).toBeTruthy();
    });

    it('should search terms', () => {
      const results = searchGitHubTerms('PR');
      expect(results.length).toBeGreaterThan(0);
    });

    it('all terms have L1-L4', () => {
      for (const term of githubTerms) {
        expect(term.l1_concept).toBeTruthy();
        expect(term.l2_usage).toBeTruthy();
        expect(term.l3_parameters).toBeTruthy();
        expect(term.l4_principle).toBeTruthy();
      }
    });
  });

  describe('GitHub Tools List', () => {
    it('should list all GitHub MCP tools', () => {
      expect(GITHUB_TOOLS.length).toBeGreaterThanOrEqual(20);
      expect(GITHUB_TOOLS).toContain('search_repositories');
      expect(GITHUB_TOOLS).toContain('create_issue');
      expect(GITHUB_TOOLS).toContain('create_pull_request');
    });
  });
});
