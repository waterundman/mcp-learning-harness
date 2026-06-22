import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  addNode,
  getNode,
  getAllNodes,
  removeNode,
  addEdge,
  getEdgesFrom,
  getEdgesTo,
  getRelatedKeys,
  removeEdge,
  getMastery,
  setMastery,
  getAllMastery,
  ingestEvent,
  ingestAction,
  ingestTerm,
  ingestBatch,
  getGraph,
  getSubgraph,
  getNodesByType,
  getTopNodes,
  clearStore,
  reloadStore,
  getStoreStats,
  type ConceptNode,
  type ConceptEdge,
  type MasteryState,
} from './concept-store';
import type { ExecutionEvent, CanonicalAction, TermCandidate, RiskLevel } from './types';

// ── Mock localStorage ──

const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: vi.fn((key: string) => store[key] ?? null),
    setItem: vi.fn((key: string, value: string) => {
      store[key] = value;
    }),
    removeItem: vi.fn((key: string) => {
      delete store[key];
    }),
    clear: vi.fn(() => {
      store = {};
    }),
  };
})();

Object.defineProperty(globalThis, 'localStorage', { value: localStorageMock });

// ── Test helpers ──

function createMockEvent(overrides: Partial<ExecutionEvent> = {}): ExecutionEvent {
  return {
    eventId: `evt-${Date.now()}`,
    timestamp: new Date().toISOString(),
    rpcMethod: 'tools/call',
    serverId: 'test-server',
    requestId: null,
    taskId: null,
    parentEventId: null,
    transport: 'stdio',
    direction: 'request_out',
    sessionId: 'test-session',
    traceId: 'test-trace',
    normalized: { name: 'test_tool', arguments: {} },
    rawFrame: {},
    riskLevel: 'read' as RiskLevel,
    ...overrides,
  };
}

function createMockAction(overrides: Partial<CanonicalAction> = {}): CanonicalAction {
  return {
    actionId: `action-${Date.now()}`,
    eventId: 'test-event',
    actionType: 'read',
    intent: 'test_intent',
    objects: [],
    parameters: {},
    riskLevel: 'read',
    confidence: 0.9,
    serverFamily: 'test',
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

function createMockTerm(overrides: Partial<TermCandidate> = {}): TermCandidate {
  return {
    termId: `term-${Date.now()}`,
    surface: 'TestTerm',
    normalized: 'test_term',
    domain: 'test',
    evidence: [],
    layeredExplanation: {
      l1_concept: 'Test concept',
      l2_usage: 'Test usage',
      l3_parameters: 'Test parameters',
      l4_principle: 'Test principle',
    },
    confidence: 0.8,
    ...overrides,
  };
}

// ── Tests ──

describe('concept-store', () => {
  beforeEach(() => {
    clearStore();
    localStorageMock.clear();
    vi.clearAllMocks();
  });

  describe('Node CRUD', () => {
    it('should add a new node', () => {
      const node: ConceptNode = {
        key: 'action:test',
        type: 'action',
        label: 'test',
        frequency: 1,
        lastUsedAt: null,
      };

      addNode(node);

      const retrieved = getNode('action:test');
      expect(retrieved).toBeDefined();
      expect(retrieved!.key).toBe('action:test');
      expect(retrieved!.type).toBe('action');
      expect(retrieved!.label).toBe('test');
      expect(retrieved!.lastUsedAt).not.toBeNull();
    });

    it('should increment frequency for existing node', () => {
      const node: ConceptNode = {
        key: 'action:test',
        type: 'action',
        label: 'test',
        frequency: 1,
        lastUsedAt: null,
      };

      addNode(node);
      addNode(node);

      const retrieved = getNode('action:test');
      expect(retrieved!.frequency).toBe(2); // 1 initial + 1 increment
    });

    it('should get all nodes', () => {
      addNode({ key: 'a', type: 'action', label: 'A', frequency: 1, lastUsedAt: null });
      addNode({ key: 'b', type: 'term', label: 'B', frequency: 1, lastUsedAt: null });

      const nodes = getAllNodes();
      expect(nodes).toHaveLength(2);
    });

    it('should remove node and its edges', () => {
      addNode({ key: 'a', type: 'action', label: 'A', frequency: 1, lastUsedAt: null });
      addNode({ key: 'b', type: 'term', label: 'B', frequency: 1, lastUsedAt: null });
      addEdge({ from: 'a', to: 'b', type: 'uses', weight: 1 });

      removeNode('a');

      expect(getNode('a')).toBeUndefined();
      expect(getEdgesFrom('a')).toHaveLength(0);
    });

    it('should return undefined for non-existent node', () => {
      expect(getNode('nonexistent')).toBeUndefined();
    });
  });

  describe('Edge CRUD', () => {
    it('should add a new edge', () => {
      addNode({ key: 'a', type: 'action', label: 'A', frequency: 1, lastUsedAt: null });
      addNode({ key: 'b', type: 'term', label: 'B', frequency: 1, lastUsedAt: null });

      addEdge({ from: 'a', to: 'b', type: 'uses', weight: 1 });

      const edges = getEdgesFrom('a');
      expect(edges).toHaveLength(1);
      expect(edges[0].from).toBe('a');
      expect(edges[0].to).toBe('b');
      expect(edges[0].type).toBe('uses');
    });

    it('should increment weight for existing edge', () => {
      addNode({ key: 'a', type: 'action', label: 'A', frequency: 1, lastUsedAt: null });
      addNode({ key: 'b', type: 'term', label: 'B', frequency: 1, lastUsedAt: null });

      addEdge({ from: 'a', to: 'b', type: 'uses', weight: 1 });
      addEdge({ from: 'a', to: 'b', type: 'uses', weight: 1 });

      const edges = getEdgesFrom('a');
      expect(edges).toHaveLength(1);
      expect(edges[0].weight).toBe(2);
    });

    it('should get edges to a node', () => {
      addNode({ key: 'a', type: 'action', label: 'A', frequency: 1, lastUsedAt: null });
      addNode({ key: 'b', type: 'term', label: 'B', frequency: 1, lastUsedAt: null });
      addEdge({ from: 'a', to: 'b', type: 'uses', weight: 1 });

      const edges = getEdgesTo('b');
      expect(edges).toHaveLength(1);
      expect(edges[0].from).toBe('a');
    });

    it('should get related keys', () => {
      addNode({ key: 'a', type: 'action', label: 'A', frequency: 1, lastUsedAt: null });
      addNode({ key: 'b', type: 'term', label: 'B', frequency: 1, lastUsedAt: null });
      addNode({ key: 'c', type: 'concept', label: 'C', frequency: 1, lastUsedAt: null });
      addEdge({ from: 'a', to: 'b', type: 'uses', weight: 1 });
      addEdge({ from: 'c', to: 'a', type: 'requires', weight: 1 });

      const related = getRelatedKeys('a');
      expect(related).toContain('b');
      expect(related).toContain('c');
    });

    it('should remove specific edge', () => {
      addNode({ key: 'a', type: 'action', label: 'A', frequency: 1, lastUsedAt: null });
      addNode({ key: 'b', type: 'term', label: 'B', frequency: 1, lastUsedAt: null });
      addEdge({ from: 'a', to: 'b', type: 'uses', weight: 1 });
      addEdge({ from: 'a', to: 'b', type: 'requires', weight: 1 });

      removeEdge('a', 'b', 'uses');

      const edges = getEdgesFrom('a');
      expect(edges).toHaveLength(1);
      expect(edges[0].type).toBe('requires');
    });
  });

  describe('Mastery CRUD', () => {
    it('should get default mastery for unknown key', () => {
      const mastery = getMastery('unknown');
      expect(mastery.conceptKey).toBe('unknown');
      expect(mastery.mastery).toBe(0);
      expect(mastery.exposureCount).toBe(0);
    });

    it('should set and get mastery', () => {
      const state: MasteryState = {
        conceptKey: 'test',
        mastery: 0.5,
        exposureCount: 10,
        successCount: 7,
        failureCount: 3,
        lastPracticedAt: new Date().toISOString(),
      };

      setMastery('test', state);

      const retrieved = getMastery('test');
      expect(retrieved.mastery).toBe(0.5);
      expect(retrieved.exposureCount).toBe(10);
    });

    it('should get all mastery states', () => {
      setMastery('a', { conceptKey: 'a', mastery: 0.1, exposureCount: 1, successCount: 0, failureCount: 0, lastPracticedAt: null });
      setMastery('b', { conceptKey: 'b', mastery: 0.2, exposureCount: 2, successCount: 1, failureCount: 0, lastPracticedAt: null });

      const all = getAllMastery();
      expect(all).toHaveLength(2);
    });
  });

  describe('ingestEvent', () => {
    it('should add action node from event', () => {
      const event = createMockEvent({
        normalized: { name: 'test_tool', arguments: {} },
      });

      ingestEvent(event);

      const node = getNode('action:test_tool');
      expect(node).toBeDefined();
      expect(node!.type).toBe('action');
      expect(node!.label).toBe('test_tool');
    });

    it('should add concept nodes from parameters', () => {
      const event = createMockEvent({
        normalized: {
          name: 'test_tool',
          parameters: { scene: 'default', object: 'cube' },
        },
      });

      ingestEvent(event);

      const sceneNode = getNode('concept:scene');
      expect(sceneNode).toBeDefined();
      expect(sceneNode!.type).toBe('concept');

      const objectNode = getNode('concept:object');
      expect(objectNode).toBeDefined();

      // Check requires edges
      const edges = getEdgesFrom('action:test_tool');
      expect(edges.length).toBeGreaterThanOrEqual(2);
    });

    it('should skip events without extractable tool name', () => {
      const event = createMockEvent({
        rpcMethod: '',
        normalized: {},
      });

      ingestEvent(event);

      const nodes = getAllNodes();
      expect(nodes).toHaveLength(0);
    });
  });

  describe('ingestAction', () => {
    it('should add action node and object edges', () => {
      const action = createMockAction({
        intent: 'create_object',
        objects: ['Cube', 'Sphere'],
      });

      ingestAction(action);

      const actionNode = getNode('action:create_object');
      expect(actionNode).toBeDefined();

      const cubeNode = getNode('term:Cube');
      expect(cubeNode).toBeDefined();

      const sphereNode = getNode('term:Sphere');
      expect(sphereNode).toBeDefined();

      const edges = getEdgesFrom('action:create_object');
      expect(edges).toHaveLength(2);
      expect(edges.every(e => e.type === 'uses')).toBe(true);
    });
  });

  describe('ingestTerm', () => {
    it('should add term node', () => {
      const term = createMockTerm({
        surface: 'Mesh',
        normalized: 'mesh',
      });

      ingestTerm(term);

      const node = getNode('term:mesh');
      expect(node).toBeDefined();
      expect(node!.type).toBe('term');
      expect(node!.label).toBe('Mesh');
    });
  });

  describe('ingestBatch', () => {
    it('should process all items in batch', () => {
      const events = [createMockEvent({ normalized: { name: 'tool1', arguments: {} } })];
      const actions = [createMockAction({ intent: 'action1', objects: ['obj1'] })];
      const terms = [createMockTerm({ surface: 'Term1', normalized: 'term1' })];

      ingestBatch(events, actions, terms);

      expect(getNode('action:tool1')).toBeDefined();
      expect(getNode('action:action1')).toBeDefined();
      expect(getNode('term:obj1')).toBeDefined();
      expect(getNode('term:term1')).toBeDefined();
    });
  });

  describe('localStorage persistence', () => {
    it('should save to localStorage on changes', () => {
      addNode({ key: 'test', type: 'action', label: 'Test', frequency: 1, lastUsedAt: null });

      expect(localStorageMock.setItem).toHaveBeenCalled();
    });

    it('should load from localStorage on reload', () => {
      const data = {
        nodes: [{ key: 'persisted', type: 'action', label: 'Persisted', frequency: 1, lastUsedAt: null }],
        edges: [],
        mastery: {},
      };
      localStorageMock.getItem.mockReturnValueOnce(JSON.stringify(data));

      reloadStore();

      const node = getNode('persisted');
      expect(node).toBeDefined();
    });

    it('should handle corrupted localStorage data', () => {
      localStorageMock.getItem.mockReturnValueOnce('invalid json');

      reloadStore();

      const nodes = getAllNodes();
      expect(nodes).toHaveLength(0);
    });
  });

  describe('Query API', () => {
    it('should get subgraph', () => {
      addNode({ key: 'root', type: 'action', label: 'Root', frequency: 1, lastUsedAt: null });
      addNode({ key: 'child1', type: 'term', label: 'Child1', frequency: 1, lastUsedAt: null });
      addNode({ key: 'child2', type: 'concept', label: 'Child2', frequency: 1, lastUsedAt: null });
      addNode({ key: 'grandchild', type: 'term', label: 'Grandchild', frequency: 1, lastUsedAt: null });
      addEdge({ from: 'root', to: 'child1', type: 'uses', weight: 1 });
      addEdge({ from: 'root', to: 'child2', type: 'requires', weight: 1 });
      addEdge({ from: 'child1', to: 'grandchild', type: 'uses', weight: 1 });

      const subgraph = getSubgraph('root', 2);

      expect(subgraph.nodes.length).toBeGreaterThanOrEqual(3);
      expect(subgraph.edges.length).toBeGreaterThanOrEqual(2);
    });

    it('should get nodes by type', () => {
      addNode({ key: 'a1', type: 'action', label: 'A1', frequency: 1, lastUsedAt: null });
      addNode({ key: 'a2', type: 'action', label: 'A2', frequency: 1, lastUsedAt: null });
      addNode({ key: 't1', type: 'term', label: 'T1', frequency: 1, lastUsedAt: null });

      const actions = getNodesByType('action');
      expect(actions).toHaveLength(2);

      const terms = getNodesByType('term');
      expect(terms).toHaveLength(1);
    });

    it('should get top nodes by frequency', () => {
      addNode({ key: 'low', type: 'action', label: 'Low', frequency: 1, lastUsedAt: null });
      addNode({ key: 'high', type: 'action', label: 'High', frequency: 10, lastUsedAt: null });
      addNode({ key: 'mid', type: 'action', label: 'Mid', frequency: 5, lastUsedAt: null });

      const top = getTopNodes(2);
      expect(top).toHaveLength(2);
      expect(top[0].key).toBe('high');
      expect(top[1].key).toBe('mid');
    });
  });

  describe('getStoreStats', () => {
    it('should return correct stats', () => {
      addNode({ key: 'a', type: 'action', label: 'A', frequency: 1, lastUsedAt: null });
      addNode({ key: 'b', type: 'term', label: 'B', frequency: 1, lastUsedAt: null });
      addEdge({ from: 'a', to: 'b', type: 'uses', weight: 1 });
      setMastery('a', { conceptKey: 'a', mastery: 0.5, exposureCount: 1, successCount: 1, failureCount: 0, lastPracticedAt: null });

      const stats = getStoreStats();

      expect(stats.nodeCount).toBe(2);
      expect(stats.edgeCount).toBe(1);
      expect(stats.masteryCount).toBe(1);
    });
  });

  describe('clearStore', () => {
    it('should clear all data', () => {
      addNode({ key: 'a', type: 'action', label: 'A', frequency: 1, lastUsedAt: null });
      addEdge({ from: 'a', to: 'a', type: 'related', weight: 1 });
      setMastery('a', { conceptKey: 'a', mastery: 0.5, exposureCount: 1, successCount: 1, failureCount: 0, lastPracticedAt: null });

      clearStore();

      expect(getAllNodes()).toHaveLength(0);
      expect(getStoreStats().edgeCount).toBe(0);
      expect(getAllMastery()).toHaveLength(0);
    });
  });
});
