import type { ExecutionEvent } from '../types.js';
export interface GitHubAdapterConfig {
    transport: 'stdio' | 'http';
    command?: string;
    url?: string;
    token?: string;
    requireApproval?: boolean;
    onApprovalRequest?: (operation: string, args: Record<string, unknown>) => Promise<boolean>;
}
export declare class GitHubAdapter {
    private transport;
    private requireApproval;
    private onApprovalRequest?;
    constructor(config: GitHubAdapterConfig);
    connect(): Promise<void>;
    disconnect(): Promise<void>;
    listTools(): Promise<ExecutionEvent>;
    callTool(name: string, args: Record<string, unknown>): Promise<ExecutionEvent>;
    private isWriteOperation;
    private requestApproval;
}
//# sourceMappingURL=github-adapter.d.ts.map