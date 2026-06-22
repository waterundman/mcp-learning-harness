import type { ExecutionEvent } from '../types.js';
export declare class EventStore {
    insertEvent(event: ExecutionEvent): Promise<void>;
    queryBySession(sessionId: string): Promise<ExecutionEvent[]>;
    queryByMethod(rpcMethod: string): Promise<ExecutionEvent[]>;
    queryByTraceId(traceId: string): Promise<ExecutionEvent[]>;
    getEventCount(): Promise<number>;
    private rowToEvent;
}
//# sourceMappingURL=event-store.d.ts.map