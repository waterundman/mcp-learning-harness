'use client';

import { useMultiServer } from './useMultiServer';
import type { ExecutionEvent, CanonicalAction, TermCandidate } from '../lib/types';
import type { CoachMessage } from '../lib/coach-engine';
import type { LearningPlan } from '../lib/learning-path';

// ── 兼容性接口 ──

interface SocketState {
  connected: boolean;
  events: ExecutionEvent[];
  actions: CanonicalAction[];
  terms: TermCandidate[];
  coachMessages: CoachMessage[];
  learningPath: LearningPlan | null;
}

// ── 兼容性包装器 ──

/**
 * @deprecated 使用 useMultiServer 替代
 * 这个 hook 保持向后兼容，返回活跃 Server 的状态
 */
export function useSocket() {
  const {
    connected,
    events,
    actions,
    terms,
    coachMessages,
    learningPath,
    clearEvents,
  } = useMultiServer();

  return {
    connected,
    events,
    actions,
    terms,
    coachMessages,
    learningPath,
    clearEvents: () => clearEvents(),
  };
}
