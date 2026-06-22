import { BKTModel, type LearnerMastery } from './bkt.js';
import { PriorityScorer } from './scorer.js';

export interface LearningStep {
  conceptKey: string;
  reason: string;
  mode: 'read' | 'watch' | 'simulate' | 'execute' | 'quiz';
  estimatedEffortMin: number;
  priority: number;
}

export interface LearningPlan {
  goal: string;
  steps: LearningStep[];
  totalEstimatedMin: number;
  generatedAt: string;
}

interface PlannerInput {
  goal: string;
  learnerState: Map<string, LearnerMastery>;
  prerequisites: Map<string, string[]>;
  riskWeights: Map<string, number>;
  distances: Map<string, number>;
}

export class LearningPlanner {
  private bkt: BKTModel;
  private scorer: PriorityScorer;

  constructor() {
    this.bkt = new BKTModel();
    this.scorer = new PriorityScorer();
  }

  plan(input: PlannerInput): LearningPlan {
    const scored: Array<{ conceptKey: string; priority: number; reason: string; mode: LearningStep['mode'] }> = [];

    for (const [conceptKey] of input.prerequisites) {
      const mastery = input.learnerState.get(conceptKey) ?? {
        mastery: 0,
        exposureCount: 0,
        successCount: 0,
        failureCount: 0,
        lastPracticedAt: null,
      };

      const riskWeight = input.riskWeights.get(conceptKey) ?? 0;
      const distance = input.distances.get(conceptKey) ?? Infinity;

      const priority = this.scorer.score({
        conceptKey,
        mastery,
        riskWeight,
        distanceToGoal: distance,
      });

      const mode = this.scorer.chooseMode(mastery.mastery);
      const reason = this.scorer.explainPriority({ conceptKey, mastery, riskWeight, distanceToGoal: distance });

      scored.push({ conceptKey, priority, reason, mode });
    }

    scored.sort((a, b) => b.priority - a.priority);

    const steps: LearningStep[] = scored.map((s) => ({
      conceptKey: s.conceptKey,
      reason: s.reason,
      mode: s.mode,
      estimatedEffortMin: this.estimateEffort(s.mode),
      priority: s.priority,
    }));

    return {
      goal: input.goal,
      steps,
      totalEstimatedMin: steps.reduce((sum, s) => sum + s.estimatedEffortMin, 0),
      generatedAt: new Date().toISOString(),
    };
  }

  private estimateEffort(mode: LearningStep['mode']): number {
    switch (mode) {
      case 'read': return 5;
      case 'watch': return 10;
      case 'simulate': return 15;
      case 'execute': return 20;
      case 'quiz': return 10;
    }
  }

  updateMastery(current: LearnerMastery, correct: boolean): LearnerMastery {
    return this.bkt.update(current, correct);
  }

  explainMastery(mastery: number, conceptKey: string): string {
    return this.bkt.explain(mastery, conceptKey);
  }
}

export type { LearnerMastery };
