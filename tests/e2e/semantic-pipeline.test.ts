import { describe, it, expect } from 'vitest';
import { Interpreter } from '../../packages/proxy/src/interpreter.js';
import { TermScanner } from '../../packages/proxy/src/term-scanner.js';
import type { ExecutionEvent } from '../../packages/proxy/src/types.js';
import { randomUUID } from 'node:crypto';

function createMockEvent(overrides: Partial<ExecutionEvent> = {}): ExecutionEvent {
  return {
    eventId: randomUUID(),
    timestamp: new Date().toISOString(),
    rpcMethod: 'tools/call',
    serverId: 'filesystem',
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

describe('Semantic Pipeline', () => {
  const interpreter = new Interpreter();
  const termScanner = new TermScanner();

  it('should interpret read_file as read action', async () => {
    const event = createMockEvent({
      normalized: { toolName: 'read_file', arguments: { path: '/home/user/config.json' } },
    });

    const action = await interpreter.interpret(event);
    expect(action.actionType).toBe('read');
    expect(action.riskLevel).toBe('read');
    expect(action.objects).toContain('/home/user/config.json');
    expect(action.confidence).toBeGreaterThan(0.8);
  });

  it('should interpret write_file as update action', async () => {
    const event = createMockEvent({
      normalized: { toolName: 'write_file', arguments: { path: '/tmp/out.txt', content: 'data' } },
    });

    const action = await interpreter.interpret(event);
    expect(action.actionType).toBe('update');
    expect(action.riskLevel).toBe('write');
  });

  it('should interpret create_directory as create action', async () => {
    const event = createMockEvent({
      normalized: { toolName: 'create_directory', arguments: { path: '/tmp/new-dir' } },
    });

    const action = await interpreter.interpret(event);
    expect(action.actionType).toBe('create');
    expect(action.riskLevel).toBe('write');
  });

  it('should scan terms from a read_file event', () => {
    const event = createMockEvent({
      normalized: { toolName: 'read_file', arguments: { path: '/tmp/test.txt' } },
    });

    const terms = termScanner.scanFromEvent(event);
    expect(terms.length).toBeGreaterThan(0);

    const pathTerm = terms.find((t) => t.normalized === 'path' || t.surface.includes('path'));
    expect(pathTerm).toBeDefined();
    expect(pathTerm?.layeredExplanation.l1_concept).toBeTruthy();
    expect(pathTerm?.layeredExplanation.l4_principle).toBeTruthy();
  });

  it('should produce full pipeline: event → action → terms', async () => {
    const event = createMockEvent({
      normalized: { toolName: 'write_file', arguments: { path: '/home/user/output.log', content: 'test' } },
    });

    const action = await interpreter.interpret(event);
    const terms = termScanner.scanFromAction(action);

    expect(action.actionType).toBe('update');
    expect(terms.length).toBeGreaterThan(0);

    // 验证术语包含 L1-L4
    for (const term of terms) {
      expect(term.layeredExplanation.l1_concept).toBeTruthy();
      expect(term.layeredExplanation.l2_usage).toBeTruthy();
      expect(term.layeredExplanation.l3_parameters).toBeTruthy();
      expect(term.layeredExplanation.l4_principle).toBeTruthy();
    }
  });
});
