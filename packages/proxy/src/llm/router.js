import { OpenAIProvider } from './providers/openai.js';
import { AnthropicProvider } from './providers/anthropic.js';
import { LocalProvider } from './providers/local.js';
import { IntentRecognizer } from './intent.js';
// ── LLM路由器类 ──
export class LLMRouter {
    providers = new Map();
    config;
    intentRecognizer = null;
    constructor(config) {
        this.config = config;
        this.initializeProviders();
        this.initializeIntentRecognizer();
    }
    initializeProviders() {
        for (const providerConfig of this.config.providers) {
            let provider;
            switch (providerConfig.type) {
                case 'openai':
                    provider = new OpenAIProvider(providerConfig);
                    break;
                case 'anthropic':
                    provider = new AnthropicProvider(providerConfig);
                    break;
                case 'local':
                    provider = new LocalProvider(providerConfig);
                    break;
                default:
                    continue;
            }
            this.providers.set(providerConfig.type, provider);
        }
    }
    initializeIntentRecognizer() {
        if (this.config.intentRecognition?.enabled) {
            const intentConfig = {
                llmRouter: this,
                enableContext: this.config.intentRecognition.enableContext ?? true,
                enableLearning: this.config.intentRecognition.enableLearning ?? true,
                confidenceThreshold: this.config.intentRecognition.confidenceThreshold ?? 0.6,
            };
            this.intentRecognizer = new IntentRecognizer(intentConfig);
        }
    }
    getProvider(type) {
        return this.providers.get(type);
    }
    getAvailableProviders() {
        return Array.from(this.providers.values()).filter(provider => provider.isAvailable());
    }
    async generate(request, preferredProvider) {
        const provider = this.selectProvider(preferredProvider);
        if (!provider) {
            throw new Error('没有可用的LLM提供商');
        }
        return this.executeWithRetry(provider, request);
    }
    selectProvider(preferredProvider) {
        // 1. 首选提供商
        if (preferredProvider) {
            const provider = this.providers.get(preferredProvider);
            if (provider && provider.isAvailable()) {
                return provider;
            }
        }
        // 2. 默认提供商
        if (this.config.defaultProvider) {
            const provider = this.providers.get(this.config.defaultProvider);
            if (provider && provider.isAvailable()) {
                return provider;
            }
        }
        // 3. 任何可用的提供商
        const availableProviders = this.getAvailableProviders();
        if (availableProviders.length > 0) {
            return availableProviders[0];
        }
        // 4. 回退提供商
        if (this.config.fallbackProvider) {
            const provider = this.providers.get(this.config.fallbackProvider);
            if (provider) {
                return provider;
            }
        }
        return null;
    }
    async executeWithRetry(provider, request) {
        const maxRetries = this.config.retryAttempts || 3;
        const retryDelay = this.config.retryDelayMs || 1000;
        let lastError = null;
        for (let attempt = 0; attempt <= maxRetries; attempt++) {
            try {
                return await provider.generate(request);
            }
            catch (error) {
                lastError = error;
                if (attempt < maxRetries) {
                    // 指数退避延迟
                    const delay = retryDelay * Math.pow(2, attempt);
                    await this.sleep(delay);
                }
            }
        }
        throw new Error(`LLM提供商 ${provider.name} 调用失败: ${lastError?.message}`);
    }
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
    getProviderStatus() {
        return Array.from(this.providers.values()).map(provider => ({
            type: provider.type,
            name: provider.name,
            available: provider.isAvailable(),
        }));
    }
    // ── 意图识别方法 ──
    async recognizeIntent(userRequest, context) {
        if (!this.intentRecognizer) {
            return null;
        }
        return this.intentRecognizer.recognizeIntent(userRequest, context);
    }
    // ── 检查意图识别是否启用 ──
    isIntentRecognitionEnabled() {
        return this.intentRecognizer !== null;
    }
    // ── 获取意图识别器 ──
    getIntentRecognizer() {
        return this.intentRecognizer;
    }
    // ── 更新意图识别配置 ──
    updateIntentRecognitionConfig(config) {
        if (this.intentRecognizer) {
            // 创建新的配置，合并现有配置和新配置
            const newConfig = {
                llmRouter: this,
                enableContext: config.enableContext ?? true,
                enableLearning: config.enableLearning ?? true,
                confidenceThreshold: config.confidenceThreshold ?? 0.6,
                ...config,
            };
            this.intentRecognizer = new IntentRecognizer(newConfig);
        }
    }
}
// ── 工厂函数 ──
export function createLLMRouter(config) {
    return new LLMRouter(config);
}
// ── 默认配置 ──
export const defaultLLMRouterConfig = {
    providers: [
        {
            type: 'openai',
            model: 'gpt-4',
            maxRetries: 3,
            timeoutMs: 30000,
        },
        {
            type: 'anthropic',
            model: 'claude-3-opus-20240229',
            maxRetries: 3,
            timeoutMs: 30000,
        },
        {
            type: 'local',
            model: 'local-model',
            maxRetries: 1,
            timeoutMs: 10000,
        },
    ],
    defaultProvider: 'openai',
    fallbackProvider: 'local',
    retryAttempts: 3,
    retryDelayMs: 1000,
    intentRecognition: {
        enabled: true,
        confidenceThreshold: 0.6,
        enableContext: true,
        enableLearning: true,
    },
};
//# sourceMappingURL=router.js.map