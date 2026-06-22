import type { LearnerMastery } from '../planner/bkt.js';
import { learnerStorePG } from '../db/learner-store-pg.js';

class LearnerStore {
  private states = new Map<string, Map<string, LearnerMastery>>();
  private usePG = true;

  async get(userId: string): Promise<Map<string, LearnerMastery>> {
    if (this.usePG) {
      try {
        return await learnerStorePG.getAll(userId);
      } catch (err) {
        console.error('PostgreSQL get failed, falling back to in-memory:', err);
        this.usePG = false;
      }
    }

    if (!this.states.has(userId)) {
      this.states.set(userId, new Map());
    }
    return this.states.get(userId)!;
  }

  async getMastery(userId: string, conceptKey: string): Promise<LearnerMastery> {
    if (this.usePG) {
      try {
        return await learnerStorePG.getMastery(userId, conceptKey);
      } catch (err) {
        console.error('PostgreSQL getMastery failed, falling back to in-memory:', err);
        this.usePG = false;
      }
    }

    return this.getSync(userId).get(conceptKey) ?? {
      mastery: 0,
      exposureCount: 0,
      successCount: 0,
      failureCount: 0,
      lastPracticedAt: null,
    };
  }

  async setMastery(userId: string, conceptKey: string, mastery: LearnerMastery): Promise<void> {
    if (this.usePG) {
      try {
        await learnerStorePG.setMastery(userId, conceptKey, mastery);
        return;
      } catch (err) {
        console.error('PostgreSQL setMastery failed, falling back to in-memory:', err);
        this.usePG = false;
      }
    }

    this.getSync(userId).set(conceptKey, mastery);
  }

  private getSync(userId: string): Map<string, LearnerMastery> {
    if (!this.states.has(userId)) {
      this.states.set(userId, new Map());
    }
    return this.states.get(userId)!;
  }

  getSyncMastery(userId: string, conceptKey: string): LearnerMastery {
    return this.getSync(userId).get(conceptKey) ?? {
      mastery: 0,
      exposureCount: 0,
      successCount: 0,
      failureCount: 0,
      lastPracticedAt: null,
    };
  }
}

export const learnerStore = new LearnerStore();
