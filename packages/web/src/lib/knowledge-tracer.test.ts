import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  updateMasteryGraphAware,
  updateMasteryWithExplanation,
  type ConceptGraph,
  type TracerConfig,
  type MasteryExplanation,
} from './knowledge-tracer';
import type { MasteryState } from './concept-store';
import { clearStore, setMastery, getMastery, getAllMastery } from './concept-store';

// ── Mock localStorage ──

const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: vi.fn((key: string) => store[key] ?? null),
    setItem: vi.fn((key: string, value: string) => { store[key] = value; }),
    removeItem: vi.fn((key: string) => { delete store[key]; }),
    clear: vi.fn(() => { store = {}; }),
  };
})();

Object.defineProperty(globalThis, 'localStorage', { value: localStorageMock });

// ── Helpers ──

function createGraph(deps: Record<string, string[]>): ConceptGraph {
  // deps: { A: ['B', 'C'] } means A requires B and C
  const reverseDeps: Record<string, string[]> = {};
  for (const [key, prereqs] of Object.entries(deps)) {
    for (const p of prereqs) {
      if (!reverseDeps[p]) reverseDeps[p] = [];
      reverseDeps[p].push(key);
    }
  }
  return {
    getDependencies: (key: string) => deps[key] ?? [],
    getDependents: (key: string) => reverseDeps[key] ?? [],
  };
}

function makeState(key: string, mastery: number, opts: Partial<MasteryState> = {}): MasteryState {
  return {
    conceptKey: key,
    mastery,
    exposureCount: 5,
    successCount: 3,
    failureCount: 2,
    lastPracticedAt: null,
    ...opts,
  };
}

function buildMasteryMap(entries: Array<[string, MasteryState]>): Map<string, MasteryState> {
  return new Map(entries);
}

// ── Tests ──

describe('knowledge-tracer', () => {
  beforeEach(() => {
    clearStore();
    localStorageMock.clear();
    vi.clearAllMocks();
  });

  describe('单概念更新（无图传播）', () => {
    it('success 应增加掌握度', () => {
      const graph = createGraph({});
      const mastery = buildMasteryMap([['A', makeState('A', 0.5)]]);

      const result = updateMasteryGraphAware('A', 'success', graph, mastery);

      const updatedA = result.get('A')!;
      expect(updatedA.mastery).toBeGreaterThan(0.5);
      expect(updatedA.successCount).toBe(4);
      expect(updatedA.exposureCount).toBe(6);
    });

    it('failure 应降低掌握度', () => {
      const graph = createGraph({});
      const mastery = buildMasteryMap([['A', makeState('A', 0.5)]]);

      const result = updateMasteryGraphAware('A', 'failure', graph, mastery);

      const updatedA = result.get('A')!;
      expect(updatedA.mastery).toBeLessThan(0.5);
      expect(updatedA.failureCount).toBe(3);
    });

    it('observe 仅应用时间衰减，不改变计数', () => {
      const graph = createGraph({});
      const oldDate = new Date(Date.now() - 10 * 86400000).toISOString(); // 10天前
      const mastery = buildMasteryMap([['A', makeState('A', 0.8, { lastPracticedAt: oldDate })]]);

      const result = updateMasteryGraphAware('A', 'observe', graph, mastery);

      const updatedA = result.get('A')!;
      // 时间衰减使掌握度下降
      expect(updatedA.mastery).toBeLessThan(0.8);
      expect(updatedA.exposureCount).toBe(6);
      expect(updatedA.successCount).toBe(3); // 不变
    });

    it('新概念（无历史）应从0开始', () => {
      const graph = createGraph({});
      const mastery = new Map<string, MasteryState>();

      const result = updateMasteryGraphAware('new', 'success', graph, mastery);

      const updated = result.get('new')!;
      expect(updated.mastery).toBeGreaterThan(0);
      expect(updated.mastery).toBeLessThan(0.5);
      expect(updated.exposureCount).toBe(1);
    });

    it('掌握度限制在 [0.01, 0.99]', () => {
      const graph = createGraph({});
      const mastery = buildMasteryMap([['A', makeState('A', 0.98)]]);

      const result = updateMasteryGraphAware('A', 'success', graph, mastery);
      expect(result.get('A')!.mastery).toBeLessThanOrEqual(0.99);

      const masteryLow = buildMasteryMap([['A', makeState('A', 0.02)]]);
      const resultLow = updateMasteryGraphAware('A', 'failure', graph, masteryLow);
      expect(resultLow.get('A')!.mastery).toBeGreaterThanOrEqual(0.01);
    });
  });

  describe('依赖传播（A requires B）', () => {
    it('成功更新A应正向传播到B', () => {
      // A requires B
      const graph = createGraph({ A: ['B'] });
      const mastery = buildMasteryMap([
        ['A', makeState('A', 0.5)],
        ['B', makeState('B', 0.3)],
      ]);

      const result = updateMasteryGraphAware('A', 'success', graph, mastery);

      const updatedB = result.get('B')!;
      expect(updatedB.mastery).toBeGreaterThan(0.3);
    });

    it('失败更新A应负向传播到B', () => {
      const graph = createGraph({ A: ['B'] });
      const mastery = buildMasteryMap([
        ['A', makeState('A', 0.5)],
        ['B', makeState('B', 0.5)],
      ]);

      const result = updateMasteryGraphAware('A', 'failure', graph, mastery);

      const updatedB = result.get('B')!;
      expect(updatedB.mastery).toBeLessThan(0.5);
    });

    it('observe 不传播到依赖概念', () => {
      const graph = createGraph({ A: ['B'] });
      const mastery = buildMasteryMap([
        ['A', makeState('A', 0.5)],
        ['B', makeState('B', 0.5)],
      ]);

      const result = updateMasteryGraphAware('A', 'observe', graph, mastery);

      const updatedB = result.get('B')!;
      expect(updatedB.mastery).toBe(0.5); // 无变化（无时间衰减因为 lastPracticedAt 为 null）
    });

    it('不传播到非 requires 类型的边', () => {
      // 只有 requires 类型才传播
      const graph = createGraph({ A: [] }); // A 没有依赖
      const mastery = buildMasteryMap([
        ['A', makeState('A', 0.5)],
        ['B', makeState('B', 0.5)],
      ]);

      const result = updateMasteryGraphAware('A', 'success', graph, mastery);

      const updatedB = result.get('B')!;
      expect(updatedB.mastery).toBe(0.5);
    });
  });

  describe('传播衰减', () => {
    it('距离越远影响越小', () => {
      // A requires B, B requires C
      const graph = createGraph({ A: ['B'], B: ['C'] });
      const mastery = buildMasteryMap([
        ['A', makeState('A', 0.5)],
        ['B', makeState('B', 0.5)],
        ['C', makeState('C', 0.5)],
      ]);

      const result = updateMasteryGraphAware('A', 'success', graph, mastery);

      const deltaB = result.get('B')!.mastery - 0.5;
      const deltaC = result.get('C')!.mastery - 0.5;

      expect(deltaB).toBeGreaterThan(0);
      expect(deltaC).toBeGreaterThan(0);
      expect(deltaB).toBeGreaterThan(deltaC); // depth 1 > depth 2
    });

    it('超过 maxPropagationDepth 不再传播', () => {
      // A requires B, B requires C, C requires D
      const graph = createGraph({ A: ['B'], B: ['C'], C: ['D'] });
      const mastery = buildMasteryMap([
        ['A', makeState('A', 0.5)],
        ['B', makeState('B', 0.5)],
        ['C', makeState('C', 0.5)],
        ['D', makeState('D', 0.5)],
      ]);

      const config: Partial<TracerConfig> = { maxPropagationDepth: 2 };
      const result = updateMasteryGraphAware('A', 'success', graph, mastery, config);

      // D 在 depth 3，超过 maxPropagationDepth=2，不应变化
      const updatedD = result.get('D')!;
      expect(updatedD.mastery).toBe(0.5);
    });

    it('传播因子可配置', () => {
      const graph = createGraph({ A: ['B'] });
      const mastery = buildMasteryMap([
        ['A', makeState('A', 0.5)],
        ['B', makeState('B', 0.5)],
      ]);

      // 高传播因子
      const resultHigh = updateMasteryGraphAware('A', 'success', graph, new Map(mastery), { propagationFactor: 0.8 });
      const deltaHigh = resultHigh.get('B')!.mastery - 0.5;

      // 低传播因子
      const resultLow = updateMasteryGraphAware('A', 'success', graph, new Map(mastery), { propagationFactor: 0.1 });
      const deltaLow = resultLow.get('B')!.mastery - 0.5;

      expect(deltaHigh).toBeGreaterThan(deltaLow);
    });

    it('图中存在环不会死循环', () => {
      // A requires B, B requires A (cycle)
      const graph = createGraph({ A: ['B'], B: ['A'] });
      const mastery = buildMasteryMap([
        ['A', makeState('A', 0.5)],
        ['B', makeState('B', 0.5)],
      ]);

      // 不应抛出异常或死循环
      const result = updateMasteryGraphAware('A', 'success', graph, mastery);
      expect(result.get('A')!.mastery).toBeGreaterThan(0.5);
      expect(result.get('B')!.mastery).toBeGreaterThan(0.5);
    });
  });

  describe('可解释性输出', () => {
    it('返回正确的 explanation 结构', () => {
      const graph = createGraph({ A: ['B'] });
      const mastery = buildMasteryMap([
        ['A', makeState('A', 0.5)],
        ['B', makeState('B', 0.5)],
      ]);

      const result = updateMasteryWithExplanation('A', 'success', graph, mastery);

      expect(result.explanation).toBeDefined();
      expect(result.explanation.conceptKey).toBe('A');
      expect(result.explanation.delta).toBeGreaterThan(0);
      expect(result.explanation.reasons.length).toBeGreaterThan(0);
      expect(result.explanation.influencedBy).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ key: 'B' }),
        ])
      );
    });

    it('reasons 包含传播信息', () => {
      const graph = createGraph({ A: ['B', 'C'] });
      const mastery = buildMasteryMap([
        ['A', makeState('A', 0.5)],
        ['B', makeState('B', 0.5)],
        ['C', makeState('C', 0.5)],
      ]);

      const result = updateMasteryWithExplanation('A', 'success', graph, mastery);

      // 应有主概念原因 + 至少一个传播原因
      expect(result.explanation.reasons.length).toBeGreaterThanOrEqual(2);
      expect(result.explanation.reasons[0]).toContain('成功');
      expect(result.explanation.reasons.some(r => r.includes('依赖传播'))).toBe(true);
    });

    it('propagated 数组记录每个受影响的概念', () => {
      const graph = createGraph({ A: ['B'], B: ['C'] });
      const mastery = buildMasteryMap([
        ['A', makeState('A', 0.5)],
        ['B', makeState('B', 0.5)],
        ['C', makeState('C', 0.5)],
      ]);

      const result = updateMasteryWithExplanation('A', 'success', graph, mastery);

      expect(result.propagated.length).toBe(2); // B and C
      expect(result.propagated[0].depth).toBe(1); // B at depth 1
      expect(result.propagated[1].depth).toBe(2); // C at depth 2
    });

    it('无传播时 explanation 的 influencedBy 为空', () => {
      const graph = createGraph({});
      const mastery = buildMasteryMap([['A', makeState('A', 0.5)]]);

      const result = updateMasteryWithExplanation('A', 'success', graph, mastery);

      expect(result.explanation.influencedBy).toHaveLength(0);
      expect(result.propagated).toHaveLength(0);
      expect(result.explanation.reasons).toHaveLength(1); // 只有主概念原因
    });
  });

  describe('不修改原始 Map', () => {
    it('返回新的 Map 实例', () => {
      const graph = createGraph({ A: ['B'] });
      const mastery = buildMasteryMap([
        ['A', makeState('A', 0.5)],
        ['B', makeState('B', 0.5)],
      ]);
      const originalB = mastery.get('B')!.mastery;

      const result = updateMasteryGraphAware('A', 'success', graph, mastery);

      // 原始 Map 中 B 不变
      expect(mastery.get('B')!.mastery).toBe(originalB);
      // 新 Map 中 B 已更新
      expect(result.get('B')!.mastery).toBeGreaterThan(originalB);
    });
  });
});
