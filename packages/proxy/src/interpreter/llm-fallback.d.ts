import type { ExecutionEvent, CanonicalAction } from '../types.js';
export interface LLMFallbackConfig {
    provider?: 'openai' | 'anthropic' | 'local';
    apiKey?: string;
}
export declare class LLMFallbackInterpreter {
    private config;
    constructor(config?: LLMFallbackConfig);
    interpret(event: ExecutionEvent): Promise<CanonicalAction | null>;
    private inferActionType;
    private inferRiskLevel;
    private extractObjects;
}
//# sourceMappingURL=llm-fallback.d.ts.map