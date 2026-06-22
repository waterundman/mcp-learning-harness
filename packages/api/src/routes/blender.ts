import type { FastifyInstance } from 'fastify';
import { searchBlenderTerms, blenderTerms } from '@mcp-learning/proxy';

const sceneCache = new Map<string, unknown>();
const objectCache = new Map<string, unknown>();

function requireString(value: unknown, name: string): string {
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`Missing or invalid required field: ${name}`);
  }
  return value;
}

export async function blenderRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/blender/scene', async (request, reply) => {
    const scene = sceneCache.get('current');
    if (!scene) {
      return reply.status(404).send({ error: 'No scene data available. Connect to Blender MCP first.' });
    }
    return reply.send(scene);
  });

  app.get('/api/blender/objects', async (request, reply) => {
    const objects = Array.from(objectCache.values());
    return reply.send({ objects, count: objects.length });
  });

  app.get('/api/blender/terms', async (request, reply) => {
    const query = (request.query as { q?: string }).q;
    if (query) {
      const results = searchBlenderTerms(query);
      return reply.send({ query, results, count: results.length });
    }
    return reply.send({ terms: blenderTerms, count: blenderTerms.length });
  });

  app.get('/api/blender/terms/:term', async (request, reply) => {
    const { term } = request.params as { term: string };
    const found = blenderTerms.find((t) => t.term === term);
    if (!found) {
      return reply.status(404).send({ error: `Term "${term}" not found` });
    }
    return reply.send(found);
  });

  app.post('/api/blender/approve', async (request, reply) => {
    const body = request.body as Record<string, unknown>;
    const code = requireString(body.code, 'code');
    if (typeof body.approved !== 'boolean') {
      return reply.status(400).send({ error: 'Missing or invalid required field: approved' });
    }
    return reply.send({ code: code.substring(0, 100), approved: body.approved, timestamp: new Date().toISOString() });
  });

  app.post('/api/blender/cache/scene', async (request, reply) => {
    const data = request.body;
    sceneCache.set('current', data);
    return reply.send({ cached: true });
  });

  app.post('/api/blender/cache/object', async (request, reply) => {
    const body = request.body as Record<string, unknown>;
    const name = requireString(body.name, 'name');
    const data = { ...body };
    delete data.name;
    objectCache.set(name, { name, ...data });
    return reply.send({ cached: true, name });
  });
}
