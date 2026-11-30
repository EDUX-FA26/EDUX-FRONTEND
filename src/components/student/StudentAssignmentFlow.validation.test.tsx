import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  AiRubricForm,
  AiToolSelector,
  AiDecisionSelector,
  DECISION_OPTIONS,
  NOT_DECLARED_DECISION,
  INITIAL_DECLARATIONS,
  isDecisionDeclared,
  isRubricTouched,
  getRubricValidationErrors,
  isRubricDeclaredComplete,
  type AiScope,
} from './StudentAssignmentFlow';

describe('StudentAssignmentFlow Rubric Declaration & Validation', () => {
  it('places Not Declared (NOT_DECLARED) first in DECISION_OPTIONS', () => {
    expect(DECISION_OPTIONS[0]).toEqual({
      value: NOT_DECLARED_DECISION,
      label: 'Not Declared',
    });
    expect(DECISION_OPTIONS.map((o) => o.label)).toEqual([
      'Not Declared',
      'Accepted Directly',
      'Partially Modified',
      'Heavily Modified',
      'Rejected / Reference Only',
    ]);
  });

  it('treats untouched rubrics (empty / NOT_DECLARED) as valid with zero errors', () => {
    const untouched = { ...INITIAL_DECLARATIONS.decomposition };
    expect(isDecisionDeclared(untouched.decision)).toBe(false);
    expect(isRubricTouched(untouched)).toBe(false);
    expect(getRubricValidationErrors(untouched)).toEqual({});
    expect(isRubricDeclaredComplete(untouched)).toBe(false);

    expect(isRubricTouched({ ...untouched, aiTool: 'NO_AI', decision: 'Not Declared' })).toBe(false);
    expect(getRubricValidationErrors({ ...untouched, prompt: '   ' })).toEqual({});
  });

  it('detects touched incomplete rubrics and validates all 5 required fields', () => {
    const partialWithClaude = {
      ...INITIAL_DECLARATIONS.pattern,
      aiTool: 'Claude',
      decision: NOT_DECLARED_DECISION,
      prompt: '',
      responseSummary: '',
      reflection: '',
    };
    expect(isRubricTouched(partialWithClaude)).toBe(true);
    const errors = getRubricValidationErrors(partialWithClaude);
    expect(errors.aiTool).toBeUndefined();
    expect(errors.decision).toBeTruthy();
    expect(errors.prompt).toBeTruthy();
    expect(errors.responseSummary).toBeTruthy();
    expect(errors.reflection).toBeTruthy();

    const otherEmpty = {
      ...INITIAL_DECLARATIONS.abstraction,
      aiTool: 'Other',
      decision: 'Partially Modified',
      prompt: 'Prompt text',
      responseSummary: 'Summary text',
      reflection: 'Reflection text',
    };
    expect(getRubricValidationErrors(otherEmpty).aiTool).toBeTruthy();

    const complete = {
      ...INITIAL_DECLARATIONS.decomposition,
      aiTool: 'ChatGPT',
      decision: 'Accepted Directly',
      prompt: 'Prompt text',
      responseSummary: 'Summary text',
      reflection: 'Reflection text',
    };
    expect(isRubricTouched(complete)).toBe(true);
    expect(getRubricValidationErrors(complete)).toEqual({});
    expect(isRubricDeclaredComplete(complete)).toBe(true);
  });

  it('renders guidance note, Not Declared default, orange theme (no purple), and red marks only on touched incomplete rubrics', () => {
    const scopes: AiScope[] = [
      {
        scopeId: 'scope-1',
        title: 'Khai báo chung',
        description: '',
        declarations: {
          ...INITIAL_DECLARATIONS,
          decomposition: {
            ...INITIAL_DECLARATIONS.decomposition,
            aiTool: 'Claude',
            decision: NOT_DECLARED_DECISION,
            prompt: '',
            responseSummary: '',
            reflection: '',
          },
        },
      },
    ];

    const markup = renderToStaticMarkup(
      <AiRubricForm
        scopes={scopes}
        isEditMode={false}
        onScopesChange={() => {}}
        onPreviousStep={() => {}}
        onCancel={() => {}}
        onSubmit={() => {}}
        isSubmittingPayload={false}
        showValidationErrors={true}
      />
    );

    expect(markup).toContain('Lưu ý khai báo:');
    expect(markup).toContain('Not Declared');
    expect(markup).toContain('THIẾU THÔNG TIN');
    expect(markup).toContain('border-rose-500');
    expect(markup).toContain('border-rose-400');
    expect(markup).toContain('Vui lòng chọn mức độ chấp nhận kết quả AI');
    expect(markup).toContain('Vui lòng nhập nội dung này');

    const toolMarkup = renderToStaticMarkup(
      <AiToolSelector value="" onChange={() => {}} />
    );
    const decisionMarkup = renderToStaticMarkup(
      <AiDecisionSelector value={NOT_DECLARED_DECISION} onChange={() => {}} />
    );
    expect(toolMarkup).toContain('border-orange-500');
    expect(decisionMarkup).toContain('border-orange-500');
    expect(decisionMarkup).toContain('Not Declared');
    expect(toolMarkup).not.toContain('purple-');
    expect(decisionMarkup).not.toContain('purple-');
  });
});
