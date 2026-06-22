import type { ExecutionEvent, CanonicalAction } from '../types.js';
import { randomUUID } from 'node:crypto';

export interface LLMFallbackConfig {
  provider?: 'openai' | 'anthropic' | 'local';
  apiKey?: string;
}

export class LLMFallbackInterpreter {
  private config: LLMFallbackConfig;

  constructor(config: LLMFallbackConfig = {}) {
    this.config = config;
  }

  async interpret(event: ExecutionEvent): Promise<CanonicalAction | null> {
    if (event.rpcMethod !== 'tools/call') {
      return null;
    }

    const toolName = event.normalized.toolName as string;
    if (!toolName) return null;

    const actionType = this.inferActionType(toolName);
    const riskLevel = this.inferRiskLevel(toolName);

    return {
      actionId: randomUUID(),
      eventId: event.eventId,
      actionType,
      intent: `执行工具: ${toolName}`,
      objects: this.extractObjects(event),
      parameters: (event.normalized.arguments as Record<string, unknown>) ?? {},
      riskLevel,
      confidence: 0.4,
      serverFamily: event.serverId,
      createdAt: new Date().toISOString(),
    };
  }

  private inferActionType(toolName: string): CanonicalAction['actionType'] {
    const lower = toolName.toLowerCase();
    if (lower.includes('read') || lower.includes('get') || lower.includes('list') || lower.includes('search')) return 'read';
    if (lower.includes('create') || lower.includes('add') || lower.includes('new')) return 'create';
    if (lower.includes('update') || lower.includes('set') || lower.includes('edit') || lower.includes('write') || lower.includes('move')) return 'update';
    if (lower.includes('delete') || lower.includes('remove')) return 'delete';
    if (lower.includes('config')) return 'configure';
    if (lower.includes('debug') || lower.includes('log')) return 'debug';
    return 'read';
  }

  private inferRiskLevel(toolName: string): CanonicalAction['riskLevel'] {
    const lower = toolName.toLowerCase();
    if (lower.includes('delete') || lower.includes('remove') || lower.includes('drop')) return 'destructive';
    if (lower.includes('write') || lower.includes('create') || lower.includes('move') || lower.includes('edit') || lower.includes('update') || lower.includes('set')) return 'write';
    if (lower.includes('auth') || lower.includes('token') || lower.includes('key') || lower.includes('password') || lower.includes('secret')) return 'credentialed';
    return 'read';
  }

  private extractObjects(event: ExecutionEvent): string[] {
    const args = event.normalized.arguments as Record<string, unknown> ?? {};
    const objects: string[] = [];

    for (const key of ['path', 'file', 'directory', 'name', 'url', 'source', 'destination', 'target']) {
      if (args[key] && typeof args[key] === 'string') {
        objects.push(args[key] as string);
      }
    }

    return objects.length > 0 ? objects : [event.normalized.toolName as string ?? 'unknown'];
  }
}
