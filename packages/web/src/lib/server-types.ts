// ── 多 Server 支持类型定义 ──

import type { ExecutionEvent, CanonicalAction, TermCandidate } from './types';
import type { CoachMessage, CoachContext, CoachRule } from './coach-engine';
import type { LearningPlan } from './learning-path';

// ── Server 配置 ──

export interface ServerConfig {
  id: string;
  name: string;
  url: string;
  icon: string;
  color: string;
  enabled: boolean;
  autoConnect: boolean;
}

// ── Server 状态 ──

export interface ServerState {
  connected: boolean;
  events: ExecutionEvent[];
  actions: CanonicalAction[];
  terms: TermCandidate[];
  coachMessages: CoachMessage[];
  learningPath: LearningPlan | null;
  coachContext: CoachContext;
  lastActivity: string | null;
}

// ── Server 实例 ──

export interface ServerInstance {
  config: ServerConfig;
  state: ServerState;
  customRules: CoachRule[];
  termDictionary: Map<string, TermCandidate>;
}

// ── 多 Server 状态 ──

export interface MultiServerState {
  servers: Map<string, ServerInstance>;
  activeServerId: string | null;
  globalConceptStore: {
    nodes: Map<string, { key: string; type: string; label: string; serverIds: Set<string> }>;
    edges: Array<{ from: string; to: string; type: string; serverIds: Set<string> }>;
  };
}

// ── 默认 Server 配置 ──

export const DEFAULT_SERVERS: ServerConfig[] = [
  {
    id: 'blender',
    name: 'Blender',
    url: 'http://localhost:4500',
    icon: 'Palette',
    color: 'var(--status-warning)',
    enabled: true,
    autoConnect: true,
  },
  {
    id: 'github',
    name: 'GitHub',
    url: 'http://localhost:4501',
    icon: 'GitBranch',
    color: 'var(--status-credential)',
    enabled: true,
    autoConnect: true,
  },
];

// ── Server 事件类型 ──

export type ServerEventType = 
  | 'server:connected'
  | 'server:disconnected'
  | 'server:error'
  | 'event:new'
  | 'action:new'
  | 'terms:new'
  | 'coach:message'
  | 'concept:updated';

export interface ServerEvent {
  type: ServerEventType;
  serverId: string;
  timestamp: string;
  payload: unknown;
}

// ── 跨 Server 概念关联 ──

export interface CrossServerConcept {
  conceptKey: string;
  servers: Array<{
    serverId: string;
    frequency: number;
    lastUsed: string;
  }>;
  relatedConcepts: Array<{
    conceptKey: string;
    relationType: string;
    weight: number;
  }>;
}

// ── Server 统计 ──

export interface ServerStats {
  serverId: string;
  totalEvents: number;
  totalActions: number;
  totalTerms: number;
  connectedSince: string | null;
  lastActivity: string | null;
}
