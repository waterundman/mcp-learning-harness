export interface BKTParams {
  pInit: number;
  pTransit: number;
  pGuess: number;
  pSlip: number;
}

export interface LearnerMastery {
  mastery: number;
  exposureCount: number;
  successCount: number;
  failureCount: number;
  lastPracticedAt: string | null;
}

const DEFAULT_PARAMS: BKTParams = {
  pInit: 0.3,
  pTransit: 0.1,
  pGuess: 0.25,
  pSlip: 0.1,
};

export class BKTModel {
  private params: BKTParams;

  constructor(params: BKTParams = DEFAULT_PARAMS) {
    this.params = params;
  }

  update(mastery: LearnerMastery, correct: boolean): LearnerMastery {
    const pL = mastery.mastery;

    const pCorrectGivenL = correct ? (1 - this.params.pSlip) : this.params.pSlip;
    const pCorrectGivenNotL = correct ? this.params.pGuess : (1 - this.params.pGuess);
    const pCorrect = pCorrectGivenL * pL + pCorrectGivenNotL * (1 - pL);

    const posterior = (pCorrectGivenL * pL) / pCorrect;

    const updated = posterior + (1 - posterior) * this.params.pTransit;

    return {
      mastery: Math.min(0.99, Math.max(0.01, updated)),
      exposureCount: mastery.exposureCount + 1,
      successCount: mastery.successCount + (correct ? 1 : 0),
      failureCount: mastery.failureCount + (correct ? 0 : 1),
      lastPracticedAt: new Date().toISOString(),
    };
  }

  explain(mastery: number, conceptKey: string): string {
    if (mastery >= 0.8) return `"${conceptKey}" 已掌握 (mastery: ${(mastery * 100).toFixed(0)}%)`;
    if (mastery >= 0.5) return `"${conceptKey}" 部分掌握 (mastery: ${(mastery * 100).toFixed(0)}%)，建议练习`;
    if (mastery >= 0.2) return `"${conceptKey}" 初步了解 (mastery: ${(mastery * 100).toFixed(0)}%)，需要学习`;
    return `"${conceptKey}" 尚未掌握 (mastery: ${(mastery * 100).toFixed(0)}%)，优先学习`;
  }
}
