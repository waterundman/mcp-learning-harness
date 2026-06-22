import type { ExecutionEvent, EventStore } from '@mcp-learning/shared';
import { EventEmitter } from 'node:events';

export interface CaptureServiceConfig {
  store: EventStore;
}

export class CaptureService extends EventEmitter {
  private store: EventStore;
  private eventCount = 0;

  constructor(config: CaptureServiceConfig) {
    super();
    this.store = config.store;
  }

  async capture(event: ExecutionEvent): Promise<void> {
    // 不改写原报文，只做标准化存储
    await this.store.insertEvent(event);
    this.eventCount++;

    // 发射事件供实时推送
    this.emit('mcp-event', event);
  }

  async captureBatch(events: ExecutionEvent[]): Promise<void> {
    for (const event of events) {
      await this.capture(event);
    }
  }

  getEventCount(): number {
    return this.eventCount;
  }

  async queryBySession(sessionId: string): Promise<ExecutionEvent[]> {
    return this.store.queryBySession(sessionId);
  }

  async queryByMethod(rpcMethod: string): Promise<ExecutionEvent[]> {
    return this.store.queryByMethod(rpcMethod);
  }
}
