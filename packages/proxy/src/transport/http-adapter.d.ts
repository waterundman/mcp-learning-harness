import type { ExecutionEvent } from '../types.js';
import EventEmitter from 'node:events';
export interface HttpAdapterConfig {
    serverId: string;
    url: string;
    headers?: Record<string, string>;
    timeout?: number;
    maxRetries?: number;
}
export declare class HttpTransportAdapter extends EventEmitter {
    private config;
    private serverId;
    private sessionId;
    private connected;
    private abortController;
    constructor(config: HttpAdapterConfig);
    connect(): Promise<void>;
    disconnect(): Promise<void>;
    listTools(): Promise<ExecutionEvent>;
    callTool(name: string, args: Record<string, unknown>): Promise<ExecutionEvent>;
    isConnected(): boolean;
    getServerId(): string;
    getSessionId(): string;
    private sendRequest;
    private parseSSE;
}
//# sourceMappingURL=http-adapter.d.ts.map