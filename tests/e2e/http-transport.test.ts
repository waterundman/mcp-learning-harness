import { describe, it, expect } from 'vitest';
import { HttpTransportAdapter } from '../../packages/proxy/src/transport/http-adapter.js';
import { createTransport } from '../../packages/proxy/src/transport/registry.js';

describe('HTTP Transport', () => {
  it('should create HttpTransportAdapter', () => {
    const adapter = new HttpTransportAdapter({
      serverId: 'test',
      url: 'http://localhost:3000/mcp',
    });
    expect(adapter).toBeDefined();
    expect(adapter.getServerId()).toBe('test');
    expect(adapter.isConnected()).toBe(false);
  });

  it('should connect and disconnect', async () => {
    const adapter = new HttpTransportAdapter({
      serverId: 'test',
      url: 'http://localhost:3000/mcp',
    });
    await adapter.connect();
    expect(adapter.isConnected()).toBe(true);
    await adapter.disconnect();
    expect(adapter.isConnected()).toBe(false);
  });

  it('should create transport via registry (stdio)', () => {
    const transport = createTransport({
      transport: 'stdio',
      serverId: 'test',
      command: 'echo',
    });
    expect(transport).toBeDefined();
    expect(transport.getServerId()).toBe('test');
  });

  it('should create transport via registry (http)', () => {
    const transport = createTransport({
      transport: 'http',
      serverId: 'test',
      url: 'http://localhost:3000/mcp',
    });
    expect(transport).toBeDefined();
    expect(transport.getServerId()).toBe('test');
  });
});
