import { matchRule, defaultRules } from './interpreter/rules.js';
import { LLMFallbackInterpreter } from './interpreter/llm-fallback.js';
import { randomUUID } from 'node:crypto';
export class Interpreter {
    rules;
    llmFallback;
    constructor(config = {}) {
        this.rules = config.rules ?? defaultRules;
        this.llmFallback = new LLMFallbackInterpreter(config.llm);
    }
    async interpret(event) {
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
    addRule(rule) {
        this.rules.push(rule);
    }
    getRules() {
        return [...this.rules];
    }
}
//# sourceMappingURL=interpreter.js.map