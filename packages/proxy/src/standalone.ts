import { createBlenderConfig } from './servers/blender-config.js';
import { StdioTransportAdapter } from './transport/stdio-adapter.js';
import { createEventBus, type EventBus } from './pipeline.js';
import { createLLMRouter, defaultLLMRouterConfig, type LLMRouter } from './llm/index.js';
import { ConfigDrivenServerManager } from './config/server-manager.js';

const API_URL = process.env.API_URL ?? 'http://localhost:4500';
const POLL_INTERVAL_MS = parseInt(process.env.POLL_INTERVAL_MS ?? '100', 10);

interface ProxyConfig {
  apiUrl: string;
  pollIntervalMs: number;
  enableLLMRouter?: boolean;
  enableConfigDriven?: boolean;
}

function log(level: 'info' | 'warn' | 'error', message: string, data?: unknown): void {
  const timestamp = new Date().toISOString();
  const prefix = `[${timestamp}] [${level.toUpperCase()}]`;
  if (data !== undefined) {
    console[level](`${prefix} ${message}`, data);
  } else {
    console[level](`${prefix} ${message}`);
  }
}

async function pollTransport(
  transport: StdioTransportAdapter,
  serverId: string,
  eventBus: EventBus,
  pollIntervalMs: number,
): Promise<void> {
  log('info', `[${serverId}] Listing available tools...`);
  const toolsEvent = await transport.listTools();
  log('info', `[${serverId}] Discovered tools`);

  const toolsResult = await eventBus.emit(toolsEvent);
  if (toolsResult.securityDecision?.decision === 'deny') {
    log('warn', `[${serverId}] Tool discovery denied: ${toolsResult.securityDecision.reason}`);
  }

  log('info', `[${serverId}] Polling for events...`);

  while (true) {
    const events = transport.flushEvents();
    for (const event of events) {
      log('info', `[${serverId}] Intercepted: ${event.rpcMethod} (${event.direction})`);
      const result = await eventBus.emit(event);
      if (result.securityDecision?.decision === 'deny') {
        log('warn', `[${serverId}] Denied: ${result.securityDecision.reason}`);
      }
    }
    await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
  }
}

async function runProxy(config: ProxyConfig): Promise<void> {
  log('info', 'Starting MCP Learning Harness Proxy v1.0.0');
  log('info', `API URL: ${config.apiUrl}`);
  log('info', `Poll interval: ${config.pollIntervalMs}ms`);
  log('info', `Config-driven servers: ${config.enableConfigDriven !== false ? 'enabled' : 'disabled'}`);

  // Initialize LLM router if enabled
  let llmRouter: LLMRouter | null = null;
  if (config.enableLLMRouter) {
    llmRouter = createLLMRouter(defaultLLMRouterConfig);
    log('info', `LLM Router initialized. Intent recognition: ${llmRouter.isIntentRecognitionEnabled()}`);
  }

  // Create EventBus
  const eventBus: EventBus = createEventBus({
    apiUrl: config.apiUrl,
    llmRouter,
  });
  log('info', `EventBus initialized with stages: ${eventBus.getStageNames().join(', ')}`);

  // Track all transports for cleanup
  const transports: StdioTransportAdapter[] = [];

  try {
    // ── 1. Always start Blender (hardcoded) ──
    const blenderConfig = createBlenderConfig();
    const blenderTransport = new StdioTransportAdapter(blenderConfig);
    transports.push(blenderTransport);

    log('info', `Connecting to Blender MCP server (${blenderConfig.serverId})...`);
    await blenderTransport.connect();
    log('info', 'Connected to Blender MCP server');

    // Start Blender polling in background
    const blenderPoll = pollTransport(
      blenderTransport,
      blenderConfig.serverId,
      eventBus,
      config.pollIntervalMs,
    ).catch((err) => {
      log('error', `[${blenderConfig.serverId}] Poll loop failed`, err);
    });

    // ── 2. Load config-driven servers ──
    if (config.enableConfigDriven !== false) {
      const serverManager = new ConfigDrivenServerManager();
      serverManager.loadFromConfigs();

      const serverIds = serverManager.getServerIds();
      if (serverIds.length > 0) {
        log('info', `Found ${serverIds.length} config-driven servers: ${serverIds.join(', ')}`);

        for (const serverId of serverIds) {
          const server = serverManager.getServer(serverId)!;
          transports.push(server.transport);

          // Connect and poll in background
          (async () => {
            try {
              log('info', `[${serverId}] Connecting...`);
              await server.transport.connect();
              server.connected = true;
              log('info', `[${serverId}] Connected`);

              await pollTransport(
                server.transport,
                serverId,
                eventBus,
                config.pollIntervalMs,
              );
            } catch (err) {
              log('error', `[${serverId}] Failed`, err);
            }
          })();
        }
      } else {
        log('info', 'No config-driven servers found. Use "npm run mcp -- discover" to add servers.');
      }
    }

    log('info', 'Proxy is running. Press Ctrl+C to stop.');

    // Wait for Blender poll (main loop)
    await blenderPoll;
  } catch (err) {
    log('error', 'Proxy encountered a fatal error', err);
    process.exit(1);
  }
}

const proxyConfig: ProxyConfig = {
  apiUrl: API_URL,
  pollIntervalMs: POLL_INTERVAL_MS,
  enableLLMRouter: true,
  enableConfigDriven: true,
};

runProxy(proxyConfig).catch((err) => {
  log('error', 'Unhandled error in proxy', err);
  process.exit(1);
});

process.on('SIGINT', () => {
  log('info', 'Received SIGINT, shutting down...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  log('info', 'Received SIGTERM, shutting down...');
  process.exit(0);
});
