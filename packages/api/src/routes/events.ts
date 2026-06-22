import type { FastifyInstance } from 'fastify';
import { EventStore } from '@mcp-learning/proxy';

const eventStore = new EventStore();

export async function eventRoutes(app: FastifyInstance): Promise<void> {
  app.post('/api/events', async (request, reply) => {
    const event = request.body as Record<string, unknown>;
    if (!event || !event.eventId) {
      return reply.status(400).send({ error: 'Missing eventId' });
    }

    try {
      await eventStore.insertEvent(event as unknown as Parameters<typeof eventStore.insertEvent>[0]);
    } catch (err) {
      console.error('PostgreSQL event insert failed:', err);
    }

    const { io } = await import('../index.js');
    io.emit('mcp-event', event);
    return reply.send({ received: true, eventId: event.eventId });
  });

  app.post('/api/actions', async (request, reply) => {
    const action = request.body as Record<string, unknown>;
    if (!action || !action.actionId) {
      return reply.status(400).send({ error: 'Missing actionId' });
    }

    const { io } = await import('../index.js');
    io.emit('action', action);
    return reply.send({ received: true, actionId: action.actionId });
  });

  app.post('/api/terms', async (request, reply) => {
    const terms = request.body;
    if (!Array.isArray(terms)) {
      return reply.status(400).send({ error: 'Expected array of terms' });
    }

    const { io } = await import('../index.js');
    io.emit('terms', terms);
    return reply.send({ received: true, count: terms.length });
  });

  app.get('/api/status', async (_request, reply) => {
    return reply.send({
      status: 'ok',
      version: '1.0.0',
      uptime: process.uptime(),
    });
  });
}
