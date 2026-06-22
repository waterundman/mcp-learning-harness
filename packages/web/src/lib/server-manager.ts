// ── 多 Server 管理器 ──

import { io, Socket } from 'socket.io-client';
import type { ExecutionEvent, CanonicalAction, TermCandidate } from './types';
import type { CoachMessage, CoachContext, CoachRule } from './coach-engine';
import { processEvent, createDefaultContext } from './coach-engine';
import type { LearningPlan } from './learning-path';
import { planLearning } from './learning-path';
import type { ServerConfig, ServerState, ServerInstance, MultiServerState, CrossServerConcept, ServerStats } from './server-types';
import { DEFAULT_SERVERS } from './server-types';

// ── Server 管理器类 ──

export class ServerManager {
  private sockets: Map<string, Socket> = new Map();
  private state: MultiServerState;
  private listeners: Set<(state: MultiServerState) => void> = new Set();
  private goalConcepts: Map<string, string | null> = new Map();

  constructor() {
    this.state = {
      servers: new Map(),
      activeServerId: null,
      globalConceptStore: {
        nodes: new Map(),
        edges: [],
      },
    };

    // 初始化默认 Server
    this.initializeDefaultServers();
  }

  // ── 初始化 ──

  private initializeDefaultServers(): void {
    for (const config of DEFAULT_SERVERS) {
      this.addServer(config);
    }
    // 设置第一个启用的 Server 为活跃 Server
    const firstEnabled = DEFAULT_SERVERS.find((s) => s.enabled);
    if (firstEnabled) {
      this.state.activeServerId = firstEnabled.id;
    }
  }

  // ── Server 管理 ──

  addServer(config: ServerConfig): void {
    const instance: ServerInstance = {
      config,
      state: {
        connected: false,
        events: [],
        actions: [],
        terms: [],
        coachMessages: [],
        learningPath: null,
        coachContext: createDefaultContext(),
        lastActivity: null,
      },
      customRules: [],
      termDictionary: new Map(),
    };
    this.state.servers.set(config.id, instance);
    this.goalConcepts.set(config.id, null);

    if (config.autoConnect && config.enabled) {
      this.connectServer(config.id);
    }

    this.notifyListeners();
  }

  removeServer(serverId: string): void {
    this.disconnectServer(serverId);
    this.state.servers.delete(serverId);
    this.goalConcepts.delete(serverId);
    if (this.state.activeServerId === serverId) {
      const remaining = Array.from(this.state.servers.keys());
      this.state.activeServerId = remaining.length > 0 ? remaining[0] : null;
    }
    this.notifyListeners();
  }

  getServer(serverId: string): ServerInstance | undefined {
    return this.state.servers.get(serverId);
  }

  getAllServers(): ServerInstance[] {
    return Array.from(this.state.servers.values());
  }

  getActiveServer(): ServerInstance | undefined {
    return this.state.activeServerId ? this.state.servers.get(this.state.activeServerId) : undefined;
  }

  setActiveServer(serverId: string): void {
    if (this.state.servers.has(serverId)) {
      this.state.activeServerId = serverId;
      this.notifyListeners();
    }
  }

  // ── 连接管理 ──

  connectServer(serverId: string): void {
    const instance = this.state.servers.get(serverId);
    if (!instance) return;

    // 如果已连接，先断开
    if (this.sockets.has(serverId)) {
      this.disconnectServer(serverId);
    }

    const socket = io(instance.config.url, {
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });

    // 设置事件监听
    this.setupSocketListeners(socket, serverId);

    this.sockets.set(serverId, socket);
  }

  disconnectServer(serverId: string): void {
    const socket = this.sockets.get(serverId);
    if (socket) {
      socket.disconnect();
      this.sockets.delete(serverId);
    }

    const instance = this.state.servers.get(serverId);
    if (instance) {
      instance.state.connected = false;
      this.notifyListeners();
    }
  }

  reconnectServer(serverId: string): void {
    this.disconnectServer(serverId);
    this.connectServer(serverId);
  }

  // ── Socket 事件监听 ──

  private setupSocketListeners(socket: Socket, serverId: string): void {
    const instance = this.state.servers.get(serverId);
    if (!instance) return;

    const onConnect = () => {
      console.log(`[Server:${serverId}] Connected:`, socket.id);
      instance.state.connected = true;
      instance.state.lastActivity = new Date().toISOString();
      this.notifyListeners();
    };

    const onDisconnect = () => {
      console.log(`[Server:${serverId}] Disconnected`);
      instance.state.connected = false;
      this.notifyListeners();
    };

    const onMcpEvent = (event: ExecutionEvent) => {
      console.log(`[Server:${serverId}] Received mcp-event:`, event.eventId, event.rpcMethod);
      
      // 1. 处理教练消息
      const { message, context: nextCtx } = processEvent(event, instance.state.coachContext);
      instance.state.coachContext = nextCtx;

      // 2. 更新 Server 状态
      instance.state.events = [...instance.state.events, event].slice(-200);
      if (message) {
        instance.state.coachMessages = [...instance.state.coachMessages, message].slice(-100);
      }

      // 3. 更新掌握度
      const method = event.rpcMethod ?? '';
      const toolName = method.startsWith('tools/call/') ? method.slice('tools/call/'.length) : method;
      if (toolName && toolName !== 'unknown') {
        this.goalConcepts.set(serverId, `action:${toolName}`);
      }

      // 4. 重新计算学习路径
      const currentGoal = this.goalConcepts.get(serverId);
      if (currentGoal) {
        instance.state.learningPath = planLearning(currentGoal);
      }

      // 5. 更新全局概念图谱
      this.updateGlobalConcepts(event, serverId);

      instance.state.lastActivity = new Date().toISOString();
      this.notifyListeners();
    };

    const onAction = (action: CanonicalAction) => {
      console.log(`[Server:${serverId}] Received action:`, action.actionId);

      // 1. 更新 Server 状态
      instance.state.actions = [...instance.state.actions, action].slice(-100);

      // 2. 更新掌握度
      const actionKey = `action:${action.intent || action.actionId}`;
      this.goalConcepts.set(serverId, actionKey);

      // 3. 重新计算学习路径
      instance.state.learningPath = planLearning(actionKey);

      // 4. 更新全局概念图谱
      this.updateGlobalConceptsFromAction(action, serverId);

      instance.state.lastActivity = new Date().toISOString();
      this.notifyListeners();
    };

    const onTerms = (terms: TermCandidate[]) => {
      console.log(`[Server:${serverId}] Received terms:`, terms.length);

      // 1. 更新 Server 状态
      instance.state.terms = [...instance.state.terms, ...terms].slice(-50);

      // 2. 更新术语词典
      for (const term of terms) {
        instance.termDictionary.set(term.normalized || term.surface, term);
      }

      // 3. 重新计算学习路径
      const currentGoal = this.goalConcepts.get(serverId);
      if (currentGoal) {
        instance.state.learningPath = planLearning(currentGoal);
      }

      // 4. 更新全局概念图谱
      this.updateGlobalConceptsFromTerms(terms, serverId);

      instance.state.lastActivity = new Date().toISOString();
      this.notifyListeners();
    };

    // 检查是否已连接
    if (socket.connected) {
      console.log(`[Server:${serverId}] Already connected on mount:`, socket.id);
      instance.state.connected = true;
    }

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('mcp-event', onMcpEvent);
    socket.on('action', onAction);
    socket.on('terms', onTerms);
  }

  // ── 全局概念图谱更新 ──

  private updateGlobalConcepts(event: ExecutionEvent, serverId: string): void {
    const method = event.rpcMethod ?? '';
    const toolName = method.startsWith('tools/call/') ? method.slice('tools/call/'.length) : method;
    if (!toolName || toolName === 'unknown') return;

    const conceptKey = `action:${toolName}`;
    const existing = this.state.globalConceptStore.nodes.get(conceptKey);
    if (existing) {
      existing.serverIds.add(serverId);
    } else {
      this.state.globalConceptStore.nodes.set(conceptKey, {
        key: conceptKey,
        type: 'action',
        label: toolName,
        serverIds: new Set([serverId]),
      });
    }
  }

  private updateGlobalConceptsFromAction(action: CanonicalAction, serverId: string): void {
    const conceptKey = `action:${action.intent || action.actionId}`;
    const existing = this.state.globalConceptStore.nodes.get(conceptKey);
    if (existing) {
      existing.serverIds.add(serverId);
    } else {
      this.state.globalConceptStore.nodes.set(conceptKey, {
        key: conceptKey,
        type: 'action',
        label: action.intent || action.actionId,
        serverIds: new Set([serverId]),
      });
    }

    // 添加关联的对象
    for (const obj of action.objects) {
      const termKey = `term:${obj}`;
      const termExisting = this.state.globalConceptStore.nodes.get(termKey);
      if (termExisting) {
        termExisting.serverIds.add(serverId);
      } else {
        this.state.globalConceptStore.nodes.set(termKey, {
          key: termKey,
          type: 'term',
          label: obj,
          serverIds: new Set([serverId]),
        });
      }

      // 添加边
      this.state.globalConceptStore.edges.push({
        from: conceptKey,
        to: termKey,
        type: 'uses',
        serverIds: new Set([serverId]),
      });
    }
  }

  private updateGlobalConceptsFromTerms(terms: TermCandidate[], serverId: string): void {
    for (const term of terms) {
      const termKey = `term:${term.normalized || term.surface}`;
      const existing = this.state.globalConceptStore.nodes.get(termKey);
      if (existing) {
        existing.serverIds.add(serverId);
      } else {
        this.state.globalConceptStore.nodes.set(termKey, {
          key: termKey,
          type: 'term',
          label: term.surface,
          serverIds: new Set([serverId]),
        });
      }
    }
  }

  // ── 教练规则管理 ──

  addCoachRule(serverId: string, rule: CoachRule): void {
    const instance = this.state.servers.get(serverId);
    if (instance) {
      instance.customRules.push(rule);
      this.notifyListeners();
    }
  }

  removeCoachRule(serverId: string, ruleName: string): void {
    const instance = this.state.servers.get(serverId);
    if (instance) {
      instance.customRules = instance.customRules.filter((r) => r.name !== ruleName);
      this.notifyListeners();
    }
  }

  getCoachRules(serverId: string): CoachRule[] {
    const instance = this.state.servers.get(serverId);
    return instance?.customRules ?? [];
  }

  // ── 术语词典管理 ──

  getTermDictionary(serverId: string): Map<string, TermCandidate> {
    const instance = this.state.servers.get(serverId);
    return instance?.termDictionary ?? new Map();
  }

  getTerm(serverId: string, termKey: string): TermCandidate | undefined {
    const instance = this.state.servers.get(serverId);
    return instance?.termDictionary.get(termKey);
  }

  // ── 跨 Server 概念关联 ──

  getCrossServerConcepts(): CrossServerConcept[] {
    const concepts: CrossServerConcept[] = [];

    for (const [conceptKey, node] of this.state.globalConceptStore.nodes) {
      if (node.serverIds.size > 1) {
        // 找到相关的边
        const relatedConcepts = this.state.globalConceptStore.edges
          .filter((e) => e.from === conceptKey || e.to === conceptKey)
          .map((e) => ({
            conceptKey: e.from === conceptKey ? e.to : e.from,
            relationType: e.type,
            weight: 1,
          }));

        // 获取每个 Server 的频率
        const servers = Array.from(node.serverIds).map((serverId) => {
          const instance = this.state.servers.get(serverId);
          const events = instance?.state.events ?? [];
          const frequency = events.filter((e) => {
            const method = e.rpcMethod ?? '';
            const toolName = method.startsWith('tools/call/') ? method.slice('tools/call/'.length) : method;
            return `action:${toolName}` === conceptKey;
          }).length;

          return {
            serverId,
            frequency,
            lastUsed: instance?.state.lastActivity ?? '',
          };
        });

        concepts.push({
          conceptKey,
          servers,
          relatedConcepts,
        });
      }
    }

    return concepts;
  }

  // ── Server 统计 ──

  getServerStats(serverId: string): ServerStats | null {
    const instance = this.state.servers.get(serverId);
    if (!instance) return null;

    return {
      serverId,
      totalEvents: instance.state.events.length,
      totalActions: instance.state.actions.length,
      totalTerms: instance.state.terms.length,
      connectedSince: instance.state.connected ? new Date().toISOString() : null,
      lastActivity: instance.state.lastActivity,
    };
  }

  getAllServerStats(): ServerStats[] {
    return Array.from(this.state.servers.keys()).map((id) => this.getServerStats(id)!).filter(Boolean);
  }

  // ── 状态访问 ──

  getState(): MultiServerState {
    return this.state;
  }

  getServerState(serverId: string): ServerState | undefined {
    return this.state.servers.get(serverId)?.state;
  }

  // ── 清除操作 ──

  clearServerEvents(serverId: string): void {
    const instance = this.state.servers.get(serverId);
    if (instance) {
      instance.state.events = [];
      instance.state.actions = [];
      instance.state.terms = [];
      instance.state.coachMessages = [];
      instance.state.learningPath = null;
      instance.state.coachContext = createDefaultContext();
      this.goalConcepts.set(serverId, null);
      this.notifyListeners();
    }
  }

  clearAllEvents(): void {
    for (const serverId of this.state.servers.keys()) {
      this.clearServerEvents(serverId);
    }
  }

  // ── 监听器管理 ──

  subscribe(listener: (state: MultiServerState) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyListeners(): void {
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }

  // ── 销毁 ──

  destroy(): void {
    for (const serverId of this.sockets.keys()) {
      this.disconnectServer(serverId);
    }
    this.listeners.clear();
  }
}

// ── 单例实例 ──

let _instance: ServerManager | null = null;

export function getServerManager(): ServerManager {
  if (!_instance) {
    _instance = new ServerManager();
  }
  return _instance;
}

export function destroyServerManager(): void {
  if (_instance) {
    _instance.destroy();
    _instance = null;
  }
}
