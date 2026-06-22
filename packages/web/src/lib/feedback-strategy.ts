import type { CoachMessageType, CoachContext } from './coach-engine';

// ── 用户水平 ──

export type UserLevel = 'beginner' | 'intermediate' | 'expert';

// ── 反馈策略 ──

export interface FeedbackStrategy {
  shouldShowDetails: boolean;
  complexity: 'simple' | 'moderate' | 'complex';
  actionOriented: boolean;
}

// ── 推断用户水平 ──

export function inferUserLevel(context: CoachContext): UserLevel {
  const toolCount = context.usedToolNames.size;
  if (toolCount <= 3) return 'beginner';
  if (toolCount <= 10) return 'intermediate';
  return 'expert';
}

// ── 获取反馈策略 ──

export function getFeedbackStrategy(level: UserLevel, messageType: CoachMessageType): FeedbackStrategy {
  switch (level) {
    case 'beginner':
      return {
        shouldShowDetails: true,
        complexity: 'simple',
        actionOriented: true,
      };
    case 'intermediate':
      return {
        shouldShowDetails: messageType === 'warning' || messageType === 'question',
        complexity: 'moderate',
        actionOriented: messageType === 'warning',
      };
    case 'expert':
      return {
        shouldShowDetails: messageType === 'warning',
        complexity: 'complex',
        actionOriented: false,
      };
  }
}

// ── 消息调整辅助 ──

export function adjustMessageForLevel(
  baseContent: string,
  level: UserLevel,
  details: { beginner?: string; expert?: string },
): string {
  switch (level) {
    case 'beginner':
      return details.beginner ? `${baseContent}\n\n${details.beginner}` : baseContent;
    case 'expert':
      return details.expert ?? baseContent;
    default:
      return baseContent;
  }
}

export function adjustFollowUpForLevel(
  hasFollowUp: boolean,
  level: UserLevel,
): boolean {
  if (level === 'expert') return false;
  if (level === 'beginner') return true;
  return hasFollowUp;
}
