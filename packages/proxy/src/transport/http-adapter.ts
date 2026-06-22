import type { ExecutionEvent, TransportType } from '../types.js';
import { randomUUID } from 'node:crypto';
import EventEmitter from 'node:events';

export interface HttpAdapterConfig {
  serverId: string;
  url: string;
  headers?: Record<string, string>;
  timeout?: number;
  maxRetries?: number;
}

export class HttpTransportAdapter extends EventEmitter {
  private config: HttpAdapterConfig;
  private serverId: string;
  private sessionId: string;
  private connected = false;
  private abortController: AbortController | null = null;

  constructor(config: HttpAdapterConfig) {
    super();
    this.config = config;
    this.serverId = config.serverId;
    this.sessionId = randomUUID();
  }

  async connect(): Promise<void> {
    this.abortController = new AbortController();
    this.connected = true;
  }

  async disconnect(): Promise<void> {
    this.abortController?.abort();
    this.connected = false;
  }

  async listTools(): Promise<ExecutionEvent> {
    return this.sendRequest('tools/list', {});
  }

  async callTool(name: string, args: Record<string, unknown>): Promise<ExecutionEvent> {
    return this.sendRequest('tools/call', { name, arguments: args });
  }

  isConnected(): boolean {
    return this.connected;
  }

  getServerId(): string {
    return this.serverId;
  }

  getSessionId(): string {
    return this.sessionId;
  }

  private async sendRequest(method: string, params: Record<string, unknown>): Promise<ExecutionEvent> {
    const requestId = randomUUID();
    const timestamp = new Date().toISOString();

    const requestEvent: ExecutionEvent = {
      eventId: requestId,
      timestamp,
      rpcMethod: method,
      serverId: this.serverId,
      requestId,
      taskId: null,
      parentEventId: null,
      transport: 'streamable_http' as TransportType,
      direction: 'request_out',
      sessionId: this.sessionId,
      traceId: requestId,
      normalized: params,
      rawFrame: { jsonrpc: '2.0', id: requestId, method, params },
      riskLevel: null,
    };

    this.emit('mcp-event', requestEvent);

    try {
      const response = await fetch(this.config.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
          ...this.config.headers,
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: requestId,
          method,
          params,
        }),
        signal: this.abortController?.signal,
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const contentType = response.headers.get('content-type') ?? '';
      let result: unknown;

      if (contentType.includes('text/event-stream')) {
        result = await this.parseSSE(response);
      } else {
        result = await response.json();
      }

      const responseEvent: ExecutionEvent = {
        eventId: randomUUID(),
        timestamp: new Date().toISOString(),
        rpcMethod: method,
        serverId: this.serverId,
        requestId,
        taskId: null,
        parentEventId: requestId,
        transport: 'streamable_http' as TransportType,
        direction: 'response_in',
        sessionId: this.sessionId,
        traceId: requestId,
        normalized: { result },
        rawFrame: result as Record<string, unknown>,
        riskLevel: null,
      };

      this.emit('mcp-event', responseEvent);
      return responseEvent;
    } catch (error) {
      const errorEvent: ExecutionEvent = {
        eventId: randomUUID(),
        timestamp: new Date().toISOString(),
        rpcMethod: method,
        serverId: this.serverId,
        requestId,
        taskId: null,
        parentEventId: requestId,
        transport: 'streamable_http' as TransportType,
        direction: 'response_in',
        sessionId: this.sessionId,
        traceId: requestId,
        normalized: { error: (error as Error).message },
        rawFrame: { error: (error as Error).message },
        riskLevel: null,
      };

      this.emit('mcp-event', errorEvent);
      return errorEvent;
    }
  }

  private async parseSSE(response: Response): Promise<unknown> {
    const reader = response.body?.getReader();
    if (!reader) throw new Error('No response body');

    const decoder = new TextDecoder();
    let buffer = '';
    let lastData: unknown = null;

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6).trim();
            if (data === '[DONE]') break;
            try {
              lastData = JSON.parse(data);
            } catch {
              lastData = data;
            }
          }
        }
      }
    } finally {
      reader.releaseLock();
    }

    return lastData;
  }
}
