import { randomUUID } from 'node:crypto';
import EventEmitter from 'node:events';
export class HttpTransportAdapter extends EventEmitter {
    config;
    serverId;
    sessionId;
    connected = false;
    abortController = null;
    constructor(config) {
        super();
        this.config = config;
        this.serverId = config.serverId;
        this.sessionId = randomUUID();
    }
    async connect() {
        this.abortController = new AbortController();
        this.connected = true;
    }
    async disconnect() {
        this.abortController?.abort();
        this.connected = false;
    }
    async listTools() {
        return this.sendRequest('tools/list', {});
    }
    async callTool(name, args) {
        return this.sendRequest('tools/call', { name, arguments: args });
    }
    isConnected() {
        return this.connected;
    }
    getServerId() {
        return this.serverId;
    }
    getSessionId() {
        return this.sessionId;
    }
    async sendRequest(method, params) {
        const requestId = randomUUID();
        const timestamp = new Date().toISOString();
        const requestEvent = {
            eventId: requestId,
            timestamp,
            rpcMethod: method,
            serverId: this.serverId,
            requestId,
            taskId: null,
            parentEventId: null,
            transport: 'streamable_http',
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
            let result;
            if (contentType.includes('text/event-stream')) {
                result = await this.parseSSE(response);
            }
            else {
                result = await response.json();
            }
            const responseEvent = {
                eventId: randomUUID(),
                timestamp: new Date().toISOString(),
                rpcMethod: method,
                serverId: this.serverId,
                requestId,
                taskId: null,
                parentEventId: requestId,
                transport: 'streamable_http',
                direction: 'response_in',
                sessionId: this.sessionId,
                traceId: requestId,
                normalized: { result },
                rawFrame: result,
                riskLevel: null,
            };
            this.emit('mcp-event', responseEvent);
            return responseEvent;
        }
        catch (error) {
            const errorEvent = {
                eventId: randomUUID(),
                timestamp: new Date().toISOString(),
                rpcMethod: method,
                serverId: this.serverId,
                requestId,
                taskId: null,
                parentEventId: requestId,
                transport: 'streamable_http',
                direction: 'response_in',
                sessionId: this.sessionId,
                traceId: requestId,
                normalized: { error: error.message },
                rawFrame: { error: error.message },
                riskLevel: null,
            };
            this.emit('mcp-event', errorEvent);
            return errorEvent;
        }
    }
    async parseSSE(response) {
        const reader = response.body?.getReader();
        if (!reader)
            throw new Error('No response body');
        const decoder = new TextDecoder();
        let buffer = '';
        let lastData = null;
        try {
            while (true) {
                const { done, value } = await reader.read();
                if (done)
                    break;
                buffer += decoder.decode(value, { stream: true });
                const lines = buffer.split('\n');
                buffer = lines.pop() ?? '';
                for (const line of lines) {
                    if (line.startsWith('data: ')) {
                        const data = line.slice(6).trim();
                        if (data === '[DONE]')
                            break;
                        try {
                            lastData = JSON.parse(data);
                        }
                        catch {
                            lastData = data;
                        }
                    }
                }
            }
        }
        finally {
            reader.releaseLock();
        }
        return lastData;
    }
}
//# sourceMappingURL=http-adapter.js.map