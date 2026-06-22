import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import type { ExecutionEvent, TransportType, RiskLevel } from '../types.js';
import { randomUUID } from 'node:crypto';

export interface StdioAdapterConfig {
  serverId: string;
  command: string;
  args?: string[];
  env?: Record<string, string>;
}

function assessRiskLevel(toolName: string, args?: Record<string, unknown>): RiskLevel {
  const destructiveTools = [
    'execute_blender_code',
    'blender_generate_hunyuan3d_model',
    'blender_generate_hyper3d_model_via_text',
    'blender_generate_hyper3d_model_via_images',
  ];

  const writeTools = [
    'blender_download_polyhaven_asset',
    'blender_download_sketchfab_model',
    'blender_import_generated_asset',
    'blender_import_generated_asset_hunyuan',
    'blender_set_texture',
    'send_chat_response',
  ];

  if (destructiveTools.includes(toolName)) {
    if (toolName === 'execute_blender_code' && args?.code) {
      const code = String(args.code);
      const dangerousPatterns = [/bpy\.ops\.wm\.quit_blender/i, /os\.system/i, /subprocess/i];
      if (dangerousPatterns.some((p) => p.test(code))) {
        return 'destructive';
      }
    }
    return 'destructive';
  }

  if (writeTools.includes(toolName)) {
    return 'write';
  }

  return 'read';
}

function inferIntent(toolName: string, args?: Record<string, unknown>): string {
  const intentMap: Record<string, string> = {
    get_scene_info: '获取场景信息',
    get_object_info: '获取对象详情',
    get_viewport_screenshot: '截取视口截图',
    execute_blender_code: '执行 Blender Python 代码',
    blender_download_polyhaven_asset: '下载 Polyhaven 资产',
    blender_download_sketchfab_model: '下载 Sketchfab 模型',
    blender_generate_hunyuan3d_model: '生成 Hunyuan3D 模型',
    blender_generate_hyper3d_model_via_text: '通过文本生成 3D 模型',
    blender_generate_hyper3d_model_via_images: '通过图片生成 3D 模型',
    blender_search_polyhaven_assets: '搜索 Polyhaven 资产',
    blender_search_sketchfab_models: '搜索 Sketchfab 模型',
    blender_set_texture: '设置纹理',
    blender_import_generated_asset: '导入生成的资产',
    blender_import_generated_asset_hunyuan: '导入 Hunyuan3D 资产',
    send_chat_response: '发送聊天响应',
    get_chat_message: '获取聊天消息',
  };

  return intentMap[toolName] ?? `执行 ${toolName}`;
}

export class StdioTransportAdapter {
  private client: Client;
  private transport: StdioClientTransport;
  private serverId: string;
  private sessionId: string;
  private eventBuffer: ExecutionEvent[] = [];

  constructor(config: StdioAdapterConfig) {
    this.serverId = config.serverId;
    this.sessionId = randomUUID();
    
    this.transport = new StdioClientTransport({
      command: config.command,
      args: config.args ?? [],
      env: config.env,
    });

    this.client = new Client(
      { name: 'mcp-learning-harness', version: '1.0.0' },
      { capabilities: {} }
    );
  }

  async connect(): Promise<void> {
    await this.client.connect(this.transport);
  }

  async disconnect(): Promise<void> {
    await this.client.close();
  }

  async listTools(): Promise<ExecutionEvent> {
    const requestId = randomUUID();
    const timestamp = new Date().toISOString();

    const requestEvent: ExecutionEvent = {
      eventId: requestId,
      timestamp,
      rpcMethod: 'tools/list',
      serverId: this.serverId,
      requestId,
      taskId: null,
      parentEventId: null,
      transport: 'stdio' as TransportType,
      direction: 'request_out',
      sessionId: this.sessionId,
      traceId: requestId,
      normalized: { toolName: 'tools/list', intent: '获取工具列表', arguments: {} },
      rawFrame: { method: 'tools/list' },
      riskLevel: 'read',
    };
    this.eventBuffer.push(requestEvent);

    const result = await this.client.listTools();

    const responseEvent: ExecutionEvent = {
      eventId: randomUUID(),
      timestamp: new Date().toISOString(),
      rpcMethod: 'tools/list',
      serverId: this.serverId,
      requestId,
      taskId: null,
      parentEventId: requestId,
      transport: 'stdio' as TransportType,
      direction: 'response_in',
      sessionId: this.sessionId,
      traceId: requestId,
      normalized: { toolName: 'tools/list', intent: '获取工具列表', result: result.tools },
      rawFrame: result,
      riskLevel: 'read',
    };
    this.eventBuffer.push(responseEvent);

    return responseEvent;
  }

  async callTool(name: string, args: Record<string, unknown>): Promise<ExecutionEvent> {
    const requestId = randomUUID();
    const timestamp = new Date().toISOString();
    const riskLevel = assessRiskLevel(name, args);
    const intent = inferIntent(name, args);

    const requestEvent: ExecutionEvent = {
      eventId: requestId,
      timestamp,
      rpcMethod: 'tools/call',
      serverId: this.serverId,
      requestId,
      taskId: null,
      parentEventId: null,
      transport: 'stdio' as TransportType,
      direction: 'request_out',
      sessionId: this.sessionId,
      traceId: requestId,
      normalized: { toolName: name, intent, arguments: args },
      rawFrame: { method: 'tools/call', params: { name, arguments: args } },
      riskLevel,
    };
    this.eventBuffer.push(requestEvent);

    const result = await this.client.callTool({ name, arguments: args });

    const responseEvent: ExecutionEvent = {
      eventId: randomUUID(),
      timestamp: new Date().toISOString(),
      rpcMethod: 'tools/call',
      serverId: this.serverId,
      requestId,
      taskId: null,
      parentEventId: requestId,
      transport: 'stdio' as TransportType,
      direction: 'response_in',
      sessionId: this.sessionId,
      traceId: requestId,
      normalized: { toolName: name, intent, result, arguments: args },
      rawFrame: result,
      riskLevel,
    };
    this.eventBuffer.push(responseEvent);

    return responseEvent;
  }

  flushEvents(): ExecutionEvent[] {
    const events = [...this.eventBuffer];
    this.eventBuffer = [];
    return events;
  }

  getServerId(): string {
    return this.serverId;
  }

  getSessionId(): string {
    return this.sessionId;
  }
}
