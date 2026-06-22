import type { FastifyInstance } from 'fastify';
import { QuizGenerator } from '../quiz/generator.js';
import { QuizEvaluator } from '../quiz/evaluator.js';
import { learnerStore } from '../store/learner-store.js';
import { quizStorePG } from '../db/quiz-store-pg.js';

const generator = new QuizGenerator();
const evaluator = new QuizEvaluator();

const quizHistory = new Map<string, Array<{
  questionId: string;
  conceptKey: string;
  correct: boolean;
  score: number;
  timestamp: string;
}>>();

function requireString(value: unknown, name: string): string {
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`Missing or invalid required field: ${name}`);
  }
  return value;
}

export async function quizRoutes(app: FastifyInstance): Promise<void> {
  app.post('/api/quiz/generate', async (request, reply) => {
    const body = request.body as Record<string, unknown>;
    const conceptKey = requireString(body.conceptKey, 'conceptKey');
    const questions = generator.generate(conceptKey);
    return reply.send({ conceptKey, questions });
  });

  app.post('/api/quiz/submit', async (request, reply) => {
    const body = request.body as Record<string, unknown>;
    const questionId = requireString(body.questionId, 'questionId');
    const conceptKey = requireString(body.conceptKey, 'conceptKey');
    const userId = requireString(body.userId, 'userId');
    const selectedIndex = body.selectedIndex;
    if (typeof selectedIndex !== 'number') {
      return reply.status(400).send({ error: 'Missing or invalid required field: selectedIndex' });
    }

    const questions = generator.generate(conceptKey);
    const question = questions.find((q) => q.questionId === questionId);
    if (!question) {
      return reply.status(404).send({ error: 'Question not found' });
    }

    const currentMastery = await learnerStore.getMastery(userId, conceptKey);

    const result = evaluator.evaluate(question, { questionId, selectedIndex, userId }, currentMastery);

    await learnerStore.setMastery(userId, conceptKey, {
      mastery: result.masteryAfter,
      exposureCount: currentMastery.exposureCount + 1,
      successCount: currentMastery.successCount + (result.correct ? 1 : 0),
      failureCount: currentMastery.failureCount + (result.correct ? 0 : 1),
      lastPracticedAt: new Date().toISOString(),
    });

    try {
      await quizStorePG.insertAttempt({
        userId,
        conceptKey,
        question: { ...question },
        answer: { selectedIndex, correct: result.correct },
        score: result.score,
        correct: result.correct,
      });
    } catch (err) {
      console.error('PostgreSQL quiz insert failed, using in-memory fallback:', err);
      if (!quizHistory.has(userId)) {
        quizHistory.set(userId, []);
      }
      quizHistory.get(userId)!.push({
        questionId,
        conceptKey,
        correct: result.correct,
        score: result.score,
        timestamp: new Date().toISOString(),
      });
    }

    return reply.send(result);
  });

  app.get('/api/quiz/history/:userId', async (request, reply) => {
    const { userId } = request.params as { userId: string };

    try {
      const history = await quizStorePG.getHistory(userId);
      return reply.send({ userId, history });
    } catch (err) {
      console.error('PostgreSQL quiz history failed, using in-memory fallback:', err);
      const history = quizHistory.get(userId) ?? [];
      return reply.send({ userId, history });
    }
  });

  app.get('/api/quiz/stats/:userId', async (request, reply) => {
    const { userId } = request.params as { userId: string };

    try {
      const totalAttempts = await quizStorePG.getAttemptCount(userId);
      const successRate = await quizStorePG.getSuccessRate(userId);
      return reply.send({ userId, totalAttempts, successRate });
    } catch (err) {
      console.error('PostgreSQL quiz stats failed:', err);
      const history = quizHistory.get(userId) ?? [];
      const totalAttempts = history.length;
      const successRate = totalAttempts > 0
        ? history.filter(h => h.correct).length / totalAttempts
        : 0;
      return reply.send({ userId, totalAttempts, successRate });
    }
  });
}
