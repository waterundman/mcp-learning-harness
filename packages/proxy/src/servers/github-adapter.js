import { StdioTransportAdapter } from '../transport/stdio-adapter.js';
import { HttpTransportAdapter } from '../transport/http-adapter.js';
export class GitHubAdapter {
    transport;
    requireApproval;
    onApprovalRequest;
    constructor(config) {
        if (config.transport === 'http') {
            this.transport = new HttpTransportAdapter({
                serverId: 'github',
                url: config.url ?? 'https://api.githubcopilot.com/mcp',
                headers: config.token ? { Authorization: `Bearer ${config.token}` } : {},
            });
        }
        else {
            this.transport = new StdioTransportAdapter({
                serverId: 'github',
                command: config.command ?? 'npx',
                args: ['-y', '@modelcontextprotocol/server-github'],
                env: {
                    PATH: process.env.PATH ?? '',
                    HOME: process.env.HOME ?? process.env.USERPROFILE ?? '/tmp',
                    GITHUB_TOKEN: config.token ?? process.env.GITHUB_TOKEN ?? '',
                },
            });
        }
        this.requireApproval = config.requireApproval ?? true;
        this.onApprovalRequest = config.onApprovalRequest;
    }
    async connect() {
        await this.transport.connect();
    }
    async disconnect() {
        await this.transport.disconnect();
    }
    async listTools() {
        return this.transport.listTools();
    }
    async callTool(name, args) {
        if (this.requireApproval && this.isWriteOperation(name)) {
            const approved = await this.requestApproval(name, args);
            if (!approved)
                throw new Error(`GitHub operation '${name}' denied by user`);
        }
        return this.transport.callTool(name, args);
    }
    isWriteOperation(toolName) {
        const writeOps = [
            'create_repository', 'create_or_update_file', 'push_files',
            'create_issue', 'update_issue', 'add_issue_comment',
            'create_pull_request', 'update_pull_request', 'merge_pull_request',
            'create_branch', 'create_tag', 'trigger_workflow', 'fork_repository',
        ];
        return writeOps.includes(toolName);
    }
    async requestApproval(operation, args) {
        if (this.onApprovalRequest)
            return this.onApprovalRequest(operation, args);
        console.warn(`[GitHubAdapter] Write operation requires approval: ${operation}`);
        return false;
    }
}
//# sourceMappingURL=github-adapter.js.map