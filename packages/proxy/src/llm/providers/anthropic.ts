import type { LLMProvider, LLMProviderConfig, LLMRequest, LLMResponse } from '../router.js';
import { randomUUID } from 'node:crypto';

// Anthropic API 响应类型
interface AnthropicResponse {
  id: string;
  type: string;
  role: string;
  content: Array<{
    type: string;
    text: string;
  }>;
  model: string;
  stop_reason: string;
  usage: {
    input_tokens: number;
    output_tokens: number;
  };
}

export class AnthropicProvider implements LLMProvider {
  readonly type = 'anthropic' as const;
  readonly name = 'Anthropic';
  private config: LLMProviderConfig;
  private apiKey: string;
  private baseUrl: string;

  constructor(config: LLMProviderConfig) {
    this.config = config;
    this.apiKey = config.apiKey || process.env.ANTHROPIC_API_KEY || '';
    this.baseUrl = config.baseUrl || 'https://api.anthropic.com';
  }

  isAvailable(): boolean {
    return !!this.apiKey;
  }

  async generate(request: LLMRequest): Promise<LLMResponse> {
    if (!this.isAvailable()) {
      throw new Error('Anthropic API key not configured');
    }

    const startTime = Date.now();
    const responseId = randomUUID();
    const model = this.config.model || 'claude-3-opus-20240229';
    const timeoutMs = this.config.timeoutMs || 30000;

    // 构建请求体
    const requestBody: any = {
      model,
      max_tokens: request.maxTokens || 1000,
      messages: [
        { role: 'user', content: request.prompt },
      ],
    };

    // 添加系统提示（如果有）
    if (request.systemPrompt) {
      requestBody.system = request.systemPrompt;
    }

    // 设置超时控制器
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(`${this.baseUrl}/v1/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        
        // 处理特定错误状态码
        if (response.status === 429) {
          throw new Error(`Anthropic API rate limit exceeded: ${errorData.error?.message || 'Too many requests'}`);
        }
        if (response.status === 401) {
          throw new Error('Anthropic API key is invalid or expired');
        }
        if (response.status === 403) {
          throw new Error(`Anthropic API access denied: ${errorData.error?.message || 'Check your API key permissions'}`);
        }
        
        throw new Error(`Anthropic API error (${response.status}): ${errorData.error?.message || response.statusText}`);
      }

      const data: AnthropicResponse = await response.json();
      
      // 验证响应结构
      if (!data.content || data.content.length === 0) {
        throw new Error('Anthropic API returned empty response');
      }

      // 提取文本内容
      const textContent = data.content.find(c => c.type === 'text');
      if (!textContent) {
        throw new Error('Anthropic API response missing text content');
      }

      const latencyMs = Date.now() - startTime;
      
      return {
        id: data.id || responseId,
        content: textContent.text,
        provider: this.type,
        model: data.model || model,
        usage: {
          promptTokens: data.usage?.input_tokens || 0,
          completionTokens: data.usage?.output_tokens || 0,
          totalTokens: (data.usage?.input_tokens || 0) + (data.usage?.output_tokens || 0),
        },
        latencyMs,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      clearTimeout(timeoutId);
      
      if (error instanceof Error) {
        // 处理超时错误
        if (error.name === 'AbortError') {
          throw new Error(`Anthropic API request timed out after ${timeoutMs}ms`);
        }
        // 处理网络错误
        if (error.message.includes('fetch failed') || error.message.includes('ECONNREFUSED')) {
          throw new Error(`Anthropic API network error: ${error.message}`);
        }
        // 重新抛出已知错误
        throw error;
      }
      
      throw new Error(`Anthropic API unknown error: ${String(error)}`);
    }
  }
}

export function createAnthropicProvider(config: LLMProviderConfig): AnthropicProvider {
  return new AnthropicProvider(config);
}