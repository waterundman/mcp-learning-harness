import type { LLMRouter } from './router.js';
export type IntentType = 'tool_call' | 'query' | 'configure' | 'learn' | 'help' | 'status' | 'unknown';
export interface IntentConfidence {
    score: number;
    reasoning: string;
    evidence: string[];
}
export interface IntentEntity {
    type: string;
    value: string;
    position: number;
    confidence: number;
}
export interface Intent {
    intentId: string;
    type: IntentType;
    confidence: IntentConfidence;
    entities: IntentEntity[];
    originalText: string;
    processedAt: string;
    contextUsed: boolean;
    conversationTurn: number;
}
export interface ConversationMessage {
    role: 'user' | 'assistant' | 'system';
    content: string;
    timestamp: string;
    intent?: Intent;
}
export interface IntentContext {
    conversationHistory: ConversationMessage[];
    currentSessionId: string;
    userPreferences: Record<string, unknown>;
    systemState: Record<string, unknown>;
    maxHistoryLength: number;
}
export interface IntentRecognizerConfig {
    llmRouter: LLMRouter;
    preferredProvider?: string;
    maxTokens?: number;
    temperature?: number;
    enableContext: boolean;
    enableLearning: boolean;
    confidenceThreshold: number;
}
export declare class IntentRecognizer {
    private config;
    private context;
    constructor(config: IntentRecognizerConfig);
    recognizeIntent(userRequest: string, additionalContext?: Record<string, unknown>): Promise<Intent>;
    private buildContextInfo;
    private buildPrompt;
    private getSystemPrompt;
    private parseLLMResponse;
    private updateConversationHistory;
    updateSystemState(state: Record<string, unknown>): void;
    updateUserPreferences(preferences: Record<string, unknown>): void;
    getConversationHistory(): ConversationMessage[];
    clearConversationHistory(): void;
    getSessionId(): string;
    isIntentValid(intent: Intent): boolean;
    getIntentStatistics(): {
        total: number;
        byType: Record<IntentType, number>;
        averageConfidence: number;
    };
}
export declare function createIntentRecognizer(config: IntentRecognizerConfig): IntentRecognizer;
export declare const defaultIntentRecognizerConfig: IntentRecognizerConfig;
//# sourceMappingURL=intent.d.ts.map