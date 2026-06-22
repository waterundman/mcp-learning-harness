/**
 * 学习路径推荐器
 * 基于 DAG 约束 + 掌握度排序的学习路径生成
 * 设计参考: Tutor MCP 项目 + pyBKT 掌握度模型
 */

import type { MasteryState, ConceptEdge } from './concept-store';
import { getGraph, getMastery } from './concept-store';

// ── 核心接口 ──

export interface LearningStep {
  conceptKey: string;
  priority: number;
  mode: 'read' | 'execute' | 'quiz';
  mastery: number;
  reason: string;
  estimatedMin: number;
}

export interface LearningPlan {
  goal: string;
  steps: LearningStep[];
  totalEstimatedMin: number;
  generatedAt: string;
}

// ── 图结构工具 ──

function buildAdjacencyMap(edges: ConceptEdge[]): Map<string, string[]> {
  const adj = new Map<string, string[]>();
  for (const e of edges) {
    // requires 边: from 依赖 to → 从 to 到 from 的反向图用于找前置
    if (e.type === 'requires') {
      if (!adj.has(e.to)) adj.set(e.to, []);
      adj.get(e.to)!.push(e.from);
    }
  }
  return adj;
}

function buildReverseAdjacencyMap(edges: ConceptEdge[]): Map<string, string[]> {
  const adj = new Map<string, string[]>();
  for (const e of edges) {
    // requires 边: from 依赖 to → to 是 from 的前置
    if (e.type === 'requires') {
      if (!adj.has(e.from)) adj.set(e.from, []);
      adj.get(e.from)!.push(e.to);
    }
  }
  return adj;
}

// ── prerequisiteClosure: 前置依赖闭包 ──

/**
 * 计算目标概念的所有前置依赖（闭包）
 * 沿 requires 边反向遍历，收集所有需要先掌握的概念
 */
export function prerequisiteClosure(goalConcept: string, edges: ConceptEdge[]): string[] {
  const reverseAdj = buildReverseAdjacencyMap(edges);
  const visited = new Set<string>();
  const result: string[] = [];

  function dfs(key: string) {
    if (visited.has(key)) return;
    visited.add(key);
    const deps = reverseAdj.get(key) ?? [];
    for (const dep of deps) {
      dfs(dep);
    }
    result.push(key);
  }

  dfs(goalConcept);
  return result;
}

// ── distanceToGoal: 距离目标距离 ──

/**
 * 计算概念到目标概念的最短距离（BFS）
 * 沿 requires 边正向遍历
 */
export function distanceToGoal(
  concept: string,
  goalConcept: string,
  edges: ConceptEdge[],
): number {
  if (concept === goalConcept) return 0;

  const adj = buildAdjacencyMap(edges);
  const visited = new Set<string>();
  const queue: Array<{ key: string; dist: number }> = [{ key: concept, dist: 0 }];
  visited.add(concept);

  while (queue.length > 0) {
    const { key, dist } = queue.shift()!;
    const neighbors = adj.get(key) ?? [];
    for (const next of neighbors) {
      if (next === goalConcept) return dist + 1;
      if (!visited.has(next)) {
        visited.add(next);
        queue.push({ key: next, dist: dist + 1 });
      }
    }
  }

  return Infinity;
}

// ── 学习模式选择 ──

function chooseMode(mastery: number): LearningStep['mode'] {
  if (mastery < 0.3) return 'read';
  if (mastery < 0.7) return 'execute';
  return 'quiz';
}

function estimateMin(mode: LearningStep['mode']): number {
  switch (mode) {
    case 'read': return 5;
    case 'execute': return 15;
    case 'quiz': return 10;
  }
}

function explainReason(conceptKey: string, mastery: number, mode: LearningStep['mode']): string {
  const pct = Math.round(mastery * 100);
  switch (mode) {
    case 'read': return `${conceptKey}: 掌握度 ${pct}%，建议先阅读概念`;
    case 'execute': return `${conceptKey}: 掌握度 ${pct}%，建议动手练习`;
    case 'quiz': return `${conceptKey}: 掌握度 ${pct}%，建议通过测验巩固`;
  }
}

// ── planLearning: 学习路径生成 ──

/**
 * 基于 DAG 约束 + 掌握度排序生成学习路径
 *
 * 优先级公式:
 *   priority = (1 - mastery) * 0.5
 *            + recencyPenalty * 0.3
 *            + proximityScore * 0.2
 *
 * @param goalConcept 目标概念 key
 * @param masteryMap 掌握度数据 (可选，默认从 concept-store 读取)
 * @param edges 概念边数据 (可选，默认从 concept-store 读取)
 * @returns 按优先级排序的学习步骤列表
 */
export function planLearning(
  goalConcept: string,
  masteryMap?: Map<string, MasteryState>,
  edges?: ConceptEdge[],
): LearningPlan {
  const graph = getGraph();
  const edgeData = edges ?? graph.edges;
  const masteryData = masteryMap ?? graph.mastery;

  // 1. 获取前置依赖闭包
  const required = prerequisiteClosure(goalConcept, edgeData);

  // 2. 对每个概念计算优先级
  const scored: LearningStep[] = required.map((conceptKey) => {
    const m = masteryData.get(conceptKey) ?? getMastery(conceptKey);
    const mastery = m.mastery;

    // 时间衰减惩罚: 最近练习过的优先级更低
    const recencyPenalty = m.lastPracticedAt
      ? Math.exp(-0.01 * (Date.now() - new Date(m.lastPracticedAt).getTime()) / 86400000)
      : 1;

    // 距离目标的接近度: 越近越优先
    const dist = distanceToGoal(conceptKey, goalConcept, edgeData);
    const proximityScore = dist === Infinity ? 0 : 1 / (dist + 1);

    // 综合优先级
    const priority =
      (1 - mastery) * 0.5 +
      recencyPenalty * 0.3 +
      proximityScore * 0.2;

    const mode = chooseMode(mastery);

    return {
      conceptKey,
      priority: Math.min(1, Math.max(0, priority)),
      mode,
      mastery,
      reason: explainReason(conceptKey, mastery, mode),
      estimatedMin: estimateMin(mode),
    };
  });

  // 3. 按优先级降序排序
  scored.sort((a, b) => b.priority - a.priority);

  return {
    goal: goalConcept,
    steps: scored,
    totalEstimatedMin: scored.reduce((sum, s) => sum + s.estimatedMin, 0),
    generatedAt: new Date().toISOString(),
  };
}

// ── 便捷 API ──

/**
 * 获取推荐学习路径（简化版，仅返回 key 列表）
 */
export function getRecommendedPath(goalConcept: string): string[] {
  const plan = planLearning(goalConcept);
  return plan.steps.map((s) => s.conceptKey);
}

/**
 * 获取下一步推荐学习的概念
 */
export function getNextStep(goalConcept: string): LearningStep | null {
  const plan = planLearning(goalConcept);
  return plan.steps[0] ?? null;
}

/**
 * 获取学习路径摘要（用于 UI 显示）
 */
export function getPathSummary(goalConcept: string): string {
  const plan = planLearning(goalConcept);
  if (plan.steps.length === 0) return '无学习路径';

  const segments = plan.steps.slice(0, 3).map((s) => {
    const pct = Math.round(s.mastery * 100);
    return `${s.conceptKey} (${pct}%)`;
  });

  const suffix = plan.steps.length > 3 ? ` → ... (+${plan.steps.length - 3})` : '';
  return segments.join(' → ') + suffix;
}
