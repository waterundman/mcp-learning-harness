import type { Socket } from 'socket.io';

const API_KEY = process.env.MCP_API_KEY;

export function socketAuthMiddleware(
  socket: Socket,
  next: (err?: Error) => void
): void {
  // Skip auth if no API key is configured (development mode)
  if (!API_KEY) {
    next();
    return;
  }

  const token =
    (socket.handshake.auth?.token as string | undefined) ??
    (socket.handshake.query?.token as string | undefined);

  if (token === API_KEY) {
    next();
  } else {
    next(new Error('Authentication failed: invalid or missing API key'));
  }
}
