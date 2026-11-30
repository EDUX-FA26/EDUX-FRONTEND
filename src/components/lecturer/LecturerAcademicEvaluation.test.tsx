import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import LecturerAcademicEvaluation, {
  EMPTY_RUBRIC_SCORES,
  DEFAULT_STUDENT,
  DEFAULT_COURSE_INFO,
} from './LecturerAcademicEvaluation';

describe('LecturerAcademicEvaluation ungraded vs AI-graded states', () => {
  it('renders -- / 10, disables publish, hides AI Verdict and Recommended Topics when submission has not been AI graded or manually graded', () => {
    const markup = renderToStaticMarkup(
      <MemoryRouter>
        <LecturerAcademicEvaluation
          submissionId="sub-ungraded-1"
          student={{ ...DEFAULT_STUDENT, name: 'Nguyen Van A', code: 'SE180001' }}
          courseInfo={{
            ...DEFAULT_COURSE_INFO,
            courseCode: 'SWD392',
            courseTitle: 'Software Architecture',
            className: 'SE1801',
            assignmentTitle: 'Assignment 1',
            has_course_topics: true,
            course_topics: [{ id: 't1', name: 'Microservices' }],
          }}
          topics={[{ id: 't1', name: 'Microservices' }]}
          hasCourseTopics={true}
          initialRubrics={EMPTY_RUBRIC_SCORES}
          hasInitialGrade={false}
          savedEvaluation={null}
        />
      </MemoryRouter>
    );

    expect(markup).toContain('--');
    expect(markup).toContain('Công bố điểm (-- / 10)');
    expect(markup).toContain('CÔNG BỐ ĐIỂM CHÍNH THỨC (-- / 10)');
    expect(markup).toContain('AI Grade');
    expect(markup).toContain('để hệ thống phân tích bài nộp và gợi ý điểm theo Rubric');
    expect(markup).not.toContain('4.50');
    expect(markup).not.toContain('7.40');
    expect(markup).not.toContain('AI Verdict');
    expect(markup).not.toContain('Chủ đề trọng tâm cần ôn tập');
  });

  it('renders final score, AI Verdict, and Recommended Topics when savedEvaluation exists', () => {
    const savedEval = {
      overall_verdict: 'Mã nguồn đáp ứng tốt yêu cầu kiến trúc.',
      rubric_scores: {
        decomposition: 1.8,
        pattern_recognition: 2.6,
        abstraction: 2.2,
        algorithmic_thinking: 1.3,
        reflection: 0.9,
      },
      recommended_topics: [
        { topic_id: 't1', name: 'Microservices', priority: 'high', reason: 'Cần bổ sung circuit breaker.' },
      ],
    };

    const markup = renderToStaticMarkup(
      <MemoryRouter>
        <LecturerAcademicEvaluation
          submissionId="sub-graded-1"
          student={{ ...DEFAULT_STUDENT, name: 'Nguyen Van B', code: 'SE180002' }}
          courseInfo={{
            ...DEFAULT_COURSE_INFO,
            courseCode: 'SWD392',
            courseTitle: 'Software Architecture',
            className: 'SE1801',
            assignmentTitle: 'Assignment 1',
            has_course_topics: true,
            course_topics: [{ id: 't1', name: 'Microservices' }],
          }}
          aiDeclarations={[
            {
              phaseKey: 'decomposition',
              phaseName: 'DECOMPOSITION',
              badgeBg: 'bg-blue-50',
              badgeText: 'text-blue-700',
              aiTool: 'ChatGPT',
              decision: 'Partially Modified',
              decisionBg: 'bg-blue-50',
              decisionText: 'text-blue-700',
              prompt: 'Break down service',
              aiResponseSummary: 'Suggested 4 modules',
              studentReflection: 'Merged two modules',
            },
          ]}
          noAiUsed={false}
          topics={[{ id: 't1', name: 'Microservices' }]}
          hasCourseTopics={true}
          initialRubrics={savedEval.rubric_scores}
          hasInitialGrade={false}
          savedEvaluation={savedEval}
        />
      </MemoryRouter>
    );

    expect(markup).toContain('8.80');
    expect(markup).toContain('Công bố điểm (8.80 / 10)');
    expect(markup).toContain('AI Verdict');
    expect(markup).toContain('Mã nguồn đáp ứng tốt yêu cầu kiến trúc.');
    expect(markup).toContain('Chủ đề trọng tâm cần ôn tập');
  });
});
