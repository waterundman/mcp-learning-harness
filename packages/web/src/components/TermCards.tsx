'use client';

import { useState, useMemo } from 'react';
import { BookOpen } from '@phosphor-icons/react';
import type { TermCandidate } from '../lib/types';
import { EmptyState } from './EmptyState';
import { AnimatePresence, motion } from 'motion/react';
import { getMasteryDetails } from '../lib/mastery-tracker';
import { getRelatedKeys, getNode } from '../lib/concept-store';

interface TermCardsProps {
  terms: TermCandidate[];
}

const DOMAIN_COLORS: Record<string, string> = {
  filesystem: 'var(--status-success)',
  blender: 'var(--status-warning)',
  github: 'var(--status-credential)',
};

function getMasteryGradientColor(percentage: number): string {
  if (percentage <= 40) return '#ef4444';
  if (percentage <= 70) return '#eab308';
  return '#22c55e';
}

export function TermCards({ terms }: TermCardsProps) {
  const [expandedTerm, setExpandedTerm] = useState<string | null>(null);
  const [masteryExpanded, setMasteryExpanded] = useState<string | null>(null);

  const termMasteryMap = useMemo(() => {
    const map = new Map<string, { percentage: number; color: string; level: string }>();
    for (const term of terms) {
      const conceptKey = `term:${term.normalized || term.surface}`;
      const details = getMasteryDetails(conceptKey);
      map.set(term.termId, {
        percentage: details.percentage,
        color: details.color,
        level: details.level,
      });
    }
    return map;
  }, [terms]);

  const relatedConceptsMap = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const term of terms) {
      const conceptKey = `term:${term.normalized || term.surface}`;
      const relatedKeys = getRelatedKeys(conceptKey);
      const labels = relatedKeys
        .map((k) => getNode(k)?.label)
        .filter((l): l is string => !!l)
        .slice(0, 5);
      map.set(term.termId, labels);
    }
    return map;
  }, [terms]);

  if (terms.length === 0) {
    return (
      <div className="flex flex-col h-full" style={{ background: 'var(--bg-surface)' }}>
        <div className="px-3 py-2 border-b flex items-center gap-2" style={{ borderColor: 'var(--border-default)' }}>
          <div className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--status-credential)' }} />
          <span className="text-xs font-medium" style={{ fontFamily: 'var(--font-sans)', color: 'var(--text-secondary)' }}>知识图谱</span>
        </div>
        <div className="flex-1">
          <EmptyState
            icon={BookOpen}
            title="术语卡片"
            description="专业术语将在此处分层解释"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full" style={{ background: 'var(--bg-surface)' }}>
      <div className="px-3 py-2 border-b flex items-center justify-between" style={{ borderColor: 'var(--border-default)' }}>
        <div className="flex items-center gap-2">
          <div className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--status-credential)' }} />
          <span className="text-xs font-medium" style={{ fontFamily: 'var(--font-sans)', color: 'var(--text-secondary)' }}>知识图谱</span>
        </div>
        <span className="text-xs font-semibold tabular-nums" style={{ color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)' }}>{terms.length}</span>
      </div>
      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        <AnimatePresence initial={false}>
          {terms.map((term, i) => {
            const isExpanded = expandedTerm === term.termId;
            const domainColor = DOMAIN_COLORS[term.domain] ?? 'var(--accent)';

            return (
              <motion.div
                key={term.termId}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.2, delay: Math.min(i * 0.03, 0.4) }}
                className="card overflow-hidden"
                style={{ borderColor: isExpanded ? domainColor : undefined }}
              >
                <button
                  onClick={() => setExpandedTerm(isExpanded ? null : term.termId)}
                  className="w-full text-left p-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-1 h-5 rounded-full" style={{ background: domainColor }} />
                      <span className="text-sm font-medium" style={{ color: 'var(--text-primary)', fontFamily: 'var(--font-sans)' }}>{term.surface}</span>
                    </div>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full" style={{ background: `${domainColor}15`, color: domainColor }}>{term.domain}</span>
                  </div>
                  <p className="text-[13px] leading-relaxed mt-1 ml-3" style={{ color: 'var(--text-secondary)' }}>{term.layeredExplanation.l1_concept}</p>
                  <div
                    className="flex items-center gap-2 mt-2 ml-3 cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      setMasteryExpanded(masteryExpanded === term.termId ? null : term.termId);
                    }}
                  >
                    <span className="text-[10px]" style={{ color: 'var(--text-tertiary)', fontFamily: 'var(--font-sans)' }}>掌握度</span>
                    <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--bg-overlay)', minWidth: 60 }}>
                      <motion.div
                        className="h-full rounded-full"
                        initial={{ width: 0 }}
                        animate={{ width: `${termMasteryMap.get(term.termId)?.percentage ?? 0}%` }}
                        transition={{ duration: 0.6, ease: 'easeOut' }}
                        style={{ background: termMasteryMap.get(term.termId)?.color ?? '#ef4444' }}
                      />
                    </div>
                    <span className="text-[10px] tabular-nums" style={{ color: termMasteryMap.get(term.termId)?.color ?? '#ef4444', fontFamily: 'var(--font-sans)' }}>
                      {termMasteryMap.get(term.termId)?.percentage ?? 0}%
                    </span>
                  </div>
                  {relatedConceptsMap.get(term.termId) && relatedConceptsMap.get(term.termId)!.length > 0 && (
                    <div className="flex gap-1 flex-wrap mt-1.5 ml-3">
                      {relatedConceptsMap.get(term.termId)!.map((label, i) => (
                        <span key={i} className="text-[9px] px-1 py-0.5 rounded" style={{ background: 'var(--bg-overlay)', color: 'var(--text-tertiary)', fontFamily: 'var(--font-sans)' }}>{label}</span>
                      ))}
                    </div>
                  )}
                </button>

                {isExpanded && (
                  <div className="px-3 pb-3 border-t animate-fade-in-up" style={{ borderColor: 'var(--border-default)' }}>
                    <div className="mt-2 space-y-2">
                      <div>
                        <div className="text-[10px] font-medium mb-1" style={{ color: domainColor, fontFamily: 'var(--font-sans)' }}>在当前操作中</div>
                        <p className="text-xs" style={{ color: 'var(--text-primary)' }}>{term.layeredExplanation.l2_usage}</p>
                      </div>
                      <div>
                        <div className="text-[10px] font-medium mb-1" style={{ color: 'var(--status-warning)', fontFamily: 'var(--font-sans)' }}>参数与错误</div>
                        <p className="text-xs" style={{ color: 'var(--text-primary)' }}>{term.layeredExplanation.l3_parameters}</p>
                      </div>
                      <div>
                        <div className="text-[10px] font-medium mb-1" style={{ color: 'var(--accent)', fontFamily: 'var(--font-sans)' }}>底层原理</div>
                        <p className="text-xs" style={{ color: 'var(--text-primary)' }}>{term.layeredExplanation.l4_principle}</p>
                      </div>
                    </div>
                    {term.evidence.length > 0 && (
                      <div className="flex gap-1 flex-wrap mt-2">
                        {term.evidence.map((ev, i) => (
                          <span key={i} className="text-[10px] px-1.5 py-0.5 rounded font-mono" style={{ background: 'var(--bg-overlay)', color: 'var(--text-secondary)' }}>{ev}</span>
                        ))}
                      </div>
                    )}
                    {masteryExpanded === term.termId && (() => {
                      const conceptKey = `term:${term.normalized || term.surface}`;
                      const details = getMasteryDetails(conceptKey);
                      return (
                        <div className="mt-2 p-2 rounded" style={{ background: 'var(--bg-overlay)' }}>
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[10px] font-medium" style={{ color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)' }}>掌握度详情</span>
                            <span className="text-[10px]" style={{ color: details.color, fontFamily: 'var(--font-sans)' }}>{details.level}</span>
                          </div>
                          <div className="h-2 rounded-full overflow-hidden mb-1.5" style={{ background: 'var(--bg-surface)' }}>
                            <div className="h-full rounded-full transition-all duration-300" style={{ width: `${details.percentage}%`, background: details.color }} />
                          </div>
                          <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[9px]" style={{ color: 'var(--text-tertiary)', fontFamily: 'var(--font-sans)' }}>
                            <span>曝光: {details.state.exposureCount}次</span>
                            <span>成功率: {details.successRate}%</span>
                            <span>成功: {details.state.successCount}次</span>
                            <span>失败: {details.state.failureCount}次</span>
                            {details.lastPracticedAgo && <span className="col-span-2">最后练习: {details.lastPracticedAgo}</span>}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}
