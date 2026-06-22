import type { ExecutionEvent, EventStore } from '@mcp-learning/shared';
import { EventEmitter } from 'node:events';
export interface CaptureServiceConfig {
    store: EventStore;
}
export declare class CaptureService extends EventEmitter {
    private store;
    private eventCount;
    constructor(config: CaptureServiceConfig);
    capture(event: ExecutionEvent): Promise<void>;
    captureBatch(events: ExecutionEvent[]): Promise<void>;
    getEventCount(): number;
    queryBySession(sessionId: string): Promise<ExecutionEvent[]>;
    queryByMethod(rpcMethod: string): Promise<ExecutionEvent[]>;
}
//# sourceMappingURL=capture.d.ts.map