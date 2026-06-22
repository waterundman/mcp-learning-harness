import { EventEmitter } from 'node:events';
export class CaptureService extends EventEmitter {
    store;
    eventCount = 0;
    constructor(config) {
        super();
        this.store = config.store;
    }
    async capture(event) {
        // 不改写原报文，只做标准化存储
        await this.store.insertEvent(event);
        this.eventCount++;
        // 发射事件供实时推送
        this.emit('mcp-event', event);
    }
    async captureBatch(events) {
        for (const event of events) {
            await this.capture(event);
        }
    }
    getEventCount() {
        return this.eventCount;
    }
    async queryBySession(sessionId) {
        return this.store.queryBySession(sessionId);
    }
    async queryByMethod(rpcMethod) {
        return this.store.queryByMethod(rpcMethod);
    }
}
//# sourceMappingURL=capture.js.map