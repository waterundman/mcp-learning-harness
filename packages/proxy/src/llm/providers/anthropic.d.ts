import type { LLMProvider, LLMProviderConfig, LLMRequest, LLMResponse } from '../router.js';
export declare class AnthropicProvider implements LLMProvider {
    readonly type: "anthropic";
    readonly name = "Anthropic";
    private config;
    private apiKey;
    private baseUrl;
    constructor(config: LLMProviderConfig);
    isAvailable(): boolean;
    generate(request: LLMRequest): Promise<LLMResponse>;
}
export declare function createAnthropicProvider(config: LLMProviderConfig): AnthropicProvider;
//# sourceMappingURL=anthropic.d.ts.map