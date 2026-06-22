'use client';

import { useState, useCallback } from 'react';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

interface QuizQuestion {
  questionId: string;
  conceptKey: string;
  questionType: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  difficulty: string;
}

interface QuizResult {
  questionId: string;
  conceptKey: string;
  correct: boolean;
  score: number;
  explanation: string;
  masteryBefore: number;
  masteryAfter: number;
}

export function useQuiz() {
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentResult, setCurrentResult] = useState<QuizResult | null>(null);
  const [loading, setLoading] = useState(false);

  const generateQuiz = useCallback(async (conceptKey: string) => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/quiz/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conceptKey }),
      });
      const data = await res.json();
      setQuestions(data.questions ?? []);
      setCurrentResult(null);
    } catch (err) {
      console.error('Failed to generate quiz:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const submitAnswer = useCallback(async (questionId: string, conceptKey: string, selectedIndex: number, userId: string) => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/quiz/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionId, conceptKey, selectedIndex, userId }),
      });
      const data = await res.json();
      setCurrentResult(data);
      return data;
    } catch (err) {
      console.error('Failed to submit answer:', err);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  return { questions, currentResult, loading, generateQuiz, submitAnswer };
}
