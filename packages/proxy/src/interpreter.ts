import type { ExecutionEvent, CanonicalAction } from './types.js';
import { matchRule, defaultRules, type ActionRule } from './interpreter/rules.js';
import { LLMFallbackInterpreter, type LLMFallbackConfig } from './interpreter/llm-fallback.js';
import { randomUUID } from 'node:crypto';

export interface InterpreterConfig {
  rules?: ActionRule[];
  llm?: LLMFallbackConfig;
}

export class Interpreter {
  private rules: ActionRule[];
  private llmFallback: LLMFallbackInterpreter;

  constructor(config: InterpreterConfig = {}) {
    this.rules = config.rules ?? defaultRules;
    this.llmFallback = new LLMFallbackInterpreter(config.llm);
  }

  async interpret(event: ExecutionEvent): Promise<CanonicalAction> {
    const rule = matchRule(event, this.rules);
    if (rule) {
      const partial = rule.interpret(event);
      return {
        actionId: randomUUID(),
        eventId: event.eventId,
        createdAt: new Date().toISOString(),
        ...partial,
      };
    }

    const llmResult = await this.llmFallback.interpret(event);
    if (llmResult) {
      return llmResult;
    }

    return {
      actionId: randomUUID(),
      eventId: event.eventId,
      actionType: 'read',
      intent: `未知操作: ${event.rpcMethod}`,
      objects: [],
      parameters: event.normalized,
      riskLevel: 'read',
      confidence: 0.1,
      serverFamily: event.serverId,
      createdAt: new Date().toISOString(),
    };
  }

  addRule(rule: ActionRule): void {
    this.rules.push(rule);
  }

  getRules(): ActionRule[] {
    return [...this.rules];
  }
}
