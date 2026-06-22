'use client';

import { exportLearningSummary, downloadMarkdown } from '../lib/export-markdown';
import type { ExecutionEvent, CanonicalAction, TermCandidate } from '../lib/types';
import type { CoachMessage } from '../lib/coach-engine';
import { getCoachIcon } from '../lib/coach-engine';
import type { LearningPlan } from '../lib/learning-path';

interface LearningPanelProps {
  totalEvents: number;
  totalActions: number;
  totalTerms: number;
  connected: boolean;
  onClear?: () => void;
  learningPath?: LearningPlan | null;
  onSelectConcept?: (conceptKey: string) => void;
  onStartQuiz?: (conceptKey: string) => void;
  events?: ExecutionEvent[];
  actions?: CanonicalAction[];
  terms?: TermCandidate[];
  coachMessages?: CoachMessage[];
  onGenerateReport?: () => void;
}

export function LearningPanel({
  totalEvents,
  totalActions,
  totalTerms,
  connected,
  onClear,
  learningPath,
  onSelectConcept,
  events,
  actions,
  terms,
  coachMessages = [],
  onGenerateReport,
}: LearningPanelProps) {
  const latestCoachMessage = coachMessages.length > 0 ? coachMessages[coachMessages.length - 1] : null;
  const hasPath = learningPath && learningPath.steps.length > 0;
  return (
    <footer
      className="h-14 border-t flex items-center flex-shrink-0"
      style={{ borderColor: 'var(--border-default)', background: 'var(--bg-surface)' }}
    >
      {/* 左区: 连接状态 */}
      <div className="w-32 flex items-center gap-1.5 px-4 flex-shrink-0">
        <div
          className="w-1.5 h-1.5 rounded-full animate-pulse-dot"
          style={{ background: connected ? 'var(--status-success)' : 'var(--status-danger)' }}
        />
        <span className="text-[10px]" style={{ color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)' }}>
          {connected ? '已连接' : '未连接'}
        </span>
      </div>

      {/* 中区: 学习路径推荐 / 教练消息 */}
      <div className="flex-1 flex items-center overflow-x-auto px-2 gap-2">
        {hasPath ? (
          <>
            <span className="text-[10px] flex-shrink-0" style={{ color: 'var(--text-tertiary)', fontFamily: 'var(--font-sans)' }}>
              📚 推荐学习:
            </span>
            {learningPath!.steps.slice(0, 4).map((step, i) => {
              const modeLabel = step.mode === 'read' ? '阅读' : step.mode === 'execute' ? '练习' : '测验';
              const masteryPct = Math.round(step.mastery * 100);
              const masteryColor = step.mastery < 0.3 ? 'var(--status-danger)' : step.mastery < 0.7 ? 'var(--status-warning)' : 'var(--status-success)';
              return (
                <span key={step.conceptKey} className="flex items-center gap-1 flex-shrink-0">
                  {i > 0 && (
                    <span className="text-[10px]" style={{ color: 'var(--text-tertiary)' }}>→</span>
                  )}
                  <span
                    className="text-[11px] px-1.5 py-0.5 rounded cursor-pointer hover:opacity-80 transition-opacity"
                    style={{ background: 'var(--bg-raised)', color: 'var(--text-primary)', fontFamily: 'var(--font-sans)' }}
                    onClick={() => onSelectConcept?.(step.conceptKey)}
                    title={step.reason}
                  >
                    {step.conceptKey}
                    <span className="ml-1" style={{ color: masteryColor }}>{masteryPct}%</span>
                    <span className="ml-1 text-[9px]" style={{ color: 'var(--text-tertiary)' }}>{modeLabel}</span>
                  </span>
                </span>
              );
            })}
            {learningPath!.steps.length > 4 && (
              <span className="text-[10px] flex-shrink-0" style={{ color: 'var(--text-tertiary)', fontFamily: 'var(--font-sans)' }}>
                +{learningPath!.steps.length - 4}
              </span>
            )}
          </>
        ) : latestCoachMessage ? (
          <div
            className="flex items-center gap-2 px-3 py-1 rounded-lg"
            style={{ background: 'var(--bg-raised)' }}
          >
            <span>{getCoachIcon(latestCoachMessage.type)}</span>
            <span
              className="text-xs truncate max-w-md"
              style={{ color: 'var(--text-primary)', fontFamily: 'var(--font-sans)' }}
            >
              {latestCoachMessage.content}
            </span>
          </div>
        ) : (
          <span className="text-xs" style={{ color: 'var(--text-tertiary)', fontFamily: 'var(--font-sans)' }}>
            操作时教练会在这里提供建议
          </span>
        )}
      </div>

      {/* 右区: 计数器 + 操作 */}
      <div className="w-48 flex items-center justify-end gap-3 px-4 flex-shrink-0">
        <span className="text-[10px]" style={{ color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)' }}>
          EVT <span style={{ color: 'var(--accent)' }}>{totalEvents}</span>
        </span>
        <span className="text-[10px]" style={{ color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)' }}>
          ACT <span style={{ color: 'var(--status-credential)' }}>{totalActions}</span>
        </span>
        <span className="text-[10px]" style={{ color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)' }}>
          TRM <span style={{ color: 'var(--status-warning)' }}>{totalTerms}</span>
        </span>
        <button
          onClick={onGenerateReport}
          className="text-xs px-2 py-0.5 rounded transition-colors"
          style={{ color: 'var(--status-success)', border: '1px solid var(--status-success)', fontFamily: 'var(--font-sans)' }}
        >
          生成报告
        </button>
        <button
          onClick={() => {
            if (events && actions && terms) {
              const md = exportLearningSummary({ events, actions, terms });
              downloadMarkdown(md, `mcp-learning-${new Date().toISOString().split('T')[0]}.md`);
            }
          }}
          className="text-xs px-2 py-0.5 rounded transition-colors"
          style={{ color: 'var(--text-secondary)', border: '1px solid var(--border-default)' }}
        >
          导出 MD
        </button>
        <button
          onClick={onClear}
          className="text-[10px] px-2 py-0.5 rounded transition-colors"
          style={{ color: 'var(--text-secondary)', border: '1px solid var(--border-default)', fontFamily: 'var(--font-sans)' }}
        >
          CLEAR
        </button>
      </div>
    </footer>
  );
}
