import { randomUUID } from 'node:crypto';
import { OpenAIProvider } from './providers/openai.js';
import { AnthropicProvider } from './providers/anthropic.js';
import { LocalProvider } from './providers/local.js';
import { IntentRecognizer, type IntentRecognizerConfig, type Intent } from './intent.js';

// ── LLM提供商类型 ──
export type LLMProviderType = 'openai' | 'anthropic' | 'local';

// ── LLM请求接口 ──
export interface LLMRequest {
  prompt: string;
  systemPrompt?: string;
  maxTokens?: number;
  temperature?: number;
  context?: Record<string, unknown>;
}

// ── LLM响应接口 ──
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

// ── LLM提供商配置 ──
export interface LLMProviderConfig {
  type: LLMProviderType;
  apiKey?: string;
  baseUrl?: string;
  model?: string;
  maxRetries?: number;
  timeoutMs?: number;
}

// ── LLM路由器配置 ──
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

// ── LLM提供商接口 ──
export interface LLMProvider {
  readonly type: LLMProviderType;
  readonly name: string;
  isAvailable(): boolean;
  generate(request: LLMRequest): Promise<LLMResponse>;
}

// ── LLM路由器类 ──
export class LLMRouter {
  private providers: Map<LLMProviderType, LLMProvider> = new Map();
  private config: LLMRouterConfig;
  private intentRecognizer: IntentRecognizer | null = null;

  constructor(config: LLMRouterConfig) {
    this.config = config;
    this.initializeProviders();
    this.initializeIntentRecognizer();
  }

  private initializeProviders(): void {
    for (const providerConfig of this.config.providers) {
      let provider: LLMProvider;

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

  private initializeIntentRecognizer(): void {
    if (this.config.intentRecognition?.enabled) {
      const intentConfig: IntentRecognizerConfig = {
        llmRouter: this,
        enableContext: this.config.intentRecognition.enableContext ?? true,
        enableLearning: this.config.intentRecognition.enableLearning ?? true,
        confidenceThreshold: this.config.intentRecognition.confidenceThreshold ?? 0.6,
      };
      this.intentRecognizer = new IntentRecognizer(intentConfig);
    }
  }

  getProvider(type: LLMProviderType): LLMProvider | undefined {
    return this.providers.get(type);
  }

  getAvailableProviders(): LLMProvider[] {
    return Array.from(this.providers.values()).filter(provider => provider.isAvailable());
  }

  async generate(request: LLMRequest, preferredProvider?: LLMProviderType): Promise<LLMResponse> {
    const provider = this.selectProvider(preferredProvider);
    if (!provider) {
      throw new Error('没有可用的LLM提供商');
    }

    return this.executeWithRetry(provider, request);
  }

  private selectProvider(preferredProvider?: LLMProviderType): LLMProvider | null {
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

  private async executeWithRetry(provider: LLMProvider, request: LLMRequest): Promise<LLMResponse> {
    const maxRetries = this.config.retryAttempts || 3;
    const retryDelay = this.config.retryDelayMs || 1000;
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await provider.generate(request);
      } catch (error) {
        lastError = error as Error;
        
        if (attempt < maxRetries) {
          // 指数退避延迟
          const delay = retryDelay * Math.pow(2, attempt);
          await this.sleep(delay);
        }
      }
    }

    throw new Error(`LLM提供商 ${provider.name} 调用失败: ${lastError?.message}`);
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  getProviderStatus(): Array<{ type: LLMProviderType; name: string; available: boolean }> {
    return Array.from(this.providers.values()).map(provider => ({
      type: provider.type,
      name: provider.name,
      available: provider.isAvailable(),
    }));
  }

  // ── 意图识别方法 ──
  async recognizeIntent(
    userRequest: string,
    context?: Record<string, unknown>
  ): Promise<Intent | null> {
    if (!this.intentRecognizer) {
      return null;
    }

    return this.intentRecognizer.recognizeIntent(userRequest, context);
  }

  // ── 检查意图识别是否启用 ──
  isIntentRecognitionEnabled(): boolean {
    return this.intentRecognizer !== null;
  }

  // ── 获取意图识别器 ──
  getIntentRecognizer(): IntentRecognizer | null {
    return this.intentRecognizer;
  }

  // ── 更新意图识别配置 ──
  updateIntentRecognitionConfig(config: Partial<IntentRecognizerConfig>): void {
    if (this.intentRecognizer) {
      // 创建新的配置，合并现有配置和新配置
      const newConfig: IntentRecognizerConfig = {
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
export function createLLMRouter(config: LLMRouterConfig): LLMRouter {
  return new LLMRouter(config);
}

// ── 默认配置 ──
export const defaultLLMRouterConfig: LLMRouterConfig = {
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