import type { FastifyInstance } from 'fastify';
import { LearningPlanner } from '../planner/index.js';
import { GraphQuery } from '../graph/query.js';
import { learnerStore } from '../store/learner-store.js';

const planner = new LearningPlanner();
const graphQuery = new GraphQuery();

function requireString(value: unknown, name: string): string {
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`Missing or invalid required field: ${name}`);
  }
  return value;
}

export async function plannerRoutes(app: FastifyInstance): Promise<void> {
  app.post('/api/plan', async (request, reply) => {
    const body = request.body as Record<string, unknown>;
    const goal = requireString(body.goal, 'goal');
    const userId = requireString(body.userId, 'userId');

    const prerequisites = new Map<string, string[]>();
    const riskWeights = new Map<string, number>();
    const distances = new Map<string, number>();

    const prereqs = await graphQuery.prerequisiteClosure(goal);
    prerequisites.set(goal, prereqs);

    for (const key of [goal, ...prereqs]) {
      const dist = await graphQuery.distanceToGoal(key, goal);
      distances.set(key, dist);
    }

    const userState = await learnerStore.get(userId);

    const plan = planner.plan({
      goal,
      learnerState: userState,
      prerequisites,
      riskWeights,
      distances,
    });

    return reply.send(plan);
  });

  app.get('/api/plan/:userId', async (request, reply) => {
    const { userId } = request.params as { userId: string };
    const state = await learnerStore.get(userId);
    if (!state || state.size === 0) return reply.send({ userId, concepts: [] });

    const concepts = Array.from(state.entries()).map(([key, mastery]) => ({
      conceptKey: key,
      ...mastery,
    }));

    return reply.send({ userId, concepts });
  });

  app.put('/api/learner/:userId/:conceptKey', async (request, reply) => {
    const { userId, conceptKey } = request.params as { userId: string; conceptKey: string };
    const body = request.body as Record<string, unknown>;
    if (typeof body.correct !== 'boolean') {
      return reply.status(400).send({ error: 'Missing or invalid required field: correct' });
    }

    const current = await learnerStore.getMastery(userId, conceptKey);
    const updated = planner.updateMastery(current, body.correct);
    await learnerStore.setMastery(userId, conceptKey, updated);

    return reply.send({
      conceptKey,
      mastery: updated.mastery,
      explanation: planner.explainMastery(updated.mastery, conceptKey),
    });
  });
}
