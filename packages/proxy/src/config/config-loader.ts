import { parse } from 'yaml';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { ActionType, RiskLevel } from '../types.js';

// ── 配置 Schema ──

export interface ToolRuleConfig {
  actionType: ActionType;
  intent: string;
  risk: RiskLevel;
  extractObjects?: string[];
  confidence?: number;
  matchMethod?: string;
}

export interface TermConfig {
  l1: string;
  l2?: string;
  l3?: string;
  l4?: string;
}

export interface RiskPolicyConfig {
  level: RiskLevel;
  autoApprove: boolean;
  requiresConfirmation?: boolean;
  blocked?: boolean;
}

export interface ServerYamlConfig {
  server: {
    id: string;
    name: string;
    command: string;
    args?: string[];
    env?: Record<string, string>;
    transport?: 'stdio' | 'http';
    url?: string;
    enabled?: boolean;
  };
  tools?: Record<string, ToolRuleConfig>;
  terms?: Record<string, TermConfig>;
  security?: {
    riskPolicies?: RiskPolicyConfig[];
    dangerousPatterns?: string[];
    writePatterns?: string[];
  };
}

// ── 加载器 ──

export function loadServerConfig(yamlPath: string): ServerYamlConfig {
  if (!existsSync(yamlPath)) {
    throw new Error(`Config file not found: ${yamlPath}`);
  }
  const content = readFileSync(yamlPath, 'utf-8');
  const config = parse(content) as ServerYamlConfig;

  if (!config.server?.id) {
    throw new Error(`Config missing server.id: ${yamlPath}`);
  }
  if (!config.server?.command && config.server?.transport !== 'http') {
    throw new Error(`Config missing server.command: ${yamlPath}`);
  }

  return config;
}

export function loadAllConfigs(configDir: string): ServerYamlConfig[] {
  if (!existsSync(configDir)) return [];

  const files = readdirSync(configDir).filter((f) => f.endsWith('.yaml') || f.endsWith('.yml'));
  const configs: ServerYamlConfig[] = [];

  for (const file of files) {
    try {
      const config = loadServerConfig(join(configDir, file));
      if (config.server.enabled !== false) {
        configs.push(config);
      }
    } catch (err) {
      console.warn(`[config-loader] Skipping ${file}: ${err}`);
    }
  }

  return configs;
}

export function resolveConfigDir(): string {
  const envDir = process.env.MCP_CONFIGS_DIR;
  if (envDir) return resolve(envDir);

  const cwd = process.cwd();
  const candidates = [
    join(cwd, 'configs'),
    join(cwd, 'packages', 'proxy', 'configs'),
    join(cwd, '..', '..', 'configs'),
    join(cwd, '..', 'configs'),
  ];

  for (const dir of candidates) {
    if (existsSync(dir)) return dir;
  }

  return join(cwd, 'configs');
}
