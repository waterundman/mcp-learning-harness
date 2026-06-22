import { randomUUID } from 'node:crypto';
import type { Intent, IntentEntity } from './intent.js';
import type { LLMRouter, LLMRequest } from './router.js';

// ── MCP工具定义 ──
export interface MCPToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, ToolParameterSchema>;
  category: string;
  serverId?: string;
  requiredPermissions?: string[];
  examples?: string[];
}

// ── 工具参数模式 ──
export interface ToolParameterSchema {
  type: string;
  description: string;
  required?: boolean;
  default?: unknown;
  enum?: unknown[];
}

// ── 工具调用请求 ──
export interface ToolCallRequest {
  callId: string;
  toolName: string;
  parameters: Record<string, unknown>;
  source: 'intent' | 'direct' | 'learned';
  intentId?: string;
  timestamp: string;
}

// ── 工具调用结果 ──
export interface ToolCallResult {
  callId: string;
  toolName: string;
  success: boolean;
  result?: unknown;
  error?: string;
  latencyMs: number;
  timestamp: string;
  metadata?: Record<string, unknown>;
}

// ── 工具路由配置 ──
export interface ToolRouterConfig {
  llmRouter: LLMRouter;
  enableLearning: boolean;
  enableAutoRouting: boolean;
  confidenceThreshold: number;
  maxConcurrentCalls: number;
  timeoutMs: number;
  retryAttempts: number;
  retryDelayMs: number;
}

// ── 工具执行器接口 ──
export interface ToolExecutor {
  execute(request: ToolCallRequest): Promise<ToolCallResult>;
}

// ── 学习记录 ──
export interface LearningRecord {
  recordId: string;
  intent: Intent;
  selectedTool: string;
  toolCall: ToolCallRequest;
  result: ToolCallResult;
  success: boolean;
  timestamp: string;
  feedback?: 'positive' | 'negative';
}

// ── 工具路由结果 ──
export interface ToolRouteResult {
  success: boolean;
  toolCall?: ToolCallRequest;
  result?: ToolCallResult;
  error?: string;
  learningRecordId?: string;
  alternatives?: string[];
}

// ── 工具路由器类 ──
export class ToolRouter {
  private tools: Map<string, MCPToolDefinition> = new Map();
  private toolCategories: Map<string, Set<string>> = new Map();
  private toolExecutor: ToolExecutor | null = null;
  private learningRecords: LearningRecord[] = [];
  private config: ToolRouterConfig;
  private callHistory: Map<string, ToolCallResult[]> = new Map();

  constructor(config: ToolRouterConfig) {
    this.config = config;
  }

  // ── 工具发现和注册 ──

  /**
   * 注册MCP工具
   */
  registerTool(tool: MCPToolDefinition): void {
    this.tools.set(tool.name, tool);
    
    // 更新分类索引
    if (!this.toolCategories.has(tool.category)) {
      this.toolCategories.set(tool.category, new Set());
    }
    this.toolCategories.get(tool.category)!.add(tool.name);
  }

  /**
   * 批量注册工具
   */
  registerTools(tools: MCPToolDefinition[]): void {
    for (const tool of tools) {
      this.registerTool(tool);
    }
  }

  /**
   * 从MCP服务器发现并注册工具
   */
  async discoverTools(serverId: string, serverTools: MCPToolDefinition[]): Promise<void> {
    for (const tool of serverTools) {
      this.registerTool({
        ...tool,
        serverId,
      });
    }
  }

  /**
   * 获取所有已注册工具
   */
  getRegisteredTools(): MCPToolDefinition[] {
    return Array.from(this.tools.values());
  }

  /**
   * 获取指定分类的工具
   */
  getToolsByCategory(category: string): MCPToolDefinition[] {
    const toolNames = this.toolCategories.get(category);
    if (!toolNames) return [];
    
    return Array.from(toolNames)
      .map(name => this.tools.get(name))
      .filter((tool): tool is MCPToolDefinition => tool !== undefined);
  }

  /**
   * 搜索工具
   */
  searchTools(query: string): MCPToolDefinition[] {
    const lowerQuery = query.toLowerCase();
    return Array.from(this.tools.values()).filter(tool => 
      tool.name.toLowerCase().includes(lowerQuery) ||
      tool.description.toLowerCase().includes(lowerQuery) ||
      tool.examples?.some(ex => ex.toLowerCase().includes(lowerQuery))
    );
  }

  // ── 工具执行器 ──

  /**
   * 设置工具执行器
   */
  setToolExecutor(executor: ToolExecutor): void {
    this.toolExecutor = executor;
  }

  // ── 工具路由核心 ──

  /**
   * 根据意图路由到合适的工具
   */
  async routeIntent(intent: Intent): Promise<ToolRouteResult> {
    // 验证意图类型
    if (intent.type !== 'tool_call') {
      return {
        success: false,
        error: `意图类型 ${intent.type} 不支持工具调用`,
      };
    }

    // 提取工具名称和参数
    const toolInfo = this.extractToolInfo(intent);
    
    // 查找匹配的工具
    const matchedTool = this.findMatchingTool(toolInfo.toolName, intent);
    
    if (!matchedTool) {
      return {
        success: false,
        error: `未找到匹配的工具: ${toolInfo.toolName}`,
        alternatives: this.suggestAlternatives(toolInfo.toolName),
      };
    }

    // 构建工具调用请求
    const toolCall: ToolCallRequest = {
      callId: randomUUID(),
      toolName: matchedTool.name,
      parameters: this.buildToolParameters(matchedTool, toolInfo.parameters, intent),
      source: 'intent',
      intentId: intent.intentId,
      timestamp: new Date().toISOString(),
    };

    // 执行工具调用
    const result = await this.executeToolCall(toolCall);

    // 学习记录
    let learningRecordId: string | undefined;
    if (this.config.enableLearning) {
      learningRecordId = await this.recordLearning(intent, toolCall, result);
    }

    return {
      success: result.success,
      toolCall,
      result,
      learningRecordId,
      alternatives: result.success ? undefined : this.suggestAlternatives(toolInfo.toolName),
    };
  }

  /**
   * 直接路由工具调用
   */
  async routeDirect(toolName: string, parameters: Record<string, unknown>): Promise<ToolRouteResult> {
    const matchedTool = this.tools.get(toolName);
    
    if (!matchedTool) {
      return {
        success: false,
        error: `未找到工具: ${toolName}`,
        alternatives: this.suggestAlternatives(toolName),
      };
    }

    const toolCall: ToolCallRequest = {
      callId: randomUUID(),
      toolName: matchedTool.name,
      parameters,
      source: 'direct',
      timestamp: new Date().toISOString(),
    };

    const result = await this.executeToolCall(toolCall);

    return {
      success: result.success,
      toolCall,
      result,
    };
  }

  // ── 工具调用执行 ──

  /**
   * 执行工具调用
   */
  private async executeToolCall(request: ToolCallRequest): Promise<ToolCallResult> {
    if (!this.toolExecutor) {
      return {
        callId: request.callId,
        toolName: request.toolName,
        success: false,
        error: '工具执行器未设置',
        latencyMs: 0,
        timestamp: new Date().toISOString(),
      };
    }

    const startTime = Date.now();
    let lastError: Error | null = null;

    // 重试机制
    for (let attempt = 0; attempt <= this.config.retryAttempts; attempt++) {
      try {
        const result = await this.toolExecutor.execute(request);
        
        // 记录调用历史
        this.recordCallHistory(request.toolName, result);
        
        return result;
      } catch (error) {
        lastError = error as Error;
        
        if (attempt < this.config.retryAttempts) {
          const delay = this.config.retryDelayMs * Math.pow(2, attempt);
          await this.sleep(delay);
        }
      }
    }

    const result: ToolCallResult = {
      callId: request.callId,
      toolName: request.toolName,
      success: false,
      error: `工具调用失败: ${lastError?.message}`,
      latencyMs: Date.now() - startTime,
      timestamp: new Date().toISOString(),
    };

    this.recordCallHistory(request.toolName, result);
    return result;
  }

  /**
   * 记录调用历史
   */
  private recordCallHistory(toolName: string, result: ToolCallResult): void {
    if (!this.callHistory.has(toolName)) {
      this.callHistory.set(toolName, []);
    }
    
    const history = this.callHistory.get(toolName)!;
    history.push(result);
    
    // 保持历史长度在合理范围
    if (history.length > 100) {
      history.splice(0, history.length - 100);
    }
  }

  // ── 意图解析 ──

  /**
   * 从意图中提取工具信息
   */
  private extractToolInfo(intent: Intent): { toolName: string; parameters: Record<string, unknown> } {
    let toolName = '';
    const parameters: Record<string, unknown> = {};

    // 从实体中提取工具名称
    const toolNameEntity = intent.entities.find(e => e.type === 'tool_name');
    if (toolNameEntity) {
      toolName = toolNameEntity.value;
    }

    // 从实体中提取参数
    for (const entity of intent.entities) {
      if (entity.type === 'parameter' && entity.value.includes('=')) {
        const [key, value] = entity.value.split('=').map(s => s.trim());
        parameters[key] = this.parseParameterValue(value);
      } else if (entity.type === 'value' && entity.value.includes(':')) {
        const [key, value] = entity.value.split(':').map(s => s.trim());
        parameters[key] = this.parseParameterValue(value);
      }
    }

    return { toolName, parameters };
  }

  /**
   * 解析参数值
   */
  private parseParameterValue(value: string): unknown {
    // 尝试解析为数字
    if (/^-?\d+(\.\d+)?$/.test(value)) {
      return parseFloat(value);
    }
    
    // 尝试解析为布尔值
    if (value === 'true') return true;
    if (value === 'false') return false;
    
    // 尝试解析为JSON
    try {
      return JSON.parse(value);
    } catch {
      // 返回原始字符串
      return value;
    }
  }

  // ── 工具匹配 ──

  /**
   * 查找匹配的工具
   */
  private findMatchingTool(toolName: string, intent: Intent): MCPToolDefinition | null {
    // 精确匹配
    if (this.tools.has(toolName)) {
      return this.tools.get(toolName)!;
    }

    // 模糊匹配
    const normalizedName = toolName.toLowerCase().replace(/[-_\s]/g, '');
    
    for (const [name, tool] of this.tools) {
      const normalizedToolName = name.toLowerCase().replace(/[-_\s]/g, '');
      
      if (normalizedToolName.includes(normalizedName) || 
          normalizedName.includes(normalizedToolName)) {
        return tool;
      }
    }

    // 基于意图实体的智能匹配
    return this.smartMatchTool(intent);
  }

  /**
   * 智能匹配工具（基于意图上下文）
   */
  private smartMatchTool(intent: Intent): MCPToolDefinition | null {
    // 从意图中提取关键词
    const keywords = this.extractKeywords(intent.originalText);
    
    let bestMatch: MCPToolDefinition | null = null;
    let bestScore = 0;

    for (const tool of this.tools.values()) {
      const score = this.calculateMatchScore(tool, keywords, intent);
      
      if (score > bestScore && score >= this.config.confidenceThreshold) {
        bestScore = score;
        bestMatch = tool;
      }
    }

    return bestMatch;
  }

  /**
   * 提取关键词
   */
  private extractKeywords(text: string): string[] {
    // 简单的关键词提取
    const words = text.toLowerCase()
      .replace(/[^\w\s]/g, '')
      .split(/\s+/)
      .filter(word => word.length > 2);
    
    // 移除常见停用词
    const stopWords = new Set(['the', 'is', 'at', 'which', 'on', 'and', 'or', 'but', 'in', 'with', 'to', 'for', 'of', 'a', 'an']);
    
    return words.filter(word => !stopWords.has(word));
  }

  /**
   * 计算匹配分数
   */
  private calculateMatchScore(tool: MCPToolDefinition, keywords: string[], intent: Intent): number {
    let score = 0;
    const toolNameLower = tool.name.toLowerCase();
    const toolDescLower = tool.description.toLowerCase();

    // 工具名称匹配
    for (const keyword of keywords) {
      if (toolNameLower.includes(keyword)) {
        score += 0.4;
      }
      if (toolDescLower.includes(keyword)) {
        score += 0.2;
      }
      if (tool.examples?.some(ex => ex.toLowerCase().includes(keyword))) {
        score += 0.3;
      }
    }

    // 分类匹配
    const categoryKeywords: Record<string, string[]> = {
      'scene': ['scene', 'info', 'status', 'viewport'],
      'asset': ['download', 'search', 'find', 'asset', 'model', 'texture'],
      'generate': ['generate', 'create', 'make', 'build'],
      'object': ['object', 'mesh', 'geometry'],
      'material': ['material', 'texture', 'color'],
      'camera': ['camera', 'view', 'render'],
    };

    for (const [category, catKeywords] of Object.entries(categoryKeywords)) {
      if (tool.category === category) {
        for (const keyword of keywords) {
          if (catKeywords.includes(keyword)) {
            score += 0.3;
          }
        }
      }
    }

    return Math.min(score, 1);
  }

  /**
   * 建议替代工具
   */
  private suggestAlternatives(toolName: string): string[] {
    const keywords = toolName.toLowerCase().split(/[-_\s]/);
    const alternatives: Array<{ name: string; score: number }> = [];

    for (const [name, tool] of this.tools) {
      let score = 0;
      const nameLower = name.toLowerCase();
      
      for (const keyword of keywords) {
        if (nameLower.includes(keyword)) {
          score += 1;
        }
      }
      
      if (score > 0) {
        alternatives.push({ name, score });
      }
    }

    return alternatives
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map(a => a.name);
  }

  // ── 参数构建 ──

  /**
   * 构建工具参数
   */
  private buildToolParameters(
    tool: MCPToolDefinition,
    extractedParams: Record<string, unknown>,
    intent: Intent
  ): Record<string, unknown> {
    const parameters: Record<string, unknown> = {};

    // 填充提取的参数
    for (const [key, value] of Object.entries(extractedParams)) {
      if (key in tool.parameters) {
        parameters[key] = value;
      }
    }

    // 填充默认值
    for (const [key, schema] of Object.entries(tool.parameters)) {
      if (!(key in parameters) && schema.default !== undefined) {
        parameters[key] = schema.default;
      }
    }

    // 验证必需参数
    for (const [key, schema] of Object.entries(tool.parameters)) {
      if (schema.required && !(key in parameters)) {
        // 尝试从意图实体中推断
        const inferredValue = this.inferParameterFromIntent(key, intent);
        if (inferredValue !== undefined) {
          parameters[key] = inferredValue;
        }
      }
    }

    return parameters;
  }

  /**
   * 从意图推断参数值
   */
  private inferParameterFromIntent(paramName: string, intent: Intent): unknown {
    // 查找匹配的实体
    const entity = intent.entities.find(e => 
      e.type === 'value' && 
      e.value.toLowerCase().includes(paramName.toLowerCase())
    );
    
    if (entity) {
      return entity.value;
    }

    return undefined;
  }

  // ── 学习系统集成 ──

  /**
   * 记录学习记录
   */
  private async recordLearning(
    intent: Intent,
    toolCall: ToolCallRequest,
    result: ToolCallResult
  ): Promise<string> {
    const record: LearningRecord = {
      recordId: randomUUID(),
      intent,
      selectedTool: toolCall.toolName,
      toolCall,
      result,
      success: result.success,
      timestamp: new Date().toISOString(),
    };

    this.learningRecords.push(record);

    // 保持记录数量在合理范围
    if (this.learningRecords.length > 1000) {
      this.learningRecords = this.learningRecords.slice(-1000);
    }

    return record.recordId;
  }

  /**
   * 提供学习反馈
   */
  provideFeedback(recordId: string, feedback: 'positive' | 'negative'): boolean {
    const record = this.learningRecords.find(r => r.recordId === recordId);
    if (record) {
      record.feedback = feedback;
      return true;
    }
    return false;
  }

  /**
   * 获取学习统计
   */
  getLearningStatistics(): {
    totalRecords: number;
    successRate: number;
    byTool: Record<string, { total: number; success: number }>;
    recentFeedback: { positive: number; negative: number };
  } {
    const byTool: Record<string, { total: number; success: number }> = {};
    let positiveFeedback = 0;
    let negativeFeedback = 0;

    for (const record of this.learningRecords) {
      if (!byTool[record.selectedTool]) {
        byTool[record.selectedTool] = { total: 0, success: 0 };
      }
      byTool[record.selectedTool].total++;
      if (record.success) {
        byTool[record.selectedTool].success++;
      }
      if (record.feedback === 'positive') positiveFeedback++;
      if (record.feedback === 'negative') negativeFeedback++;
    }

    const totalSuccess = this.learningRecords.filter(r => r.success).length;

    return {
      totalRecords: this.learningRecords.length,
      successRate: this.learningRecords.length > 0 ? totalSuccess / this.learningRecords.length : 0,
      byTool,
      recentFeedback: { positive: positiveFeedback, negative: negativeFeedback },
    };
  }

  /**
   * 获取工具调用历史
   */
  getCallHistory(toolName?: string): ToolCallResult[] {
    if (toolName) {
      return this.callHistory.get(toolName) || [];
    }
    
    return Array.from(this.callHistory.values()).flat();
  }

  /**
   * 获取推荐工具（基于学习记录）
   */
  getRecommendedTools(intent: Intent): MCPToolDefinition[] {
    // 基于学习记录的成功率推荐
    const successRates: Array<{ tool: MCPToolDefinition; rate: number }> = [];

    for (const tool of this.tools.values()) {
      const history = this.callHistory.get(tool.name);
      if (history && history.length > 0) {
        const successCount = history.filter(r => r.success).length;
        const rate = successCount / history.length;
        successRates.push({ tool, rate });
      }
    }

    return successRates
      .sort((a, b) => b.rate - a.rate)
      .slice(0, 5)
      .map(item => item.tool);
  }

  // ── 工具验证 ──

  /**
   * 验证工具参数
   */
  validateToolParameters(toolName: string, parameters: Record<string, unknown>): {
    valid: boolean;
    errors: string[];
  } {
    const tool = this.tools.get(toolName);
    if (!tool) {
      return { valid: false, errors: [`未找到工具: ${toolName}`] };
    }

    const errors: string[] = [];

    // 检查必需参数
    for (const [key, schema] of Object.entries(tool.parameters)) {
      if (schema.required && !(key in parameters)) {
        errors.push(`缺少必需参数: ${key}`);
      }
    }

    // 检查参数类型
    for (const [key, value] of Object.entries(parameters)) {
      const schema = tool.parameters[key];
      if (!schema) {
        errors.push(`未知参数: ${key}`);
        continue;
      }

      if (!this.validateParameterType(value, schema.type)) {
        errors.push(`参数 ${key} 类型不正确，期望 ${schema.type}`);
      }
    }

    return { valid: errors.length === 0, errors };
  }

  /**
   * 验证参数类型
   */
  private validateParameterType(value: unknown, expectedType: string): boolean {
    switch (expectedType) {
      case 'string':
        return typeof value === 'string';
      case 'number':
        return typeof value === 'number';
      case 'boolean':
        return typeof value === 'boolean';
      case 'object':
        return typeof value === 'object' && value !== null;
      case 'array':
        return Array.isArray(value);
      default:
        return true;
    }
  }

  // ── 工具路由统计 ──

  /**
   * 获取路由统计
   */
  getRouterStatistics(): {
    totalCalls: number;
    successfulCalls: number;
    failedCalls: number;
    averageLatency: number;
    topTools: Array<{ name: string; calls: number; successRate: number }>;
  } {
    const allResults = this.getCallHistory();
    const totalCalls = allResults.length;
    const successfulCalls = allResults.filter(r => r.success).length;
    const failedCalls = totalCalls - successfulCalls;
    const averageLatency = totalCalls > 0 
      ? allResults.reduce((sum, r) => sum + r.latencyMs, 0) / totalCalls 
      : 0;

    // 计算每个工具的统计
    const toolStats: Record<string, { calls: number; success: number }> = {};
    for (const result of allResults) {
      if (!toolStats[result.toolName]) {
        toolStats[result.toolName] = { calls: 0, success: 0 };
      }
      toolStats[result.toolName].calls++;
      if (result.success) {
        toolStats[result.toolName].success++;
      }
    }

    const topTools = Object.entries(toolStats)
      .map(([name, stats]) => ({
        name,
        calls: stats.calls,
        successRate: stats.calls > 0 ? stats.success / stats.calls : 0,
      }))
      .sort((a, b) => b.calls - a.calls)
      .slice(0, 10);

    return {
      totalCalls,
      successfulCalls,
      failedCalls,
      averageLatency,
      topTools,
    };
  }

  // ── 辅助方法 ──

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * 清除学习记录
   */
  clearLearningRecords(): void {
    this.learningRecords = [];
  }

  /**
   * 清除调用历史
   */
  clearCallHistory(): void {
    this.callHistory.clear();
  }
}

// ── 工具路由器工厂 ──
export function createToolRouter(config: ToolRouterConfig): ToolRouter {
  return new ToolRouter(config);
}

// ── 默认配置 ──
export const defaultToolRouterConfig: Partial<ToolRouterConfig> = {
  enableLearning: true,
  enableAutoRouting: true,
  confidenceThreshold: 0.6,
  maxConcurrentCalls: 5,
  timeoutMs: 30000,
  retryAttempts: 3,
  retryDelayMs: 1000,
};

// ── Blender工具定义 ──
export const BLENDER_TOOL_DEFINITIONS: MCPToolDefinition[] = [
  {
    name: 'get_scene_info',
    description: '获取当前Blender场景的详细信息',
    parameters: {},
    category: 'scene',
    examples: ['获取场景信息', '查看场景状态'],
  },
  {
    name: 'get_object_info',
    description: '获取指定对象的详细信息',
    parameters: {
      object_name: { type: 'string', description: '对象名称', required: true },
    },
    category: 'object',
    examples: ['获取立方体信息', '查看对象属性'],
  },
  {
    name: 'search_polyhaven_assets',
    description: '搜索Polyhaven资产库',
    parameters: {
      asset_type: { type: 'string', description: '资产类型', enum: ['hdris', 'textures', 'models', 'all'] },
      categories: { type: 'string', description: '分类筛选' },
    },
    category: 'asset',
    examples: ['搜索HDR贴图', '查找材质'],
  },
  {
    name: 'download_polyhaven_asset',
    description: '下载并导入Polyhaven资产',
    parameters: {
      asset_id: { type: 'string', description: '资产ID', required: true },
      asset_type: { type: 'string', description: '资产类型', required: true },
      resolution: { type: 'string', description: '分辨率', default: '1k' },
    },
    category: 'asset',
    examples: ['下载HDR贴图', '导入模型'],
  },
  {
    name: 'execute_blender_code',
    description: '执行Blender Python代码',
    parameters: {
      code: { type: 'string', description: 'Python代码', required: true },
    },
    category: 'script',
    examples: ['执行Python脚本', '运行代码'],
  },
  {
    name: 'search_sketchfab_models',
    description: '搜索Sketchfab模型',
    parameters: {
      query: { type: 'string', description: '搜索关键词', required: true },
      categories: { type: 'string', description: '分类筛选' },
      count: { type: 'number', description: '返回数量', default: 20 },
    },
    category: 'asset',
    examples: ['搜索Sketchfab模型', '查找3D模型'],
  },
  {
    name: 'generate_hyper3d_model_via_text',
    description: '通过文字描述生成3D模型',
    parameters: {
      text_prompt: { type: 'string', description: '文字描述', required: true },
    },
    category: 'generate',
    examples: ['生成3D模型', '文字创建模型'],
  },
  {
    name: 'set_texture',
    description: '为对象设置材质纹理',
    parameters: {
      object_name: { type: 'string', description: '对象名称', required: true },
      texture_id: { type: 'string', description: '纹理ID', required: true },
    },
    category: 'material',
    examples: ['设置材质', '应用纹理'],
  },
];

// ── 导出便捷函数 ──
export function createBlenderToolRouter(llmRouter: LLMRouter): ToolRouter {
  const toolRouter = new ToolRouter({
    llmRouter,
    enableLearning: true,
    enableAutoRouting: true,
    confidenceThreshold: 0.6,
    maxConcurrentCalls: 5,
    timeoutMs: 30000,
    retryAttempts: 3,
    retryDelayMs: 1000,
  });

  toolRouter.registerTools(BLENDER_TOOL_DEFINITIONS);
  return toolRouter;
}
