/**
 * 图结构感知知识追踪器
 * 基于 GRKT (Graph-based Reasoning Knowledge Tracing) 方法
 * 在 BKT-lite 基础上增加概念依赖图传播
 */

import type { MasteryState } from './concept-store';
import { getMastery, setMastery, getAllMastery } from './concept-store';

// ── 接口定义 ──

export interface ConceptGraph {
  getDependencies(key: string): string[];
  getDependents(key: string): string[];
}

export interface TracerConfig {
  learningRate: number;
  decayRate: number;
  propagationFactor: number;
  maxPropagationDepth: number;
}

export interface MasteryExplanation {
  conceptKey: string;
  delta: number;
  reasons: string[];
  influencedBy: Array<{ key: string; contribution: number }>;
}

export interface GraphAwareUpdateResult {
  primary: {
    conceptKey: string;
    previous: MasteryState;
    updated: MasteryState;
    delta: number;
  };
  propagated: Array<{
    conceptKey: string;
    previous: MasteryState;
    updated: MasteryState;
    delta: number;
    depth: number;
  }>;
  explanation: MasteryExplanation;
}

// ── 默认配置 ──

const DEFAULT_TRACER_CONFIG: TracerConfig = {
  learningRate: 0.1,
  decayRate: 0.01,
  propagationFactor: 0.3,
  maxPropagationDepth: 3,
};

// ── 核心更新函数 ──

function applyDecay(state: MasteryState, config: TracerConfig): number {
  if (!state.lastPracticedAt) return state.mastery;
  const daysSince = (Date.now() - new Date(state.lastPracticedAt).getTime()) / 86400000;
  const decayFactor = Math.exp(-config.decayRate * daysSince);
  return state.mastery * decayFactor;
}

function applyOutcome(mastery: number, outcome: 'success' | 'failure' | 'observe', config: TracerConfig): number {
  switch (outcome) {
    case 'success':
      return mastery + config.learningRate * (1 - mastery);
    case 'failure':
      return mastery - config.learningRate * mastery;
    case 'observe':
      return mastery;
  }
}

function clampMastery(value: number): number {
  return Math.max(0.01, Math.min(0.99, value));
}

/**
 * 图结构感知的掌握度更新
 * 1. 更新目标概念（同 BKT-lite）
 * 2. 传播到依赖概念：成功→前置正向增益，失败→前置负向调整
 * 3. 传播衰减：距离越远，影响越小
 */
export function updateMasteryGraphAware(
  conceptKey: string,
  outcome: 'success' | 'failure' | 'observe',
  graph: ConceptGraph,
  mastery: Map<string, MasteryState>,
  config: Partial<TracerConfig> = {}
): Map<string, MasteryState> {
  const cfg = { ...DEFAULT_TRACER_CONFIG, ...config };
  const result = new Map(mastery);

  // 1. 更新目标概念
  const current = mastery.get(conceptKey) ?? createDefaultState(conceptKey);
  const decayed = applyDecay(current, cfg);
  const updatedMastery = clampMastery(applyOutcome(decayed, outcome, cfg));

  result.set(conceptKey, {
    ...current,
    mastery: updatedMastery,
    exposureCount: current.exposureCount + 1,
    successCount: current.successCount + (outcome === 'success' ? 1 : 0),
    failureCount: current.failureCount + (outcome === 'failure' ? 1 : 0),
    lastPracticedAt: new Date().toISOString(),
  });

  // 2. 传播到前置概念（requires 方向）
  if (outcome !== 'observe') {
    propagateToPrerequisites(conceptKey, outcome, graph, result, cfg, 1, new Set([conceptKey]));
  }

  return result;
}

function propagateToPrerequisites(
  conceptKey: string,
  outcome: 'success' | 'failure' | 'observe',
  graph: ConceptGraph,
  mastery: Map<string, MasteryState>,
  config: TracerConfig,
  depth: number,
  visited: Set<string>
): void {
  if (depth > config.maxPropagationDepth) return;

  const prerequisites = graph.getDependencies(conceptKey);
  const attenuation = Math.pow(config.propagationFactor, depth);

  for (const prereqKey of prerequisites) {
    if (visited.has(prereqKey)) continue;
    visited.add(prereqKey);

    const prereqState = mastery.get(prereqKey) ?? createDefaultState(prereqKey);
    const decayed = applyDecay(prereqState, config);

    let delta: number;
    if (outcome === 'success') {
      // 成功：前置概念获得正向增益（知识链有效）
      delta = config.learningRate * attenuation * (1 - decayed);
    } else {
      // 失败：前置概念获得负向调整（可能前置知识不足）
      delta = -config.learningRate * attenuation * decayed;
    }

    const newMastery = clampMastery(decayed + delta);

    mastery.set(prereqKey, {
      ...prereqState,
      mastery: newMastery,
      lastPracticedAt: prereqState.lastPracticedAt, // 不更新时间戳
    });

    // 递归传播
    propagateToPrerequisites(prereqKey, outcome, graph, mastery, config, depth + 1, visited);
  }
}

// ── 可解释性版本 ──

/**
 * 带解释的图结构掌握度更新
 */
export function updateMasteryWithExplanation(
  conceptKey: string,
  outcome: 'success' | 'failure' | 'observe',
  graph: ConceptGraph,
  mastery: Map<string, MasteryState>,
  config: Partial<TracerConfig> = {}
): GraphAwareUpdateResult {
  const cfg = { ...DEFAULT_TRACER_CONFIG, ...config };
  const previousMastery = new Map(mastery);
  const reasons: string[] = [];
  const influencedBy: Array<{ key: string; contribution: number }> = [];

  // 计算主概念变化
  const current = mastery.get(conceptKey) ?? createDefaultState(conceptKey);
  const prevMasteryVal = current.mastery;
  const updated = updateMasteryGraphAware(conceptKey, outcome, graph, mastery, cfg);
  const updatedState = updated.get(conceptKey)!;
  const primaryDelta = updatedState.mastery - prevMasteryVal;

  if (outcome === 'success') {
    reasons.push(`成功完成练习，掌握度 +${(primaryDelta * 100).toFixed(1)}%`);
  } else if (outcome === 'failure') {
    reasons.push(`练习失败，掌握度 ${(primaryDelta * 100).toFixed(1)}%`);
  }

  // 收集传播结果
  const propagated: GraphAwareUpdateResult['propagated'] = [];
  const visited = new Set([conceptKey]);
  collectPropagationDeltas(conceptKey, graph, previousMastery, updated, cfg, 1, visited, propagated, influencedBy, reasons);

  return {
    primary: {
      conceptKey,
      previous: current,
      updated: updatedState,
      delta: primaryDelta,
    },
    propagated,
    explanation: {
      conceptKey,
      delta: primaryDelta,
      reasons,
      influencedBy,
    },
  };
}

function collectPropagationDeltas(
  conceptKey: string,
  graph: ConceptGraph,
  before: Map<string, MasteryState>,
  after: Map<string, MasteryState>,
  config: TracerConfig,
  depth: number,
  visited: Set<string>,
  propagated: GraphAwareUpdateResult['propagated'],
  influencedBy: Array<{ key: string; contribution: number }>,
  reasons: string[]
): void {
  if (depth > config.maxPropagationDepth) return;

  const prerequisites = graph.getDependencies(conceptKey);

  for (const prereqKey of prerequisites) {
    if (visited.has(prereqKey)) continue;
    visited.add(prereqKey);

    const prev = before.get(prereqKey) ?? createDefaultState(prereqKey);
    const upd = after.get(prereqKey) ?? createDefaultState(prereqKey);
    const delta = upd.mastery - prev.mastery;

    if (Math.abs(delta) > 1e-6) {
      propagated.push({
        conceptKey: prereqKey,
        previous: prev,
        updated: upd,
        delta,
        depth,
      });
      influencedBy.push({ key: prereqKey, contribution: delta });
      reasons.push(`依赖传播 [depth=${depth}]：${prereqKey} 掌握度 ${(delta * 100).toFixed(2)}%`);
    }

    collectPropagationDeltas(prereqKey, graph, before, after, config, depth + 1, visited, propagated, influencedBy, reasons);
  }
}

// ── 辅助函数 ──

function createDefaultState(conceptKey: string): MasteryState {
  return {
    conceptKey,
    mastery: 0,
    exposureCount: 0,
    successCount: 0,
    failureCount: 0,
    lastPracticedAt: null,
  };
}

// ── 便捷 API ──

/**
 * 获取图结构感知的掌握度更新（从 concept-store 读写）
 */
export function recordGraphAwareSuccess(
  conceptKey: string,
  graph: ConceptGraph,
  config?: Partial<TracerConfig>
): GraphAwareUpdateResult {
  const masteryMap = loadAllMasteryMap();
  return updateMasteryWithExplanation(conceptKey, 'success', graph, masteryMap, config);
}

export function recordGraphAwareFailure(
  conceptKey: string,
  graph: ConceptGraph,
  config?: Partial<TracerConfig>
): GraphAwareUpdateResult {
  const masteryMap = loadAllMasteryMap();
  return updateMasteryWithExplanation(conceptKey, 'failure', graph, masteryMap, config);
}

function loadAllMasteryMap(): Map<string, MasteryState> {
  const all = getAllMastery();
  return new Map(all.map(m => [m.conceptKey, m]));
}
