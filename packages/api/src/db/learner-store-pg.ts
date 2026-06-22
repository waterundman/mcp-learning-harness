import { getPool } from '@mcp-learning/proxy';
import type { LearnerMastery } from '../planner/bkt.js';

export class LearnerStorePG {
  async getMastery(userId: string, conceptKey: string): Promise<LearnerMastery> {
    const pool = getPool();
    const result = await pool.query(
      `SELECT mastery, exposure_count, success_count, failure_count, last_practiced_at
       FROM learner_state
       WHERE tenant_id = 'default' AND user_id = $1 AND concept_key = $2`,
      [userId, conceptKey]
    );

    if (result.rows.length === 0) {
      return {
        mastery: 0,
        exposureCount: 0,
        successCount: 0,
        failureCount: 0,
        lastPracticedAt: null,
      };
    }

    const row = result.rows[0];
    return {
      mastery: parseFloat(row.mastery),
      exposureCount: row.exposure_count,
      successCount: row.success_count,
      failureCount: row.failure_count,
      lastPracticedAt: row.last_practiced_at?.toISOString() ?? null,
    };
  }

  async setMastery(userId: string, conceptKey: string, mastery: LearnerMastery): Promise<void> {
    const pool = getPool();
    await pool.query(
      `INSERT INTO learner_state (tenant_id, user_id, concept_key, mastery, exposure_count, success_count, failure_count, last_practiced_at)
       VALUES ('default', $1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (tenant_id, user_id, concept_key)
       DO UPDATE SET
         mastery = EXCLUDED.mastery,
         exposure_count = EXCLUDED.exposure_count,
         success_count = EXCLUDED.success_count,
         failure_count = EXCLUDED.failure_count,
         last_practiced_at = EXCLUDED.last_practiced_at`,
      [
        userId,
        conceptKey,
        mastery.mastery,
        mastery.exposureCount,
        mastery.successCount,
        mastery.failureCount,
        mastery.lastPracticedAt ? new Date(mastery.lastPracticedAt) : null,
      ]
    );
  }

  async getAll(userId: string): Promise<Map<string, LearnerMastery>> {
    const pool = getPool();
    const result = await pool.query(
      `SELECT concept_key, mastery, exposure_count, success_count, failure_count, last_practiced_at
       FROM learner_state
       WHERE tenant_id = 'default' AND user_id = $1`,
      [userId]
    );

    const map = new Map<string, LearnerMastery>();
    for (const row of result.rows) {
      map.set(row.concept_key, {
        mastery: parseFloat(row.mastery),
        exposureCount: row.exposure_count,
        successCount: row.success_count,
        failureCount: row.failure_count,
        lastPracticedAt: row.last_practiced_at?.toISOString() ?? null,
      });
    }
    return map;
  }

  async deleteMastery(userId: string, conceptKey: string): Promise<void> {
    const pool = getPool();
    await pool.query(
      `DELETE FROM learner_state WHERE tenant_id = 'default' AND user_id = $1 AND concept_key = $2`,
      [userId, conceptKey]
    );
  }

  async deleteAll(userId: string): Promise<void> {
    const pool = getPool();
    await pool.query(
      `DELETE FROM learner_state WHERE tenant_id = 'default' AND user_id = $1`,
      [userId]
    );
  }
}

export const learnerStorePG = new LearnerStorePG();
