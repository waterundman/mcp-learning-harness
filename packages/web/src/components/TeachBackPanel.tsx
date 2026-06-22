'use client';

import { useState, useEffect, useCallback } from 'react';
import { ChalkboardTeacher, ArrowRight, CheckCircle, XCircle, Lightbulb } from '@phosphor-icons/react';
import { EmptyState } from './EmptyState';
import type { ExecutionEvent, CanonicalAction } from '../lib/types';
import { recordSuccess, recordFailure, getMasteryDetails } from '../lib/mastery-tracker';
import { getMastery } from '../lib/concept-store';

// ── 接口定义 ──

interface TeachBackQuestion {
  id: string;
  conceptKey: string;
  question: string;
  context: string; // 操作上下文
  expectedKeywords: string[]; // 用于评估的关键词
  difficulty: 'easy' | 'medium' | 'hard';
}

interface TeachBackFeedback {
  correct: boolean;
  feedback: string;
  explanation: string;
  masteryBefore: number;
  masteryAfter: number;
  delta: number;
}

interface TeachBackPanelProps {
  events: ExecutionEvent[];
  actions: CanonicalAction[];
  onMasteryUpdate?: (conceptKey: string, newMastery: number) => void;
}

// ── 问题生成器 ──

function generateQuestionFromEvents(events: ExecutionEvent[]): TeachBackQuestion | null {
  // 获取最近的事件（最多5个）
  const recentEvents = events.slice(-5).reverse();
  
  for (const event of recentEvents) {
    const toolName = extractToolName(event);
    if (!toolName || toolName === 'unknown') continue;
    
    // 根据工具类型生成问题
    const question = createQuestionForTool(toolName, event);
    if (question) return question;
  }
  
  return null;
}

function extractToolName(event: ExecutionEvent): string {
  const method = event.rpcMethod ?? '';
  if (method.startsWith('tools/call/')) return method.slice('tools/call/'.length);
  if (method === 'tools/call') {
    const name = event.normalized?.toolName ?? event.normalized?.name;
    if (typeof name === 'string') return name;
  }
  const name = event.normalized?.toolName ?? event.normalized?.name;
  if (typeof name === 'string') return name;
  return method;
}

function createQuestionForTool(toolName: string, event: ExecutionEvent): TeachBackQuestion | null {
  const questionTemplates: Record<string, {
    question: string;
    expectedKeywords: string[];
    difficulty: 'easy' | 'medium' | 'hard';
  }> = {
    'execute_blender_code': {
      question: '我看到你用了 `execute_blender_code`。能告诉我为什么选择这个工具而不是 `get_scene_info` 吗？',
      expectedKeywords: ['修改', '改变', '写入', '执行', '代码', '脚本', '动态'],
      difficulty: 'medium',
    },
    'get_scene_info': {
      question: '你使用了 `get_scene_info` 来获取场景信息。如果你需要修改场景中某个对象的位置，你会选择什么工具？',
      expectedKeywords: ['execute_blender_code', '修改', '位置', '移动', '变换'],
      difficulty: 'easy',
    },
    'get_object_info': {
      question: '你查询了对象信息。在修改对象之前先查询信息有什么好处？',
      expectedKeywords: ['确认', '状态', '安全', '避免', '错误', '检查'],
      difficulty: 'easy',
    },
    'manage_gameobject': {
      question: '你使用了 `manage_gameobject`。这个工具和 `execute_blender_code` 在操作场景对象方面有什么区别？',
      expectedKeywords: ['封装', '高级', '安全', '结构化', '参数'],
      difficulty: 'hard',
    },
    'manage_material': {
      question: '你修改了材质。在修改材质前，为什么有时需要先查询当前材质信息？',
      expectedKeywords: ['保留', '覆盖', '备份', '确认', '当前'],
      difficulty: 'medium',
    },
  };
  
  const template = questionTemplates[toolName];
  if (!template) {
    // 默认问题
    return {
      id: `teach-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      conceptKey: `action:${toolName}`,
      question: `你使用了 \`${toolName}\` 工具。能解释一下这个工具的主要用途吗？`,
      context: `工具: ${toolName}, 方法: ${event.rpcMethod}`,
      expectedKeywords: ['工具', '用途', '功能'],
      difficulty: 'easy',
    };
  }
  
  return {
    id: `teach-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    conceptKey: `action:${toolName}`,
    question: template.question,
    context: `工具: ${toolName}, 风险等级: ${event.riskLevel || '未知'}`,
    expectedKeywords: template.expectedKeywords,
    difficulty: template.difficulty,
  };
}

// ── 回答评估器 ──

function evaluateAnswer(
  userAnswer: string,
  question: TeachBackQuestion
): { correct: boolean; score: number; feedback: string } {
  const answerLower = userAnswer.toLowerCase();
  const matchedKeywords = question.expectedKeywords.filter(keyword => 
    answerLower.includes(keyword.toLowerCase())
  );
  
  const score = matchedKeywords.length / question.expectedKeywords.length;
  const correct = score >= 0.3; // 至少匹配30%的关键词
  
  let feedback: string;
  if (correct) {
    if (score >= 0.7) {
      feedback = '很好！你的回答非常全面，涵盖了关键点。';
    } else {
      feedback = '不错！你抓住了核心概念。';
    }
  } else {
    feedback = `你的回答可以更具体一些。关键点包括：${question.expectedKeywords.slice(0, 3).join('、')}等。`;
  }
  
  return { correct, score, feedback };
}

// ── 主组件 ──

export function TeachBackPanel({ events, actions, onMasteryUpdate }: TeachBackPanelProps) {
  const [currentQuestion, setCurrentQuestion] = useState<TeachBackQuestion | null>(null);
  const [userAnswer, setUserAnswer] = useState('');
  const [feedback, setFeedback] = useState<TeachBackFeedback | null>(null);
  const [loading, setLoading] = useState(false);
  const [questionHistory, setQuestionHistory] = useState<string[]>([]);
  
  // 生成新问题
  const generateNewQuestion = useCallback(() => {
    const question = generateQuestionFromEvents(events);
    if (question) {
      setCurrentQuestion(question);
      setUserAnswer('');
      setFeedback(null);
    }
  }, [events]);
  
  // 初始化时生成问题
  useEffect(() => {
    if (events.length > 0 && !currentQuestion) {
      generateNewQuestion();
    }
  }, [events, currentQuestion, generateNewQuestion]);
  
  // 当事件更新时，考虑生成新问题（但不要频繁更换）
  useEffect(() => {
    if (events.length > 0 && !currentQuestion && questionHistory.length === 0) {
      generateNewQuestion();
    }
  }, [events, currentQuestion, questionHistory.length, generateNewQuestion]);
  
  // 提交回答
  const handleSubmit = useCallback(() => {
    if (!currentQuestion || !userAnswer.trim()) return;
    
    setLoading(true);
    
    // 模拟AI评估延迟
    setTimeout(() => {
      const evaluation = evaluateAnswer(userAnswer, currentQuestion);
      
      // 更新掌握度
      let masteryBefore = 0;
      let masteryAfter = 0;
      let delta = 0;
      
      if (evaluation.correct) {
        const result = recordSuccess(currentQuestion.conceptKey);
        masteryBefore = result.previous.mastery;
        masteryAfter = result.updated.mastery;
        delta = result.delta;
      } else {
        const result = recordFailure(currentQuestion.conceptKey);
        masteryBefore = result.previous.mastery;
        masteryAfter = result.updated.mastery;
        delta = result.delta;
      }
      
      setFeedback({
        correct: evaluation.correct,
        feedback: evaluation.feedback,
        explanation: evaluation.correct 
          ? '你的理解是正确的。' 
          : `正确答案应该包含这些关键点：${currentQuestion.expectedKeywords.join('、')}。`,
        masteryBefore,
        masteryAfter,
        delta,
      });
      
      // 记录问题历史
      setQuestionHistory(prev => [...prev, currentQuestion.id]);
      
      // 通知父组件掌握度更新
      if (onMasteryUpdate) {
        onMasteryUpdate(currentQuestion.conceptKey, masteryAfter);
      }
      
      setLoading(false);
    }, 500);
  }, [currentQuestion, userAnswer, onMasteryUpdate]);
  
  // 下一个问题
  const handleNext = useCallback(() => {
    generateNewQuestion();
  }, [generateNewQuestion]);
  
  // 如果没有事件，显示空状态
  if (events.length === 0) {
    return (
      <div className="flex flex-col h-full" style={{ background: 'var(--bg-base)', color: 'var(--text-primary)' }}>
        <div className="px-3 py-2 border-b" style={{ borderColor: 'var(--border-default)' }}>
          <h2 className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>教学模式</h2>
        </div>
        <div className="flex-1">
          <EmptyState
            icon={ChalkboardTeacher}
            title="开始操作以生成问题"
            description="在 Blender 中执行一些操作，AI 将根据你的操作生成问题"
          />
        </div>
      </div>
    );
  }
  
  // 如果没有当前问题，显示加载状态
  if (!currentQuestion) {
    return (
      <div className="flex flex-col h-full" style={{ background: 'var(--bg-base)', color: 'var(--text-primary)' }}>
        <div className="px-3 py-2 border-b" style={{ borderColor: 'var(--border-default)' }}>
          <h2 className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>教学模式</h2>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-400 mx-auto mb-2"></div>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>正在生成问题...</p>
          </div>
        </div>
      </div>
    );
  }
  
  // 获取掌握度详情
  const masteryDetails = getMasteryDetails(currentQuestion.conceptKey);
  
  return (
    <div className="flex flex-col h-full" style={{ background: 'var(--bg-base)', color: 'var(--text-primary)' }}>
      {/* 头部 */}
      <div className="px-4 py-3 border-b" style={{ borderColor: 'var(--border-default)' }}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ChalkboardTeacher size={16} style={{ color: 'var(--accent)' }} />
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>教学模式</h2>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs" style={{ color: 'var(--text-tertiary)' }}>
              已答 {questionHistory.length} 题
            </span>
            <div className="flex items-center gap-1">
              <div 
                className="w-2 h-2 rounded-full" 
                style={{ background: masteryDetails.color }}
              />
              <span className="text-xs" style={{ color: masteryDetails.color }}>
                {masteryDetails.percentage}%
              </span>
            </div>
          </div>
        </div>
      </div>
      
      {/* 问题区域 */}
      <div className="flex-1 flex flex-col p-4 overflow-y-auto">
        {/* 问题上下文 */}
        <div className="mb-3 p-2 rounded text-xs" style={{ 
          background: 'var(--bg-overlay)', 
          color: 'var(--text-tertiary)',
          fontFamily: 'var(--font-mono)'
        }}>
          {currentQuestion.context}
        </div>
        
        {/* 问题 */}
        <div className="mb-4">
          <p className="text-sm font-medium leading-relaxed" style={{ color: 'var(--text-primary)' }}>
            {currentQuestion.question}
          </p>
          <div className="mt-2 flex items-center gap-2">
            <span className="text-xs px-2 py-0.5 rounded" style={{ 
              background: currentQuestion.difficulty === 'easy' ? 'var(--status-success)' : 
                         currentQuestion.difficulty === 'medium' ? 'var(--status-warning)' : 'var(--status-danger)',
              color: 'var(--text-primary)',
              opacity: 0.8
            }}>
              {currentQuestion.difficulty === 'easy' ? '简单' : 
               currentQuestion.difficulty === 'medium' ? '中等' : '困难'}
            </span>
            <span className="text-xs" style={{ color: 'var(--text-tertiary)' }}>
              概念: {currentQuestion.conceptKey}
            </span>
          </div>
        </div>
        
        {/* 回答输入 */}
        {!feedback && (
          <div className="mb-4">
            <textarea
              value={userAnswer}
              onChange={(e) => setUserAnswer(e.target.value)}
              placeholder="输入你的回答..."
              className="w-full p-3 rounded border text-sm resize-none"
              style={{ 
                background: 'var(--bg-surface)',
                borderColor: 'var(--border-default)',
                color: 'var(--text-primary)',
                minHeight: '80px'
              }}
              disabled={loading}
            />
            <button
              onClick={handleSubmit}
              disabled={!userAnswer.trim() || loading}
              className="mt-2 w-full py-2 rounded text-sm disabled:opacity-50 flex items-center justify-center gap-2"
              style={{ background: 'var(--accent)', color: 'var(--text-primary)' }}
            >
              {loading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  评估中...
                </>
              ) : (
                <>
                  <ArrowRight size={14} />
                  提交回答
                </>
              )}
            </button>
          </div>
        )}
        
        {/* 反馈区域 */}
        {feedback && (
          <div className="mb-4">
            <div className="p-3 rounded-lg border" style={{
              background: feedback.correct ? 'var(--status-success)' : 'var(--status-danger)',
              borderColor: 'var(--border-default)',
              opacity: 0.9
            }}>
              <div className="flex items-center gap-2 mb-2">
                {feedback.correct ? (
                  <CheckCircle size={16} style={{ color: 'var(--text-primary)' }} />
                ) : (
                  <XCircle size={16} style={{ color: 'var(--text-primary)' }} />
                )}
                <span className="text-sm font-semibold">
                  {feedback.correct ? '回答正确！' : '需要改进'}
                </span>
              </div>
              
              <p className="text-xs mb-2" style={{ color: 'var(--text-secondary)' }}>
                {feedback.feedback}
              </p>
              
              {!feedback.correct && (
                <div className="mt-2 p-2 rounded text-xs" style={{ 
                  background: 'rgba(0,0,0,0.1)', 
                  color: 'var(--text-secondary)' 
                }}>
                  <div className="flex items-center gap-1 mb-1">
                    <Lightbulb size={12} />
                    <span className="font-medium">解释：</span>
                  </div>
                  <p>{feedback.explanation}</p>
                </div>
              )}
              
              <div className="mt-3 pt-2 border-t" style={{ borderColor: 'rgba(255,255,255,0.2)' }}>
                <div className="flex items-center justify-between text-xs">
                  <span style={{ color: 'var(--text-tertiary)' }}>掌握度变化：</span>
                  <div className="flex items-center gap-2">
                    <span>{(feedback.masteryBefore * 100).toFixed(0)}%</span>
                    <span>→</span>
                    <span style={{ 
                      color: feedback.delta > 0 ? '#22c55e' : '#ef4444',
                      fontWeight: 'bold'
                    }}>
                      {(feedback.masteryAfter * 100).toFixed(0)}%
                    </span>
                    <span style={{ 
                      color: feedback.delta > 0 ? '#22c55e' : '#ef4444' 
                    }}>
                      ({feedback.delta > 0 ? '+' : ''}{(feedback.delta * 100).toFixed(1)}%)
                    </span>
                  </div>
                </div>
              </div>
            </div>
            
            <button
              onClick={handleNext}
              className="mt-3 w-full py-2 rounded text-sm flex items-center justify-center gap-2"
              style={{ background: 'var(--accent)', color: 'var(--text-primary)' }}
            >
              <ArrowRight size={14} />
              下一个问题
            </button>
          </div>
        )}
      </div>
      
      {/* 底部统计 */}
      <div className="px-4 py-2 border-t" style={{ borderColor: 'var(--border-default)' }}>
        <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-tertiary)' }}>
          <span>难度: {currentQuestion.difficulty === 'easy' ? '简单' : 
                      currentQuestion.difficulty === 'medium' ? '中等' : '困难'}</span>
          <span>掌握度等级: {masteryDetails.level}</span>
          <span>练习次数: {masteryDetails.state.exposureCount}</span>
        </div>
      </div>
    </div>
  );
}