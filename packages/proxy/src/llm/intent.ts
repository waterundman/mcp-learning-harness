import { randomUUID } from 'node:crypto';
import type { LLMRouter, LLMRequest } from './router.js';

// ── 意图类型 ──
export type IntentType = 
  | 'tool_call'      // 调用MCP工具
  | 'query'          // 查询信息
  | 'configure'      // 配置系统
  | 'learn'          // 学习相关
  | 'help'           // 帮助请求
  | 'status'         // 状态查询
  | 'unknown';       // 未知意图

// ── 意图置信度 ──
export interface IntentConfidence {
  score: number;        // 0-1 之间的置信度
  reasoning: string;    // 推理过程
  evidence: string[];   // 支持证据
}

// ── 意图实体 ──
export interface IntentEntity {
  type: string;         // 实体类型：tool_name, parameter, value 等
  value: string;        // 实体值
  position: number;     // 在原文中的位置
  confidence: number;   // 实体识别置信度
}

// ── 意图结果 ──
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

// ── 对话消息 ──
export interface ConversationMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  intent?: Intent;
}

// ── 意图上下文 ──
export interface IntentContext {
  conversationHistory: ConversationMessage[];
  currentSessionId: string;
  userPreferences: Record<string, unknown>;
  systemState: Record<string, unknown>;
  maxHistoryLength: number;
}

// ── 意图识别器配置 ──
export interface IntentRecognizerConfig {
  llmRouter: LLMRouter;
  preferredProvider?: string;
  maxTokens?: number;
  temperature?: number;
  enableContext: boolean;
  enableLearning: boolean;
  confidenceThreshold: number;
}

// ── 意图识别器类 ──
export class IntentRecognizer {
  private config: IntentRecognizerConfig;
  private context: IntentContext;

  constructor(config: IntentRecognizerConfig) {
    this.config = config;
    this.context = {
      conversationHistory: [],
      currentSessionId: randomUUID(),
      userPreferences: {},
      systemState: {},
      maxHistoryLength: 10,
    };
  }

  // ── 识别意图 ──
  async recognizeIntent(
    userRequest: string,
    additionalContext?: Record<string, unknown>
  ): Promise<Intent> {
    const startTime = Date.now();
    
    // 构建上下文信息
    const contextInfo = this.buildContextInfo(additionalContext);
    
    // 构建LLM提示
    const prompt = this.buildPrompt(userRequest, contextInfo);
    
    // 调用LLM进行意图识别
    const llmRequest: LLMRequest = {
      prompt,
      systemPrompt: this.getSystemPrompt(),
      maxTokens: this.config.maxTokens || 500,
      temperature: this.config.temperature || 0.3, // 低温度以获得更确定的结果
      context: additionalContext,
    };

    try {
      const response = await this.config.llmRouter.generate(
        llmRequest,
        this.config.preferredProvider as any
      );

      // 解析LLM响应
      const intent = this.parseLLMResponse(response.content, userRequest);
      
      // 更新对话历史
      this.updateConversationHistory(userRequest, intent);
      
      return intent;
    } catch (error) {
      // LLM调用失败时返回未知意图
      const fallbackIntent: Intent = {
        intentId: randomUUID(),
        type: 'unknown',
        confidence: {
          score: 0.1,
          reasoning: `LLM调用失败: ${error instanceof Error ? error.message : '未知错误'}`,
          evidence: ['LLM服务不可用'],
        },
        entities: [],
        originalText: userRequest,
        processedAt: new Date().toISOString(),
        contextUsed: false,
        conversationTurn: this.context.conversationHistory.length,
      };

      this.updateConversationHistory(userRequest, fallbackIntent);
      return fallbackIntent;
    }
  }

  // ── 构建上下文信息 ──
  private buildContextInfo(additionalContext?: Record<string, unknown>): string {
    if (!this.config.enableContext) {
      return '';
    }

    const parts: string[] = [];

    // 对话历史
    if (this.context.conversationHistory.length > 0) {
      const recentHistory = this.context.conversationHistory.slice(-5);
      const historyText = recentHistory
        .map(msg => `${msg.role}: ${msg.content}`)
        .join('\n');
      parts.push(`对话历史:\n${historyText}`);
    }

    // 系统状态
    if (Object.keys(this.context.systemState).length > 0) {
      parts.push(`系统状态: ${JSON.stringify(this.context.systemState)}`);
    }

    // 用户偏好
    if (Object.keys(this.context.userPreferences).length > 0) {
      parts.push(`用户偏好: ${JSON.stringify(this.context.userPreferences)}`);
    }

    // 额外上下文
    if (additionalContext && Object.keys(additionalContext).length > 0) {
      parts.push(`额外上下文: ${JSON.stringify(additionalContext)}`);
    }

    return parts.join('\n\n');
  }

  // ── 构建LLM提示 ──
  private buildPrompt(userRequest: string, contextInfo: string): string {
    let prompt = `请分析以下用户请求，识别其意图类型。

用户请求: "${userRequest}"`;

    if (contextInfo) {
      prompt += `\n\n上下文信息:\n${contextInfo}`;
    }

    prompt += `\n\n请以JSON格式返回分析结果，包含以下字段:
{
  "intent_type": "意图类型（tool_call/query/configure/learn/help/status/unknown）",
  "confidence_score": 0-1之间的置信度分数,
  "reasoning": "推理过程",
  "evidence": ["支持证据1", "支持证据2"],
  "entities": [
    {
      "type": "实体类型",
      "value": "实体值",
      "position": 0
    }
  ]
}

注意：
1. 意图类型必须是以下之一：tool_call, query, configure, learn, help, status, unknown
2. 置信度分数在0-1之间
3. 实体类型包括：tool_name, parameter, value, file_path, url 等
4. 请确保返回有效的JSON格式`;

    return prompt;
  }

  // ── 获取系统提示 ──
  private getSystemPrompt(): string {
    return `你是一个意图识别专家，专门分析用户对MCP学习系统的请求。

你的任务是准确识别用户意图，并提供结构化的分析结果。

意图类型说明：
- tool_call: 用户想要调用MCP工具执行操作
- query: 用户想要查询信息或获取数据
- configure: 用户想要配置系统设置
- learn: 用户想要学习相关概念或功能
- help: 用户需要帮助或使用说明
- status: 用户想要查看系统状态
- unknown: 无法明确识别的意图

请基于用户请求的文本内容、上下文信息和对话历史，给出准确的意图识别结果。`;
  }

  // ── 解析LLM响应 ──
  private parseLLMResponse(llmResponse: string, originalText: string): Intent {
    try {
      // 尝试提取JSON部分
      const jsonMatch = llmResponse.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('无法从LLM响应中提取JSON');
      }

      const parsed = JSON.parse(jsonMatch[0]);
      
      // 验证意图类型
      const validIntentTypes: IntentType[] = [
        'tool_call', 'query', 'configure', 'learn', 'help', 'status', 'unknown'
      ];
      
      const intentType = validIntentTypes.includes(parsed.intent_type) 
        ? parsed.intent_type as IntentType
        : 'unknown';

      // 构建意图实体
      const entities: IntentEntity[] = (parsed.entities || []).map((entity: any, index: number) => ({
        type: entity.type || 'unknown',
        value: entity.value || '',
        position: entity.position || index,
        confidence: Math.min(Math.max(entity.confidence || 0.5, 0), 1),
      }));

      // 构建置信度
      const confidence: IntentConfidence = {
        score: Math.min(Math.max(parsed.confidence_score || 0.5, 0), 1),
        reasoning: parsed.reasoning || '未提供推理过程',
        evidence: Array.isArray(parsed.evidence) ? parsed.evidence : [],
      };

      return {
        intentId: randomUUID(),
        type: intentType,
        confidence,
        entities,
        originalText,
        processedAt: new Date().toISOString(),
        contextUsed: this.config.enableContext,
        conversationTurn: this.context.conversationHistory.length,
      };
    } catch (error) {
      // 解析失败时返回未知意图
      return {
        intentId: randomUUID(),
        type: 'unknown',
        confidence: {
          score: 0.2,
          reasoning: `响应解析失败: ${error instanceof Error ? error.message : '未知错误'}`,
          evidence: ['LLM响应格式不正确'],
        },
        entities: [],
        originalText,
        processedAt: new Date().toISOString(),
        contextUsed: false,
        conversationTurn: this.context.conversationHistory.length,
      };
    }
  }

  // ── 更新对话历史 ──
  private updateConversationHistory(userRequest: string, intent: Intent): void {
    const userMessage: ConversationMessage = {
      role: 'user',
      content: userRequest,
      timestamp: new Date().toISOString(),
      intent,
    };

    this.context.conversationHistory.push(userMessage);

    // 保持历史长度在限制内
    if (this.context.conversationHistory.length > this.context.maxHistoryLength) {
      this.context.conversationHistory = this.context.conversationHistory.slice(
        -this.context.maxHistoryLength
      );
    }
  }

  // ── 更新系统状态 ──
  updateSystemState(state: Record<string, unknown>): void {
    this.context.systemState = { ...this.context.systemState, ...state };
  }

  // ── 更新用户偏好 ──
  updateUserPreferences(preferences: Record<string, unknown>): void {
    this.context.userPreferences = { ...this.context.userPreferences, ...preferences };
  }

  // ── 获取对话历史 ──
  getConversationHistory(): ConversationMessage[] {
    return [...this.context.conversationHistory];
  }

  // ── 清空对话历史 ──
  clearConversationHistory(): void {
    this.context.conversationHistory = [];
  }

  // ── 获取当前会话ID ──
  getSessionId(): string {
    return this.context.currentSessionId;
  }

  // ── 检查意图是否有效 ──
  isIntentValid(intent: Intent): boolean {
    return (
      intent.type !== 'unknown' &&
      intent.confidence.score >= this.config.confidenceThreshold
    );
  }

  // ── 获取意图统计 ──
  getIntentStatistics(): {
    total: number;
    byType: Record<IntentType, number>;
    averageConfidence: number;
  } {
    const history = this.context.conversationHistory;
    const intents = history
      .filter(msg => msg.intent)
      .map(msg => msg.intent!);

    const byType: Record<IntentType, number> = {
      tool_call: 0,
      query: 0,
      configure: 0,
      learn: 0,
      help: 0,
      status: 0,
      unknown: 0,
    };

    let totalConfidence = 0;

    for (const intent of intents) {
      byType[intent.type]++;
      totalConfidence += intent.confidence.score;
    }

    return {
      total: intents.length,
      byType,
      averageConfidence: intents.length > 0 ? totalConfidence / intents.length : 0,
    };
  }
}

// ── 工厂函数 ──
export function createIntentRecognizer(config: IntentRecognizerConfig): IntentRecognizer {
  return new IntentRecognizer(config);
}

// ── 默认配置 ──
export const defaultIntentRecognizerConfig: IntentRecognizerConfig = {
  llmRouter: null as any, // 需要外部提供
  enableContext: true,
  enableLearning: true,
  confidenceThreshold: 0.6,
  maxTokens: 500,
  temperature: 0.3,
};