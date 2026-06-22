import type { LLMProvider, LLMProviderConfig, LLMRequest, LLMResponse } from '../router.js';
export declare class OpenAIProvider implements LLMProvider {
    readonly type: "openai";
    readonly name = "OpenAI";
    private config;
    private apiKey;
    private baseUrl;
    constructor(config: LLMProviderConfig);
    isAvailable(): boolean;
    generate(request: LLMRequest): Promise<LLMResponse>;
}
export declare function createOpenAIProvider(config: LLMProviderConfig): OpenAIProvider;
//# sourceMappingURL=openai.d.ts.map