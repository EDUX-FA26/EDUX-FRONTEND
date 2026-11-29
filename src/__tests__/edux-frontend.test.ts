import { describe, it, expect } from 'vitest';
import {
  COMPUTATIONAL_THINKING_KEYS,
  normalizeAuditData,
  normalizeDeclarationItem,
} from '../helper/aiAuditHelper.js';

// ─── Helpers matching EDUX FlashcardStudyPage & FlashcardTestPage ────────────

function calculateQuizProgressPercent(answeredCount: number, totalQuestions: number): number {
  if (totalQuestions <= 0) return 0;
  const clampedAnswered = Math.max(0, Math.min(answeredCount, totalQuestions));
  return Math.round((clampedAnswered / totalQuestions) * 100);
}

function calculateStudyProgressPercent(currentIdx: number, totalCards: number, completed = false): number {
  if (completed) return 100;
  if (totalCards <= 0) return 0;
  const clampedIdx = Math.max(0, Math.min(currentIdx, totalCards));
  return Math.round((clampedIdx / totalCards) * 100);
}

function normalizeQuizText(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).trim().toLowerCase().replace(/\s+/g, ' ');
}

function isMultipleChoiceAnswerMatch(
  studentAnswer: string,
  correctAnswer: string,
  options: Array<string | { key?: string; text?: string }> = []
): boolean {
  const normStudent = normalizeQuizText(studentAnswer);
  const normCorrect = normalizeQuizText(correctAnswer);
  if (!normStudent || !normCorrect) return false;
  if (normStudent === normCorrect) return true;

  const stripPrefix = (s: string) => s.replace(/^[a-d][.:)\s-]+/i, '').trim();
  const cleanStudent = stripPrefix(normStudent);
  const cleanCorrect = stripPrefix(normCorrect);
  if (cleanStudent && cleanStudent === cleanCorrect) return true;

  const parsedOptions = options.map((opt, idx) => {
    const defaultKey = String.fromCharCode(97 + idx); // 'a'..'d'
    if (typeof opt === 'string') {
      const m = opt.trim().match(/^([a-d])[.:)\s-]+(.*)$/i);
      const key = m ? m[1].toLowerCase() : defaultKey;
      const text = normalizeQuizText(m ? m[2] : opt);
      return { key, text, cleanText: stripPrefix(text) };
    }
    const key = normalizeQuizText(opt.key || defaultKey);
    const text = normalizeQuizText(opt.text || '');
    return { key, text, cleanText: stripPrefix(text) };
  });

  const studentOpt = parsedOptions.find(
    (o) => o.key === normStudent || o.text === normStudent || (cleanStudent && o.cleanText === cleanStudent)
  );
  const correctOpt = parsedOptions.find(
    (o) => o.key === normCorrect || o.text === normCorrect || (cleanCorrect && o.cleanText === cleanCorrect)
  );

  return Boolean(studentOpt && correctOpt && studentOpt.key === correctOpt.key);
}

/**
 * Sliding Window Ellipsis Pagination matching FlashcardTestPage.jsx
 */
function getVisibleQuestionIndices(total: number, current: number): Array<number | string> {
  if (total <= 8) {
    return Array.from({ length: total }, (_, i) => i);
  }
  if (current <= 3) {
    return [0, 1, 2, 3, 'ellipsis-end', total - 3, total - 2, total - 1];
  }
  if (current >= total - 4) {
    return [0, 1, 2, 'ellipsis-start', total - 4, total - 3, total - 2, total - 1];
  }
  return [0, 1, 'ellipsis-start', current - 1, current, current + 1, 'ellipsis-end', total - 2, total - 1];
}

/**
 * AI Audit Rubric Score Normalization & Validation (IT/SE 5-Criteria, Scale [0..10])
 */
function normalizeRubricScore(rawScore: unknown, maxScore = 10): number {
  const numeric = typeof rawScore === 'number' ? rawScore : Number(rawScore);
  if (!Number.isFinite(numeric)) return 0;
  const clamped = Math.max(0, Math.min(maxScore, numeric));
  return Math.round(clamped * 100) / 100;
}

function validateAndComputeAuditRubric(scores: Record<string, unknown>): {
  valid: boolean;
  normalizedCriteria: Record<string, number>;
  totalScore: number;
  averageScore: number;
} {
  const normalizedCriteria: Record<string, number> = {};
  let sum = 0;

  for (const key of COMPUTATIONAL_THINKING_KEYS) {
    const score = normalizeRubricScore(scores[key], 10);
    normalizedCriteria[key] = score;
    sum += score;
  }

  const averageScore = Math.round((sum / COMPUTATIONAL_THINKING_KEYS.length) * 100) / 100;
  const totalScore = normalizeRubricScore(averageScore, 10);
  const valid =
    COMPUTATIONAL_THINKING_KEYS.every(
      (k) => normalizedCriteria[k] >= 0 && normalizedCriteria[k] <= 10
    ) &&
    totalScore >= 0 &&
    totalScore <= 10;

  return {
    valid,
    normalizedCriteria,
    totalScore,
    averageScore,
  };
}

// ─── Test Suites ──────────────────────────────────────────────────────────────

describe('1. EDUX Flashcard Study & Quiz Progress Logic', () => {
  it('calculates completion percentage accurately for 0/26, 13/26, 26/26, and empty deck', () => {
    expect(calculateQuizProgressPercent(0, 26)).toBe(0);
    expect(calculateQuizProgressPercent(13, 26)).toBe(50);
    expect(calculateQuizProgressPercent(26, 26)).toBe(100);
    expect(calculateQuizProgressPercent(0, 0)).toBe(0);
    expect(calculateQuizProgressPercent(1, 3)).toBe(33);
  });

  it('calculates Flashcard study progress and jumps to 100% when completed', () => {
    expect(calculateStudyProgressPercent(0, 26, false)).toBe(0);
    expect(calculateStudyProgressPercent(13, 26, false)).toBe(50);
    expect(calculateStudyProgressPercent(25, 26, true)).toBe(100);
  });

  it('matches multiple-choice answers case-insensitively and ignores extra whitespace', () => {
    const options = ['A. Binary Search', 'B. Quick Sort', 'C. Merge Sort', 'D. Heap Sort'];

    expect(isMultipleChoiceAnswerMatch('  a  ', 'A', options)).toBe(true);
    expect(isMultipleChoiceAnswerMatch('  binary   search ', 'Binary Search', options)).toBe(true);
    expect(isMultipleChoiceAnswerMatch('A. Binary Search', 'Binary Search', options)).toBe(true);
    expect(isMultipleChoiceAnswerMatch('b', 'Quick Sort', options)).toBe(true);
    expect(isMultipleChoiceAnswerMatch('Merge Sort', 'A', options)).toBe(false);
    expect(isMultipleChoiceAnswerMatch('   ', 'A', options)).toBe(false);
  });
});

describe('2. EDUX Sliding Window Ellipsis Pagination Logic (1..26)', () => {
  it('renders all indices without ellipsis when total questions <= 8', () => {
    expect(getVisibleQuestionIndices(5, 0)).toEqual([0, 1, 2, 3, 4]);
    expect(getVisibleQuestionIndices(8, 4)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it('renders trailing ellipsis near the beginning of a 26-question quiz', () => {
    const atStart = getVisibleQuestionIndices(26, 0);
    expect(atStart).toEqual([0, 1, 2, 3, 'ellipsis-end', 23, 24, 25]);
    expect(atStart.length).toBeLessThanOrEqual(9);

    const atThird = getVisibleQuestionIndices(26, 3);
    expect(atThird).toEqual([0, 1, 2, 3, 'ellipsis-end', 23, 24, 25]);
  });

  it('renders both start and end ellipses when current index is in the middle', () => {
    const atMiddle = getVisibleQuestionIndices(26, 12);
    expect(atMiddle).toEqual([0, 1, 'ellipsis-start', 11, 12, 13, 'ellipsis-end', 24, 25]);
    expect(atMiddle).toContain('ellipsis-start');
    expect(atMiddle).toContain('ellipsis-end');
    expect(atMiddle.length).toBe(9);
  });

  it('renders leading ellipsis near the end of a 26-question quiz', () => {
    const atEnd = getVisibleQuestionIndices(26, 25);
    expect(atEnd).toEqual([0, 1, 2, 'ellipsis-start', 22, 23, 24, 25]);
    expect(atEnd).not.toContain('ellipsis-end');

    const numericOnly = atEnd.filter((item): item is number => typeof item === 'number');
    for (let i = 1; i < numericOnly.length; i++) {
      expect(numericOnly[i]).toBeGreaterThan(numericOnly[i - 1]);
    }
  });
});

describe('3. EDUX AI Audit Rubric Score Validation (5 Criteria IT/SE)', () => {
  it('contains all 5 Computational Thinking rubric criteria from aiAuditHelper', () => {
    expect(COMPUTATIONAL_THINKING_KEYS).toEqual([
      'decomposition',
      'pattern_recognition',
      'abstraction',
      'algorithmic_thinking',
      'reflection',
    ]);
  });

  it('clamps and normalizes all 5 rubric scores strictly within [0..10]', () => {
    const result = validateAndComputeAuditRubric({
      decomposition: 8.5,
      pattern_recognition: 12.5, // exceeds 10 -> clamped to 10
      abstraction: -3,           // below 0 -> clamped to 0
      algorithmic_thinking: '9.25',
      reflection: Number.NaN,    // invalid -> 0
    });

    expect(result.valid).toBe(true);
    expect(result.normalizedCriteria).toEqual({
      decomposition: 8.5,
      pattern_recognition: 10,
      abstraction: 0,
      algorithmic_thinking: 9.25,
      reflection: 0,
    });
    expect(result.totalScore).toBe(5.55);
    expect(result.totalScore).toBeGreaterThanOrEqual(0);
    expect(result.totalScore).toBeLessThanOrEqual(10);
  });

  it('normalizes legacy and multi-scope AI Audit declaration payloads via normalizeAuditData', () => {
    const normalized = normalizeAuditData({
      declarations: {
        decomposition: {
          aiTool: 'ChatGPT-4o',
          decision: 'Accepted with Modification',
          prompt: 'Break down order checkout service',
          responseSummary: 'Suggested service + repository split',
          studentReflection: 'Added inventory lock validation manually',
        },
      },
    });

    expect(normalized.version).toBe('2.0');
    expect(normalized.scopes).toHaveLength(1);
    expect(normalized.scopes[0].declarations.decomposition.isCompleted).toBe(true);
    expect(normalized.scopes[0].declarations.reflection.isCompleted).toBe(false);
    expect(normalizeDeclarationItem(null).decision).toBe('Not Declared');
  });
});
