import type { ServerYamlConfig } from './config-loader.js';
import { loadAllConfigs, resolveConfigDir } from './config-loader.js';
import {
  generateInterpreterRules,
  generateTermDictionary,
  generateSecurityPolicies,
  generateAdapterConfig,
} from './config-generator.js';
import type { ActionRule } from '../interpreter/rules.js';
import type { TermDefinition } from '../term-scanner/dictionary.js';
import type { PermissionPolicy } from '../security/permission-gate.js';
import { StdioTransportAdapter } from '../transport/stdio-adapter.js';

export interface ManagedServer {
  id: string;
  name: string;
  config: ServerYamlConfig;
  transport: StdioTransportAdapter;
  rules: ActionRule[];
  terms: TermDefinition[];
  policies: PermissionPolicy[];
  connected: boolean;
}

export class ConfigDrivenServerManager {
  private servers: Map<string, ManagedServer> = new Map();

  loadFromConfigs(configDir?: string): void {
    const dir = configDir ?? resolveConfigDir();
    const configs = loadAllConfigs(dir);

    for (const config of configs) {
      const adapterConfig = generateAdapterConfig(config);
      const server: ManagedServer = {
        id: config.server.id,
        name: config.server.name,
        config,
        transport: new StdioTransportAdapter(adapterConfig),
        rules: generateInterpreterRules(config),
        terms: generateTermDictionary(config),
        policies: generateSecurityPolicies(config),
        connected: false,
      };
      this.servers.set(config.server.id, server);
    }
  }

  async connectServer(serverId: string): Promise<void> {
    const server = this.servers.get(serverId);
    if (!server) throw new Error(`Server not found: ${serverId}`);

    await server.transport.connect();
    server.connected = true;
  }

  async connectAll(): Promise<void> {
    const results = await Promise.allSettled(
      Array.from(this.servers.keys()).map((id) => this.connectServer(id))
    );

    for (let i = 0; i < results.length; i++) {
      const result = results[i];
      const id = Array.from(this.servers.keys())[i];
      if (result.status === 'rejected') {
        console.warn(`[server-manager] Failed to connect ${id}: ${result.reason}`);
      }
    }
  }

  async disconnectServer(serverId: string): Promise<void> {
    const server = this.servers.get(serverId);
    if (!server) return;

    await server.transport.disconnect();
    server.connected = false;
  }

  async disconnectAll(): Promise<void> {
    await Promise.allSettled(
      Array.from(this.servers.values()).map((s) => this.disconnectServer(s.id))
    );
  }

  getServer(serverId: string): ManagedServer | undefined {
    return this.servers.get(serverId);
  }

  getConnectedServers(): ManagedServer[] {
    return Array.from(this.servers.values()).filter((s) => s.connected);
  }

  getAllRules(): ActionRule[] {
    return Array.from(this.servers.values()).flatMap((s) => s.rules);
  }

  getAllTerms(): TermDefinition[] {
    return Array.from(this.servers.values()).flatMap((s) => s.terms);
  }

  getAllPolicies(): PermissionPolicy[] {
    const policies: PermissionPolicy[] = [];
    const seen = new Set<string>();

    for (const server of this.servers.values()) {
      for (const policy of server.policies) {
        const key = `${policy.riskLevel}-${policy.autoApprove}-${policy.blocked}`;
        if (!seen.has(key)) {
          seen.add(key);
          policies.push(policy);
        }
      }
    }

    return policies;
  }

  getServerIds(): string[] {
    return Array.from(this.servers.keys());
  }

  hasServer(serverId: string): boolean {
    return this.servers.has(serverId);
  }
}
