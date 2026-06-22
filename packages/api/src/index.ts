import Fastify from 'fastify';
import cors from '@fastify/cors';
import { Server as SocketIOServer } from 'socket.io';
import { graphRoutes } from './routes/graph.js';
import { plannerRoutes } from './routes/planner.js';
import { quizRoutes } from './routes/quiz.js';
import { blenderRoutes } from './routes/blender.js';
import { githubRoutes } from './routes/github.js';
import { eventRoutes } from './routes/events.js';
import { socketAuthMiddleware } from './middleware/auth.js';
import { validateEventData } from './middleware/validation.js';

function parseAllowedOrigins(): string[] {
  const raw = process.env.ALLOWED_ORIGINS ?? 'http://localhost:3000';
  return raw
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
}

function parsePort(): number {
  const raw = process.env.API_PORT ?? '4500';
  const port = parseInt(raw, 10);
  if (Number.isNaN(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid API_PORT: ${raw}`);
  }
  return port;
}

const allowedOrigins = parseAllowedOrigins();
const port = parsePort();

const app = Fastify({ logger: true });

await app.register(cors, { origin: allowedOrigins });
await app.register(graphRoutes);
await app.register(plannerRoutes);
await app.register(quizRoutes);
await app.register(blenderRoutes);
await app.register(githubRoutes);
await app.register(eventRoutes);

await app.listen({ port, host: '0.0.0.0' });

const io = new SocketIOServer(app.server, {
  cors: { origin: allowedOrigins, methods: ['GET', 'POST'] },
});

// Auth middleware — rejects unauthenticated connections when MCP_API_KEY is set
io.use(socketAuthMiddleware);

io.on('connection', (socket) => {
  app.log.info(`Socket.IO client connected: ${socket.id}`);

  for (const eventName of ['mcp-event', 'action', 'terms'] as const) {
    socket.on(eventName, (data) => {
      const result = validateEventData(eventName, data);

      if (!result.success) {
        app.log.warn(
          `Invalid ${eventName} from ${socket.id}: ${result.error}`
        );
        socket.emit('error', { event: eventName, message: result.error });
        return;
      }

      app.log.info(`Received ${eventName} from ${socket.id}, broadcasting`);
      socket.broadcast.emit(eventName, result.data);
    });
  }

  socket.on('disconnect', () => {
    app.log.info(`Socket.IO client disconnected: ${socket.id}`);
  });
});

export { io };
console.log(`MCP Learning API running on port ${port}`);
