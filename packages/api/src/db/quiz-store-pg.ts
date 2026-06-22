import { randomUUID } from 'node:crypto';
import { getPool } from '@mcp-learning/proxy';

export interface QuizAttemptRow {
  attemptId: string;
  tenantId: string;
  userId: string;
  conceptKey: string;
  question: Record<string, unknown>;
  answer: Record<string, unknown> | null;
  score: number | null;
  reviewedAt: string | null;
}

export interface QuizHistoryEntry {
  questionId: string;
  conceptKey: string;
  correct: boolean;
  score: number;
  timestamp: string;
}

export class QuizStorePG {
  async insertAttempt(params: {
    userId: string;
    conceptKey: string;
    question: Record<string, unknown>;
    answer: Record<string, unknown>;
    score: number;
    correct: boolean;
  }): Promise<string> {
    const pool = getPool();
    const attemptId = randomUUID();
    await pool.query(
      `INSERT INTO quiz_attempt (attempt_id, tenant_id, user_id, concept_key, question, answer, score, reviewed_at)
       VALUES ($1, 'default', $2, $3, $4, $5, $6, now())`,
      [
        attemptId,
        params.userId,
        params.conceptKey,
        JSON.stringify(params.question),
        JSON.stringify(params.answer),
        params.score,
      ]
    );
    return attemptId;
  }

  async getHistory(userId: string, limit: number = 100): Promise<QuizHistoryEntry[]> {
    const pool = getPool();
    const result = await pool.query(
      `SELECT attempt_id, concept_key, question, answer, score, reviewed_at
       FROM quiz_attempt
       WHERE tenant_id = 'default' AND user_id = $1
       ORDER BY reviewed_at DESC
       LIMIT $2`,
      [userId, limit]
    );

    return result.rows.map((row) => {
      const answer = row.answer as Record<string, unknown> | null;
      return {
        questionId: (row.question as Record<string, unknown>)?.questionId as string ?? row.attempt_id,
        conceptKey: row.concept_key,
        correct: answer?.correct as boolean ?? false,
        score: parseFloat(row.score ?? '0'),
        timestamp: row.reviewed_at?.toISOString() ?? new Date().toISOString(),
      };
    });
  }

  async getHistoryByConcept(userId: string, conceptKey: string, limit: number = 50): Promise<QuizHistoryEntry[]> {
    const pool = getPool();
    const result = await pool.query(
      `SELECT attempt_id, concept_key, question, answer, score, reviewed_at
       FROM quiz_attempt
       WHERE tenant_id = 'default' AND user_id = $1 AND concept_key = $2
       ORDER BY reviewed_at DESC
       LIMIT $3`,
      [userId, conceptKey, limit]
    );

    return result.rows.map((row) => {
      const answer = row.answer as Record<string, unknown> | null;
      return {
        questionId: (row.question as Record<string, unknown>)?.questionId as string ?? row.attempt_id,
        conceptKey: row.concept_key,
        correct: answer?.correct as boolean ?? false,
        score: parseFloat(row.score ?? '0'),
        timestamp: row.reviewed_at?.toISOString() ?? new Date().toISOString(),
      };
    });
  }

  async getAttemptCount(userId: string): Promise<number> {
    const pool = getPool();
    const result = await pool.query(
      `SELECT COUNT(*) as count FROM quiz_attempt WHERE tenant_id = 'default' AND user_id = $1`,
      [userId]
    );
    return parseInt(result.rows[0].count);
  }

  async getSuccessRate(userId: string, conceptKey?: string): Promise<number> {
    const pool = getPool();
    let query = `
      SELECT
        COUNT(*) as total,
        COUNT(CASE WHEN (answer->>'correct')::boolean = true THEN 1 END) as success
      FROM quiz_attempt
      WHERE tenant_id = 'default' AND user_id = $1 AND answer IS NOT NULL
    `;
    const params: string[] = [userId];

    if (conceptKey) {
      query += ` AND concept_key = $2`;
      params.push(conceptKey);
    }

    const result = await pool.query(query, params);
    const total = parseInt(result.rows[0].total);
    const success = parseInt(result.rows[0].success);
    return total > 0 ? success / total : 0;
  }
}

export const quizStorePG = new QuizStorePG();
