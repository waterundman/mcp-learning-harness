import type { QuizQuestion, QuizSubmission, QuizResult } from './types.js';
import { LearningPlanner, type LearnerMastery } from '../planner/index.js';

export class QuizEvaluator {
  private planner: LearningPlanner;

  constructor() {
    this.planner = new LearningPlanner();
  }

  evaluate(
    question: QuizQuestion,
    submission: QuizSubmission,
    currentMastery: LearnerMastery
  ): QuizResult {
    const correct = submission.selectedIndex === question.correctIndex;
    const score = correct ? 1 : 0;

    const masteryBefore = currentMastery.mastery;
    const updated = this.planner.updateMastery(currentMastery, correct);

    return {
      questionId: question.questionId,
      conceptKey: question.conceptKey,
      correct,
      score,
      explanation: question.explanation,
      masteryBefore,
      masteryAfter: updated.mastery,
    };
  }
}
