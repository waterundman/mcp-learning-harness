import type { ExecutionEvent } from '../types.js';
export interface StdioAdapterConfig {
    serverId: string;
    command: string;
    args?: string[];
    env?: Record<string, string>;
}
export declare class StdioTransportAdapter {
    private client;
    private transport;
    private serverId;
    private sessionId;
    private eventBuffer;
    constructor(config: StdioAdapterConfig);
    connect(): Promise<void>;
    disconnect(): Promise<void>;
    listTools(): Promise<ExecutionEvent>;
    callTool(name: string, args: Record<string, unknown>): Promise<ExecutionEvent>;
    flushEvents(): ExecutionEvent[];
    getServerId(): string;
    getSessionId(): string;
}
//# sourceMappingURL=stdio-adapter.d.ts.map