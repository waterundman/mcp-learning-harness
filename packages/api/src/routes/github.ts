import type { FastifyInstance } from 'fastify';
import { searchGitHubTerms, githubTerms } from '@mcp-learning/proxy';

const approvalHistory: Array<{
  operation: string;
  args: Record<string, unknown>;
  approved: boolean;
  timestamp: string;
}> = [];

export async function githubRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/github/terms', async (request, reply) => {
    const query = (request.query as { q?: string }).q;
    if (query) {
      const results = searchGitHubTerms(query);
      return reply.send({ query, results, count: results.length });
    }
    return reply.send({ terms: githubTerms, count: githubTerms.length });
  });

  app.get('/api/github/terms/:term', async (request, reply) => {
    const { term } = request.params as { term: string };
    const found = githubTerms.find((t) => t.term === term);
    if (!found) return reply.status(404).send({ error: `Term "${term}" not found` });
    return reply.send(found);
  });

  app.post('/api/github/approve', async (request, reply) => {
    const { operation, args, approved } = request.body as {
      operation: string;
      args: Record<string, unknown>;
      approved: boolean;
    };
    approvalHistory.push({
      operation,
      args,
      approved,
      timestamp: new Date().toISOString(),
    });
    return reply.send({ operation, approved, timestamp: new Date().toISOString() });
  });

  app.get('/api/github/approvals', async (request, reply) => {
    return reply.send({ history: approvalHistory, count: approvalHistory.length });
  });
}
