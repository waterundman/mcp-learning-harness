import { describe, it, expect, beforeEach } from 'vitest';
import {
  generateCoachMessage,
  createDefaultContext,
  updateContext,
  processEvent,
  addRule,
  removeRule,
  getCoachIcon,
  getCoachColor,
  type CoachContext,
  type CoachRule,
  type CoachMessage,
  BUILTIN_RULES,
} from './coach-engine';
import { inferUserLevel, getFeedbackStrategy, type UserLevel } from './feedback-strategy';
import type { ExecutionEvent, RiskLevel } from './types';

// ── Test helpers ──

function createMockEvent(overrides: Partial<ExecutionEvent> = {}): ExecutionEvent {
  return {
    eventId: `evt-${Date.now()}`,
    timestamp: new Date().toISOString(),
    rpcMethod: 'tools/call',
    serverId: 'test-server',
    requestId: null,
    taskId: null,
    parentEventId: null,
    transport: 'stdio',
    direction: 'request_out',
    sessionId: 'test-session',
    traceId: 'test-trace',
    normalized: { name: 'test_tool', arguments: {} },
    rawFrame: {},
    riskLevel: 'read' as RiskLevel,
    ...overrides,
  };
}

// ── Tests ──

describe('coach-engine', () => {
  describe('generateCoachMessage', () => {
    let context: CoachContext;

    beforeEach(() => {
      context = createDefaultContext();
    });

    it('should return warning for execute_blender_code', () => {
      const event = createMockEvent({
        normalized: { name: 'execute_blender_code', arguments: {} },
      });

      const message = generateCoachMessage(event, context);

      expect(message).not.toBeNull();
      expect(message!.type).toBe('warning');
      expect(message!.content).toContain('直接修改场景');
      expect(message!.followUp).toBeDefined();
      expect(message!.relatedTerm).toBe('execute_blender_code');
    });

    it('should return warning for destructive risk operations', () => {
      const event = createMockEvent({
        riskLevel: 'destructive',
        normalized: { name: 'some_destructive_tool', arguments: {} },
      });

      const message = generateCoachMessage(event, context);

      expect(message).not.toBeNull();
      expect(message!.type).toBe('warning');
      expect(message!.content).toContain('破坏性操作');
    });

    it('should return question for consecutive reads', () => {
      context.consecutiveReadCount = 3;
      const event = createMockEvent({
        normalized: { name: 'get_scene_info', arguments: {} },
      });

      const message = generateCoachMessage(event, context);

      expect(message).not.toBeNull();
      expect(message!.type).toBe('question');
      expect(message!.content).toContain('连续读取');
      expect(message!.followUp).toBeDefined();
    });

    it('should return tip for first use of new tool', () => {
      const event = createMockEvent({
        normalized: { name: 'new_tool', arguments: {} },
      });

      const message = generateCoachMessage(event, context);

      expect(message).not.toBeNull();
      expect(message!.type).toBe('tip');
      expect(message!.content).toContain('首次使用');
    });

    it('should return null for known tool without special conditions', () => {
      context.usedToolNames.add('get_scene_info');
      const event = createMockEvent({
        normalized: { name: 'get_scene_info', arguments: {} },
      });

      const message = generateCoachMessage(event, context);

      expect(message).toBeNull();
    });
  });

  describe('rule priority', () => {
    it('should execute higher priority rules first', () => {
      const context = createDefaultContext();
      // execute_blender_code has priority 100, which is higher than new-tool-first-use (30)
      const event = createMockEvent({
        normalized: { name: 'execute_blender_code', arguments: {} },
      });

      const message = generateCoachMessage(event, context);

      // Should match execute-blender-code-warning (priority 100) over new-tool-first-use (priority 30)
      expect(message).not.toBeNull();
      expect(message!.type).toBe('warning');
      expect(message!.relatedTerm).toBe('execute_blender_code');
    });

    it('should execute destructive risk (90) before consecutive read (50)', () => {
      const context = createDefaultContext();
      context.consecutiveReadCount = 3;
      const event = createMockEvent({
        riskLevel: 'destructive',
        normalized: { name: 'execute_blender_code', arguments: {} },
      });

      const message = generateCoachMessage(event, context);

      // Should match execute-blender-code-warning (priority 100) first
      expect(message).not.toBeNull();
      expect(message!.relatedTerm).toBe('execute_blender_code');
    });
  });

  describe('createDefaultContext', () => {
    it('should create empty context', () => {
      const context = createDefaultContext();

      expect(context.recentEvents).toEqual([]);
      expect(context.recentToolNames).toEqual([]);
      expect(context.usedToolNames.size).toBe(0);
      expect(context.consecutiveReadCount).toBe(0);
      expect(context.coachMessages).toEqual([]);
    });
  });

  describe('updateContext', () => {
    it('should add event to recent events', () => {
      const context = createDefaultContext();
      const event = createMockEvent();

      const updated = updateContext(context, event, null);

      expect(updated.recentEvents).toHaveLength(1);
      expect(updated.recentEvents[0]).toBe(event);
    });

    it('should track used tool names', () => {
      const context = createDefaultContext();
      const event = createMockEvent({
        normalized: { name: 'my_tool', arguments: {} },
      });

      const updated = updateContext(context, event, null);

      expect(updated.usedToolNames.has('my_tool')).toBe(true);
    });

    it('should increment consecutive read count for read operations', () => {
      const context = createDefaultContext();
      const event = createMockEvent({
        normalized: { name: 'get_scene_info', arguments: {} },
      });

      const updated = updateContext(context, event, null);

      expect(updated.consecutiveReadCount).toBe(1);
    });

    it('should reset consecutive read count for write operations', () => {
      const context = createDefaultContext();
      context.consecutiveReadCount = 5;
      const event = createMockEvent({
        normalized: { name: 'execute_blender_code', arguments: {} },
      });

      const updated = updateContext(context, event, null);

      expect(updated.consecutiveReadCount).toBe(0);
    });

    it('should add message to coach messages', () => {
      const context = createDefaultContext();
      const event = createMockEvent();
      const message: CoachMessage = {
        id: 'msg-1',
        eventId: event.eventId,
        type: 'tip',
        content: 'Test message',
      };

      const updated = updateContext(context, event, message);

      expect(updated.coachMessages).toHaveLength(1);
      expect(updated.coachMessages[0]).toBe(message);
    });

    it('should limit recent events to 50', () => {
      const context = createDefaultContext();
      for (let i = 0; i < 60; i++) {
        context.recentEvents.push(createMockEvent());
      }
      const event = createMockEvent();

      const updated = updateContext(context, event, null);

      expect(updated.recentEvents).toHaveLength(50);
    });
  });

  describe('processEvent', () => {
    it('should return message and updated context', () => {
      const context = createDefaultContext();
      const event = createMockEvent({
        normalized: { name: 'execute_blender_code', arguments: {} },
      });

      const result = processEvent(event, context);

      expect(result.message).not.toBeNull();
      expect(result.context.recentEvents).toHaveLength(1);
      expect(result.context.usedToolNames.has('execute_blender_code')).toBe(true);
    });
  });

  describe('custom rules', () => {
    it('should support adding custom rules', () => {
      const customRule: CoachRule = {
        name: 'custom-rule',
        priority: 200,
        match: (event) => event.rpcMethod === 'custom/method',
        generate: (event) => ({
          id: 'custom-msg',
          eventId: event.eventId,
          type: 'insight',
          content: 'Custom rule triggered',
        }),
      };

      const rules = addRule(BUILTIN_RULES, customRule);
      const context = createDefaultContext();
      const event = createMockEvent({
        rpcMethod: 'custom/method',
      });

      const message = generateCoachMessage(event, context, rules);

      expect(message).not.toBeNull();
      expect(message!.type).toBe('insight');
      expect(message!.content).toBe('Custom rule triggered');
    });

    it('should support removing rules', () => {
      const rules = removeRule(BUILTIN_RULES, 'new-tool-first-use');
      const context = createDefaultContext();
      context.usedToolNames.add('get_scene_info');
      const event = createMockEvent({
        normalized: { name: 'get_scene_info', arguments: {} },
      });

      const message = generateCoachMessage(event, context, rules);

      // Should return null since new-tool-first-use was removed and get_scene_info is a known read tool
      expect(message).toBeNull();
    });
  });

  describe('getCoachIcon', () => {
    it('should return correct icons for each type', () => {
      expect(getCoachIcon('insight')).toBe('💡');
      expect(getCoachIcon('warning')).toBe('⚠️');
      expect(getCoachIcon('question')).toBe('❓');
      expect(getCoachIcon('tip')).toBe('📌');
    });
  });

  describe('getCoachColor', () => {
    it('should return CSS variables for colors', () => {
      expect(getCoachColor('insight')).toContain('--coach-insight');
      expect(getCoachColor('warning')).toContain('--coach-warning');
      expect(getCoachColor('question')).toContain('--coach-question');
      expect(getCoachColor('tip')).toContain('--coach-tip');
    });
  });

  describe('feedback-strategy', () => {
    it('should infer beginner for <=3 tools', () => {
      const context = createDefaultContext();
      context.usedToolNames.add('tool1');
      context.usedToolNames.add('tool2');
      expect(inferUserLevel(context)).toBe('beginner');
    });

    it('should infer intermediate for 4-10 tools', () => {
      const context = createDefaultContext();
      for (let i = 1; i <= 5; i++) context.usedToolNames.add(`tool${i}`);
      expect(inferUserLevel(context)).toBe('intermediate');
    });

    it('should infer expert for >10 tools', () => {
      const context = createDefaultContext();
      for (let i = 1; i <= 11; i++) context.usedToolNames.add(`tool${i}`);
      expect(inferUserLevel(context)).toBe('expert');
    });

    it('should return correct strategy for beginner', () => {
      const strategy = getFeedbackStrategy('beginner', 'tip');
      expect(strategy.shouldShowDetails).toBe(true);
      expect(strategy.complexity).toBe('simple');
      expect(strategy.actionOriented).toBe(true);
    });

    it('should return correct strategy for expert', () => {
      const strategy = getFeedbackStrategy('expert', 'tip');
      expect(strategy.shouldShowDetails).toBe(false);
      expect(strategy.complexity).toBe('complex');
      expect(strategy.actionOriented).toBe(false);
    });
  });

  describe('optimizationSuggestionRule', () => {
    it('should trigger when recent tool calls are repetitive', () => {
      const context = createDefaultContext();
      context.usedToolNames.add('get_scene_info');
      context.recentToolNames = ['get_scene_info', 'get_scene_info', 'get_scene_info', 'get_scene_info', 'get_scene_info'];
      const event = createMockEvent({
        normalized: { name: 'get_scene_info', arguments: {} },
      });

      const message = generateCoachMessage(event, context);

      expect(message).not.toBeNull();
      expect(message!.type).toBe('insight');
      expect(message!.content).toContain('重复调用模式');
    });

    it('should not trigger with diverse tool usage', () => {
      const context = createDefaultContext();
      for (const t of ['tool_a', 'tool_b', 'tool_c', 'tool_d', 'tool_e', 'tool_f']) {
        context.usedToolNames.add(t);
      }
      context.recentToolNames = ['tool_a', 'tool_b', 'tool_c', 'tool_d', 'tool_e'];
      const event = createMockEvent({
        normalized: { name: 'tool_f', arguments: {} },
      });

      const message = generateCoachMessage(event, context);

      expect(message).toBeNull();
    });
  });

  describe('progressCelebrationRule', () => {
    it('should trigger at milestone of 5 tools', () => {
      const context = createDefaultContext();
      for (let i = 1; i <= 5; i++) context.usedToolNames.add(`tool${i}`);
      context.recentToolNames = ['tool1', 'tool2', 'tool3', 'tool4', 'tool5'];
      const event = createMockEvent({
        normalized: { name: 'tool5', arguments: {} },
      });

      const result = processEvent(event, context);

      expect(result.message).not.toBeNull();
      expect(result.message!.content).toContain('里程碑');
      expect(result.message!.content).toContain('5');
    });

    it('should not trigger at non-milestone count', () => {
      const context = createDefaultContext();
      for (let i = 1; i <= 3; i++) context.usedToolNames.add(`tool${i}`);
      context.recentToolNames = ['tool1', 'tool2', 'tool3'];
      const event = createMockEvent({
        normalized: { name: 'tool4', arguments: {} },
      });

      const result = processEvent(event, context);

      // Should get new-tool-first-use tip instead of celebration
      expect(result.message).not.toBeNull();
      expect(result.message!.type).toBe('tip');
    });
  });

  describe('user level aware messages', () => {
    it('should show followUp for beginner on execute_blender_code', () => {
      const context = createDefaultContext();
      const event = createMockEvent({
        normalized: { name: 'execute_blender_code', arguments: {} },
      });

      const message = generateCoachMessage(event, context);

      expect(message).not.toBeNull();
      expect(message!.followUp).toBeDefined();
      expect(message!.content).toContain('区别');
    });

    it('should not show followUp for expert on execute_blender_code', () => {
      const context = createDefaultContext();
      for (let i = 1; i <= 12; i++) context.usedToolNames.add(`tool${i}`);
      const event = createMockEvent({
        normalized: { name: 'execute_blender_code', arguments: {} },
      });

      const message = generateCoachMessage(event, context);

      expect(message).not.toBeNull();
      expect(message!.followUp).toBeUndefined();
      expect(message!.content).toContain('确认');
    });
  });
});
