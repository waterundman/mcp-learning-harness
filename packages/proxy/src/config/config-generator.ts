import type { ExecutionEvent, CanonicalAction, ActionType, RiskLevel } from '../types.js';
import type { ActionRule } from '../interpreter/rules.js';
import type { TermDefinition } from '../term-scanner/dictionary.js';
import type { PermissionPolicy } from '../security/permission-gate.js';
import type { ServerYamlConfig, ToolRuleConfig, TermConfig, RiskPolicyConfig } from './config-loader.js';

// ── 从配置生成 Interpreter Rules ──

export function generateInterpreterRules(config: ServerYamlConfig): ActionRule[] {
  if (!config.tools) return [];

  return Object.entries(config.tools).map(([toolName, rule]) => ({
    name: `${config.server.id}_${toolName}`,
    match: (e: ExecutionEvent) =>
      e.rpcMethod === 'tools/call' && e.normalized.toolName === toolName,
    interpret: (e: ExecutionEvent) => ({
      actionType: rule.actionType,
      intent: rule.intent,
      objects: extractObjectsFromEvent(e, rule.extractObjects ?? []),
      parameters: (e.normalized.arguments as Record<string, unknown>) ?? {},
      riskLevel: rule.risk,
      confidence: rule.confidence ?? 0.90,
      serverFamily: config.server.id,
    }),
  }));
}

function extractObjectsFromEvent(event: ExecutionEvent, paths: string[]): string[] {
  if (paths.length === 0) return [];
  const args = (event.normalized.arguments as Record<string, unknown>) ?? {};
  return paths
    .map((path) => {
      const parts = path.split('.');
      let current: unknown = args;
      for (const part of parts) {
        if (current && typeof current === 'object' && part in current) {
          current = (current as Record<string, unknown>)[part];
        } else {
          return undefined;
        }
      }
      return typeof current === 'string' ? current : undefined;
    })
    .filter(Boolean) as string[];
}

// ── 从配置生成术语词典 ──

export function generateTermDictionary(config: ServerYamlConfig): TermDefinition[] {
  if (!config.terms) return [];

  return Object.entries(config.terms).map(([term, def]) => ({
    term,
    domain: config.server.id,
    l1_concept: def.l1,
    l2_usage: def.l2 ?? '',
    l3_parameters: def.l3 ?? '',
    l4_principle: def.l4 ?? '',
  }));
}

// ── 从配置生成安全策略 ──

export function generateSecurityPolicies(config: ServerYamlConfig): PermissionPolicy[] {
  if (!config.security?.riskPolicies) {
    return [
      { riskLevel: 'read', autoApprove: true, requiresConfirmation: false, blocked: false },
      { riskLevel: 'write', autoApprove: false, requiresConfirmation: true, blocked: false },
      { riskLevel: 'destructive', autoApprove: false, requiresConfirmation: true, blocked: false },
      { riskLevel: 'credentialed', autoApprove: false, requiresConfirmation: false, blocked: true },
    ];
  }

  return config.security.riskPolicies.map((p) => ({
    riskLevel: p.level,
    autoApprove: p.autoApprove,
    requiresConfirmation: p.requiresConfirmation ?? !p.autoApprove,
    blocked: p.blocked ?? false,
  }));
}

// ── 从配置生成风险评估函数 ──

export function createRiskAssessor(config: ServerYamlConfig): (toolName: string, args?: Record<string, unknown>) => RiskLevel {
  const dangerousPatterns = (config.security?.dangerousPatterns ?? []).map((p) => new RegExp(p, 'i'));
  const writePatterns = (config.security?.writePatterns ?? []).map((p) => new RegExp(p, 'i'));

  return (toolName: string, args?: Record<string, unknown>): RiskLevel => {
    const toolConfig = config.tools?.[toolName];
    if (toolConfig) return toolConfig.risk;

    if (args?.code && typeof args.code === 'string') {
      const code = args.code as string;
      if (dangerousPatterns.some((p) => p.test(code))) return 'destructive';
      if (writePatterns.some((p) => p.test(code))) return 'write';
    }

    return 'read';
  };
}

// ── 生成 StdioAdapterConfig ──

export function generateAdapterConfig(config: ServerYamlConfig) {
  return {
    serverId: config.server.id,
    command: config.server.command,
    args: config.server.args ?? [],
    env: {
      PATH: process.env.PATH ?? '',
      HOME: process.env.HOME ?? process.env.USERPROFILE ?? '/tmp',
      ...config.server.env,
    },
  };
}
