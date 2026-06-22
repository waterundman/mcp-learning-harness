import type { ExecutionEvent, CanonicalAction } from '../types.js';

export interface ActionRule {
  name: string;
  match: (event: ExecutionEvent) => boolean;
  interpret: (event: ExecutionEvent) => Omit<CanonicalAction, 'actionId' | 'eventId' | 'createdAt'>;
}

const filesystemRules: ActionRule[] = [
  {
    name: 'read_file',
    match: (e) => e.rpcMethod === 'tools/call' && e.normalized.toolName === 'read_file',
    interpret: (e) => ({
      actionType: 'read',
      intent: '读取文件内容',
      objects: [(e.normalized.arguments as Record<string, unknown>)?.path as string ?? 'unknown'].filter(Boolean),
      parameters: e.normalized.arguments as Record<string, unknown> ?? {},
      riskLevel: 'read',
      confidence: 0.95,
      serverFamily: 'filesystem',
    }),
  },
  {
    name: 'write_file',
    match: (e) => e.rpcMethod === 'tools/call' && e.normalized.toolName === 'write_file',
    interpret: (e) => ({
      actionType: 'update',
      intent: '写入文件内容',
      objects: [(e.normalized.arguments as Record<string, unknown>)?.path as string ?? 'unknown'].filter(Boolean),
      parameters: e.normalized.arguments as Record<string, unknown> ?? {},
      riskLevel: 'write',
      confidence: 0.95,
      serverFamily: 'filesystem',
    }),
  },
  {
    name: 'create_directory',
    match: (e) => e.rpcMethod === 'tools/call' && e.normalized.toolName === 'create_directory',
    interpret: (e) => ({
      actionType: 'create',
      intent: '创建目录',
      objects: [(e.normalized.arguments as Record<string, unknown>)?.path as string ?? 'unknown'].filter(Boolean),
      parameters: e.normalized.arguments as Record<string, unknown> ?? {},
      riskLevel: 'write',
      confidence: 0.95,
      serverFamily: 'filesystem',
    }),
  },
  {
    name: 'list_directory',
    match: (e) => e.rpcMethod === 'tools/call' && e.normalized.toolName === 'list_directory',
    interpret: (e) => ({
      actionType: 'list',
      intent: '列出目录内容',
      objects: [(e.normalized.arguments as Record<string, unknown>)?.path as string ?? 'unknown'].filter(Boolean),
      parameters: e.normalized.arguments as Record<string, unknown> ?? {},
      riskLevel: 'read',
      confidence: 0.95,
      serverFamily: 'filesystem',
    }),
  },
  {
    name: 'directory_tree',
    match: (e) => e.rpcMethod === 'tools/call' && e.normalized.toolName === 'directory_tree',
    interpret: (e) => ({
      actionType: 'list',
      intent: '获取目录树结构',
      objects: [(e.normalized.arguments as Record<string, unknown>)?.path as string ?? 'unknown'].filter(Boolean),
      parameters: e.normalized.arguments as Record<string, unknown> ?? {},
      riskLevel: 'read',
      confidence: 0.90,
      serverFamily: 'filesystem',
    }),
  },
  {
    name: 'move_file',
    match: (e) => e.rpcMethod === 'tools/call' && e.normalized.toolName === 'move_file',
    interpret: (e) => {
      const args = e.normalized.arguments as Record<string, unknown> ?? {};
      return {
        actionType: 'update',
        intent: '移动/重命名文件',
        objects: [args.source as string, args.destination as string].filter(Boolean),
        parameters: args,
        riskLevel: 'write',
        confidence: 0.95,
        serverFamily: 'filesystem',
      };
    },
  },
  {
    name: 'search_files',
    match: (e) => e.rpcMethod === 'tools/call' && e.normalized.toolName === 'search_files',
    interpret: (e) => ({
      actionType: 'search',
      intent: '搜索文件',
      objects: [(e.normalized.arguments as Record<string, unknown>)?.path as string ?? 'unknown'].filter(Boolean),
      parameters: e.normalized.arguments as Record<string, unknown> ?? {},
      riskLevel: 'read',
      confidence: 0.90,
      serverFamily: 'filesystem',
    }),
  },
  {
    name: 'get_file_info',
    match: (e) => e.rpcMethod === 'tools/call' && e.normalized.toolName === 'get_file_info',
    interpret: (e) => ({
      actionType: 'read',
      intent: '获取文件元信息',
      objects: [(e.normalized.arguments as Record<string, unknown>)?.path as string ?? 'unknown'].filter(Boolean),
      parameters: e.normalized.arguments as Record<string, unknown> ?? {},
      riskLevel: 'read',
      confidence: 0.95,
      serverFamily: 'filesystem',
    }),
  },
  {
    name: 'tools_list',
    match: (e) => e.rpcMethod === 'tools/list',
    interpret: (e) => ({
      actionType: 'list',
      intent: '获取服务器可用工具列表',
      objects: [e.serverId],
      parameters: {},
      riskLevel: 'read',
      confidence: 0.99,
      serverFamily: e.serverId,
    }),
  },
];

export const defaultRules: ActionRule[] = [...filesystemRules];

export function matchRule(event: ExecutionEvent, rules: ActionRule[] = defaultRules): ActionRule | null {
  return rules.find((r) => r.match(event)) ?? null;
}
