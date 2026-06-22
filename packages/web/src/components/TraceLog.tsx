'use client';

import { useState } from 'react';
import type { ExecutionEvent } from '../lib/types';
import { RISK_CLASSES, type RiskLevel } from '../lib/risk-styles';
import { Lightning } from '@phosphor-icons/react';
import { EmptyState } from './EmptyState';
import { AnimatePresence, motion } from 'motion/react';
import type { CoachMessage } from '../lib/coach-engine';
import { getCoachIcon, getCoachColor } from '../lib/coach-engine';

interface TraceLogProps {
  events: ExecutionEvent[];
  coachMessages?: CoachMessage[];
  onSelect?: (event: ExecutionEvent) => void;
  selectedEventId?: string;
  onAnswerFollowUp?: (messageId: string, selectedIndex: number) => void;
}

const DIRECTION_ICONS: Record<string, { icon: string; color: string }> = {
  request_out: { icon: '→', color: 'var(--accent)' },
  response_in: { icon: '←', color: 'var(--status-success)' },
  notification_in: { icon: '↓', color: 'var(--status-warning)' },
  notification_out: { icon: '↑', color: 'var(--status-credential)' },
};

export function TraceLog({ events, coachMessages = [], onSelect, selectedEventId, onAnswerFollowUp }: TraceLogProps) {
  const [answeredQuestions, setAnsweredQuestions] = useState<Record<string, number>>({});

  const getCoachMessageForEvent = (eventId: string): CoachMessage | undefined => {
    return coachMessages.find(msg => msg.eventId === eventId);
  };

  const handleOptionClick = (messageId: string, selectedIndex: number) => {
    setAnsweredQuestions(prev => ({ ...prev, [messageId]: selectedIndex }));
    onAnswerFollowUp?.(messageId, selectedIndex);
  };

  return (
    <div className="flex flex-col h-full" style={{ background: 'var(--bg-surface)' }}>
      {/* 面板标题 */}
      <div className="px-3 py-2 border-b flex items-center justify-between" style={{ borderColor: 'var(--border-default)' }}>
        <div className="flex items-center gap-2">
          <div className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--accent)' }} />
          <span className="text-xs font-medium" style={{ fontFamily: 'var(--font-sans)', color: 'var(--text-secondary)' }}>教练流</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold tabular-nums" style={{ color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)' }}>{events.length}</span>
          <span className="text-xs" style={{ color: 'var(--text-tertiary)' }}>事件</span>
          <span className="text-xs font-semibold tabular-nums" style={{ color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)' }}>{coachMessages.length}</span>
          <span className="text-xs" style={{ color: 'var(--text-tertiary)' }}>教练</span>
        </div>
      </div>

      {/* 事件列表 */}
      <div className="flex-1 overflow-y-auto">
        {events.length === 0 ? (
          <EmptyState
            icon={Lightning}
            title="等待 MCP 事件"
            description="连接 MCP Server 后数据将在此流动"
            illustration={
              <div className="flex items-center gap-2">
                {[0, 1, 2].map(i => (
                  <div key={i} className="w-2 h-2 rounded-full" style={{
                    background: 'var(--accent)',
                    opacity: 0.3,
                    animation: `pulse-dot 2s ease-in-out ${i * 0.3}s infinite`,
                  }} />
                ))}
              </div>
            }
          />
        ) : (
          <AnimatePresence initial={false}>
            {events.map((event, i) => {
              const dir = DIRECTION_ICONS[event.direction] ?? { icon: '·', color: 'var(--text-secondary)' };
              const risk = event.riskLevel ? RISK_CLASSES[event.riskLevel as RiskLevel] : null;
              const isSelected = selectedEventId === event.eventId;
              const coachMessage = getCoachMessageForEvent(event.eventId);

              return (
                <div key={event.eventId}>
                  <motion.button
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.2, delay: Math.min(i * 0.02, 0.3) }}
                    onClick={() => onSelect?.(event)}
                    className="w-full text-left px-3 py-2 border-b transition-all duration-150 hover:bg-[var(--bg-overlay)]"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      background: isSelected ? 'var(--bg-overlay)' : 'transparent',
                      borderLeft: isSelected ? '2px solid var(--accent)' : '2px solid transparent',
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold w-4 text-center" style={{ color: dir.color }}>{dir.icon}</span>
                      <span className="text-xs font-medium truncate flex-1" style={{ color: 'var(--text-primary)', fontFamily: 'var(--font-sans)' }}>{event.rpcMethod}</span>
                      {risk && (
                        <span className={`text-[10px] px-1.5 py-0.5 rounded ${risk.badge}`}>
                          {event.riskLevel}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-1 ml-6">
                      <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>{event.serverId}</span>
                      <span className="text-[10px]" style={{ color: 'var(--border-default)' }}>·</span>
                      <span className="text-[10px] font-mono" style={{ color: 'var(--text-secondary)' }}>{new Date(event.timestamp).toLocaleTimeString()}</span>
                    </div>
                  </motion.button>

                  {/* 教练消息 */}
                  {coachMessage && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      transition={{ duration: 0.2 }}
                      className="px-3 py-2 border-b"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        background: 'var(--bg-overlay)',
                        borderLeft: `2px solid ${getCoachColor(coachMessage.type)}`,
                      }}
                    >
                      <div className="flex items-start gap-2">
                        <span className="text-sm mt-0.5">{getCoachIcon(coachMessage.type)}</span>
                        <div className="flex-1">
                          <p className="text-xs" style={{ color: 'var(--text-primary)', fontFamily: 'var(--font-sans)' }}>
                            {coachMessage.content}
                          </p>
                          
                          {/* 问题消息交互 */}
                          {coachMessage.followUp && (
                            <div className="mt-2">
                              <p className="text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                                {coachMessage.followUp.question}
                              </p>
                              <div className="flex flex-col gap-1">
                                {coachMessage.followUp.options.map((option, optionIndex) => {
                                  const isAnswered = answeredQuestions[coachMessage.id] !== undefined;
                                  const isSelectedOption = answeredQuestions[coachMessage.id] === optionIndex;
                                  const isCorrect = optionIndex === coachMessage.followUp!.correct;
                                  
                                  return (
                                    <button
                                      key={optionIndex}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        if (!isAnswered) {
                                          handleOptionClick(coachMessage.id, optionIndex);
                                        }
                                      }}
                                      disabled={isAnswered}
                                      className={`text-left text-xs px-2 py-1 rounded transition-colors ${
                                        isAnswered
                                          ? isCorrect
                                            ? 'bg-green-100 text-green-800'
                                            : isSelectedOption
                                            ? 'bg-red-100 text-red-800'
                                            : 'bg-gray-100 text-gray-600'
                                          : 'hover:bg-[var(--bg-raised)] cursor-pointer'
                                      }`}
                                      style={{
                                        color: isAnswered
                                          ? undefined
                                          : 'var(--text-primary)',
                                        background: isAnswered
                                          ? undefined
                                          : 'var(--bg-surface)',
                                      }}
                                    >
                                      {option}
                                      {isAnswered && isCorrect && (
                                        <span className="ml-1">✓</span>
                                      )}
                                      {isAnswered && isSelectedOption && !isCorrect && (
                                        <span className="ml-1">✗</span>
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* 相关术语 */}
                          {coachMessage.relatedTerm && (
                            <div className="mt-1">
                              <span className="text-[10px] px-1.5 py-0.5 rounded" style={{
                                background: 'var(--bg-raised)',
                                color: 'var(--text-secondary)',
                              }}>
                                #{coachMessage.relatedTerm}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </div>
              );
            })}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}
