import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { stringify } from 'yaml';
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import type { ServerYamlConfig, ToolRuleConfig, TermConfig } from './config-loader.js';

// ── 工具元数据 ──

interface McpTool {
  name: string;
  description?: string;
  inputSchema?: {
    type?: string;
    properties?: Record<string, unknown>;
    required?: string[];
  };
}

interface DiscoverResult {
  config: ServerYamlConfig;
  toolCount: number;
  termCount: number;
  outputPath: string;
}

// ── 规则推断 ──

function inferActionType(toolName: string, description: string): 'create' | 'read' | 'update' | 'delete' | 'configure' | 'debug' | 'list' | 'search' {
  const name = toolName.toLowerCase();
  const desc = description.toLowerCase();

  if (name.includes('create') || name.includes('add') || name.includes('new') || name.includes('insert') || name.includes('generate')) return 'create';
  if (name.includes('delete') || name.includes('remove') || name.includes('drop') || name.includes('destroy')) return 'delete';
  if (name.includes('update') || name.includes('edit') || name.includes('modify') || name.includes('set') || name.includes('patch')) return 'update';
  if (name.includes('list') || name.includes('get_all') || name.includes('fetch_all') || name.includes('query_all')) return 'list';
  if (name.includes('search') || name.includes('find') || name.includes('query') || name.includes('filter')) return 'search';
  if (name.includes('get') || name.includes('read') || name.includes('fetch') || name.includes('load') || name.includes('show') || name.includes('describe')) return 'read';
  if (name.includes('config') || name.includes('setup') || name.includes('init') || name.includes('configure')) return 'configure';
  if (name.includes('debug') || name.includes('log') || name.includes('trace') || name.includes('inspect')) return 'debug';

  if (desc.includes('create') || desc.includes('add')) return 'create';
  if (desc.includes('delete') || desc.includes('remove')) return 'delete';
  if (desc.includes('update') || desc.includes('modify')) return 'update';
  if (desc.includes('list') || desc.includes('get all')) return 'list';
  if (desc.includes('search') || desc.includes('find')) return 'search';
  if (desc.includes('get') || desc.includes('read') || desc.includes('retrieve')) return 'read';

  return 'read';
}

function inferRiskLevel(toolName: string, description: string): 'read' | 'write' | 'destructive' | 'credentialed' {
  const name = toolName.toLowerCase();
  const desc = description.toLowerCase();

  if (name.includes('delete') || name.includes('remove') || name.includes('drop') || name.includes('destroy') || name.includes('execute') || name.includes('run') || name.includes('exec')) return 'destructive';
  if (name.includes('auth') || name.includes('login') || name.includes('token') || name.includes('credential') || name.includes('password') || name.includes('secret')) return 'credentialed';
  if (name.includes('create') || name.includes('add') || name.includes('write') || name.includes('update') || name.includes('edit') || name.includes('modify') || name.includes('set') || name.includes('insert') || name.includes('upload') || name.includes('send') || name.includes('post') || name.includes('put') || name.includes('patch')) return 'write';
  if (desc.includes('delete') || desc.includes('destroy') || desc.includes('execute')) return 'destructive';
  if (desc.includes('create') || desc.includes('write') || desc.includes('modify') || desc.includes('send')) return 'write';

  return 'read';
}

function inferIntent(toolName: string, description: string): string {
  if (description && description.length > 10) {
    const firstSentence = description.split(/[.。!！?？]/)[0].trim();
    if (firstSentence.length <= 80) return firstSentence;
    return firstSentence.slice(0, 77) + '...';
  }
  return toolName.replace(/[_-]/g, ' ');
}

function extractObjectPaths(tool: McpTool): string[] {
  const paths: string[] = [];
  const props = tool.inputSchema?.properties;
  if (!props) return paths;

  const objectFields = ['name', 'path', 'file', 'id', 'key', 'resource', 'target', 'object', 'table', 'collection', 'repo', 'url'];
  for (const field of objectFields) {
    if (field in props) {
      paths.push(`arguments.${field}`);
    }
  }
  return paths;
}

// ── 术语推断 ──

function inferTermsFromTools(tools: McpTool[], serverId: string): Record<string, TermConfig> {
  const terms: Record<string, TermConfig> = {};
  const seen = new Set<string>();

  for (const tool of tools) {
    const name = tool.name.toLowerCase();
    const desc = tool.description ?? '';

    const domainKeywords = extractDomainKeywords(name, desc);
    for (const keyword of domainKeywords) {
      if (!seen.has(keyword) && keyword.length >= 3) {
        seen.add(keyword);
        terms[keyword] = {
          l1: `${serverId} 领域中的 ${keyword} 概念`,
          l2: desc ? `常见于: ${desc.slice(0, 60)}` : undefined,
        };
      }
    }
  }

  return terms;
}

function extractDomainKeywords(name: string, description: string): string[] {
  const keywords: string[] = [];
  const parts = name.split(/[_\-\/]/).filter((p) => p.length >= 3);
  keywords.push(...parts);

  const stopWords = new Set(['the', 'and', 'for', 'with', 'from', 'this', 'that', 'get', 'set', 'new', 'all', 'any', 'has', 'not', 'are', 'was', 'were', 'been', 'being', 'have', 'has', 'had', 'does', 'did', 'will', 'would', 'could', 'should', 'may', 'might', 'can', 'shall']);
  const descWords = description.toLowerCase().split(/\W+/).filter((w) => w.length >= 4 && !stopWords.has(w));
  const uniqueDescWords = [...new Set(descWords)].slice(0, 5);
  keywords.push(...uniqueDescWords);

  return [...new Set(keywords)];
}

// ── 自动发现主函数 ──

export async function discoverServer(options: {
  command: string;
  args?: string[];
  env?: Record<string, string>;
  outputDir?: string;
  serverId?: string;
  serverName?: string;
}): Promise<DiscoverResult> {
  const serverId = options.serverId ?? 'auto-discovered';
  const serverName = options.serverName ?? 'Auto Discovered MCP Server';

  console.log(`\n🔍 正在连接 MCP Server...`);
  console.log(`   命令: ${options.command} ${(options.args ?? []).join(' ')}`);

  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined) env[key] = value;
  }
  if (options.env) {
    for (const [key, value] of Object.entries(options.env)) {
      if (value !== undefined) env[key] = value;
    }
  }

  const transport = new StdioClientTransport({
    command: options.command,
    args: options.args ?? [],
    env,
  });

  const client = new Client({ name: 'mcp-learning-discover', version: '1.0.0' });

  try {
    await client.connect(transport);
    console.log(`✅ 已连接`);

    console.log(`\n📋 正在获取工具列表...`);
    const { tools } = await client.listTools();
    console.log(`✅ 发现 ${tools.length} 个工具`);

    const toolConfigs: Record<string, ToolRuleConfig> = {};
    for (const tool of tools) {
      const mcpTool = tool as unknown as McpTool;
      const desc = mcpTool.description ?? '';
      toolConfigs[mcpTool.name] = {
        actionType: inferActionType(mcpTool.name, desc),
        intent: inferIntent(mcpTool.name, desc),
        risk: inferRiskLevel(mcpTool.name, desc),
        extractObjects: extractObjectPaths(mcpTool),
        confidence: 0.80,
      };
    }

    console.log(`\n📚 正在推断术语...`);
    const terms = inferTermsFromTools(tools as unknown as McpTool[], serverId);
    console.log(`✅ 推断 ${Object.keys(terms).length} 个术语`);

    const config: ServerYamlConfig = {
      server: {
        id: serverId,
        name: serverName,
        command: options.command,
        args: options.args,
        env: options.env,
        transport: 'stdio',
      },
      tools: toolConfigs,
      terms,
      security: {
        riskPolicies: [
          { level: 'read', autoApprove: true, requiresConfirmation: false, blocked: false },
          { level: 'write', autoApprove: false, requiresConfirmation: true, blocked: false },
          { level: 'destructive', autoApprove: false, requiresConfirmation: true, blocked: false },
          { level: 'credentialed', autoApprove: false, requiresConfirmation: false, blocked: true },
        ],
      },
    };

    const outputDir = options.outputDir ?? join(process.cwd(), 'configs');
    if (!existsSync(outputDir)) mkdirSync(outputDir, { recursive: true });
    const outputPath = join(outputDir, `${serverId}.yaml`);
    writeFileSync(outputPath, stringify(config, { lineWidth: 120 }), 'utf-8');
    console.log(`\n💾 配置已保存: ${outputPath}`);

    await client.close();

    return {
      config,
      toolCount: tools.length,
      termCount: Object.keys(terms).length,
      outputPath,
    };
  } catch (err) {
    await client.close().catch(() => {});
    throw err;
  }
}
