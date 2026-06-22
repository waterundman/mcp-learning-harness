import type { ExecutionEvent, CanonicalAction } from './types.js';
import { type ActionRule } from './interpreter/rules.js';
import { type LLMFallbackConfig } from './interpreter/llm-fallback.js';
export interface InterpreterConfig {
    rules?: ActionRule[];
    llm?: LLMFallbackConfig;
}
export declare class Interpreter {
    private rules;
    private llmFallback;
    constructor(config?: InterpreterConfig);
    interpret(event: ExecutionEvent): Promise<CanonicalAction>;
    addRule(rule: ActionRule): void;
    getRules(): ActionRule[];
}
//# sourceMappingURL=interpreter.d.ts.map