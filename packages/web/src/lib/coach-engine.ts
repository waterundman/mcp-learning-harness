import type { ExecutionEvent, CanonicalAction, RiskLevel } from './types';
import { extractToolName } from '@mcp-learning/shared';
import { inferUserLevel, adjustMessageForLevel, adjustFollowUpForLevel, type UserLevel } from './feedback-strategy';

// ── 教练消息类型 ──

export type CoachMessageType = 'insight' | 'warning' | 'question' | 'tip';

export interface CoachFollowUp {
  question: string;
  options: string[];
  correct: number;
}

export interface CoachMessage {
  id: string;
  eventId: string;
  type: CoachMessageType;
  content: string;
  followUp?: CoachFollowUp;
  relatedTerm?: string;
}

// ── 规则接口 ──

export interface CoachRule {
  name: string;
  priority: number;
  match: (event: ExecutionEvent, action?: CanonicalAction, history?: CoachContext) => boolean;
  generate: (event: ExecutionEvent, action?: CanonicalAction, history?: CoachContext) => CoachMessage;
}

export interface CoachContext {
  recentEvents: ExecutionEvent[];
  recentToolNames: string[];
  usedToolNames: Set<string>;
  consecutiveReadCount: number;
  coachMessages: CoachMessage[];
}

// ── 辅助函数 ──

function isReadOperation(event: ExecutionEvent): boolean {
  const method = event.rpcMethod ?? '';
  if (method.startsWith('tools/list') || method.startsWith('resources/')) return true;
  const readTools = [
    'get_scene_info', 'get_object_info', 'get_viewport_screenshot',
    'search_polyhaven_assets', 'search_sketchfab_models',
    'get_polyhaven_categories', 'get_polyhaven_status', 'get_sketchfab_status',
    'get_hunyuan3d_status', 'get_hyper3d_status',
  ];
  const toolName = extractToolName(event);
  return readTools.includes(toolName);
}

function isDestructiveRisk(event: ExecutionEvent): boolean {
  if (event.riskLevel === 'destructive') return true;
  const destructiveTools = [
    'execute_blender_code', 'delete_object', 'manage_gameobject',
    'manage_scene', 'manage_build',
  ];
  const toolName = extractToolName(event);
  return destructiveTools.includes(toolName);
}

function msgId(): string {
  return `coach-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// ── 内置规则 ──

const executeBlenderCodeRule: CoachRule = {
  name: 'execute-blender-code-warning',
  priority: 100,
  match: (event) => extractToolName(event) === 'execute_blender_code',
  generate: (event, _action, history) => {
    const level = history ? inferUserLevel(history) : 'beginner';
    const baseContent = '这个操作会直接修改场景。';
    const content = adjustMessageForLevel(baseContent, level, {
      beginner: '你知道它和 `get_scene_info` 的区别吗？`execute_blender_code` 会真正改变你的 3D 场景，而 `get_scene_info` 只是查看。',
      expert: '建议先确认当前场景状态。',
    });
    const followUp = adjustFollowUpForLevel(true, level) ? {
      question: '`execute_blender_code` 和 `get_scene_info` 的核心区别是什么？',
      options: [
        'execute_blender_code 只读取，get_scene_info 可以修改',
        'execute_blender_code 可以修改场景，get_scene_info 只读取状态',
        '两者功能完全相同',
      ],
      correct: 1,
    } : undefined;
    return {
      id: msgId(),
      eventId: event.eventId,
      type: 'warning',
      content,
      followUp,
      relatedTerm: 'execute_blender_code',
    };
  },
};

const destructiveRiskRule: CoachRule = {
  name: 'destructive-risk-warning',
  priority: 90,
  match: (event) => isDestructiveRisk(event),
  generate: (event, _action, history) => {
    const level = history ? inferUserLevel(history) : 'beginner';
    const toolName = extractToolName(event);
    const baseContent = '⚠️ 这是破坏性操作。';
    const content = adjustMessageForLevel(baseContent, level, {
      beginner: '建议先用 `get_object_info` 确认当前状态，避免意外丢失数据。',
      expert: `建议先确认 \`${toolName}\` 的影响范围。`,
    });
    return {
      id: msgId(),
      eventId: event.eventId,
      type: 'warning',
      content,
      relatedTerm: toolName,
    };
  },
};

const consecutiveReadRule: CoachRule = {
  name: 'consecutive-read-nudge',
  priority: 50,
  match: (_event, _action, history) => (history?.consecutiveReadCount ?? 0) >= 3,
  generate: (event, _action, history) => {
    const level = history ? inferUserLevel(history) : 'beginner';
    const count = history?.consecutiveReadCount ?? 3;
    const baseContent = `你已经连续读取了 ${count} 次。`;
    const content = adjustMessageForLevel(baseContent, level, {
      beginner: '要不要尝试一次修改操作？读取是安全的，但真正的学习来自实践！',
      expert: '是否考虑执行一次写入操作来推进进度？',
    });
    const followUp = adjustFollowUpForLevel(true, level) ? {
      question: '以下哪个是写入操作？',
      options: [
        'get_scene_info',
        'execute_blender_code',
        'get_viewport_screenshot',
      ],
      correct: 1,
    } : undefined;
    return {
      id: msgId(),
      eventId: event.eventId,
      type: 'question',
      content,
      followUp,
    };
  },
};

const newToolFirstUseRule: CoachRule = {
  name: 'new-tool-first-use',
  priority: 30,
  match: (event, _action, history) => {
    const toolName = extractToolName(event);
    if (!toolName || toolName === 'unknown') return false;
    return !(history?.usedToolNames.has(toolName) ?? false);
  },
  generate: (event, _action, history) => {
    const toolName = extractToolName(event);
    const level = history ? inferUserLevel(history) : 'beginner';
    const baseContent = `💡 首次使用 \`${toolName}\`。`;
    const content = adjustMessageForLevel(baseContent, level, {
      beginner: '这是一个新工具！尝试理解它的用途，它可能会成为你的好帮手。',
    });
    return {
      id: msgId(),
      eventId: event.eventId,
      type: 'tip',
      content,
      relatedTerm: toolName,
    };
  },
};

const optimizationSuggestionRule: CoachRule = {
  name: 'optimization-suggestion',
  priority: 20,
  match: (_event, _action, history) => {
    if (!history) return false;
    const recent = history.recentToolNames.slice(-5);
    if (recent.length < 4) return false;
    const uniqueCount = new Set(recent).size;
    return uniqueCount <= 2 && recent.length >= 4;
  },
  generate: (event, _action, history) => {
    const level = history ? inferUserLevel(history) : 'beginner';
    const recent = history?.recentToolNames.slice(-5) ?? [];
    const repeated = recent[recent.length - 1];
    const baseContent = `检测到重复调用模式：最近 5 次中多次使用 \`${repeated}\`。`;
    const content = adjustMessageForLevel(baseContent, level, {
      beginner: '重复调用同一个工具可能意味着你在探索，但也可以考虑是否有更高效的工具组合。',
      expert: '考虑是否有更优的工具组合或批量操作方式。',
    });
    return {
      id: msgId(),
      eventId: event.eventId,
      type: 'insight',
      content,
      relatedTerm: repeated,
    };
  },
};

const progressCelebrationRule: CoachRule = {
  name: 'progress-celebration',
  priority: 10,
  match: (_event, _action, history) => {
    if (!history) return false;
    const toolCount = history.usedToolNames.size;
    const milestones = [5, 10, 15, 20, 30, 50];
    return milestones.includes(toolCount);
  },
  generate: (event, _action, history) => {
    const toolCount = history?.usedToolNames.size ?? 0;
    const level = history ? inferUserLevel(history) : 'beginner';
    const baseContent = `🎉 里程碑达成！你已经使用了 ${toolCount} 种不同的工具。`;
    const content = adjustMessageForLevel(baseContent, level, {
      beginner: '继续探索，每一次尝试都在积累经验！',
      expert: '你的工具库已经相当丰富了。',
    });
    return {
      id: msgId(),
      eventId: event.eventId,
      type: 'insight',
      content,
    };
  },
};

// ── 规则注册表 ──

export const BUILTIN_RULES: CoachRule[] = [
  executeBlenderCodeRule,
  destructiveRiskRule,
  consecutiveReadRule,
  newToolFirstUseRule,
  optimizationSuggestionRule,
  progressCelebrationRule,
];

// ── 引擎核心 ──

export function createDefaultContext(): CoachContext {
  return {
    recentEvents: [],
    recentToolNames: [],
    usedToolNames: new Set(),
    consecutiveReadCount: 0,
    coachMessages: [],
  };
}

export function updateContext(ctx: CoachContext, event: ExecutionEvent, message: CoachMessage | null): CoachContext {
  const toolName = extractToolName(event);
  const isRead = isReadOperation(event);
  const newRecent = [...ctx.recentEvents, event].slice(-50);
  const newToolNames = [...ctx.recentToolNames, toolName].slice(-50);
  const newUsed = new Set(ctx.usedToolNames);
  if (toolName && toolName !== 'unknown') newUsed.add(toolName);
  const newMessages = message ? [...ctx.coachMessages, message].slice(-100) : ctx.coachMessages;
  return {
    recentEvents: newRecent,
    recentToolNames: newToolNames,
    usedToolNames: newUsed,
    consecutiveReadCount: isRead ? ctx.consecutiveReadCount + 1 : 0,
    coachMessages: newMessages,
  };
}

export function generateCoachMessage(
  event: ExecutionEvent,
  context: CoachContext,
  rules: CoachRule[] = BUILTIN_RULES,
  action?: CanonicalAction,
): CoachMessage | null {
  const sorted = [...rules].sort((a, b) => b.priority - a.priority);
  for (const rule of sorted) {
    if (rule.match(event, action, context)) {
      return rule.generate(event, action, context);
    }
  }
  return null;
}

export function processEvent(
  event: ExecutionEvent,
  context: CoachContext,
  rules: CoachRule[] = BUILTIN_RULES,
  action?: CanonicalAction,
): { message: CoachMessage | null; context: CoachContext } {
  const message = generateCoachMessage(event, context, rules, action);
  const nextContext = updateContext(context, event, message);
  return { message, context: nextContext };
}

// ── 辅助导出 ──

export function getCoachIcon(type: CoachMessageType): string {
  switch (type) {
    case 'insight':  return '💡';
    case 'warning':  return '⚠️';
    case 'question': return '❓';
    case 'tip':      return '📌';
  }
}

export function getCoachColor(type: CoachMessageType): string {
  switch (type) {
    case 'insight':  return 'var(--coach-insight, #3b82f6)';
    case 'warning':  return 'var(--coach-warning, #f97316)';
    case 'question': return 'var(--coach-question, #a855f7)';
    case 'tip':      return 'var(--coach-tip, #6b7280)';
  }
}

export function addRule(existing: CoachRule[], rule: CoachRule): CoachRule[] {
  return [...existing, rule].sort((a, b) => b.priority - a.priority);
}

export function removeRule(existing: CoachRule[], ruleName: string): CoachRule[] {
  return existing.filter((r) => r.name !== ruleName);
}
