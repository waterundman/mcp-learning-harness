import type { ExecutionEvent, CanonicalAction, TermCandidate } from './types';
import { extractToolName } from '@mcp-learning/shared';

// ── 存储键 ──

const STORAGE_KEY = 'mcp-learning-harness:concept-store';

// ── 核心接口 ──

export type ConceptNodeType = 'action' | 'term' | 'concept';
export type ConceptEdgeType = 'uses' | 'requires' | 'related';

export interface ConceptNode {
  key: string;
  type: ConceptNodeType;
  label: string;
  frequency: number;
  lastUsedAt: string | null;
}

export interface ConceptEdge {
  from: string;
  to: string;
  type: ConceptEdgeType;
  weight: number;
}

export interface MasteryState {
  conceptKey: string;
  mastery: number;
  exposureCount: number;
  successCount: number;
  failureCount: number;
  lastPracticedAt: string | null;
}

export interface ConceptStoreData {
  nodes: ConceptNode[];
  edges: ConceptEdge[];
  mastery: Record<string, MasteryState>;
}

export interface ConceptStore {
  nodes: Map<string, ConceptNode>;
  edges: ConceptEdge[];
  mastery: Map<string, MasteryState>;
}

// ── 默认掌握度状态 ──

function createDefaultMastery(conceptKey: string): MasteryState {
  return {
    conceptKey,
    mastery: 0,
    exposureCount: 0,
    successCount: 0,
    failureCount: 0,
    lastPracticedAt: null,
  };
}

// ── 存储层 ──

function loadStore(): ConceptStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { nodes: new Map(), edges: [], mastery: new Map() };
    const data = JSON.parse(raw) as ConceptStoreData;
    const nodes = new Map(data.nodes.map((n) => [n.key, n]));
    const mastery = new Map(Object.entries(data.mastery));
    return { nodes, edges: data.edges, mastery };
  } catch {
    return { nodes: new Map(), edges: [], mastery: new Map() };
  }
}

function saveStore(store: ConceptStore): void {
  try {
    const data: ConceptStoreData = {
      nodes: Array.from(store.nodes.values()),
      edges: store.edges,
      mastery: Object.fromEntries(store.mastery),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // storage full or unavailable — silent fail
  }
}

// ── 单例存储 ──

let _store: ConceptStore | null = null;

function getStore(): ConceptStore {
  if (!_store) _store = loadStore();
  return _store;
}

// ── CRUD: 节点 ──

export function addNode(node: ConceptNode): void {
  const store = getStore();
  const existing = store.nodes.get(node.key);
  if (existing) {
    existing.frequency += 1;
    existing.lastUsedAt = new Date().toISOString();
  } else {
    store.nodes.set(node.key, { ...node, lastUsedAt: new Date().toISOString() });
  }
  saveStore(store);
}

export function getNode(key: string): ConceptNode | undefined {
  return getStore().nodes.get(key);
}

export function getAllNodes(): ConceptNode[] {
  return Array.from(getStore().nodes.values());
}

export function removeNode(key: string): void {
  const store = getStore();
  store.nodes.delete(key);
  store.edges = store.edges.filter((e) => e.from !== key && e.to !== key);
  store.mastery.delete(key);
  saveStore(store);
}

// ── CRUD: 边 ──

export function addEdge(edge: ConceptEdge): void {
  const store = getStore();
  const existing = store.edges.find(
    (e) => e.from === edge.from && e.to === edge.to && e.type === edge.type,
  );
  if (existing) {
    existing.weight += 1;
  } else {
    store.edges.push({ ...edge, weight: edge.weight || 1 });
  }
  saveStore(store);
}

export function getEdgesFrom(key: string): ConceptEdge[] {
  return getStore().edges.filter((e) => e.from === key);
}

export function getEdgesTo(key: string): ConceptEdge[] {
  return getStore().edges.filter((e) => e.to === key);
}

export function getRelatedKeys(key: string): string[] {
  const store = getStore();
  const keys = new Set<string>();
  for (const e of store.edges) {
    if (e.from === key) keys.add(e.to);
    if (e.to === key) keys.add(e.from);
  }
  return Array.from(keys);
}

export function removeEdge(from: string, to: string, type: ConceptEdgeType): void {
  const store = getStore();
  store.edges = store.edges.filter(
    (e) => !(e.from === from && e.to === to && e.type === type),
  );
  saveStore(store);
}

// ── CRUD: 掌握度 ──

export function getMastery(key: string): MasteryState {
  const store = getStore();
  return store.mastery.get(key) ?? createDefaultMastery(key);
}

export function setMastery(key: string, state: MasteryState): void {
  const store = getStore();
  store.mastery.set(key, state);
  saveStore(store);
}

export function getAllMastery(): MasteryState[] {
  return Array.from(getStore().mastery.values());
}

// ── 自动更新逻辑 ──

/**
 * 处理新工具事件 → 添加 action 节点
 * 如果工具名包含术语引用，同时建立 uses 边
 */
export function ingestAction(action: CanonicalAction): void {
  const toolKey = `action:${action.intent || action.actionId}`;
  addNode({
    key: toolKey,
    type: 'action',
    label: action.intent || action.actionId,
    frequency: 1,
    lastUsedAt: action.createdAt,
  });

  // 工具关联的对象 → 建立 uses 边
  for (const obj of action.objects) {
    const termKey = `term:${obj}`;
    addNode({
      key: termKey,
      type: 'term',
      label: obj,
      frequency: 1,
      lastUsedAt: null,
    });
    addEdge({ from: toolKey, to: termKey, type: 'uses', weight: 1 });
  }
}

/**
 * 处理新术语 → 添加 term 节点
 */
export function ingestTerm(term: TermCandidate): void {
  const termKey = `term:${term.normalized || term.surface}`;
  addNode({
    key: termKey,
    type: 'term',
    label: term.surface,
    frequency: 1,
    lastUsedAt: null,
  });
}

/**
 * 处理 MCP 事件 → 提取工具名，添加 action 节点
 * 并从 normalized 字段推断 requires 关系
 */
export function ingestEvent(event: ExecutionEvent): void {
  const toolName = extractToolName(event);
  if (!toolName || toolName === 'unknown') return;

  const toolKey = `action:${toolName}`;
  addNode({
    key: toolKey,
    type: 'action',
    label: toolName,
    frequency: 1,
    lastUsedAt: event.timestamp,
  });

  // 从 normalized 参数中提取前置知识依赖
  const params = event.normalized?.parameters ?? event.normalized?.params;
  if (params && typeof params === 'object') {
    const paramObj = params as Record<string, unknown>;
    for (const [k, v] of Object.entries(paramObj)) {
      if (typeof v === 'string' && v.length > 0 && v.length < 100) {
        const depKey = `concept:${k}`;
        addNode({
          key: depKey,
          type: 'concept',
          label: k,
          frequency: 1,
          lastUsedAt: null,
        });
        addEdge({ from: toolKey, to: depKey, type: 'requires', weight: 1 });
      }
    }
  }
}

/**
 * 一次性处理事件批次（用于回放/重载）
 */
export function ingestBatch(events: ExecutionEvent[], actions: CanonicalAction[], terms: TermCandidate[]): void {
  for (const term of terms) ingestTerm(term);
  for (const action of actions) ingestAction(action);
  for (const event of events) ingestEvent(event);
}

// ── 查询 API ──

export function getGraph(): ConceptStore {
  return getStore();
}

export function getSubgraph(rootKey: string, depth: number = 2): { nodes: ConceptNode[]; edges: ConceptEdge[] } {
  const store = getStore();
  const visited = new Set<string>();
  const nodeSet = new Set<string>();
  const edgeList: ConceptEdge[] = [];

  function walk(key: string, d: number) {
    if (d < 0 || visited.has(key)) return;
    visited.add(key);
    nodeSet.add(key);
    for (const e of store.edges) {
      if (e.from === key) {
        edgeList.push(e);
        walk(e.to, d - 1);
      }
      if (e.to === key) {
        edgeList.push(e);
        walk(e.from, d - 1);
      }
    }
  }

  walk(rootKey, depth);

  const nodes = Array.from(nodeSet)
    .map((k) => store.nodes.get(k))
    .filter((n): n is ConceptNode => n !== undefined);

  return { nodes, edges: edgeList };
}

export function getNodesByType(type: ConceptNodeType): ConceptNode[] {
  return getAllNodes().filter((n) => n.type === type);
}

export function getTopNodes(limit: number = 10): ConceptNode[] {
  return getAllNodes()
    .sort((a, b) => b.frequency - a.frequency)
    .slice(0, limit);
}

// ── 图结构 API ──

export function getConceptGraph(): { getDependencies(key: string): string[]; getDependents(key: string): string[] } {
  const store = getStore();
  return {
    getDependencies: (key: string) =>
      store.edges.filter(e => e.to === key && e.type === 'requires').map(e => e.from),
    getDependents: (key: string) =>
      store.edges.filter(e => e.from === key && e.type === 'requires').map(e => e.to),
  };
}

// ── 管理 API ──

export function clearStore(): void {
  _store = { nodes: new Map(), edges: [], mastery: new Map() };
  localStorage.removeItem(STORAGE_KEY);
}

export function reloadStore(): void {
  _store = null;
  getStore();
}

export function getStoreStats(): { nodeCount: number; edgeCount: number; masteryCount: number } {
  const store = getStore();
  return {
    nodeCount: store.nodes.size,
    edgeCount: store.edges.length,
    masteryCount: store.mastery.size,
  };
}
