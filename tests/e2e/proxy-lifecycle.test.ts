import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CaptureService } from '../../packages/proxy/src/capture.js';
import type { ExecutionEvent, EventStore } from '@mcp-learning/shared';
import { randomUUID } from 'node:crypto';

function createMockEventStore(): EventStore {
  return {
    insertEvent: vi.fn().mockResolvedValue(undefined),
    queryBySession: vi.fn().mockResolvedValue([]),
    queryByMethod: vi.fn().mockResolvedValue([]),
    queryByTraceId: vi.fn().mockResolvedValue([]),
    getEventCount: vi.fn().mockResolvedValue(0),
  } as unknown as EventStore;
}

function createMockEvent(overrides: Partial<ExecutionEvent> = {}): ExecutionEvent {
  return {
    eventId: randomUUID(),
    timestamp: new Date().toISOString(),
    rpcMethod: 'tools/call',
    serverId: 'test-server',
    requestId: null,
    taskId: null,
    parentEventId: null,
    transport: 'stdio',
    direction: 'request_out',
    sessionId: randomUUID(),
    traceId: randomUUID(),
    normalized: {},
    rawFrame: {},
    riskLevel: null,
    ...overrides,
  };
}

describe('MCP Proxy Lifecycle', () => {
  let captureService: CaptureService;
  let mockStore: EventStore;

  beforeEach(() => {
    mockStore = createMockEventStore();
    captureService = new CaptureService({ store: mockStore });
  });

  it('should capture a tools/list event', async () => {
    const event = createMockEvent({ rpcMethod: 'tools/list' });
    await captureService.capture(event);
    expect(captureService.getEventCount()).toBeGreaterThan(0);
    expect(mockStore.insertEvent).toHaveBeenCalledWith(event);
  });

  it('should capture a tools/call event pair', async () => {
    const sessionId = randomUUID();
    const traceId = randomUUID();

    const requestEvent = createMockEvent({
      rpcMethod: 'tools/call',
      sessionId,
      traceId,
      direction: 'request_out',
      normalized: { toolName: 'read_file', arguments: { path: '/tmp/test.txt' } },
    });

    const responseEvent = createMockEvent({
      rpcMethod: 'tools/call',
      sessionId,
      traceId,
      direction: 'response_in',
      parentEventId: requestEvent.eventId,
      normalized: { toolName: 'read_file', result: { content: 'Hello World' } },
    });

    await captureService.captureBatch([requestEvent, responseEvent]);
    expect(mockStore.insertEvent).toHaveBeenCalledTimes(2);
  });

  it('should emit events via EventEmitter', async () => {
    const receivedEvents: ExecutionEvent[] = [];
    captureService.on('mcp-event', (event: ExecutionEvent) => {
      receivedEvents.push(event);
    });

    const event = createMockEvent();
    await captureService.capture(event);
    expect(receivedEvents.length).toBeGreaterThanOrEqual(1);
    expect(receivedEvents[receivedEvents.length - 1].eventId).toBe(event.eventId);
  });
});
