import type { LearnerMastery } from './bkt.js';

interface ScoreInput {
  conceptKey: string;
  mastery: LearnerMastery;
  riskWeight: number;
  distanceToGoal: number;
}

interface ScoredConcept {
  conceptKey: string;
  priority: number;
  reason: string;
  mode: 'read' | 'watch' | 'simulate' | 'execute' | 'quiz';
}

export class PriorityScorer {
  score(input: ScoreInput): number {
    const masteryVal = input.mastery.mastery;
    const risk = input.riskWeight;
    const distance = input.distanceToGoal;

    let recencyPenalty = 0;
    if (input.mastery.lastPracticedAt) {
      const hoursSince = (Date.now() - new Date(input.mastery.lastPracticedAt).getTime()) / (1000 * 60 * 60);
      recencyPenalty = Math.min(1, hoursSince / 168);
    }

    const priority =
      (1 - masteryVal) * 0.45 +
      risk * 0.25 +
      (distance === Infinity ? 0.5 : Math.max(0, 1 - distance / 10)) * 0.20 +
      recencyPenalty * 0.10;

    return Math.min(1, Math.max(0, priority));
  }

  chooseMode(mastery: number): ScoredConcept['mode'] {
    if (mastery < 0.2) return 'read';
    if (mastery < 0.4) return 'watch';
    if (mastery < 0.6) return 'simulate';
    if (mastery < 0.8) return 'execute';
    return 'quiz';
  }

  explainPriority(input: ScoreInput): string {
    const masteryVal = input.mastery.mastery;
    if (masteryVal < 0.2) return `${input.conceptKey}: 未掌握，建议先阅读概念`;
    if (masteryVal < 0.5) return `${input.conceptKey}: 部分掌握，建议通过练习巩固`;
    return `${input.conceptKey}: 接近掌握，建议通过测验验证`;
  }
}
