'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import type { ExecutionEvent, CanonicalAction, TermCandidate } from '../lib/types';
import type { CoachMessage } from '../lib/coach-engine';
import type { LearningPlan } from '../lib/learning-path';
import type { ServerConfig, ServerState, ServerInstance, MultiServerState, CrossServerConcept, ServerStats } from '../lib/server-types';
import { getServerManager } from '../lib/server-manager';
import { loadFromStorage, saveToStorage, clearStorage } from './usePersistedState';

// ── 接口 ──

export interface UseMultiServerReturn {
  // 活跃 Server 状态
  activeServerId: string | null;
  connected: boolean;
  events: ExecutionEvent[];
  actions: CanonicalAction[];
  terms: TermCandidate[];
  coachMessages: CoachMessage[];
  learningPath: LearningPlan | null;

  // 所有 Server 列表
  servers: ServerInstance[];
  serverStats: ServerStats[];

  // 跨 Server 功能
  crossServerConcepts: CrossServerConcept[];

  // Server 管理
  setActiveServer: (serverId: string) => void;
  addServer: (config: ServerConfig) => void;
  removeServer: (serverId: string) => void;
  connectServer: (serverId: string) => void;
  disconnectServer: (serverId: string) => void;
  reconnectServer: (serverId: string) => void;

  // 操作
  clearEvents: (serverId?: string) => void;

  // 术语词典
  getTermDictionary: (serverId: string) => Map<string, TermCandidate>;
  getTerm: (serverId: string, termKey: string) => TermCandidate | undefined;

  // 全局状态
  globalState: MultiServerState;
}

// ── Hook 实现 ──

export function useMultiServer(): UseMultiServerReturn {
  const manager = getServerManager();
  const [globalState, setGlobalState] = useState<MultiServerState>(manager.getState());
  const [crossServerConcepts, setCrossServerConcepts] = useState<CrossServerConcept[]>([]);

  // 订阅状态变化
  useEffect(() => {
    const unsubscribe = manager.subscribe((newState) => {
      setGlobalState({ ...newState });
      setCrossServerConcepts(manager.getCrossServerConcepts());
    });

    // 初始化状态
    setGlobalState(manager.getState());
    setCrossServerConcepts(manager.getCrossServerConcepts());

    return unsubscribe;
  }, [manager]);

  // 活跃 Server 状态
  const activeServer = globalState.activeServerId 
    ? globalState.servers.get(globalState.activeServerId) 
    : undefined;

  const connected = activeServer?.state.connected ?? false;
  const events = activeServer?.state.events ?? [];
  const actions = activeServer?.state.actions ?? [];
  const terms = activeServer?.state.terms ?? [];
  const coachMessages = activeServer?.state.coachMessages ?? [];
  const learningPath = activeServer?.state.learningPath ?? null;

  // 所有 Server 列表
  const servers = Array.from(globalState.servers.values());
  const serverStats = manager.getAllServerStats();

  // Server 管理函数
  const setActiveServer = useCallback((serverId: string) => {
    manager.setActiveServer(serverId);
  }, [manager]);

  const addServer = useCallback((config: ServerConfig) => {
    manager.addServer(config);
  }, [manager]);

  const removeServer = useCallback((serverId: string) => {
    manager.removeServer(serverId);
  }, [manager]);

  const connectServer = useCallback((serverId: string) => {
    manager.connectServer(serverId);
  }, [manager]);

  const disconnectServer = useCallback((serverId: string) => {
    manager.disconnectServer(serverId);
  }, [manager]);

  const reconnectServer = useCallback((serverId: string) => {
    manager.reconnectServer(serverId);
  }, [manager]);

  // 操作
  const clearEvents = useCallback((serverId?: string) => {
    if (serverId) {
      manager.clearServerEvents(serverId);
    } else {
      manager.clearAllEvents();
    }
    clearStorage();
  }, [manager]);

  // 术语词典
  const getTermDictionary = useCallback((serverId: string) => {
    return manager.getTermDictionary(serverId);
  }, [manager]);

  const getTerm = useCallback((serverId: string, termKey: string) => {
    return manager.getTerm(serverId, termKey);
  }, [manager]);

  // 持久化状态变化
  useEffect(() => {
    const timer = setTimeout(() => {
      if (events.length > 0 || actions.length > 0 || terms.length > 0 || coachMessages.length > 0) {
        saveToStorage({ events, actions, terms, coachMessages });
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [events, actions, terms, coachMessages]);

  return {
    // 活跃 Server 状态
    activeServerId: globalState.activeServerId,
    connected,
    events,
    actions,
    terms,
    coachMessages,
    learningPath,

    // 所有 Server 列表
    servers,
    serverStats,

    // 跨 Server 功能
    crossServerConcepts,

    // Server 管理
    setActiveServer,
    addServer,
    removeServer,
    connectServer,
    disconnectServer,
    reconnectServer,

    // 操作
    clearEvents,

    // 术语词典
    getTermDictionary,
    getTerm,

    // 全局状态
    globalState,
  };
}
