import type { LLMProvider, LLMProviderConfig, LLMRequest, LLMResponse } from '../router.js';
import { randomUUID } from 'node:crypto';

// OpenAI API 响应类型
interface OpenAIResponse {
  id: string;
  model: string;
  choices: Array<{
    index: number;
    message: {
      role: string;
      content: string;
    };
    finish_reason: string;
  }>;
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

export class OpenAIProvider implements LLMProvider {
  readonly type = 'openai' as const;
  readonly name = 'OpenAI';
  private config: LLMProviderConfig;
  private apiKey: string;
  private baseUrl: string;

  constructor(config: LLMProviderConfig) {
    this.config = config;
    this.apiKey = config.apiKey || process.env.OPENAI_API_KEY || '';
    this.baseUrl = config.baseUrl || 'https://api.openai.com/v1';
  }

  isAvailable(): boolean {
    return !!this.apiKey;
  }

  async generate(request: LLMRequest): Promise<LLMResponse> {
    if (!this.isAvailable()) {
      throw new Error('OpenAI API key not configured');
    }

    const startTime = Date.now();
    const responseId = randomUUID();
    const model = this.config.model || 'gpt-4';
    const timeoutMs = this.config.timeoutMs || 30000;

    // 构建请求体
    const requestBody = {
      model,
      messages: [
        ...(request.systemPrompt ? [{ role: 'system', content: request.systemPrompt }] : []),
        { role: 'user', content: request.prompt },
      ],
      max_tokens: request.maxTokens || 1000,
      temperature: request.temperature || 0.7,
    };

    // 设置超时控制器
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        
        // 处理特定错误状态码
        if (response.status === 401) {
          throw new Error('OpenAI API key is invalid or expired');
        }
        if (response.status === 429) {
          throw new Error(`OpenAI API rate limit exceeded: ${errorData.error?.message || 'Too many requests'}`);
        }
        if (response.status === 402) {
          throw new Error(`OpenAI API quota exceeded: ${errorData.error?.message || 'Check your plan and billing'}`);
        }
        
        throw new Error(`OpenAI API error (${response.status}): ${errorData.error?.message || response.statusText}`);
      }

      const data: OpenAIResponse = await response.json();
      
      // 验证响应结构
      if (!data.choices || data.choices.length === 0) {
        throw new Error('OpenAI API returned empty response');
      }

      const latencyMs = Date.now() - startTime;
      
      return {
        id: data.id || responseId,
        content: data.choices[0].message.content,
        provider: this.type,
        model: data.model || model,
        usage: {
          promptTokens: data.usage?.prompt_tokens || 0,
          completionTokens: data.usage?.completion_tokens || 0,
          totalTokens: data.usage?.total_tokens || 0,
        },
        latencyMs,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      clearTimeout(timeoutId);
      
      if (error instanceof Error) {
        // 处理超时错误
        if (error.name === 'AbortError') {
          throw new Error(`OpenAI API request timed out after ${timeoutMs}ms`);
        }
        // 处理网络错误
        if (error.message.includes('fetch failed') || error.message.includes('ECONNREFUSED')) {
          throw new Error(`OpenAI API network error: ${error.message}`);
        }
        // 重新抛出已知错误
        throw error;
      }
      
      throw new Error(`OpenAI API unknown error: ${String(error)}`);
    }
  }
}

export function createOpenAIProvider(config: LLMProviderConfig): OpenAIProvider {
  return new OpenAIProvider(config);
}