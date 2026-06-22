/**
 * BKT-lite 掌握度追踪器
 * 基于 pyBKT 设计，实现简化版贝叶斯知识追踪
 */

import type { MasteryState } from './concept-store';
import { getMastery, setMastery, getAllMastery } from './concept-store';

// ── 配置参数 ──

export interface BKTConfig {
  learningRate: number;    // 学习速率 (0-1)
  decayRate: number;       // 时间衰减速率
  minMastery: number;      // 最小掌握度
  maxMastery: number;      // 最大掌握度
}

const DEFAULT_CONFIG: BKTConfig = {
  learningRate: 0.1,
  decayRate: 0.01,
  minMastery: 0.01,
  maxMastery: 0.99,
};

// ── 更新结果类型 ──

export interface MasteryUpdateResult {
  previous: MasteryState;
  updated: MasteryState;
  delta: number;
  outcome: 'success' | 'failure' | 'observe';
}

// ── 核心更新函数 ──

/**
 * 更新掌握度状态
 * @param current 当前掌握度状态
 * @param outcome 结果类型: success/failure/observe
 * @param config 可选配置参数
 * @returns 更新后的掌握度状态
 */
export function updateMastery(
  current: MasteryState,
  outcome: 'success' | 'failure' | 'observe',
  config: Partial<BKTConfig> = {}
): MasteryState {
  const cfg = { ...DEFAULT_CONFIG, ...config };
  
  // 计算时间衰减
  let decayFactor = 1;
  if (current.lastPracticedAt) {
    const daysSince = (Date.now() - new Date(current.lastPracticedAt).getTime()) / 86400000;
    decayFactor = Math.exp(-cfg.decayRate * daysSince);
  }
  
  // 应用时间衰减到当前掌握度
  let newMastery = current.mastery * decayFactor;
  
  // 根据结果更新掌握度
  switch (outcome) {
    case 'success':
      // 成功: 向 1 移动
      newMastery += cfg.learningRate * (1 - newMastery);
      break;
    case 'failure':
      // 失败: 向 0 移动
      newMastery -= cfg.learningRate * newMastery;
      break;
    case 'observe':
      // 观察: 仅时间衰减，无额外更新
      break;
  }
  
  // 限制范围
  newMastery = Math.max(cfg.minMastery, Math.min(cfg.maxMastery, newMastery));
  
  return {
    conceptKey: current.conceptKey,
    mastery: newMastery,
    exposureCount: current.exposureCount + 1,
    successCount: current.successCount + (outcome === 'success' ? 1 : 0),
    failureCount: current.failureCount + (outcome === 'failure' ? 1 : 0),
    lastPracticedAt: new Date().toISOString(),
  };
}

// ── 便捷函数 ──

/**
 * 记录成功并更新掌握度
 */
export function recordSuccess(conceptKey: string, config?: Partial<BKTConfig>): MasteryUpdateResult {
  const previous = getMastery(conceptKey);
  const updated = updateMastery(previous, 'success', config);
  setMastery(conceptKey, updated);
  
  return {
    previous,
    updated,
    delta: updated.mastery - previous.mastery,
    outcome: 'success',
  };
}

/**
 * 记录失败并更新掌握度
 */
export function recordFailure(conceptKey: string, config?: Partial<BKTConfig>): MasteryUpdateResult {
  const previous = getMastery(conceptKey);
  const updated = updateMastery(previous, 'failure', config);
  setMastery(conceptKey, updated);
  
  return {
    previous,
    updated,
    delta: updated.mastery - previous.mastery,
    outcome: 'failure',
  };
}

/**
 * 记录观察（仅更新时间戳，应用时间衰减）
 */
export function recordObservation(conceptKey: string, config?: Partial<BKTConfig>): MasteryUpdateResult {
  const previous = getMastery(conceptKey);
  const updated = updateMastery(previous, 'observe', config);
  setMastery(conceptKey, updated);
  
  return {
    previous,
    updated,
    delta: updated.mastery - previous.mastery,
    outcome: 'observe',
  };
}

// ── 查询 API ──

/**
 * 获取掌握度百分比 (0-100)
 */
export function getMasteryPercentage(conceptKey: string): number {
  const state = getMastery(conceptKey);
  return Math.round(state.mastery * 100);
}

/**
 * 获取掌握度等级描述
 */
export function getMasteryLevel(conceptKey: string): 'unlearned' | 'beginner' | 'intermediate' | 'advanced' | 'mastered' {
  const percentage = getMasteryPercentage(conceptKey);
  
  if (percentage >= 90) return 'mastered';
  if (percentage >= 70) return 'advanced';
  if (percentage >= 40) return 'intermediate';
  if (percentage >= 10) return 'beginner';
  return 'unlearned';
}

/**
 * 获取掌握度颜色 (用于UI显示)
 */
export function getMasteryColor(conceptKey: string): string {
  const level = getMasteryLevel(conceptKey);
  
  switch (level) {
    case 'mastered': return '#22c55e';    // 绿色
    case 'advanced': return '#84cc16';    // 黄绿色
    case 'intermediate': return '#eab308'; // 黄色
    case 'beginner': return '#f97316';    // 橙色
    case 'unlearned': return '#ef4444';   // 红色
  }
}

/**
 * 获取掌握度详细信息
 */
export function getMasteryDetails(conceptKey: string): {
  state: MasteryState;
  percentage: number;
  level: string;
  color: string;
  successRate: number;
  lastPracticedAgo: string | null;
} {
  const state = getMastery(conceptKey);
  const percentage = getMasteryPercentage(conceptKey);
  const level = getMasteryLevel(conceptKey);
  const color = getMasteryColor(conceptKey);
  
  const totalAttempts = state.successCount + state.failureCount;
  const successRate = totalAttempts > 0 ? (state.successCount / totalAttempts) * 100 : 0;
  
  let lastPracticedAgo: string | null = null;
  if (state.lastPracticedAt) {
    const daysAgo = (Date.now() - new Date(state.lastPracticedAt).getTime()) / 86400000;
    if (daysAgo < 1) lastPracticedAgo = '今天';
    else if (daysAgo < 2) lastPracticedAgo = '昨天';
    else if (daysAgo < 7) lastPracticedAgo = `${Math.floor(daysAgo)}天前`;
    else if (daysAgo < 30) lastPracticedAgo = `${Math.floor(daysAgo / 7)}周前`;
    else lastPracticedAgo = `${Math.floor(daysAgo / 30)}月前`;
  }
  
  return {
    state,
    percentage,
    level,
    color,
    successRate: Math.round(successRate),
    lastPracticedAgo,
  };
}

/**
 * 获取所有概念的掌握度概览
 */
export function getMasteryOverview(): {
  totalConcepts: number;
  masteredCount: number;
  averageMastery: number;
  weakestConcepts: Array<{ key: string; mastery: number }>;
  strongestConcepts: Array<{ key: string; mastery: number }>;
} {
  const allMastery = getAllMasteryStates();
  
  if (allMastery.length === 0) {
    return {
      totalConcepts: 0,
      masteredCount: 0,
      averageMastery: 0,
      weakestConcepts: [],
      strongestConcepts: [],
    };
  }
  
  const masteredCount = allMastery.filter(m => m.mastery >= 0.9).length;
  const averageMastery = allMastery.reduce((sum, m) => sum + m.mastery, 0) / allMastery.length;
  
  const sorted = [...allMastery].sort((a, b) => a.mastery - b.mastery);
  
  return {
    totalConcepts: allMastery.length,
    masteredCount,
    averageMastery: Math.round(averageMastery * 100),
    weakestConcepts: sorted.slice(0, 5).map(m => ({ key: m.conceptKey, mastery: Math.round(m.mastery * 100) })),
    strongestConcepts: sorted.slice(-5).reverse().map(m => ({ key: m.conceptKey, mastery: Math.round(m.mastery * 100) })),
  };
}

// ── 辅助函数 ──

/**
 * 获取所有掌握度状态
 */
function getAllMasteryStates(): MasteryState[] {
  // 从 concept-store 获取所有掌握度数据
  return getAllMastery();
}

/**
 * 批量更新掌握度
 */
export function batchUpdateMastery(
  updates: Array<{ conceptKey: string; outcome: 'success' | 'failure' | 'observe' }>,
  config?: Partial<BKTConfig>
): MasteryUpdateResult[] {
  return updates.map(({ conceptKey, outcome }) => {
    switch (outcome) {
      case 'success': return recordSuccess(conceptKey, config);
      case 'failure': return recordFailure(conceptKey, config);
      case 'observe': return recordObservation(conceptKey, config);
    }
  });
}

/**
 * 重置概念掌握度
 */
export function resetMastery(conceptKey: string): void {
  const defaultState: MasteryState = {
    conceptKey,
    mastery: 0,
    exposureCount: 0,
    successCount: 0,
    failureCount: 0,
    lastPracticedAt: null,
  };
  setMastery(conceptKey, defaultState);
}

/**
 * 检查概念是否已掌握
 */
export function isMastered(conceptKey: string, threshold: number = 0.8): boolean {
  const state = getMastery(conceptKey);
  return state.mastery >= threshold;
}

/**
 * 获取需要复习的概念列表
 */
export function getConceptsForReview(maxAgeDays: number = 7, limit: number = 10): Array<{ key: string; mastery: number; daysSincePractice: number }> {
  const allMastery = getAllMasteryStates();
  const now = Date.now();
  
  return allMastery
    .map(m => {
      const daysSincePractice = m.lastPracticedAt 
        ? (now - new Date(m.lastPracticedAt).getTime()) / 86400000
        : Infinity;
      
      return {
        key: m.conceptKey,
        mastery: m.mastery,
        daysSincePractice,
      };
    })
    .filter(m => m.daysSincePractice >= maxAgeDays || m.mastery < 0.5)
    .sort((a, b) => {
      // 优先级: 低掌握度 + 长时间未练习
      const priorityA = (1 - a.mastery) * 0.7 + (Math.min(a.daysSincePractice, 30) / 30) * 0.3;
      const priorityB = (1 - b.mastery) * 0.7 + (Math.min(b.daysSincePractice, 30) / 30) * 0.3;
      return priorityB - priorityA;
    })
    .slice(0, limit);
}