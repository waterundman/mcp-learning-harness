import { IntentRecognizer, type IntentRecognizerConfig, type Intent } from './intent.js';
export type LLMProviderType = 'openai' | 'anthropic' | 'local';
export interface LLMRequest {
    prompt: string;
    systemPrompt?: string;
    maxTokens?: number;
    temperature?: number;
    context?: Record<string, unknown>;
}
export interface LLMResponse {
    id: string;
    content: string;
    provider: LLMProviderType;
    model: string;
    usage: {
        promptTokens: number;
        completionTokens: number;
        totalTokens: number;
    };
    latencyMs: number;
    timestamp: string;
}
export interface LLMProviderConfig {
    type: LLMProviderType;
    apiKey?: string;
    baseUrl?: string;
    model?: string;
    maxRetries?: number;
    timeoutMs?: number;
}
export interface LLMRouterConfig {
    providers: LLMProviderConfig[];
    defaultProvider?: LLMProviderType;
    fallbackProvider?: LLMProviderType;
    retryAttempts?: number;
    retryDelayMs?: number;
    intentRecognition?: {
        enabled: boolean;
        confidenceThreshold?: number;
        enableContext?: boolean;
        enableLearning?: boolean;
    };
}
export interface LLMProvider {
    readonly type: LLMProviderType;
    readonly name: string;
    isAvailable(): boolean;
    generate(request: LLMRequest): Promise<LLMResponse>;
}
export declare class LLMRouter {
    private providers;
    private config;
    private intentRecognizer;
    constructor(config: LLMRouterConfig);
    private initializeProviders;
    private initializeIntentRecognizer;
    getProvider(type: LLMProviderType): LLMProvider | undefined;
    getAvailableProviders(): LLMProvider[];
    generate(request: LLMRequest, preferredProvider?: LLMProviderType): Promise<LLMResponse>;
    private selectProvider;
    private executeWithRetry;
    private sleep;
    getProviderStatus(): Array<{
        type: LLMProviderType;
        name: string;
        available: boolean;
    }>;
    recognizeIntent(userRequest: string, context?: Record<string, unknown>): Promise<Intent | null>;
    isIntentRecognitionEnabled(): boolean;
    getIntentRecognizer(): IntentRecognizer | null;
    updateIntentRecognitionConfig(config: Partial<IntentRecognizerConfig>): void;
}
export declare function createLLMRouter(config: LLMRouterConfig): LLMRouter;
export declare const defaultLLMRouterConfig: LLMRouterConfig;
//# sourceMappingURL=router.d.ts.map