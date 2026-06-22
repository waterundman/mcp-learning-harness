import type { LLMProvider, LLMProviderConfig, LLMRequest, LLMResponse } from '../router.js';
import { randomUUID } from 'node:crypto';

// Ollama API 响应类型
interface OllamaResponse {
  model: string;
  created_at: string;
  message: {
    role: string;
    content: string;
  };
  done: boolean;
  total_duration?: number;
  load_duration?: number;
  prompt_eval_count?: number;
  prompt_eval_duration?: number;
  eval_count?: number;
  eval_duration?: number;
}

export class LocalProvider implements LLMProvider {
  readonly type = 'local' as const;
  readonly name = 'Local';
  private config: LLMProviderConfig;
  private baseUrl: string;
  private model: string;

  constructor(config: LLMProviderConfig) {
    this.config = config;
    this.baseUrl = config.baseUrl || 'http://localhost:11434';
    this.model = config.model || 'llama2';
  }

  isAvailable(): boolean {
    // 本地模型总是认为可用，实际调用时会处理连接错误
    return true;
  }

  async generate(request: LLMRequest): Promise<LLMResponse> {
    const startTime = Date.now();
    const responseId = randomUUID();
    const timeoutMs = this.config.timeoutMs || 10000;

    // 构建请求体（Ollama chat API 格式）
    const requestBody = {
      model: this.model,
      messages: [
        ...(request.systemPrompt ? [{ role: 'system', content: request.systemPrompt }] : []),
        { role: 'user', content: request.prompt },
      ],
      stream: false,
      options: {
        num_predict: request.maxTokens || 1000,
        temperature: request.temperature || 0.7,
      },
    };

    // 设置超时控制器
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(`${this.baseUrl}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        
        // 处理特定错误状态码
        if (response.status === 404) {
          throw new Error(`Local model not found: ${this.model}. Please pull the model first.`);
        }
        if (response.status === 500) {
          throw new Error(`Local model server error: ${errorData.error || 'Internal server error'}`);
        }
        
        throw new Error(`Local model API error (${response.status}): ${errorData.error || response.statusText}`);
      }

      const data: OllamaResponse = await response.json();
      
      // 验证响应结构
      if (!data.message || !data.message.content) {
        throw new Error('Local model returned empty response');
      }

      const latencyMs = Date.now() - startTime;
      
      // 计算token使用量（如果可用）
      const promptTokens = data.prompt_eval_count || request.prompt.length;
      const completionTokens = data.eval_count || data.message.content.length;
      
      return {
        id: responseId,
        content: data.message.content,
        provider: this.type,
        model: data.model || this.model,
        usage: {
          promptTokens,
          completionTokens,
          totalTokens: promptTokens + completionTokens,
        },
        latencyMs,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      clearTimeout(timeoutId);
      
      if (error instanceof Error) {
        // 处理超时错误
        if (error.name === 'AbortError') {
          throw new Error(`Local model request timed out after ${timeoutMs}ms. Is the local model server running?`);
        }
        // 处理连接错误
        if (error.message.includes('fetch failed') || 
            error.message.includes('ECONNREFUSED') || 
            error.message.includes('ECONNRESET')) {
          throw new Error(`Cannot connect to local model server at ${this.baseUrl}. Please ensure Ollama or LM Studio is running.`);
        }
        // 重新抛出已知错误
        throw error;
      }
      
      throw new Error(`Local model unknown error: ${String(error)}`);
    }
  }
}

export function createLocalProvider(config: LLMProviderConfig): LocalProvider {
  return new LocalProvider(config);
}