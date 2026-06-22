export type QuestionType = 'one_step_prediction' | 'parameter_attribution' | 'error_diagnosis';

export interface QuizQuestion {
  questionId: string;
  conceptKey: string;
  questionType: QuestionType;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

export interface QuizSubmission {
  questionId: string;
  selectedIndex: number;
  userId: string;
}

export interface QuizResult {
  questionId: string;
  conceptKey: string;
  correct: boolean;
  score: number;
  explanation: string;
  masteryBefore: number;
  masteryAfter: number;
}
