'use client';

import { useState } from 'react';
import { Exam } from '@phosphor-icons/react';
import { EmptyState } from './EmptyState';

interface QuizQuestion {
  questionId: string;
  conceptKey: string;
  question: string;
  options: string[];
  explanation: string;
}

interface QuizResult {
  correct: boolean;
  explanation: string;
  masteryBefore: number;
  masteryAfter: number;
}

interface QuizPanelProps {
  questions: QuizQuestion[];
  result: QuizResult | null;
  onSubmit: (questionId: string, conceptKey: string, selectedIndex: number) => void;
  loading?: boolean;
}

export function QuizPanel({ questions, result, onSubmit, loading }: QuizPanelProps) {
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [currentIndex, setCurrentIndex] = useState(0);

  if (questions.length === 0) {
    return (
      <div className="flex flex-col h-full" style={{ background: 'var(--bg-base)', color: 'var(--text-primary)' }}>
        <div className="px-3 py-2 border-b" style={{ borderColor: 'var(--border-default)' }}>
          <h2 className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>测验</h2>
        </div>
        <div className="flex-1">
          <EmptyState
            icon={Exam}
            title="选择一个概念开始测验"
          />
        </div>
      </div>
    );
  }

  const currentQuestion = questions[currentIndex];
  const isLastQuestion = currentIndex >= questions.length - 1;
  const answeredCount = Object.keys(selectedAnswers).length;

  const handleNext = () => {
    if (!isLastQuestion) {
      setCurrentIndex((i) => i + 1);
    }
  };

  return (
    <div className="flex flex-col h-full" style={{ background: 'var(--bg-base)', color: 'var(--text-primary)' }}>
      {/* Progress indicator */}
      <div className="px-4 py-2 border-b" style={{ borderColor: 'var(--border-default)' }}>
        <div className="flex gap-1">
          {questions.map((_, i) => (
            <div key={i} className="h-1 flex-1 rounded-full transition-colors" style={{
              background: i === currentIndex ? 'var(--accent)' : i < currentIndex ? 'var(--status-success)' : 'var(--bg-overlay)',
            }} />
          ))}
        </div>
        <div className="flex items-center justify-between mt-2">
          <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            {currentIndex + 1} / {questions.length}
          </span>
          <span className="text-xs" style={{ color: 'var(--text-tertiary)' }}>
            已答 {answeredCount}
          </span>
        </div>
      </div>

      {/* Single question */}
      <div className="flex-1 flex flex-col justify-center px-6 max-w-xl mx-auto w-full">
        <p className="text-base font-medium mb-6" style={{ color: 'var(--text-primary)' }}>
          {currentQuestion.question}
        </p>
        <div className="space-y-2">
          {currentQuestion.options.map((opt, i) => (
            <button
              key={i}
              onClick={() => setSelectedAnswers((prev) => ({ ...prev, [currentQuestion.questionId]: i }))}
              disabled={!!result}
              className="w-full text-left px-3 py-2 rounded text-sm transition-colors"
              style={{
                background: selectedAnswers[currentQuestion.questionId] === i
                  ? result
                    ? i === 0
                      ? 'var(--status-success)'
                      : 'var(--status-danger)'
                    : 'var(--accent)'
                  : 'var(--bg-overlay)',
                color: selectedAnswers[currentQuestion.questionId] === i
                  ? 'var(--text-primary)'
                  : 'var(--text-secondary)',
              }}
            >
              {opt}
            </button>
          ))}
        </div>

        {/* Submit button */}
        {!result && selectedAnswers[currentQuestion.questionId] !== undefined && (
          <button
            onClick={() => onSubmit(currentQuestion.questionId, currentQuestion.conceptKey, selectedAnswers[currentQuestion.questionId])}
            disabled={loading}
            className="mt-4 w-full py-2 rounded text-sm disabled:opacity-50"
            style={{ background: 'var(--accent)', color: 'var(--text-primary)' }}
          >
            {loading ? '提交中...' : '提交答案'}
          </button>
        )}

        {/* Result display */}
        {result && (
          <div className="mt-4 rounded-lg p-3 border" style={{
            background: result.correct ? 'var(--status-success)' : 'var(--status-danger)',
            borderColor: 'var(--border-default)',
            opacity: 0.9,
          }}>
            <div className="text-sm font-semibold mb-2">
              {result.correct ? '正确！' : '错误'}
            </div>
            <p className="text-xs mb-2" style={{ color: 'var(--text-secondary)' }}>{result.explanation}</p>
            <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-tertiary)' }}>
              <span>掌握度: {(result.masteryBefore * 100).toFixed(0)}%</span>
              <span>→</span>
              <span style={{ color: result.masteryAfter > result.masteryBefore ? 'var(--status-success)' : 'var(--status-danger)' }}>
                {(result.masteryAfter * 100).toFixed(0)}%
              </span>
            </div>
          </div>
        )}

        {/* Next / Completion */}
        {result && !isLastQuestion && (
          <button
            onClick={handleNext}
            className="mt-4 w-full py-2 rounded text-sm"
            style={{ background: 'var(--accent)', color: 'var(--text-primary)' }}
          >
            下一题
          </button>
        )}
        {result && isLastQuestion && (
          <div className="mt-4 text-center">
            <div className="text-sm font-semibold" style={{ color: 'var(--status-success)' }}>
              所有问题已完成！
            </div>
            <div className="text-xs mt-1" style={{ color: 'var(--text-tertiary)' }}>
              已答 {answeredCount} / {questions.length} 题
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
