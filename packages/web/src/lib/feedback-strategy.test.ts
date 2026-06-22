import { describe, it, expect } from 'vitest';
import {
  inferUserLevel,
  getFeedbackStrategy,
  adjustMessageForLevel,
  adjustFollowUpForLevel,
  type UserLevel,
} from './feedback-strategy';
import type { CoachContext } from './coach-engine';

function createContext(toolCount: number): CoachContext {
  const ctx: CoachContext = {
    recentEvents: [],
    recentToolNames: [],
    usedToolNames: new Set(),
    consecutiveReadCount: 0,
    coachMessages: [],
  };
  for (let i = 0; i < toolCount; i++) ctx.usedToolNames.add(`tool${i}`);
  return ctx;
}

describe('feedback-strategy', () => {
  describe('inferUserLevel', () => {
    it('returns beginner for 0-3 tools', () => {
      expect(inferUserLevel(createContext(0))).toBe('beginner');
      expect(inferUserLevel(createContext(1))).toBe('beginner');
      expect(inferUserLevel(createContext(3))).toBe('beginner');
    });

    it('returns intermediate for 4-10 tools', () => {
      expect(inferUserLevel(createContext(4))).toBe('intermediate');
      expect(inferUserLevel(createContext(7))).toBe('intermediate');
      expect(inferUserLevel(createContext(10))).toBe('intermediate');
    });

    it('returns expert for >10 tools', () => {
      expect(inferUserLevel(createContext(11))).toBe('expert');
      expect(inferUserLevel(createContext(20))).toBe('expert');
    });
  });

  describe('getFeedbackStrategy', () => {
    it('beginner always shows details and simple complexity', () => {
      const types = ['insight', 'warning', 'question', 'tip'] as const;
      for (const t of types) {
        const s = getFeedbackStrategy('beginner', t);
        expect(s.shouldShowDetails).toBe(true);
        expect(s.complexity).toBe('simple');
        expect(s.actionOriented).toBe(true);
      }
    });

    it('intermediate shows details only for warning/question', () => {
      expect(getFeedbackStrategy('intermediate', 'warning').shouldShowDetails).toBe(true);
      expect(getFeedbackStrategy('intermediate', 'question').shouldShowDetails).toBe(true);
      expect(getFeedbackStrategy('intermediate', 'tip').shouldShowDetails).toBe(false);
      expect(getFeedbackStrategy('intermediate', 'insight').shouldShowDetails).toBe(false);
    });

    it('expert only shows details for warning', () => {
      expect(getFeedbackStrategy('expert', 'warning').shouldShowDetails).toBe(true);
      expect(getFeedbackStrategy('expert', 'tip').shouldShowDetails).toBe(false);
      expect(getFeedbackStrategy('expert', 'insight').shouldShowDetails).toBe(false);
    });
  });

  describe('adjustMessageForLevel', () => {
    it('appends beginner detail for beginner', () => {
      const result = adjustMessageForLevel('Base.', 'beginner', { beginner: 'Extra info.' });
      expect(result).toBe('Base.\n\nExtra info.');
    });

    it('returns expert text for expert', () => {
      const result = adjustMessageForLevel('Base.', 'expert', { expert: 'Short.' });
      expect(result).toBe('Short.');
    });

    it('returns base for intermediate when no intermediate detail', () => {
      const result = adjustMessageForLevel('Base.', 'intermediate', {});
      expect(result).toBe('Base.');
    });
  });

  describe('adjustFollowUpForLevel', () => {
    it('always returns true for beginner', () => {
      expect(adjustFollowUpForLevel(false, 'beginner')).toBe(true);
      expect(adjustFollowUpForLevel(true, 'beginner')).toBe(true);
    });

    it('always returns false for expert', () => {
      expect(adjustFollowUpForLevel(true, 'expert')).toBe(false);
      expect(adjustFollowUpForLevel(false, 'expert')).toBe(false);
    });

    it('returns original value for intermediate', () => {
      expect(adjustFollowUpForLevel(true, 'intermediate')).toBe(true);
      expect(adjustFollowUpForLevel(false, 'intermediate')).toBe(false);
    });
  });
});
