import type { LLMProvider, LLMProviderConfig, LLMRequest, LLMResponse } from '../router.js';
export declare class LocalProvider implements LLMProvider {
    readonly type: "local";
    readonly name = "Local";
    private config;
    private baseUrl;
    private model;
    constructor(config: LLMProviderConfig);
    isAvailable(): boolean;
    generate(request: LLMRequest): Promise<LLMResponse>;
}
export declare function createLocalProvider(config: LLMProviderConfig): LocalProvider;
//# sourceMappingURL=local.d.ts.map