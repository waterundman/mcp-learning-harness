import type { FastifyInstance } from 'fastify';
import { GraphBuilder } from '../graph/builder.js';
import { GraphQuery } from '../graph/query.js';

const builder = new GraphBuilder();
const query = new GraphQuery();

export async function graphRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/graph/:conceptKey', async (request, reply) => {
    const { conceptKey } = request.params as { conceptKey: string };
    const depth = parseInt((request.query as { depth?: string }).depth ?? '2');
    const subgraph = await query.getSubGraph(conceptKey, depth);
    return reply.send(subgraph);
  });

  app.get('/api/graph/prerequisites/:conceptKey', async (request, reply) => {
    const { conceptKey } = request.params as { conceptKey: string };
    const prerequisites = await query.prerequisiteClosure(conceptKey);
    return reply.send({ conceptKey, prerequisites });
  });

  app.post('/api/graph/upsert', async (request, reply) => {
    const body = request.body as Record<string, unknown>;
    if (!body || (!body.nodes && !body.edges)) {
      return reply.status(400).send({ error: 'Missing nodes or edges' });
    }
    const result = await builder.upsert(body as unknown as Parameters<typeof builder.upsert>[0]);
    return reply.send(result);
  });

  app.get('/api/graph', async (request, reply) => {
    const concepts = await query.getAllConcepts();
    return reply.send(concepts);
  });
}
