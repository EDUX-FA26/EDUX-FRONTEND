import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Brain,
  Puzzle,
  Scan,
  Layers,
  GitBranch,
  Lightbulb,
  UploadCloud,
  FileText,
  CheckCircle2,
  AlertCircle,
  Bookmark,
  Clock,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Trash2,
  Edit3,
  Plus,
  Check,
  FileCode,
  FileArchive,
  AlertTriangle,
  ShieldCheck,
  Sparkles,
  RefreshCw,
  X,
  Briefcase,
  History,
  FileCheck2,
  Undo2,
  Cloud,
  CheckCheck,
  Info,
  RotateCcw
} from 'lucide-react';
import AssignmentService from '../../services/assignment.service';
import SubmissionService from '../../services/submission.service';
import MaterialPreviewModal from '../modals/MaterialPreviewModal';
import './StudentAssignmentFlow.css';

/* ==========================================================================
   1. TYPESCRIPT INTERFACES & DOMAIN MODELS
   ========================================================================== */

export type ViewMode = 'VIEW_STATUS' | 'FORM';
export type FormStep = 1 | 2;

export type DefaultRubricKey =
  | 'decomposition'
  | 'pattern'
  | 'abstraction'
  | 'algorithmic'
  | 'reflection';

export type RubricKey = string;

export type AiTool =
  | 'ChatGPT'
  | 'Claude'
  | 'Gemini'
  | 'GitHub Copilot'
  | 'Other'
  | ''
  | string;

export type AiDecision =
  | 'NOT_DECLARED'
  | 'Not Declared'
  | 'Accepted Directly'
  | 'Partially Modified'
  | 'Heavily Modified'
  | 'Rejected / Reference Only'
  | 'Fully Accepted'
  | 'Heavily Adapted'
  | 'Rejected'
  | ''
  | string;

export type SubmissionStatus = 'No submission' | 'Draft' | 'Submitted' | 'Graded' | 'Resubmit Requested' | string;

export type RubricFormField =
  | 'aiTool'
  | 'decision'
  | 'prompt'
  | 'responseSummary'
  | 'reflection';

// ─── Multi-Scope types ───────────────────────────────────────────────────────
export interface AiScope {
  id?: string;
  scopeId: string;
  scope_title?: string;
  title: string;         // e.g. "Backend API"
  scope_description?: string;
  description: string;   // short note for this scope
  declarations: Record<RubricKey, AiDeclarationRubric>;
}

export interface Assignment {
  id: string;
  title: string;
  courseCode: string;
  courseTitle: string;
  classId?: string;
  class_id?: string;
  dueDate: string;
  deadlineRaw?: string | null;
  allowLateSubmission?: boolean;
  content: string;
  instructions?: string;
  maxScore?: number | null;
  weight?: number | null;
  aiDeclarationRequired?: boolean;
  minAiInteractions?: number;
  maxAiInteractions?: number;
  rubric_configs?: any[];
  rubricConfigs?: any[];
  instructor: {
    name: string;
    avatarUrl?: string;
    role?: string;
  };
  additionalFiles?: Array<{
    id: string;
    name: string;
    size: string;
    url?: string;
    materialId?: string;
    assignmentId?: string;
  }>;
  score?: number | null;
}

export interface AiDeclarationRubric {
  rubricKey: RubricKey;
  title: string;
  description: string;
  aiTool: AiTool;
  decision: AiDecision;
  prompt: string;
  responseSummary: string;
  reflection: string;
  isCompleted: boolean;
  isModified?: boolean; // Track if edited in current session
}

export interface SubmissionFile {
  id?: string;
  name: string;
  size: number; // in bytes
  type?: string;
  lastModified?: number;
  url?: string;
  storage_key?: string;
  file_name?: string;
  file_size?: number;
  file_type?: string;
}

export interface SubmissionData {
  id?: string;
  status: SubmissionStatus;
  submittedAt: string | null;
  lastEditedAt?: string | null;
  version?: number;
  file: SubmissionFile | null;
  feedback?: string;
  transparencyScore?: number; // 0 - 100%
  declarations: Record<RubricKey, AiDeclarationRubric>;
  /** Multi-scope: array of named scopes, each with its own 5-rubric declarations */
  scopes?: AiScope[];
  score?: number | null;
  previousScore?: number | null;
  grade?: any;
  rubrics?: any;
  no_ai_used?: boolean;
  noAiUsed?: boolean;
  no_ai_note?: string | null;
  noAiNote?: string | null;
  resubmitReason?: string | null;
  resubmitRequestedAt?: string | null;
}

export interface SanityCheckResult {
  relevance_status: 'MATCH' | 'MISMATCH_OR_SUSPICIOUS';
  relevance_reason: string;
  diagnostic_warnings: string[];
  micro_suggestions: string[];
  tone_message?: string;
}

/* ==========================================================================
   2. CONSTANTS & METADATA
   ========================================================================== */

export const RUBRIC_METADATA: Record<
  DefaultRubricKey,
  {
    title: string;
    description: string;
    defaultWeight: number;
    criterionKey: string;
    icon: React.ComponentType<{ className?: string; size?: number }>;
    placeholderPrompt: string;
    placeholderResponse: string;
    placeholderReflection: string;
  }
> = {
  decomposition: {
    title: 'Decomposition',
    description: 'Breaking down complex problems into smaller, manageable parts.',
    defaultWeight: 20,
    criterionKey: 'DECOMPOSITION',
    icon: Puzzle,
    placeholderPrompt: 'e.g., Help me break down the e-commerce checkout flow into microservices...',
    placeholderResponse: 'e.g., The AI suggested 4 decoupled modules: Order, Cart, Payment, and Shipping...',
    placeholderReflection: 'e.g., I adopted the 4 modules but merged Cart into Order to avoid network latency...',
  },
  pattern: {
    title: 'Pattern Recognition',
    description: 'Identifying trends, similarities, or recurring rules in the problem or data.',
    defaultWeight: 20,
    criterionKey: 'PATTERN_RECOGNITION',
    icon: Scan,
    placeholderPrompt: 'e.g., What architectural design patterns best fit asynchronous order processing?',
    placeholderResponse: 'e.g., Recommended Saga pattern with RabbitMQ or Outbox Pattern with PostgreSQL...',
    placeholderReflection: 'e.g., Selected Saga Pattern because our team is experienced with choreography...',
  },
  abstraction: {
    title: 'Abstraction',
    description: 'Focusing on important information only, ignoring irrelevant details.',
    defaultWeight: 25,
    criterionKey: 'ABSTRACTION',
    icon: Layers,
    placeholderPrompt: 'e.g., Create a high-level entity relationship diagram omitting audit fields...',
    placeholderResponse: 'e.g., AI provided a clean C4 Container diagram highlighting public APIs...',
    placeholderReflection: 'e.g., Validated boundary context, stripped out vendor-specific cloud IDs...',
  },
  algorithmic: {
    title: 'Algorithmic Thinking',
    description: 'Developing step-by-step solutions or rules to solve the problem.',
    defaultWeight: 25,
    criterionKey: 'ALGORITHMIC_THINKING',
    icon: GitBranch,
    placeholderPrompt: 'e.g., Outline the step-by-step reconciliation algorithm for failed transactions...',
    placeholderResponse: 'e.g., 5-step exponential backoff retry followed by dead-letter queue routing...',
    placeholderReflection: 'e.g., Tuned maximum retries from 5 to 3 to comply with gateway SLA...',
  },
  reflection: {
    title: 'Reflection',
    description: 'Critically assessing AI suggestions and evaluating learning outcomes.',
    defaultWeight: 10,
    criterionKey: 'REFLECTION',
    icon: Lightbulb,
    placeholderPrompt: 'e.g., What are the security pitfalls of relying solely on JWT in our design?',
    placeholderResponse: 'e.g., Highlighted token revocation challenges and secret key leakage risks...',
    placeholderReflection: 'e.g., Realized that GenAI can suggest insecure defaults; introduced redis blacklist...',
  },
};

export const AI_TOOLS: AiTool[] = [
  'ChatGPT',
  'Claude',
  'Gemini',
  'GitHub Copilot',
  'Other',
];

export const NOT_DECLARED_DECISION = 'NOT_DECLARED';

export const AI_DECISIONS: string[] = [
  'Accepted Directly',
  'Partially Modified',
  'Heavily Modified',
  'Rejected / Reference Only',
];

export const DECISION_OPTIONS: Array<{ value: string; label: string }> = [
  { value: NOT_DECLARED_DECISION, label: 'Not Declared' },
  ...AI_DECISIONS.map((dec) => ({ value: dec, label: dec })),
];

const CRITERION_KEY_TO_RUBRIC_KEY: Record<string, DefaultRubricKey> = {
  PROBLEM_ABSTRACTION: 'decomposition',
  DECOMPOSITION: 'decomposition',
  decomposition: 'decomposition',

  IMPLEMENTATION_QUALITY: 'pattern',
  PATTERN_RECOGNITION: 'pattern',
  pattern: 'pattern',
  pattern_recognition: 'pattern',

  CRITICAL_EVALUATION: 'abstraction',
  ABSTRACTION: 'abstraction',
  abstraction: 'abstraction',

  AI_INTERACTION: 'algorithmic',
  ALGORITHMIC_THINKING: 'algorithmic',
  algorithmic: 'algorithmic',
  algorithmic_thinking: 'algorithmic',

  METACOGNITIVE_REFLECTION: 'reflection',
  REFLECTION: 'reflection',
  reflection: 'reflection',
};

export const getActiveRubricKeys = (rubricConfigs?: any[]): RubricKey[] => {
  if (!rubricConfigs || !Array.isArray(rubricConfigs) || rubricConfigs.length === 0) {
    return ['decomposition', 'pattern', 'abstraction', 'algorithmic', 'reflection'];
  }

  const enabled = rubricConfigs.filter((c: any) => c.is_enabled !== false);
  if (enabled.length === 0) {
    return ['decomposition', 'pattern', 'abstraction', 'algorithmic', 'reflection'];
  }

  const keys: RubricKey[] = [];
  enabled.forEach((c: any) => {
    const rawKey = String(c.criterion_key || c.code || '').trim();
    const mapped = CRITERION_KEY_TO_RUBRIC_KEY[rawKey] || CRITERION_KEY_TO_RUBRIC_KEY[rawKey.toUpperCase()];
    const k = mapped || rawKey;
    if (k && !keys.includes(k)) {
      keys.push(k);
    }
  });

  return keys.length > 0 ? keys : ['decomposition', 'pattern', 'abstraction', 'algorithmic', 'reflection'];
};

export const getRubricMeta = (key: RubricKey, rubricConfigs?: any[]) => {
  const stdKey = (CRITERION_KEY_TO_RUBRIC_KEY[key] || CRITERION_KEY_TO_RUBRIC_KEY[String(key).toUpperCase()]) as DefaultRubricKey | undefined;
  const stdMeta = stdKey ? RUBRIC_METADATA[stdKey] : undefined;

  const matchedConfig = Array.isArray(rubricConfigs)
    ? rubricConfigs.find((c: any) => {
        const rawKey = String(c.criterion_key || c.code || '').trim();
        const mapped = CRITERION_KEY_TO_RUBRIC_KEY[rawKey] || CRITERION_KEY_TO_RUBRIC_KEY[rawKey.toUpperCase()];
        return rawKey === key || mapped === key;
      })
    : undefined;

  const resolvedWeight = matchedConfig
    ? Number(
        matchedConfig.weight_percent ??
          matchedConfig.weight ??
          matchedConfig.percentage ??
          (matchedConfig.max_score ? Math.round(Number(matchedConfig.max_score) * 10) : 0)
      )
    : (stdMeta?.defaultWeight ?? 0);

  return {
    criterionKey: matchedConfig?.criterion_key || matchedConfig?.code || stdMeta?.criterionKey || String(key).toUpperCase(),
    title: matchedConfig?.criterion_name || matchedConfig?.name || stdMeta?.title || String(key),
    description: stdMeta?.description || 'Tiêu chí đánh giá theo cấu hình rubric của giảng viên.',
    weightPercent: Number.isFinite(resolvedWeight) ? resolvedWeight : 0,
    icon: stdMeta?.icon || Layers,
    placeholderPrompt: stdMeta?.placeholderPrompt || 'Mô tả prompt hoặc cách bạn sử dụng AI cho tiêu chí này...',
    placeholderResponse: stdMeta?.placeholderResponse || 'Tóm tắt phản hồi/gợi ý của AI...',
    placeholderReflection: stdMeta?.placeholderReflection || 'Tự đánh giá, kiểm chứng và phản tư của bạn đối với tiêu chí này...',
  };
};

export const getDefaultDeclarationItem = (key: RubricKey, rubricConfigs?: any[]): AiDeclarationRubric => {
  const meta = getRubricMeta(key, rubricConfigs);
  return {
    rubricKey: key,
    criterion_key: meta.criterionKey,
    criterion_name: meta.title,
    title: meta.title,
    description: meta.description,
    aiTool: '',
    decision: NOT_DECLARED_DECISION,
    prompt: '',
    responseSummary: '',
    reflection: '',
    isCompleted: false,
  } as AiDeclarationRubric;
};

export const INITIAL_DECLARATIONS: Record<RubricKey, AiDeclarationRubric> = {
  decomposition: {
    rubricKey: 'decomposition',
    title: RUBRIC_METADATA.decomposition.title,
    description: RUBRIC_METADATA.decomposition.description,
    aiTool: '',
    decision: NOT_DECLARED_DECISION,
    prompt: '',
    responseSummary: '',
    reflection: '',
    isCompleted: false,
  },
  pattern: {
    rubricKey: 'pattern',
    title: RUBRIC_METADATA.pattern.title,
    description: RUBRIC_METADATA.pattern.description,
    aiTool: '',
    decision: NOT_DECLARED_DECISION,
    prompt: '',
    responseSummary: '',
    reflection: '',
    isCompleted: false,
  },
  abstraction: {
    rubricKey: 'abstraction',
    title: RUBRIC_METADATA.abstraction.title,
    description: RUBRIC_METADATA.abstraction.description,
    aiTool: '',
    decision: NOT_DECLARED_DECISION,
    prompt: '',
    responseSummary: '',
    reflection: '',
    isCompleted: false,
  },
  algorithmic: {
    rubricKey: 'algorithmic',
    title: RUBRIC_METADATA.algorithmic.title,
    description: RUBRIC_METADATA.algorithmic.description,
    aiTool: '',
    decision: NOT_DECLARED_DECISION,
    prompt: '',
    responseSummary: '',
    reflection: '',
    isCompleted: false,
  },
  reflection: {
    rubricKey: 'reflection',
    title: RUBRIC_METADATA.reflection.title,
    description: RUBRIC_METADATA.reflection.description,
    aiTool: '',
    decision: NOT_DECLARED_DECISION,
    prompt: '',
    responseSummary: '',
    reflection: '',
    isCompleted: false,
  },
};

export const DEFAULT_ASSIGNMENT: Assignment = {
  id: 'asm-swd392-01',
  title: 'Nộp Project',
  courseCode: 'SWD392',
  courseTitle: 'Server-Side development with NodeJS, Express, and PostgreSQL',
  dueDate: '2026-03-25 12:50:00 (GMT+07)',
  content:
    'Design and implement the high-concurrency Backend Architecture with C4 model specifications. Students must submit full architectural documentation and declare all GenAI tools employed across the 5 Computational Thinking rubrics.',
  instructor: {
    name: 'Dr. Alan Smith',
    role: 'Lecturer in Software Engineering',
  },
  additionalFiles: [
    {
      id: 'f1',
      name: 'Project_Specification_v2.pdf',
      size: '1.8 MB',
      url: '#',
    },
    {
      id: 'f2',
      name: 'C4_Model_Template.drawio',
      size: '640 KB',
      url: '#',
    },
  ],
  score: null,
};

// Initial sample submission in Submitted state for demonstration
export const SAMPLE_SUBMITTED_STATE: SubmissionData = {
  status: 'Submitted',
  submittedAt: '2026-03-24 14:20:00',
  lastEditedAt: '2026-03-24 14:20:00',
  version: 1,
  file: {
    name: 'SE18D01_VietKhoa_C4Diagrams.pdf',
    size: 3420000,
    type: 'application/pdf',
    lastModified: 1774336800000,
  },
  feedback: 'No feedback yet. Submitted successfully. Waiting for grading.',
  transparencyScore: 94,
  declarations: {
    decomposition: {
      rubricKey: 'decomposition',
      title: RUBRIC_METADATA.decomposition.title,
      description: RUBRIC_METADATA.decomposition.description,
      aiTool: 'ChatGPT',
      decision: 'Partially Modified',
      prompt: 'Help me break down the e-commerce checkout flow into microservices...',
      responseSummary: 'The AI suggested 4 decoupled modules: Order, Cart, Payment, and Shipping...',
      reflection: 'I adopted the 4 modules but merged Cart into Order to avoid network latency in PostgreSQL.',
      isCompleted: true,
    },
    pattern: {
      rubricKey: 'pattern',
      title: RUBRIC_METADATA.pattern.title,
      description: RUBRIC_METADATA.pattern.description,
      aiTool: 'Claude',
      decision: 'Heavily Adapted',
      prompt: 'What architectural design patterns best fit asynchronous order processing?',
      responseSummary: 'Recommended Saga pattern with RabbitMQ or Outbox Pattern with PostgreSQL...',
      reflection: 'Selected Saga Pattern because our team is experienced with event choreography.',
      isCompleted: true,
    },
    abstraction: {
      rubricKey: 'abstraction',
      title: RUBRIC_METADATA.abstraction.title,
      description: RUBRIC_METADATA.abstraction.description,
      aiTool: 'ChatGPT',
      decision: 'Fully Accepted',
      prompt: 'Create a high-level C4 container diagram omitting low-level audit fields...',
      responseSummary: 'AI provided a clean C4 Container diagram highlighting public APIs and databases.',
      reflection: 'Validated boundary context and confirmed service isolation with course requirements.',
      isCompleted: true,
    },
    algorithmic: {
      rubricKey: 'algorithmic',
      title: RUBRIC_METADATA.algorithmic.title,
      description: RUBRIC_METADATA.algorithmic.description,
      aiTool: 'GitHub Copilot',
      decision: 'Partially Modified',
      prompt: 'Outline the step-by-step reconciliation algorithm for failed transactions...',
      responseSummary: '5-step exponential backoff retry followed by dead-letter queue routing...',
      reflection: 'Tuned maximum retries from 5 to 3 to comply with gateway SLA.',
      isCompleted: true,
    },
    reflection: {
      rubricKey: 'reflection',
      title: RUBRIC_METADATA.reflection.title,
      description: RUBRIC_METADATA.reflection.description,
      aiTool: 'Gemini',
      decision: 'Partially Modified',
      prompt: 'What are the security pitfalls of relying solely on JWT in our design?',
      responseSummary: 'Highlighted token revocation challenges and secret key leakage risks...',
      reflection: 'Introduced Redis blacklist for revoked tokens rather than accepting stateless JWT defaults.',
      isCompleted: true,
    },
  },
  // Multi-scope demo data
  scopes: [
    {
      scopeId: 'scope-backend',
      title: 'Backend API',
      description: 'NestJS REST API + PostgreSQL + Redis Cache',
      declarations: {
        decomposition: {
          rubricKey: 'decomposition', title: 'Decomposition', description: '',
          aiTool: 'ChatGPT', decision: 'Partially Modified',
          prompt: 'Help me break down the e-commerce checkout flow into microservices...',
          responseSummary: 'The AI suggested 4 decoupled modules: Order, Cart, Payment, and Shipping.',
          reflection: 'I adopted the 4 modules but merged Cart into Order to avoid network latency.',
          isCompleted: true,
        },
        pattern: {
          rubricKey: 'pattern', title: 'Pattern Recognition', description: '',
          aiTool: 'Claude', decision: 'Heavily Adapted',
          prompt: 'What architectural design patterns best fit asynchronous order processing?',
          responseSummary: 'Recommended Saga pattern with RabbitMQ or Outbox Pattern with PostgreSQL.',
          reflection: 'Selected Saga Pattern because our team is experienced with event choreography.',
          isCompleted: true,
        },
        abstraction: {
          rubricKey: 'abstraction', title: 'Abstraction', description: '',
          aiTool: 'ChatGPT', decision: 'Fully Accepted',
          prompt: 'Create a high-level C4 container diagram omitting low-level audit fields...',
          responseSummary: 'AI provided a clean C4 Container diagram highlighting public APIs.',
          reflection: 'Validated boundary context and confirmed service isolation.',
          isCompleted: true,
        },
        algorithmic: {
          rubricKey: 'algorithmic', title: 'Algorithmic Thinking', description: '',
          aiTool: 'GitHub Copilot', decision: 'Partially Modified',
          prompt: 'Outline the step-by-step reconciliation algorithm for failed transactions...',
          responseSummary: '5-step exponential backoff retry followed by dead-letter queue routing.',
          reflection: 'Tuned maximum retries from 5 to 3 to comply with gateway SLA.',
          isCompleted: true,
        },
        reflection: {
          rubricKey: 'reflection', title: 'Reflection', description: '',
          aiTool: 'Gemini', decision: 'Partially Modified',
          prompt: 'What are the security pitfalls of relying solely on JWT?',
          responseSummary: 'Highlighted token revocation challenges and secret key leakage risks.',
          reflection: 'Introduced Redis blacklist for revoked tokens rather than accepting stateless JWT defaults.',
          isCompleted: true,
        },
      },
    },
    {
      scopeId: 'scope-frontend',
      title: 'Frontend React',
      description: 'Next.js 14 + TailwindCSS + Zustand State',
      declarations: {
        decomposition: {
          rubricKey: 'decomposition', title: 'Decomposition', description: '',
          aiTool: 'ChatGPT', decision: 'Partially Modified',
          prompt: 'How should I split the product listing page into reusable React components?',
          responseSummary: 'AI suggested atomic design: Atoms (Button, Badge), Molecules (ProductCard), Organisms (ProductGrid).',
          reflection: 'Adopted atomic structure; merged Molecules and Organisms for simpler team workflow.',
          isCompleted: true,
        },
        pattern: {
          rubricKey: 'pattern', title: 'Pattern Recognition', description: '',
          aiTool: 'Gemini', decision: 'Heavily Adapted',
          prompt: 'What React state management patterns best fit a large e-commerce frontend?',
          responseSummary: 'Recommended Zustand for lightweight global state and React Query for server state.',
          reflection: 'Used Zustand for cart & auth, React Query for product data fetching.',
          isCompleted: true,
        },
        abstraction: {
          rubricKey: 'abstraction', title: 'Abstraction', description: '',
          aiTool: 'Claude', decision: 'Fully Accepted',
          prompt: 'Design a generic useApiQuery hook that abstracts React Query boilerplate.',
          responseSummary: 'AI generated a typed generic hook supporting pagination, caching, and error boundaries.',
          reflection: 'Adopted hook design fully; reduced 40% of data-fetching boilerplate across 12 pages.',
          isCompleted: true,
        },
        algorithmic: {
          rubricKey: 'algorithmic', title: 'Algorithmic Thinking', description: '',
          aiTool: 'ChatGPT', decision: 'Partially Modified',
          prompt: 'Implement an optimistic UI update algorithm for the cart add-to-cart action.',
          responseSummary: 'AI described rollback pattern: optimistic update → API call → revert on error.',
          reflection: 'Implemented rollback with toast notifications; added retry mechanism for network failures.',
          isCompleted: true,
        },
        reflection: {
          rubricKey: 'reflection', title: 'Reflection', description: '',
          aiTool: 'GitHub Copilot', decision: 'Partially Modified',
          prompt: 'What accessibility pitfalls should I address in the checkout form?',
          responseSummary: 'Highlighted missing aria-labels, keyboard nav gaps, and insufficient color contrast.',
          reflection: 'Fixed 6 WCAG issues flagged by AI; manual audit revealed 2 additional focus traps.',
          isCompleted: true,
        },
      },
    },
  ],
};

/* ==========================================================================
   3. HELPER UTILITIES
   ========================================================================== */

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

function getDecisionBadgeStyle(decision?: string | null): {
  bg: string;
  text: string;
  border: string;
} {
  const norm = (decision || '').toLowerCase().trim();
  if (!norm || norm === 'not declared' || norm === 'not_declared') {
    return { bg: 'bg-slate-100', text: 'text-slate-500', border: 'border-slate-200' };
  }
  if (norm.includes('fully') || norm.includes('accepted') || norm === 'accept') {
    return { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' };
  }
  if (norm.includes('heavily') || norm.includes('adapted') || norm === 'adapt') {
    return { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200' };
  }
  if (norm.includes('reject')) {
    return { bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200' };
  }
  // Luôn trả về default an toàn, không bao giờ undefined
  return { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' };
}

/* ==========================================================================
   4. SUB-COMPONENT: ASSIGNMENT OVERVIEW (CỘT TRÁI - 1/3)
   ========================================================================== */

interface AssignmentOverviewProps {
  assignment: Assignment;
  activeAssignmentTitle: string;
  score?: number | null;
}

export const AssignmentOverview: React.FC<AssignmentOverviewProps> = ({
  assignment,
  activeAssignmentTitle,
  score,
}) => {
  const [isTocOpen, setIsTocOpen] = useState(true);
  const [selectedPreviewMaterial, setSelectedPreviewMaterial] = useState<any | null>(null);

  const handleDownloadFile = async (file: any) => {
    if (file.materialId && file.assignmentId) {
      try {
        const res = await AssignmentService.getMaterialDownloadUrl(file.assignmentId, file.materialId);
        const downloadUrl = res?.data?.download_url || res?.download_url;
        if (downloadUrl) {
          window.open(downloadUrl, '_blank');
          return;
        }
      } catch (err) {
        console.error('Download material failed:', err);
      }
    }
    if (file.url && file.url !== '#') {
      window.open(file.url, '_blank');
    } else {
      alert(`Tải file tài liệu: ${file.name}`);
    }
  };

  const handlePreviewFile = (file: any) => {
    setSelectedPreviewMaterial({
      id: file.materialId || file.id,
      assignmentId: file.assignmentId || assignment.id,
      file_name: file.name,
      file_size: file.size,
      file_type: (file as any).file_type,
      url: file.url,
      preview_url: (file as any).preview_url,
      download_url: (file as any).download_url
    });
  };

  return (
    <div className="space-y-5">
      {/* Requirements Card: AI Declaration Requirement */}
      {assignment.aiDeclarationRequired !== false ? (
        <div className="saf-overview-card bg-amber-50/80 border border-amber-200/90 rounded-2xl p-4 shadow-xs space-y-2">
          <div className="flex items-center gap-2 text-amber-800 font-bold text-xs uppercase tracking-wide">
            <Sparkles size={15} className="text-amber-600 shrink-0" />
            <span>Yêu cầu khai báo AI</span>
          </div>
          <p className="text-xs text-amber-900 leading-relaxed font-medium">
            ⚠️ Bài tập này bắt buộc khai báo minh bạch AI Audit Log (các công cụ và prompt AI sử dụng khi làm bài).
          </p>
        </div>
      ) : (
        <div className="saf-overview-card bg-slate-50 border border-slate-200 rounded-2xl p-4 shadow-xs space-y-1.5">
          <div className="flex items-center gap-2 text-slate-700 font-bold text-xs uppercase tracking-wide">
            <ShieldCheck size={15} className="text-emerald-500 shrink-0" />
            <span>Không yêu cầu khai báo AI</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed font-medium">
            ℹ️ Bài tập nộp thông thường (Không bắt buộc khai báo tương tác AI).
          </p>
        </div>
      )}

      {/* Card 1: Table of contents */}
      <div className="saf-overview-card bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <button
          type="button"
          onClick={() => setIsTocOpen(!isTocOpen)}
          className="w-full flex items-center justify-between font-bold text-slate-800 text-sm cursor-pointer mb-3 focus:outline-none"
        >
          <span>Table of contents</span>
          {isTocOpen ? (
            <ChevronUp size={16} className="text-slate-400" />
          ) : (
            <ChevronDown size={16} className="text-slate-400" />
          )}
        </button>

        {isTocOpen && (
          <div className="space-y-3 animate-in fade-in duration-200">
            <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
              ASSIGNMENTS
            </div>

            {/* Active Assignment Item */}
            <div className="flex items-center justify-between bg-indigo-50/80 border border-indigo-100 rounded-xl p-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-rose-50 text-rose-500 flex items-center justify-center text-xs shrink-0">
                  <Briefcase size={14} />
                </span>
                <span className="text-xs font-semibold text-slate-800 truncate">
                  {activeAssignmentTitle}
                </span>
              </div>
              <span className="text-[11px] font-semibold text-indigo-600 bg-white px-2 py-0.5 rounded-md border border-indigo-100 shrink-0">
                Current
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Card 2: Content */}
      <div className="saf-overview-card bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
        <h3 className="font-bold text-slate-800 text-sm">Description</h3>
        <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
          {assignment.content || 'N/A'}
        </p>

        <div className="pt-3 border-t border-slate-100 flex items-center gap-2 text-slate-500 text-xs">
          <div className="w-6 h-6 rounded-full bg-blue-50 text-blue-600 font-bold text-[10px] flex items-center justify-center">
            {assignment.instructor?.name && assignment.instructor.name !== 'N/A'
              ? assignment.instructor.name.substring(0, 2).toUpperCase()
              : 'GV'}
          </div>
          <span>Posted by {assignment.instructor?.name || 'N/A'}</span>
        </div>
      </div>

      {/* Card 3: Additional Files & Due Date */}
      <div className="saf-overview-card bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3.5">
        <div className="text-xs font-bold text-slate-800 uppercase tracking-wider">
          ADDITIONAL FILES & DUE DATE
        </div>

        <div className="space-y-1.5 text-xs text-slate-700">
          <div className="flex items-center gap-1.5 text-slate-600">
            <Clock size={14} className="text-amber-500 shrink-0" />
            <span className="font-bold text-slate-800">DUE DATE:</span>
          </div>
          <p className="text-xs text-slate-700 pl-5 font-mono">
            {assignment.dueDate}
          </p>
        </div>

        <div className="text-xs font-bold flex items-center justify-between pt-1 border-t border-slate-100">
          <span className="text-slate-500 font-medium">Evaluation Score</span>
          <span
            className={`font-semibold px-2 py-0.5 rounded font-mono ${
              score != null
                ? 'bg-emerald-50 text-emerald-700 font-bold'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {score != null ? `${Number(score).toFixed(2)} / ${assignment.maxScore ?? 10}` : 'SCORE: N/A'}
          </span>
        </div>

        <div className="pt-2 space-y-2 border-t border-slate-100">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
              Resources Attached
            </span>
            {assignment.additionalFiles && assignment.additionalFiles.length > 0 ? (
              assignment.additionalFiles.map((file) => (
                <div
                  key={file.id}
                  className="flex items-center justify-between bg-slate-50 hover:bg-blue-50/60 p-2.5 rounded-xl border border-slate-200/80 transition group"
                >
                  <div
                    onClick={() => handlePreviewFile(file)}
                    className="flex items-center gap-2 min-w-0 flex-1 cursor-pointer"
                    title={`Bấm để xem trực tiếp ${file.name}`}
                  >
                    <FileText size={15} className="text-blue-500 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-700 group-hover:text-blue-600 truncate">
                        {file.name}
                      </p>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {file.size}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handlePreviewFile(file)}
                      className="p-1.5 text-slate-400 hover:text-blue-600 rounded-lg hover:bg-white/80 transition cursor-pointer"
                      title="Xem trực tiếp tài liệu"
                    >
                      <Eye size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadFile(file)}
                      className="p-1.5 text-slate-400 hover:text-blue-600 rounded-lg hover:bg-white/80 transition cursor-pointer"
                      title="Tải xuống tài liệu"
                    >
                      <Download size={14} />
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-[11px] text-slate-400 italic">
                Chưa có tài liệu đính kèm (N/A)
              </div>
            )}
          </div>
      </div>

      {/* Modal xem trước trực tiếp tài liệu đính kèm */}
      {selectedPreviewMaterial && (
        <MaterialPreviewModal
          isOpen={Boolean(selectedPreviewMaterial)}
          onClose={() => setSelectedPreviewMaterial(null)}
          material={selectedPreviewMaterial}
        />
      )}
    </div>
  );
};

/* ==========================================================================
   5. SUB-COMPONENT: AI AUDIT LOG CARD (SUMMARY VIEW)
   ========================================================================== */

export function isDecisionDeclared(decision?: string | null): boolean {
  const norm = (decision || '').trim().toLowerCase();
  return norm.length > 0 && norm !== 'not declared' && norm !== 'not_declared';
}

export function normalizeDecisionValue(decision?: string | null): string {
  return isDecisionDeclared(decision) ? (decision || '').trim() : NOT_DECLARED_DECISION;
}

export function isNoAiToolValue(val?: string): boolean {
  const norm = String(val || '').trim().toLowerCase();
  return (
    norm === 'no ai used (self-written)' ||
    norm === 'no_ai' ||
    norm === 'self_written' ||
    norm === 'self_written_no_ai' ||
    norm === 'none'
  );
}

export function normalizeDeclarationsForPayload(decs: Record<RubricKey, AiDeclarationRubric>): Record<RubricKey, AiDeclarationRubric> {
  const out: Record<RubricKey, AiDeclarationRubric> = {} as any;
  Object.entries(decs || {}).forEach(([k, item]) => {
    if (item && isNoAiToolValue(item.aiTool)) {
      out[k] = {
        ...item,
        aiTool: 'None',
        decision: 'SELF_WRITTEN_NO_AI',
        prompt: '',
        responseSummary: '',
        reflection: item.reflection || '',
      };
    } else if (item) {
      out[k] = item;
    }
  });
  return out;
}

export function normalizeScopesForPayload(scopes: AiScope[]): AiScope[] {
  return (scopes || []).map((s) => ({
    ...s,
    declarations: normalizeDeclarationsForPayload(s.declarations),
  }));
}

export function isRubricTouched(item?: any): boolean {
  if (!item || typeof item !== 'object') return false;
  const aiTool = (item.aiTool || item.tool || '').trim();
  const isNoAi = isNoAiToolValue(aiTool);
  const hasAiTool = aiTool.length > 0;
  const hasDecision = isDecisionDeclared(item.decision || item.yourDecision);
  const hasPrompt = (item.prompt || item.prompt_used || item.promptUsed || item.promptContent || '').trim().length > 0;
  const hasResponse = (item.responseSummary || item.response || item.aiResponseSummary || item.ai_response_summary || item.aiResponse || '').trim().length > 0;
  const hasReflection = (item.reflection || item.studentReflection || item.student_reflection || item.selfReflection || '').trim().length > 0;
  return isNoAi || hasAiTool || hasDecision || hasPrompt || hasResponse || hasReflection;
}

export function getRubricValidationErrors(item?: any): Partial<Record<RubricFormField, string>> {
  if (!isRubricTouched(item)) return {};
  const errors: Partial<Record<RubricFormField, string>> = {};
  const aiTool = (item?.aiTool || item?.tool || '').trim();
  const isNoAi = isNoAiToolValue(aiTool);

  if (isNoAi) {
    if (!(item?.reflection || item?.studentReflection || item?.student_reflection || item?.selfReflection || '').trim()) {
      errors.reflection = 'Vui lòng nhập nội dung tự đánh giá & kiểm chứng';
    }
    return errors;
  }

  if (!aiTool || aiTool === 'Other') {
    errors.aiTool = aiTool === 'Other' ? 'Vui lòng nhập tên công cụ AI' : 'Vui lòng chọn công cụ AI';
  }
  if (!isDecisionDeclared(item?.decision || item?.yourDecision)) {
    errors.decision = 'Vui lòng chọn mức độ chấp nhận kết quả AI';
  }
  if (!(item?.prompt || item?.prompt_used || item?.promptUsed || item?.promptContent || '').trim()) {
    errors.prompt = 'Vui lòng nhập nội dung này';
  }
  if (!(item?.responseSummary || item?.response || item?.aiResponseSummary || item?.ai_response_summary || item?.aiResponse || '').trim()) {
    errors.responseSummary = 'Vui lòng nhập nội dung này';
  }
  if (!(item?.reflection || item?.studentReflection || item?.student_reflection || item?.selfReflection || '').trim()) {
    errors.reflection = 'Vui lòng nhập nội dung này';
  }
  return errors;
}

/**
 * Helper kiểm tra tiêu chí Rubric đã khai báo hoàn tất:
 * - Nếu chọn "No AI used (Self-written)": chỉ cần điền Student Self-Reflection & Evaluation.
 * - Nếu dùng AI: cần điền đủ Decision, Prompt, Response Summary và Reflection.
 */
export function isRubricDeclaredComplete(item?: any): boolean {
  if (!item || typeof item !== 'object') return false;
  const prompt = (item.prompt || item.prompt_used || item.promptUsed || item.promptContent || '').trim();
  const response = (item.responseSummary || item.response || item.aiResponseSummary || item.ai_response_summary || item.aiResponse || '').trim();
  const reflection = (item.reflection || item.studentReflection || item.student_reflection || item.selfReflection || '').trim();
  const hasDecision = isDecisionDeclared(item.decision || item.yourDecision);
  const aiTool = (item.aiTool || item.tool || '').trim();

  if (isNoAiToolValue(aiTool)) {
    return reflection.length > 0;
  }

  return prompt.length > 0 && response.length > 0 && reflection.length > 0 && hasDecision;
}

interface AiAuditLogCardProps {
  declarations: Record<RubricKey, AiDeclarationRubric>;
  scopes?: AiScope[];
  transparencyScore?: number;
  lastEditedAt?: string | null;
  version?: number;
  activeRubricKeys?: RubricKey[];
  rubricConfigs?: any[];
  noAiUsed?: boolean;
  noAiNote?: string | null;
}

export const AiAuditLogCard: React.FC<AiAuditLogCardProps> = ({
  declarations,
  scopes,
  transparencyScore = 95,
  lastEditedAt,
  version = 1,
  activeRubricKeys,
  rubricConfigs,
  noAiUsed = false,
  noAiNote = null,
}) => {
  const [expandedKey, setExpandedKey] = useState<RubricKey | null>(null);
  const [activeScopeIdx, setActiveScopeIdx] = useState(0);
  const rubricKeys: RubricKey[] = activeRubricKeys && activeRubricKeys.length > 0
    ? activeRubricKeys
    : getActiveRubricKeys(rubricConfigs);

  const tabsContainerRef = useRef<HTMLDivElement | null>(null);
  const [isDraggingTabs, setIsDraggingTabs] = useState(false);
  const dragStartXRef = useRef(0);
  const scrollStartLeftRef = useRef(0);
  const hasMovedRef = useRef(false);

  // Wheel listener: chuyển con lăn chuột dọc (deltaY) thành cuộn ngang cho chuột cắm dây/chuột rời
  useEffect(() => {
    const el = tabsContainerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (el.scrollWidth > el.clientWidth && e.deltaY !== 0 && e.deltaX === 0) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !tabsContainerRef.current) return;
    setIsDraggingTabs(true);
    hasMovedRef.current = false;
    dragStartXRef.current = e.pageX;
    scrollStartLeftRef.current = tabsContainerRef.current.scrollLeft;
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDraggingTabs || !tabsContainerRef.current) return;
    const diff = e.pageX - dragStartXRef.current;
    if (Math.abs(diff) > 4) {
      hasMovedRef.current = true;
    }
    tabsContainerRef.current.scrollLeft = scrollStartLeftRef.current - diff;
  };

  const handleMouseUp = () => {
    setIsDraggingTabs(false);
  };

  const hasScopes = Array.isArray(scopes) && scopes.length > 0;
  const activeDeclarations = (hasScopes
    ? (scopes![Math.min(activeScopeIdx, scopes!.length - 1)]?.declarations || declarations)
    : declarations) || INITIAL_DECLARATIONS;
  const totalCompleted = hasScopes
    ? scopes!.reduce((acc, s) => acc + rubricKeys.filter(k => isRubricDeclaredComplete(s?.declarations?.[k])).length, 0)
    : rubricKeys.filter(k => isRubricDeclaredComplete(declarations?.[k])).length;
  const totalRubrics = hasScopes ? scopes!.length * rubricKeys.length : rubricKeys.length;
  const completedCount = rubricKeys.filter(k => isRubricDeclaredComplete(activeDeclarations?.[k])).length;

  if (noAiUsed) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5 space-y-4">
        {/* Header Audit Log */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-emerald-200/80">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs">
              <ShieldCheck size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  AI Audit Log Status (ART-AI)
                </h4>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-full border border-emerald-300">
                  <ShieldCheck size={12} />
                  <span>Zero-AI (Cam kết tự thực hiện 100%)</span>
                </span>
                {version > 1 && (
                  <span className="text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                    Version {version}.0
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Sinh viên cam kết không sử dụng công cụ AI. Toàn bộ nội dung và mã nguồn do sinh viên tự phát triển.
                {lastEditedAt && ` • Cập nhật lần cuối: ${lastEditedAt}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto bg-white px-3 py-1.5 rounded-xl border border-emerald-200 shadow-xs">
            <Sparkles size={14} className="text-emerald-600" />
            <div className="text-right">
              <span className="text-[10px] uppercase font-bold text-slate-400 block leading-none">
                TRANSPARENCY
              </span>
              <span className="text-xs font-bold text-emerald-700">
                100% (Tự làm)
              </span>
            </div>
          </div>
        </div>

        {/* Nội dung xác nhận Zero-AI */}
        <div className="bg-white p-4 rounded-xl border border-emerald-200/90 shadow-2xs space-y-2">
          <div className="flex items-start gap-2.5 text-xs text-emerald-950">
            <CheckCircle2 size={16} className="text-emerald-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="font-bold text-emerald-900 block">
                Cam kết Liêm chính Học thuật: Tự thực hiện 100% không dùng AI
              </span>
              <p className="text-slate-600 leading-relaxed text-[11px]">
                Bài nộp này được sinh viên xác nhận tự nghiên cứu, tư duy logic và lập trình hoàn toàn thủ công mà không sử dụng trợ giúp từ các mô hình ngôn ngữ lớn (GenAI).
              </p>
            </div>
          </div>

          {noAiNote && (
            <div className="mt-2.5 pt-2.5 border-t border-slate-100 text-xs">
              <span className="font-semibold text-slate-700 block mb-0.5">
                Ghi chú tiến trình / phương pháp tự thực hiện của sinh viên:
              </span>
              <p className="text-slate-600 italic bg-slate-50 p-2.5 rounded-lg border border-slate-200 whitespace-pre-wrap">
                "{noAiNote}"
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-5 space-y-4">
      {/* Header Audit Log */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200/70">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-orange-500 text-white flex items-center justify-center shadow-xs">
            <Brain size={18} />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                AI Audit Log Status (ART-AI)
              </h4>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                <ShieldCheck size={12} />
                <span>Verified Transparency</span>
              </span>
              {version > 1 && (
                <span className="text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                  Version {version}.0
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Computational Thinking audit trail across active rubrics.
              {lastEditedAt && ` Last revised: ${lastEditedAt}`}
            </p>
          </div>
        </div>

        {/* Hộp thống kê chỉ hiển thị số lượng Rubric (đã loại bỏ hoàn toàn số %) */}
        <div className="flex items-center gap-2 self-start sm:self-auto bg-white px-3 py-1.5 rounded-xl border border-slate-200 shadow-xs">
          <Sparkles size={14} className="text-amber-500" />
          <div className="text-right">
            <span className="text-[10px] uppercase font-bold text-slate-400 block leading-none">
              DECLARED RUBRICS
            </span>
            <span className="text-xs font-extrabold text-slate-800">
              {totalCompleted} / {totalRubrics} Rubrics
            </span>
          </div>
        </div>
      </div>

      {/* SCOPE TABS (multi-scope mode) */}
      {hasScopes && scopes!.length > 1 && (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => tabsContainerRef.current?.scrollBy({ left: -140, behavior: 'smooth' })}
            className="p-1 rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-slate-800 hover:border-slate-300 transition cursor-pointer shrink-0"
            title="Cuộn sang trái"
          >
            <ChevronLeft size={13} />
          </button>

          <div
            ref={tabsContainerRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            className={`flex gap-1.5 overflow-x-auto pb-1.5 edux-tab-scroll flex-1 max-w-full ${
              isDraggingTabs ? 'is-dragging' : ''
            }`}
          >
            {scopes!.map((scope, idx) => {
              const sc = rubricKeys.filter(k => isRubricDeclaredComplete(scope.declarations[k])).length;
              const isAct = idx === Math.min(activeScopeIdx, scopes!.length - 1);
              return (
                <button
                  key={scope.scopeId || idx}
                  type="button"
                  onClick={() => {
                    if (hasMovedRef.current) return;
                    setActiveScopeIdx(idx);
                    setExpandedKey(null);
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer whitespace-nowrap transition select-none ${
                    isAct ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'
                  }`}
                >
                  <span>{scope.scope_title || scope.title || `Khai báo ${idx + 1}`}</span>
                  <span className={`text-[9px] font-bold px-1.5 rounded ${
                    isAct ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-400'
                  }`}>{sc}/{rubricKeys.length}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => tabsContainerRef.current?.scrollBy({ left: 140, behavior: 'smooth' })}
            className="p-1 rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-slate-800 hover:border-slate-300 transition cursor-pointer shrink-0"
            title="Cuộn sang phải"
          >
            <ChevronRight size={13} />
          </button>
        </div>
      )}

      {/* Rubric Breakdown List */}
      <div className="space-y-2.5">
        {rubricKeys.map((key, idx) => {
          const meta = getRubricMeta(key, rubricConfigs);
          const item = activeDeclarations?.[key] || getDefaultDeclarationItem(key, rubricConfigs);
          const Icon = meta.icon;
          const isExpanded = expandedKey === key;
          const badge = getDecisionBadgeStyle(item?.decision);

          return (
            <div
              key={key}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden transition-all duration-150"
            >
              <div
                onClick={() => setExpandedKey(isExpanded ? null : key)}
                className="p-3.5 flex items-center justify-between cursor-pointer hover:bg-slate-50/80 transition select-none"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-6 h-6 rounded-lg bg-blue-50 text-blue-600 font-bold text-xs flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <Icon size={16} className="text-slate-500 shrink-0" />
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-slate-800 block truncate">
                      {meta.title}
                    </span>
                    <span className="text-[11px] text-slate-400 truncate hidden sm:block">
                      {meta.description}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {item?.aiTool && (
                    <span className="text-[10px] font-semibold text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-md border border-slate-200">
                      {item.aiTool}
                    </span>
                  )}

                  {item?.decision && (
                    <span
                      className={`text-[10px] font-bold px-2.5 py-0.5 rounded-md border ${badge?.bg || 'bg-amber-50'} ${badge?.text || 'text-amber-700'} ${badge?.border || 'border-amber-200'}`}
                    >
                      {item.decision === NOT_DECLARED_DECISION ? 'Not Declared' : item.decision}
                    </span>
                  )}

                  <span className="p-1 text-slate-400 hover:text-slate-600">
                    {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </span>
                </div>
              </div>

              {isExpanded && (
                <div className="p-4 bg-slate-50/40 border-t border-slate-100 animate-in fade-in duration-150">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 items-stretch">
                    {/* CỘT 1: PROMPT INPUT */}
                    <div className="flex flex-col space-y-1.5">
                      <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                        Prompt / Input Used
                      </span>
                      <div className="flex-1 min-h-[100px] max-h-48 overflow-y-auto custom-scroll p-3 rounded-xl bg-slate-50 border border-slate-200 font-mono text-[11px] text-slate-700 whitespace-pre-wrap break-words leading-relaxed">
                        {item?.prompt || (
                          <span className="italic text-slate-400 font-sans">No prompt recorded.</span>
                        )}
                      </div>
                    </div>

                    {/* CỘT 2: AI RESPONSE */}
                    <div className="flex flex-col space-y-1.5">
                      <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                        AI Response Summary
                      </span>
                      <div className="flex-1 min-h-[100px] max-h-48 overflow-y-auto custom-scroll p-3 rounded-xl bg-blue-50/50 border border-blue-100 text-[11px] text-slate-700 whitespace-pre-wrap break-words leading-relaxed">
                        {item?.responseSummary || (
                          <span className="italic text-slate-400">No summary recorded.</span>
                        )}
                      </div>
                    </div>

                    {/* CỘT 3: STUDENT REFLECTION */}
                    <div className="flex flex-col space-y-1.5">
                      <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                        Student's Self-Reflection
                      </span>
                      <div className="flex-1 min-h-[100px] max-h-48 overflow-y-auto custom-scroll p-3 rounded-xl bg-amber-50/40 border border-amber-100 text-[11px] font-medium text-slate-800 whitespace-pre-wrap break-words leading-relaxed">
                        {item?.reflection || (
                          <span className="italic text-slate-400 font-normal">No reflection recorded.</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ==========================================================================
   6. SUB-COMPONENT: SUBMISSION STATUS VIEW (CHẾ ĐỘ A: VIEW_STATUS)
   ========================================================================== */

interface SubmissionStatusViewProps {
  submission: SubmissionData;
  onAddOrEditClick: () => void;
  isPendingAiSupplement?: boolean;
  onSupplementAiClick?: () => void;
  maxScore?: number;
  isLateBlocked?: boolean;
  dueDate?: string;
  activeRubricKeys?: RubricKey[];
  rubricConfigs?: any[];
  aiDeclarationRequired?: boolean;
}

export const SubmissionStatusView: React.FC<SubmissionStatusViewProps> = ({
  submission,
  onAddOrEditClick,
  isPendingAiSupplement = false,
  onSupplementAiClick,
  maxScore = 10,
  isLateBlocked = false,
  dueDate = 'N/A',
  activeRubricKeys,
  rubricConfigs,
  aiDeclarationRequired = true,
}) => {
  const [selectedPreviewFile, setSelectedPreviewFile] = useState<any | null>(null);

  const handleDownloadSubmittedFile = async (fileObj: SubmissionFile) => {
    if (!fileObj) return;
    const fileId = fileObj.id || (fileObj as any).file_id;
    if (submission.id && fileId) {
      try {
        const res = await SubmissionService.getSubmissionFile(submission.id, fileId);
        const url = res?.data?.url || res?.url;
        if (url) {
          const a = document.createElement('a');
          a.href = url;
          a.target = '_blank';
          a.download = fileObj.name;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          return;
        }
      } catch (e) {
        console.error('Failed to get presigned download URL for submission file:', e);
      }
    }
    if (fileObj.url && fileObj.url !== '#') {
      window.open(fileObj.url, '_blank');
    } else {
      alert(`Đang tải tệp bài làm: ${fileObj.name}`);
    }
  };

  const handlePreviewSubmittedFile = (fileObj: SubmissionFile) => {
    if (!fileObj) return;
    const fileId = fileObj.id || (fileObj as any).file_id || fileObj.url;
    setSelectedPreviewFile({
      id: fileId,
      submissionId: submission.id,
      file_name: fileObj.name,
      file_size: fileObj.size,
      file_type: fileObj.type,
      url: fileObj.url,
      preview_url: fileObj.url,
      download_url: fileObj.url,
    });
  };

  const isResubmitRequested =
    submission?.status?.toLowerCase() === 'resubmission_requested' ||
    submission?.status?.toLowerCase() === 'resubmit_requested' ||
    submission?.status?.toLowerCase() === 'resubmit requested' ||
    submission?.status?.toLowerCase() === 'resubmission requested';

  const isGraded = !isResubmitRequested && (
    submission?.status?.toUpperCase() === 'GRADED' ||
    (submission?.score !== null && submission?.score !== undefined) ||
    (submission?.grade?.score !== null && submission?.grade?.score !== undefined)
  );
  const statusStr = String(submission?.status || '');
  const isDraft = statusStr.toLowerCase() === 'draft';
  const isSubmitted = statusStr.toLowerCase() === 'submitted' || isGraded;
  const finalScore = submission.score ?? submission.grade?.score;

  // Chuẩn hóa điểm 5 Rubric để luôn hiển thị chính xác thang 2.0 / rubric (tổng 10.0)
  const rubricDetails = React.useMemo(() => {
    const r = submission.rubrics || submission.grade?.rubrics;
    if (r && r.decomposition !== undefined) {
      return {
        decomposition: Number(r.decomposition || 0),
        pattern: Number(r.pattern || 0),
        abstraction: Number(r.abstraction || 0),
        algorithmic: Number(r.algorithmic || 0),
        reflection: Number(r.reflection || 0),
      };
    }
    if (r && (r.r1 !== undefined || r.r2 !== undefined || r.r3 !== undefined)) {
      const sum = (r.r1 || 0) + (r.r2 || 0) + (r.r3 || 0);
      const part = Math.min(2, parseFloat((sum / 5).toFixed(2)));
      return {
        decomposition: part,
        pattern: part,
        abstraction: part,
        algorithmic: part,
        reflection: Math.min(2, parseFloat((sum - part * 4).toFixed(2))),
      };
    }
    if (finalScore != null) {
      const num = Number(finalScore);
      const part = Math.min(2, Math.max(0, parseFloat((num / 5).toFixed(2))));
      return {
        decomposition: part,
        pattern: part,
        abstraction: part,
        algorithmic: part,
        reflection: Math.min(2, Math.max(0, parseFloat((num - part * 4).toFixed(2)))),
      };
    }
    return null;
  }, [submission.rubrics, submission.grade?.rubrics, finalScore]);

  return (
    <div className="space-y-6">
      {/* Header với Tiêu đề & Nút Hành động */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              Submission Status
            </h2>
            {isSubmitted && submission.version && (
              <span className="text-[10px] font-bold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md border border-slate-200">
                v{submission.version}.0
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Overview of student file submission and ART-AI transparency audit log.
          </p>
        </div>

        {isGraded ? null : isPendingAiSupplement ? (
          <button
            type="button"
            onClick={onSupplementAiClick || onAddOrEditClick}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold tracking-wide uppercase transition shadow-md bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 text-white shadow-amber-500/25 cursor-pointer"
          >
            <FileText size={15} />
            <span>📝 BỔ SUNG KHAI BÁO AI</span>
          </button>
        ) : isResubmitRequested ? (
          <button
            type="button"
            onClick={onAddOrEditClick}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold tracking-wide uppercase transition shadow-md bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white shadow-orange-500/25 cursor-pointer"
          >
            <RotateCcw size={15} />
            <span>Chỉnh sửa &amp; Nộp lại bài</span>
          </button>
        ) : isLateBlocked ? (
          <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-600 border border-rose-200 text-xs font-semibold cursor-not-allowed select-none">
            <AlertCircle size={13} className="text-rose-500 shrink-0" />
            <span>Hết hạn nộp</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={onAddOrEditClick}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold tracking-wide uppercase transition shadow-xs cursor-pointer ${
              isSubmitted
                ? 'bg-white border border-blue-600 text-blue-600 hover:bg-blue-50'
                : isDraft
                ? 'bg-gradient-to-r from-amber-500 to-orange-500 hover:opacity-95 text-white shadow-amber-500/20'
                : 'bg-gradient-to-r from-orange-500 to-amber-500 hover:opacity-95 text-white shadow-orange-500/20'
            }`}
          >
            {isSubmitted ? (
              <>
                <Edit3 size={15} />
                <span>EDIT SUBMISSION</span>
              </>
            ) : isDraft ? (
              <>
                <Edit3 size={15} />
                <span>TIẾP TỤC CHỈNH SỬA BẢN NHÁP</span>
              </>
            ) : (
              <>
                <Plus size={15} />
                <span>ADD SUBMISSION</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Banner cảnh báo thân thiện khi GV bật AI sau khi sinh viên đã nộp bài */}
      {isPendingAiSupplement && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-start gap-3.5 text-amber-900 shadow-xs">
          <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0 mt-0.5">
            <AlertTriangle size={18} />
          </div>
          <div className="space-y-1 flex-1">
            <div className="text-xs font-bold text-amber-800 uppercase tracking-wide flex items-center gap-2">
              <span>Yêu cầu bổ sung khai báo AI Audit Log</span>
              <span className="text-[10px] font-semibold bg-amber-200/80 text-amber-900 px-2 py-0.5 rounded-full">
                Cần bổ sung
              </span>
            </div>
            <p className="text-xs text-amber-700 leading-relaxed">
              Giảng viên đã bật yêu cầu khai báo AI Audit Log cho bài tập này. Tệp bài làm của bạn vẫn được giữ nguyên thời gian nộp ban đầu, vui lòng bổ sung khai báo AI.
            </p>
          </div>
        </div>
      )}

      {/* Banner yêu cầu nộp lại từ Giảng viên */}
      {isResubmitRequested && (
        <div className="p-4 bg-orange-50 border border-orange-200 rounded-2xl flex items-start gap-3.5 text-orange-900 shadow-xs">
          <div className="w-8 h-8 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center shrink-0 mt-0.5">
            <RotateCcw size={18} />
          </div>
          <div className="space-y-1.5 flex-1">
            <div className="text-xs font-bold text-orange-800 uppercase tracking-wide flex items-center gap-2">
              <span>Yêu cầu chỉnh sửa từ Giảng viên</span>
              <span className="text-[10px] font-semibold bg-orange-200/80 text-orange-900 px-2 py-0.5 rounded-full">
                Resubmission Requested
              </span>
            </div>
            {submission.resubmitReason && (
              <p className="text-xs text-orange-800 leading-relaxed bg-orange-100/60 rounded-lg px-3 py-2 border border-orange-200/60 whitespace-pre-line">
                <span className="font-semibold">Lý do: </span>{submission.resubmitReason}
              </p>
            )}
            <p className="text-xs text-orange-700 leading-relaxed">
              Vui lòng chỉnh sửa bài nộp theo góp ý của Giảng viên và bấm <strong>Nộp lại bài</strong> khi hoàn tất.
            </p>
          </div>
        </div>
      )}

      {/* Bảng thông tin trạng thái bài nộp chuẩn EduX */}
      <div className="space-y-5">
        {/* Hàng 1: SUBMISSION STATUS & SUBMISSION TIME */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
              SUBMISSION STATUS
            </div>
            {isResubmitRequested ? (
              <span className="inline-flex items-center gap-1.5 bg-orange-50 text-orange-700 border border-orange-200 text-xs font-bold px-3 py-1 rounded-full">
                <RotateCcw size={13} className="text-orange-600" />
                <span>Yêu cầu nộp lại (Resubmission Requested)</span>
              </span>
            ) : isGraded ? (
              <span className="inline-flex items-center gap-1.5 bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold px-3 py-1 rounded-full">
                <CheckCircle2 size={13} className="text-indigo-600" />
                <span>Graded (Đã chấm điểm)</span>
              </span>
            ) : isDraft ? (
              <span className="inline-flex items-center gap-1.5 bg-amber-50 text-amber-800 border border-amber-300 text-xs font-bold px-3 py-1 rounded-full">
                <Bookmark size={13} className="text-amber-600" />
                <span>Bản nháp (Draft - Chưa nộp chính thức)</span>
              </span>
            ) : isSubmitted ? (
              <span className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold px-3 py-1 rounded-full">
                <CheckCircle2 size={13} className="text-emerald-600" />
                <span>Submitted</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 bg-slate-100 text-slate-600 border border-slate-200 text-xs font-medium px-3 py-1 rounded-full">
                <AlertCircle size={13} className="text-slate-400" />
                <span>No submission</span>
              </span>
            )}
          </div>

          <div>
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
              SUBMISSION TIME
            </div>
            <div className="space-y-0.5">
              {isDraft ? (
                <>
                  <span className="text-xs text-amber-700 font-semibold block">
                    Chưa nộp chính thức (Bản nháp)
                  </span>
                  {submission.lastEditedAt && (
                    <span className="text-[11px] text-slate-500 block">
                      Lưu gần nhất: {submission.lastEditedAt}
                    </span>
                  )}
                </>
              ) : (
                <>
                  <span className="text-xs text-slate-700 font-mono font-medium block">
                    {submission.submittedAt
                      ? `${submission.submittedAt} (GMT+07)`
                      : '—'}
                  </span>
                  {submission.lastEditedAt && submission.lastEditedAt !== submission.submittedAt && (
                    <span className="text-[10px] text-slate-400 italic block">
                      (Edited: {submission.lastEditedAt})
                    </span>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        {/* KẾT QUẢ ĐÁNH GIÁ (EVALUATION RESULT) - ĐÃ TỐI GIẢN HÓA */}
        {isGraded && (
          <div className="pt-2 border-t border-slate-100">
            <div className="bg-gradient-to-br from-indigo-50/70 via-white to-purple-50/50 border border-indigo-100 rounded-2xl p-5 space-y-4 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-indigo-100/80">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-indigo-600"></span>
                    <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                      Kết quả đánh giá (Evaluation Result)
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Điểm số chính thức và nhận xét từ giảng viên
                  </p>
                </div>
                
                <div className="inline-flex items-baseline gap-1.5 bg-white border-2 border-indigo-200 px-4 py-2 rounded-xl shadow-xs self-start sm:self-auto">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Final Grade:</span>
                  <span className="text-2xl font-black text-indigo-600">
                    {finalScore != null ? Number(finalScore).toFixed(2) : 'N/A'}
                  </span>
                  <span className="text-xs font-bold text-slate-400">
                    / {Number(submission.grade?.max_score ?? maxScore ?? 10).toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Nhận xét của Giảng viên */}
              <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs space-y-1.5">
                <div className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Nhận xét của Giảng viên
                </div>
                <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                  {submission.feedback || submission.grade?.feedback || 'Chưa có nhận xét'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Hàng 2: LINK/FILE ASSIGNMENT */}
        <div className="pt-2 border-t border-slate-100">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
            LINK / FILE ASSIGNMENT
          </div>
          {submission.file ? (
            <div className="flex items-center justify-between p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                  <FileCode size={20} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 truncate">
                    {submission.file.name}
                  </p>
                  <p className="text-[11px] text-slate-400 font-mono">
                    {formatFileSize(submission.file.size)} • {isDraft ? 'Bản nháp (Draft file - Chưa nộp)' : 'Active submission file'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handlePreviewSubmittedFile(submission.file!)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50/70 hover:bg-blue-100/70 text-xs font-semibold text-blue-700 transition cursor-pointer"
                >
                  <Eye size={13} />
                  <span>Xem trực tiếp</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadSubmittedFile(submission.file!)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 transition cursor-pointer"
                >
                  <Download size={13} />
                  <span>Tải xuống</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-400 italic">
              — No file attached yet.
            </div>
          )}
        </div>

        {/* Hàng 3: FEEDBACK (khi chưa có điểm) */}
        {!isGraded && (
        <div className="pt-2 border-t border-slate-100">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
            FEEDBACK
          </div>
          <div className="text-xs text-slate-700 leading-relaxed bg-slate-50/70 p-3 rounded-xl border border-slate-100">
            {isDraft
              ? (submission.feedback && !submission.feedback.includes('Bản nháp đang được lưu an toàn') ? submission.feedback : '—')
              : isSubmitted
              ? submission.feedback ||
                'No feedback yet. Submitted successfully. Waiting for grading.'
              : '—'}
          </div>
        </div>
        )}

        {/* Hàng 4: AI AUDIT LOG STATUS (Chỉ hiển thị khi bài tập yêu cầu khai báo AI) */}
        {aiDeclarationRequired && (
          <div className="pt-2 border-t border-slate-100">
            {isSubmitted || (isDraft && (submission.scopes?.length || Object.values(submission.declarations || {}).some(d => d?.prompt || d?.isCompleted) || submission.no_ai_used || submission.noAiUsed)) || submission.no_ai_used || submission.noAiUsed ? (
              <AiAuditLogCard
                declarations={submission.declarations}
                scopes={submission.scopes}
                transparencyScore={submission.transparencyScore || 95}
                lastEditedAt={submission.lastEditedAt}
                version={submission.version || 1}
                activeRubricKeys={activeRubricKeys}
                rubricConfigs={rubricConfigs}
                noAiUsed={Boolean(submission.no_ai_used || submission.noAiUsed)}
                noAiNote={submission.no_ai_note || submission.noAiNote}
              />
            ) : (
              <div className="rounded-2xl border-2 border-dashed border-slate-200 p-8 text-center space-y-2 bg-slate-50/30">
                <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-400 mx-auto flex items-center justify-center">
                  <Brain size={20} />
                </div>
                <h4 className="text-xs font-bold text-slate-700">
                  AI Audit Log Not Recorded
                </h4>
                <p className="text-[11px] text-slate-400 max-w-sm mx-auto">
                  Once you submit your project file and declare GenAI interactions,
                  your transparency audit log will appear here.
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Inline Material Preview Modal cho file bài nộp của sinh viên */}
      {selectedPreviewFile && (
        <MaterialPreviewModal
          isOpen={Boolean(selectedPreviewFile)}
          onClose={() => setSelectedPreviewFile(null)}
          material={selectedPreviewFile}
        />
      )}
    </div>
  );
};

/* ==========================================================================
   7. SUB-COMPONENT: STEP 1 - FILE UPLOADER (TỐI GIẢN & HỖ TRỢ ĐA ĐỊNH DẠNG)
   ========================================================================== */

interface FileUploaderProps {
  currentFile: SubmissionFile | null;
  isEditMode: boolean;
  onFileSelect: (file: File) => void;
  onFileRemove: () => void;
  onCancel: () => void;
  onNext: () => void;
  aiDeclarationRequired?: boolean;
  onSubmitDirect?: () => void;
  isSubmittingPayload?: boolean;
  onSaveDraft?: () => void;
  isSavingDraft?: boolean;
  isUploadingFile?: boolean;
  uploadProgress?: number | null;
  autoSaveStatus?: 'idle' | 'saving' | 'saved' | 'error';
  onRunSanityCheck?: () => void;
  isSanityChecking?: boolean;
}

const ALLOWED_FILE_EXTENSIONS = [
  'java', 'py', 'cpp', 'c', 'cs', 'js', 'ts', 'html', 'css',
  'zip', 'rar', '7z', 'tar', 'gz',
  'pdf', 'docx', 'doc'
];
const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50MB

export const FileUploader: React.FC<FileUploaderProps> = ({
  currentFile,
  isEditMode,
  onFileSelect,
  onFileRemove,
  onCancel,
  onNext,
  aiDeclarationRequired = true,
  onSubmitDirect,
  isSubmittingPayload = false,
  isUploadingFile = false,
  uploadProgress = null,
  autoSaveStatus = 'idle',
  onRunSanityCheck,
  isSanityChecking = false,
}) => {
  const isAiRequired = Boolean(aiDeclarationRequired ?? false);
  const [isDragging, setIsDragging] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const getFileIcon = (fileName: string) => {
    const ext = fileName.split('.').pop()?.toLowerCase() || '';
    if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) {
      return <FileArchive size={24} className="text-amber-600" />;
    }
    if (['java', 'py', 'cpp', 'c', 'cs', 'js', 'ts', 'html', 'css'].includes(ext)) {
      return <FileCode size={24} className="text-indigo-600" />;
    }
    return <FileText size={24} className="text-blue-600" />;
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      if (e.dataTransfer.files.length > 1) {
        alert('Vui lòng nén toàn bộ các file thành một tệp .ZIP duy nhất trước khi nộp!');
        return;
      }
      validateAndProcessFile(e.dataTransfer.files[0]);
    }
  };

  const handleNativeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      if (e.target.files.length > 1) {
        alert('Vui lòng nén toàn bộ các file thành một tệp .ZIP duy nhất trước khi nộp!');
        return;
      }
      validateAndProcessFile(e.target.files[0]);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const validateAndProcessFile = (file: File) => {
    const nameLower = file.name.toLowerCase();
    const ext = nameLower.split('.').pop() || '';
    const isTarGz = nameLower.endsWith('.tar.gz');

    if (!ALLOWED_FILE_EXTENSIONS.includes(ext) && !isTarGz) {
      alert('Định dạng tệp không được hỗ trợ! Vui lòng chọn tệp mã nguồn (.java, .py, .cpp, .js...), tài liệu (.pdf, .docx) hoặc tệp nén (.zip, .rar).');
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      alert('Tệp vượt quá dung lượng cho phép (Tối đa 50MB)!');
      return;
    }

    onFileSelect(file);
  };

  const handleConfirmDelete = () => {
    setShowDeleteConfirm(false);
    onFileRemove();
  };

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-700 tracking-wide uppercase">
          <UploadCloud size={16} className="text-blue-600" />
          <span>{isEditMode ? 'STEP 1: SUBMISSION FILE MANAGEMENT' : 'STEP 1: UPLOAD SUBMISSION FILE'}</span>
        </div>
      </div>

      {/* THANH TIẾN TRÌNH KHI ĐANG TỰ ĐỘNG UPLOAD FILE LÊN SERVER */}
      {isUploadingFile && (
        <div className="p-4 rounded-2xl border border-blue-200 bg-blue-50/70 flex items-center gap-3.5 shadow-2xs animate-in fade-in duration-200">
          <RefreshCw size={20} className="animate-spin text-blue-600 shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="flex justify-between items-center text-xs font-bold text-blue-900 mb-1.5">
              <span>Đang tự động lưu file lên đám mây...</span>
              {uploadProgress != null && <span>{uploadProgress}%</span>}
            </div>
            <div className="w-full bg-blue-100 rounded-full h-1.5 overflow-hidden">
              <div
                className="bg-blue-600 h-1.5 rounded-full transition-all duration-300"
                style={{ width: `${uploadProgress != null ? uploadProgress : 100}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* TRẠNG THÁI A: ĐÃ CÓ FILE NỘP TRƯỚC ĐÓ HOẶC VỪA CHỌN FILE MỚI */}
      {currentFile ? (
        <div className="space-y-3">
          <div className="p-4 rounded-2xl border border-slate-200 bg-white hover:border-slate-300 transition shadow-2xs flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center shrink-0">
                {getFileIcon(currentFile.name)}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-xs font-bold text-slate-800 truncate" title={currentFile.name}>
                    {currentFile.name}
                  </p>
                  {isEditMode && (
                    <span className="bg-emerald-50 text-emerald-700 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-200 shrink-0 flex items-center gap-1">
                      <Cloud size={11} className="text-emerald-600" />
                      <span>Tệp bài nộp hiện tại</span>
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                  {formatFileSize(currentFile.size)} • Sẵn sàng để nộp bài
                </p>
              </div>
            </div>

            {/* Nút icon X (Xóa file) */}
            <button
              type="button"
              disabled={isUploadingFile}
              onClick={() => setShowDeleteConfirm(true)}
              className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition cursor-pointer shrink-0 disabled:opacity-40"
              title="Xóa tệp này để tải lên tệp mới"
            >
              <X size={18} />
            </button>
          </div>

          <p className="text-[11px] text-slate-500 italic pl-1 flex items-center gap-1.5">
            <Cloud size={13} className="text-emerald-600 shrink-0" />
            <span>Tệp đã được tự động lưu ngầm an toàn. Bạn có thể giữ nguyên để tiếp tục hoặc bấm <strong>[✕]</strong> để đổi tệp khác.</span>
          </p>
        </div>
      ) : (
        /* TRẠNG THÁI B: CHƯA CÓ FILE HOẶC ĐÃ XÁC NHẬN XÓA FILE CŨ */
        <div className="space-y-4">
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => !isUploadingFile && fileInputRef.current?.click()}
            className={`saf-dropzone ${isDragging ? 'saf-dropzone--active' : ''} ${isUploadingFile ? 'opacity-60 pointer-events-none' : ''}`}
          >
            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center text-lg mb-3 shadow-xs">
              <UploadCloud size={24} />
            </div>
            <p className="text-xs font-bold text-slate-800">
              Kéo thả tệp bài làm vào đây hoặc nhấn để chọn tệp
            </p>
            <p className="text-[11px] text-slate-400 mt-1 max-w-md mx-auto">
              Hỗ trợ các định dạng mã nguồn (.java, .py, .cpp, .js), tài liệu (.pdf, .docx) hoặc tệp nén (.zip, .rar). Tối đa 50MB.
            </p>
            <input
              ref={fileInputRef}
              type="file"
              disabled={isUploadingFile}
              onChange={handleNativeChange}
              accept=".java,.py,.cpp,.c,.cs,.js,.ts,.html,.css,.zip,.rar,.7z,.tar.gz,.pdf,.docx,.doc"
              className="hidden"
            />
          </div>

          {/* Quy tắc bắt buộc: Nộp nhiều file phải nén ZIP */}
          <div className="bg-amber-50/80 border border-amber-200/90 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-amber-900 shadow-2xs">
            <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
            <div className="leading-relaxed">
              <span className="font-bold">Quy tắc bắt buộc:</span> Nếu bài làm có nhiều tệp tin hoặc thư mục mã nguồn dự án, vui lòng đóng gói thành một tệp tin duy nhất định dạng <strong>.ZIP</strong> trước khi nộp.
            </div>
          </div>
        </div>
      )}

      {/* Buttons Step 1 */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-slate-100">
        <button
          type="button"
          onClick={onCancel}
          className="saf-btn-outline w-full sm:w-auto"
        >
          {isEditMode ? 'Discard Changes / Back' : 'Cancel / Back to Status'}
        </button>

        <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
          {!isAiRequired ? (
            <button
              type="button"
              disabled={isSubmittingPayload || isUploadingFile}
              onClick={() => {
                if (!currentFile) {
                  alert('Vui lòng chọn hoặc tải lên tệp bài nộp trước khi nộp!');
                  return;
                }
                if (onSubmitDirect) onSubmitDirect();
              }}
              className="saf-btn-primary flex items-center gap-1.5"
            >
              <CheckCircle2 size={15} />
              <span>
                {isSubmittingPayload
                  ? 'Submitting...'
                  : (isEditMode ? 'Update Assignment' : 'Nộp bài (Submit Final)')}
              </span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isUploadingFile}
              onClick={() => {
                if (!currentFile) {
                  alert('Vui lòng chọn hoặc tải lên tệp bài nộp trước khi tiếp tục!');
                  return;
                }
                onNext();
              }}
              className="saf-btn-primary flex items-center gap-1.5"
            >
              <span>{isEditMode ? 'Next: Edit AI Declaration' : 'Next: AI Declaration'}</span>
              <ArrowRight size={14} />
            </button>
          )}
        </div>
      </div>

      {/* MODAL CONFIRM DELETE FILE */}
      {showDeleteConfirm && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.45)',
            backdropFilter: 'blur(2px)',
            zIndex: 99999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
          onClick={() => setShowDeleteConfirm(false)}
        >
          <div
            className="bg-white rounded-2xl p-6 max-w-md w-full shadow-xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 size={20} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Xác nhận xóa tệp bài nộp?
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Thao tác này sẽ gỡ tệp bài làm hiện tại khỏi phiên nộp bài.
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100">
              Tệp bài làm hiện tại sẽ bị gỡ bỏ. Bạn sẽ cần tải lên tệp bài làm mới để hoàn tất việc nộp lại bài tập.
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 transition cursor-pointer shadow-xs"
              >
                Xác nhận xóa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* ==========================================================================
   8. SUB-COMPONENT: STEP 2 - AI RUBRIC FORM (MULTI-SCOPE)
   ========================================================================== */

const PRESET_TOOLS = [
  'ChatGPT',
  'Claude',
  'Gemini',
  'GitHub Copilot',
  'No AI used (Self-written)',
];

interface AiToolSelectorProps {
  rubricKey?: string;
  value: string;
  onChange: (val: string) => void;
  onBlur?: () => void;
  hasError?: boolean;
  className?: string;
}

export const AiToolSelector: React.FC<AiToolSelectorProps> = ({
  rubricKey,
  value,
  onChange,
  onBlur,
  hasError = false,
  className,
}) => {
  const isCustom = Boolean(value && !PRESET_TOOLS.includes(value));

  const [isOpen, setIsOpen] = useState(false);
  const [isEditingOther, setIsEditingOther] = useState(false);
  const [customDraft, setCustomDraft] = useState(isCustom ? value : '');

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // CHỈ reset giao diện khi chuyển sang Rubric khác (không đặt `value` vào dependency làm mất focus khi gõ)
  useEffect(() => {
    const customCheck = Boolean(value && !PRESET_TOOLS.includes(value));
    setIsEditingOther(false);
    setIsOpen(false);
    setCustomDraft(customCheck ? value : '');
  }, [rubricKey]);

  // Đồng bộ customDraft nếu dữ liệu từ API load chậm ở lần đầu tiên (khi không đang gõ)
  useEffect(() => {
    if (!isEditingOther) {
      const customCheck = Boolean(value && !PRESET_TOOLS.includes(value));
      setCustomDraft(customCheck ? value : '');
    }
  }, [value, isEditingOther]);

  // Focus input khi bật chế độ nhập Other
  useEffect(() => {
    if (isEditingOther && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isEditingOther]);

  // Xử lý click ra ngoài vùng component
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        const wasActive = isOpen || isEditingOther;
        if (isEditingOther) {
          const trimmed = customDraft.trim();
          onChange(trimmed);
          setIsEditingOther(false);
        }
        setIsOpen(false);
        if (wasActive) {
          onBlur?.();
        }
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, isEditingOther, customDraft, onChange, onBlur]);

  const handleSelectPreset = (tool: string) => {
    setIsEditingOther(false);
    setIsOpen(false);
    onChange(tool);
  };

  const handleOpenOtherInput = () => {
    setIsOpen(false);
    setIsEditingOther(true);
    if (customDraft.trim()) {
      onChange(customDraft.trim());
    }
  };

  // CHẾ ĐỘ ĐANG GÕ TEXT CHO "OTHER"
  if (isEditingOther) {
    return (
      <div ref={containerRef} className={`relative w-full ${className || ''}`}>
        <div className="relative flex items-center">
          <input
            ref={inputRef}
            type="text"
            value={customDraft}
            placeholder="Nhập tên AI đã dùng (vd: Cursor, DeepSeek...)"
            onChange={(e) => {
              setCustomDraft(e.target.value);
              onChange(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowUp' || e.key === 'ArrowDown') e.stopPropagation();
              if (e.key === 'Enter') {
                e.preventDefault();
                onChange(customDraft.trim());
                setIsEditingOther(false);
                onBlur?.();
              }
            }}
            className={`w-full px-3 py-2 pr-9 text-sm border rounded-xl text-slate-800 focus:outline-none focus:ring-2 ${
              hasError
                ? 'border-rose-500 bg-rose-50/30 focus:border-rose-500 focus:ring-rose-500/20'
                : 'border-orange-500 bg-white focus:border-orange-500 focus:ring-orange-500/20'
            }`}
          />
          <button
            type="button"
            onClick={() => {
              onChange(customDraft.trim());
              setIsEditingOther(false);
              setIsOpen(true);
            }}
            title="Mở danh sách AI"
            className="absolute right-2.5 p-1 text-slate-400 hover:text-slate-600 rounded-md hover:bg-slate-100 transition cursor-pointer"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // CHẾ ĐỘ HIỂN THỊ Ô CHỌN & DROPDOWN LIST
  return (
    <div ref={containerRef} className={`relative w-full ${className || ''}`}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full px-3 py-2 text-sm border rounded-xl flex items-center justify-between text-left transition focus:outline-none cursor-pointer ${
          hasError
            ? 'border-rose-500 bg-rose-50/30 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
            : isOpen
            ? 'border-orange-500 ring-2 ring-orange-500/20 bg-white'
            : 'border-slate-200 bg-white hover:border-slate-300 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20'
        }`}
      >
        <span className={value ? 'text-slate-800 font-medium truncate' : 'text-slate-400 truncate'}>
          {value || 'AI used'}
        </span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 transition-transform ${
            isOpen ? 'rotate-180 text-orange-500' : 'text-slate-400'
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute z-30 mt-1.5 w-full bg-white border border-slate-200 rounded-xl shadow-lg py-1 overflow-hidden">
          {PRESET_TOOLS.map((tool) => {
            const isSelected = value === tool;
            return (
              <button
                key={tool}
                type="button"
                onClick={() => handleSelectPreset(tool)}
                className={`w-full px-3 py-2 text-sm text-left flex items-center justify-between transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-orange-50/70 text-orange-700 font-medium'
                    : 'text-slate-700 hover:bg-orange-50 hover:text-orange-700'
                }`}
              >
                <span>{tool}</span>
                {isSelected && <Check className="w-4 h-4 text-orange-600 shrink-0" />}
              </button>
            );
          })}

          {/* Nút Other luôn bắt sự kiện click để mở lại ô input bất cứ lúc nào */}
          <button
            type="button"
            onClick={handleOpenOtherInput}
            className={`w-full px-3 py-2 text-sm text-left flex items-center justify-between border-t border-slate-100 transition-colors cursor-pointer ${
              isCustom
                ? 'bg-orange-50/70 text-orange-700 font-medium'
                : 'text-slate-700 hover:bg-orange-50 hover:text-orange-700'
            }`}
          >
            <span className="flex items-center gap-1.5">
              <Edit3 className="w-3.5 h-3.5" />
              {customDraft.trim() ? `Other (${customDraft.trim()})` : 'Other (Nhập tên AI khác...)'}
            </span>
            {isCustom && <Check className="w-4 h-4 text-orange-600 shrink-0" />}
          </button>
        </div>
      )}
    </div>
  );
};

interface AiDecisionSelectorProps {
  rubricKey?: string;
  value: string;
  onChange: (val: string) => void;
  onBlur?: () => void;
  hasError?: boolean;
  className?: string;
}

export const AiDecisionSelector: React.FC<AiDecisionSelectorProps> = ({
  rubricKey,
  value,
  onChange,
  onBlur,
  hasError = false,
  className,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setIsOpen(false);
  }, [rubricKey]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        if (isOpen) {
          setIsOpen(false);
          onBlur?.();
        }
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, onBlur]);

  const normalizedValue = normalizeDecisionValue(value);
  const isNotDeclared = normalizedValue === NOT_DECLARED_DECISION;
  const matchedOption = DECISION_OPTIONS.find((opt) => opt.value === normalizedValue);
  const displayLabel = matchedOption ? matchedOption.label : normalizedValue;

  return (
    <div ref={containerRef} className={`relative w-full ${className || ''}`}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full px-3 py-2 text-sm border rounded-xl flex items-center justify-between text-left transition focus:outline-none cursor-pointer ${
          hasError
            ? 'border-rose-500 bg-rose-50/30 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
            : isOpen
            ? 'border-orange-500 ring-2 ring-orange-500/20 bg-white'
            : 'border-slate-200 bg-white hover:border-slate-300 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20'
        }`}
      >
        <span className={isNotDeclared ? 'text-slate-500 truncate' : 'text-slate-800 font-medium truncate'}>
          {displayLabel}
        </span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 transition-transform ${
            isOpen ? 'rotate-180 text-orange-500' : 'text-slate-400'
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute z-30 mt-1.5 w-full bg-white border border-slate-200 rounded-xl shadow-lg py-1 overflow-hidden">
          {DECISION_OPTIONS.map((opt) => {
            const isSelected = normalizedValue === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onChange(opt.value);
                }}
                className={`w-full px-3 py-2 text-sm text-left flex items-center justify-between transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-orange-50/70 text-orange-700 font-medium'
                    : 'text-slate-700 hover:bg-orange-50 hover:text-orange-700'
                }`}
              >
                <span>{opt.label}</span>
                {isSelected && <Check className="w-4 h-4 text-orange-600 shrink-0" />}
              </button>
            );
          })}

          {!isNotDeclared && !DECISION_OPTIONS.some((opt) => opt.value === normalizedValue) && (
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onChange(normalizedValue);
              }}
              className="w-full px-3 py-2 text-sm text-left flex items-center justify-between bg-orange-50/70 text-orange-700 font-medium cursor-pointer"
            >
              <span>{normalizedValue}</span>
              <Check className="w-4 h-4 text-orange-600 shrink-0" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};

function makeDefaultDeclarations(rubricConfigs?: any[]): Record<RubricKey, AiDeclarationRubric> {
  const keys: RubricKey[] = getActiveRubricKeys(rubricConfigs);
  const result = {} as Record<RubricKey, AiDeclarationRubric>;
  keys.forEach(k => {
    result[k] = {
      ...getDefaultDeclarationItem(k, rubricConfigs),
      aiTool: '',
      decision: NOT_DECLARED_DECISION,
      isModified: false,
    };
  });
  return result;
}

function makeDefaultScope(idx: number, rubricConfigs?: any[]): AiScope {
  const id = `scope-${Date.now()}-${idx + 1}`;
  return {
    id,
    scopeId: id,
    scope_title: `Khai báo ${idx + 1}`,
    title: `Khai báo ${idx + 1}`,
    scope_description: '',
    description: '',
    declarations: makeDefaultDeclarations(rubricConfigs),
  };
}

export interface RubricValidationFocusTarget {
  scopeIdx: number;
  rubricKey: RubricKey;
  timestamp: number;
}

interface AiRubricFormProps {
  scopes: AiScope[];
  isEditMode: boolean;
  isSupplementMode?: boolean;
  onScopesChange: (scopes: AiScope[]) => void;
  onPreviousStep: () => void;
  onCancel: () => void;
  onSubmit: () => void;
  onSupplementSubmit?: () => void;
  isSubmittingPayload: boolean;
  onSaveDraft?: () => void;
  isSavingDraft?: boolean;
  autoSaveStatus?: 'idle' | 'saving' | 'saved' | 'error';
  onRunSanityCheck?: () => void;
  isSanityChecking?: boolean;
  activeRubricKeys?: RubricKey[];
  rubricConfigs?: any[];
  noAiUsed?: boolean;
  onNoAiUsedChange?: (val: boolean) => void;
  noAiNote?: string;
  onNoAiNoteChange?: (val: string) => void;
  showValidationErrors?: boolean;
  validationFocusTarget?: RubricValidationFocusTarget | null;
}

export const AiRubricForm: React.FC<AiRubricFormProps> = ({
  scopes,
  isEditMode,
  isSupplementMode = false,
  onScopesChange,
  onPreviousStep,
  onCancel,
  onSubmit,
  onSupplementSubmit,
  isSubmittingPayload,
  autoSaveStatus = 'idle',
  onRunSanityCheck,
  isSanityChecking = false,
  activeRubricKeys,
  rubricConfigs,
  noAiUsed = false,
  onNoAiUsedChange,
  noAiNote = '',
  onNoAiNoteChange,
  showValidationErrors = false,
  validationFocusTarget = null,
}) => {
  const [activeScopeIdx, setActiveScopeIdx] = useState(0);
  const rubricKeys: RubricKey[] = useMemo(() => {
    if (activeRubricKeys && activeRubricKeys.length > 0) return activeRubricKeys;
    return getActiveRubricKeys(rubricConfigs);
  }, [activeRubricKeys, rubricConfigs]);

  const [activeKey, setActiveKey] = useState<RubricKey>(rubricKeys[0] || 'decomposition');
  const [blurredFields, setBlurredFields] = useState<Record<string, boolean>>({});
  const rubricDetailRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!rubricKeys.includes(activeKey)) {
      setActiveKey(rubricKeys[0] || 'decomposition');
    }
  }, [rubricKeys, activeKey]);

  useEffect(() => {
    if (!validationFocusTarget) return;
    const boundedScopeIdx = Math.max(0, Math.min(validationFocusTarget.scopeIdx, Math.max(0, scopes.length - 1)));
    setActiveScopeIdx(boundedScopeIdx);
    if (rubricKeys.includes(validationFocusTarget.rubricKey)) {
      setActiveKey(validationFocusTarget.rubricKey);
    }
    requestAnimationFrame(() => {
      rubricDetailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }, [validationFocusTarget]);

  const tabsContainerRef = useRef<HTMLDivElement | null>(null);
  const [isDraggingTabs, setIsDraggingTabs] = useState(false);
  const dragStartXRef = useRef(0);
  const scrollStartLeftRef = useRef(0);
  const hasMovedRef = useRef(false);

  // ── Scope helpers ──────────────────────────────────────────────────────────
  const safeIdx = Math.min(activeScopeIdx, scopes.length - 1);
  const currentScope = scopes[safeIdx];
  const declarations = currentScope?.declarations || makeDefaultDeclarations(rubricConfigs);

  // Wheel listener: chuyển con lăn chuột dọc (deltaY) thành cuộn ngang cho chuột cắm dây/chuột rời
  useEffect(() => {
    const el = tabsContainerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (el.scrollWidth > el.clientWidth && e.deltaY !== 0 && e.deltaX === 0) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  // Cuộn tab đang chọn vào tầm nhìn
  useEffect(() => {
    if (!tabsContainerRef.current) return;
    const activeTab = tabsContainerRef.current.children[safeIdx] as HTMLElement;
    if (activeTab && typeof activeTab.scrollIntoView === 'function') {
      activeTab.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
    }
  }, [safeIdx]);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !tabsContainerRef.current) return;
    setIsDraggingTabs(true);
    hasMovedRef.current = false;
    dragStartXRef.current = e.pageX;
    scrollStartLeftRef.current = tabsContainerRef.current.scrollLeft;
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDraggingTabs || !tabsContainerRef.current) return;
    const diff = e.pageX - dragStartXRef.current;
    if (Math.abs(diff) > 4) {
      hasMovedRef.current = true;
    }
    tabsContainerRef.current.scrollLeft = scrollStartLeftRef.current - diff;
  };

  const handleMouseUp = () => {
    setIsDraggingTabs(false);
  };

  const handleScopeTitleChange = (idx: number, val: string) => {
    const next = scopes.map((s, i) => i === idx ? { ...s, title: val, scope_title: val } : s);
    onScopesChange(next);
  };

  const handleScopeDescChange = (idx: number, val: string) => {
    const next = scopes.map((s, i) => i === idx ? { ...s, description: val, scope_description: val } : s);
    onScopesChange(next);
  };

  const handleAddScope = () => {
    const newScope = makeDefaultScope(scopes.length);
    onScopesChange([...scopes, newScope]);
    setActiveScopeIdx(scopes.length);
    setActiveKey(rubricKeys[0] || 'decomposition');
  };

  const handleRemoveScope = (idx: number) => {
    if (scopes.length <= 1) return;
    const confirmDelete = window.confirm(`Bạn có chắc chắn muốn xóa khai báo "${scopes[idx]?.title || `Khai báo ${idx + 1}`}" không?`);
    if (!confirmDelete) return;
    const next = scopes.filter((_, i) => i !== idx);
    onScopesChange(next);
    setActiveScopeIdx(Math.max(0, idx - 1));
  };

  const handlePrevScope = () => {
    if (safeIdx > 0) {
      setActiveScopeIdx(safeIdx - 1);
      setActiveKey(rubricKeys[0] || 'decomposition');
    }
  };

  const handleNextScope = () => {
    if (safeIdx < scopes.length - 1) {
      setActiveScopeIdx(safeIdx + 1);
      setActiveKey(rubricKeys[0] || 'decomposition');
    }
  };

  const handleDeclarationChange = (
    key: RubricKey,
    field: RubricFormField,
    value: string
  ) => {
    const meta = getRubricMeta(key, rubricConfigs);
    const next = scopes.map((s, i) => {
      if (i !== safeIdx) return s;
      const current = s.declarations[key] || getDefaultDeclarationItem(key, rubricConfigs);
      let updatedItem: AiDeclarationRubric = {
        ...current,
        rubricKey: key,
        criterion_key: meta.criterionKey,
        criterion_name: meta.title,
        title: meta.title,
        [field]: value as any,
        isModified: true,
      } as AiDeclarationRubric;

      if (field === 'aiTool') {
        if (isNoAiToolValue(value)) {
          updatedItem = {
            ...updatedItem,
            aiTool: 'No AI used (Self-written)',
            decision: 'SELF_WRITTEN_NO_AI',
            prompt: '',
            responseSummary: '',
          };
        } else if (current.decision === 'SELF_WRITTEN_NO_AI') {
          updatedItem = {
            ...updatedItem,
            decision: NOT_DECLARED_DECISION,
          };
        }
      }

      const hasContent = isRubricDeclaredComplete(updatedItem);
      updatedItem.isCompleted = hasContent;
      return { ...s, declarations: { ...s.declarations, [key]: updatedItem } };
    });
    onScopesChange(next);
  };

  const handleClearRubric = (key: RubricKey) => {
    const next = scopes.map((s, i) => {
      if (i !== safeIdx) return s;
      const meta = getRubricMeta(key, rubricConfigs);
      const resetItem: AiDeclarationRubric = {
        rubricKey: key,
        criterion_key: meta.criterionKey,
        criterion_name: meta.title,
        title: meta.title,
        description: meta.description,
        aiTool: '',
        decision: NOT_DECLARED_DECISION,
        prompt: '',
        responseSummary: '',
        reflection: '',
        isCompleted: false,
        isModified: false,
      } as AiDeclarationRubric;
      return { ...s, declarations: { ...s.declarations, [key]: resetItem } };
    });
    setBlurredFields((prev) => {
      const updated = { ...prev };
      const prefix = `${safeIdx}::${key}::`;
      Object.keys(updated).forEach((k) => {
        if (k.startsWith(prefix)) delete updated[k];
      });
      return updated;
    });
    onScopesChange(next);
  };

  const markFieldBlurred = (key: RubricKey, field: RubricFormField) => {
    const currentItem = declarations[key];
    if (!isRubricTouched(currentItem)) return;
    setBlurredFields((prev) => ({
      ...prev,
      [`${safeIdx}::${key}::${field}`]: true,
    }));
  };

  const activeMeta = getRubricMeta(activeKey, rubricConfigs);
  const activeItem = declarations[activeKey] || getDefaultDeclarationItem(activeKey, rubricConfigs);
  const ActiveIcon = activeMeta.icon;
  const isActiveNoAi = isNoAiToolValue(activeItem?.aiTool);

  const activeRawErrors = getRubricValidationErrors(activeItem);
  const isActiveFieldErrorVisible = (field: RubricFormField): boolean => {
    if (!activeRawErrors[field]) return false;
    return showValidationErrors || Boolean(blurredFields[`${safeIdx}::${activeKey}::${field}`]);
  };
  const activeVisibleErrors: Partial<Record<RubricFormField, string>> = {
    aiTool: isActiveFieldErrorVisible('aiTool') ? activeRawErrors.aiTool : undefined,
    decision: isActiveFieldErrorVisible('decision') ? activeRawErrors.decision : undefined,
    prompt: isActiveFieldErrorVisible('prompt') ? activeRawErrors.prompt : undefined,
    responseSummary: isActiveFieldErrorVisible('responseSummary') ? activeRawErrors.responseSummary : undefined,
    reflection: isActiveFieldErrorVisible('reflection') ? activeRawErrors.reflection : undefined,
  };

  const currentIdx = rubricKeys.indexOf(activeKey);
  const completedCount = rubricKeys.filter((k) => isRubricDeclaredComplete(declarations[k])).length;
  const modifiedCount = rubricKeys.filter((k) => declarations[k]?.isModified).length;

  const handleNextRubric = () => {
    if (currentIdx < rubricKeys.length - 1) {
      setActiveKey(rubricKeys[currentIdx + 1]);
    }
  };

  const handlePrevRubric = () => {
    if (currentIdx > 0) {
      setActiveKey(rubricKeys[currentIdx - 1]);
    }
  };

  const totalCompleted = scopes.reduce(
    (acc, s) => acc + rubricKeys.filter(k => isRubricDeclaredComplete(s.declarations[k])).length, 0
  );
  const totalRubrics = scopes.length * rubricKeys.length;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
        <div className="flex items-center gap-2 text-xs font-bold text-blue-600 tracking-wide uppercase">
          <Brain size={16} />
          <span>{isEditMode ? 'STEP 2: EDIT AI DECLARATIONS (MULTI-SCOPE)' : 'STEP 2: MULTI-SCOPE AI AUDIT (REQUIRED)'}</span>
        </div>
        {noAiUsed ? (
          <span className="text-[11px] text-emerald-700 border border-emerald-300 rounded-full px-3 py-1 font-bold bg-emerald-50 flex items-center gap-1">
            <ShieldCheck size={12} />
            <span>Zero-AI (Tự làm 100%)</span>
          </span>
        ) : (
          <span className="text-[11px] text-slate-500 border border-slate-200 rounded-full px-3 py-1 font-medium bg-slate-50">
            {totalCompleted} / {totalRubrics} Rubrics hoàn thành ({scopes.length} Khai báo)
          </span>
        )}
      </div>

      {/* ── ZERO-AI DECLARATION TOGGLE / CHECKBOX ── */}
      <div className={`p-4 rounded-2xl border transition-all ${
        noAiUsed
          ? 'bg-emerald-50/90 border-emerald-300 shadow-xs'
          : 'bg-slate-50/70 border-slate-200/90 hover:border-slate-300'
      }`}>
        <label className="flex items-start gap-3 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={Boolean(noAiUsed)}
            onChange={(e) => onNoAiUsedChange?.(e.target.checked)}
            className="mt-0.5 w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300 cursor-pointer shrink-0"
          />
          <div className="space-y-1">
            <div className="text-xs sm:text-sm font-bold text-slate-800 flex items-center gap-2 flex-wrap">
              <span>Tôi cam kết tự thực hiện 100% bài làm này mà không sử dụng bất kỳ công cụ AI nào (Zero-AI / No AI Used)</span>
              {noAiUsed && (
                <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full border border-emerald-300">
                  Zero-AI Active
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Chọn tùy chọn này nếu bạn hoàn toàn tự suy nghĩ, lập trình, kiểm thử và thiết kế giải pháp mà không dùng ChatGPT, Claude, GitHub Copilot hay bất kỳ trợ lý AI nào.
            </p>
          </div>
        </label>

        {/* KHI TICK CHỌN: Hiển thị Card xác nhận màu xanh ngọc (emerald) + ghi chú tùy chọn + lưu ý liêm chính */}
        {noAiUsed && (
          <div className="mt-4 pt-4 border-t border-emerald-200/80 space-y-3.5">
            <div className="flex items-start gap-3 bg-white p-3.5 rounded-xl border border-emerald-200 text-xs text-emerald-900 shadow-2xs">
              <ShieldCheck size={20} className="text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-bold text-emerald-800">
                  Bạn đã cam kết không sử dụng AI cho bài nộp này
                </div>
                <p className="text-emerald-700/90 leading-relaxed text-[11px]">
                  Toàn bộ mã nguồn/nội dung được thực hiện độc lập. Hệ thống sẽ mở khóa nộp bài ngay lập tức mà không yêu cầu bạn phải kê khai các Phase AI.
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Ghi chú thêm về tiến trình / phương pháp tự thực hiện (tùy chọn)
              </label>
              <textarea
                rows={3}
                value={noAiNote || ''}
                onChange={(e) => onNoAiNoteChange?.(e.target.value)}
                placeholder="Ví dụ: Tự nghiên cứu tài liệu môn học, tự viết mã nguồn và kiểm thử logic biên, không dùng công cụ sinh code AI..."
                className="saf-textarea text-xs bg-white border-emerald-200 focus:border-emerald-500 focus:ring-emerald-500/20"
              />
            </div>

            <div className="flex items-start gap-2.5 bg-amber-50/70 border border-amber-200 rounded-xl p-3 text-xs text-amber-900">
              <AlertTriangle size={15} className="text-amber-600 shrink-0 mt-0.5" />
              <p className="leading-relaxed text-[11px]">
                <strong>Lưu ý về Liêm chính Học thuật:</strong> Giảng viên có thể tiến hành phỏng vấn vấn đáp (Viva) trực tiếp để kiểm tra mức độ nắm vững mã nguồn, giải thuật và tính xác thực của cam kết này.
              </p>
            </div>
          </div>
        )}
      </div>

      {!noAiUsed && (
        <>
          {/* Edit Mode notice */}
          {isEditMode && modifiedCount > 0 && (
            <div className="bg-amber-50/70 border border-amber-200/80 rounded-xl p-3 flex items-center gap-2 text-xs text-amber-900">
              <Brain size={14} className="text-amber-600 shrink-0" />
              <span>Bạn đã chỉnh sửa <strong>{modifiedCount}</strong> tiêu chí trong phiên này.</span>
            </div>
          )}

          {/* ── SCOPE TABS & CONTROLS ─────────────────────────────────────────── */}
      <div className="bg-slate-50/80 p-3.5 rounded-2xl border border-slate-200/80 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Nút mũi tên cuộn sang trái */}
          <button
            type="button"
            onClick={() => {
              tabsContainerRef.current?.scrollBy({ left: -160, behavior: 'smooth' });
            }}
            className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-slate-800 hover:border-slate-300 transition cursor-pointer shrink-0"
            title="Cuộn sang trái"
          >
            <ChevronLeft size={14} />
          </button>

          {/* Tabs */}
          <div
            ref={tabsContainerRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            className={`flex items-center gap-1.5 overflow-x-auto pb-1.5 edux-tab-scroll flex-1 max-w-full ${
              isDraggingTabs ? 'is-dragging' : ''
            }`}
          >
            {scopes.map((scope, idx) => {
              const scopeCompleted = rubricKeys.filter(k => isRubricDeclaredComplete(scope.declarations[k])).length;
              const scopeHasError = showValidationErrors && rubricKeys.some((k) => {
                const d = scope.declarations?.[k];
                return isRubricTouched(d) && Object.keys(getRubricValidationErrors(d)).length > 0;
              });
              const isActive = idx === safeIdx;
              return (
                <button
                  key={scope.scopeId || scope.id || idx}
                  type="button"
                  onClick={() => {
                    if (hasMovedRef.current) return;
                    setActiveScopeIdx(idx);
                    setActiveKey(rubricKeys[0] || 'decomposition');
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0 border select-none ${
                    isActive
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                      : scopeHasError
                      ? 'bg-rose-50 text-rose-700 border-rose-300 hover:border-rose-400'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300 hover:text-indigo-600'
                  }`}
                >
                  {scopeHasError && (
                    <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" aria-hidden="true" />
                  )}
                  <span>{scope.scope_title || scope.title || `Khai báo ${idx + 1}`}</span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                    isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                  }`}>{scopeCompleted}/5</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={handleAddScope}
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-indigo-600 bg-indigo-50/80 hover:bg-indigo-100 border border-dashed border-indigo-300 transition cursor-pointer whitespace-nowrap shrink-0 select-none"
            >
              <Plus size={13} />
              <span>+ Thêm mục khai báo</span>
            </button>
          </div>

          {/* Nút mũi tên cuộn sang phải */}
          <button
            type="button"
            onClick={() => {
              tabsContainerRef.current?.scrollBy({ left: 160, behavior: 'smooth' });
            }}
            className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-slate-800 hover:border-slate-300 transition cursor-pointer shrink-0"
            title="Cuộn sang phải"
          >
            <ChevronRight size={14} />
          </button>

          {/* Quick Nav & Delete */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={safeIdx === 0}
              onClick={handlePrevScope}
              title="Khai báo trước"
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-white disabled:opacity-35 disabled:cursor-not-allowed text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft size={12} />
              <span>Khai báo trước</span>
            </button>

            <button
              type="button"
              disabled={safeIdx === scopes.length - 1}
              onClick={handleNextScope}
              title="Khai báo tiếp theo"
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-white disabled:opacity-35 disabled:cursor-not-allowed text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <span>Khai báo tiếp theo</span>
              <ArrowRight size={12} />
            </button>

            {scopes.length > 1 && (
              <button
                type="button"
                onClick={() => handleRemoveScope(safeIdx)}
                title="Xóa khai báo này"
                className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 transition cursor-pointer flex items-center gap-1 text-xs font-semibold"
              >
                <Trash2 size={13} />
                <span className="hidden sm:inline">Xóa khai báo</span>
              </button>
            )}
          </div>
        </div>

        {/* Scope title & description editor */}
        <div className="pt-2 border-t border-slate-200/70 grid grid-cols-1 md:grid-cols-12 gap-3 w-full min-w-0">
          <div className="md:col-span-4 min-w-0">
            <label className="saf-input-label">
              Tiêu đề phân rã / Khai báo <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={currentScope?.scope_title || currentScope?.title || ''}
              onChange={(e) => handleScopeTitleChange(safeIdx, e.target.value)}
              placeholder="ví dụ: Backend Architecture, Frontend UI..."
              className="saf-input text-xs font-semibold"
            />
          </div>
          <div className="md:col-span-8 min-w-0">
            <label className="saf-input-label">
              Mô tả phạm vi / kỹ thuật của module này
            </label>
            <textarea
              rows={2}
              value={currentScope?.scope_description || currentScope?.description || ''}
              onChange={(e) => handleScopeDescChange(safeIdx, e.target.value)}
              placeholder="Mô tả tóm tắt phạm vi kỹ thuật, công nghệ áp dụng cho khai báo này..."
              className="saf-textarea text-xs"
            />
          </div>
        </div>
      </div>


      {/* Note hướng dẫn khai báo linh hoạt */}
      <div className="bg-amber-50/70 border border-amber-200/80 text-slate-700 rounded-xl px-3.5 py-2.5 text-xs flex items-start gap-2.5 leading-relaxed">
        <Info size={15} className="text-amber-600 shrink-0 mt-0.5" />
        <p>
          <strong>Lưu ý khai báo:</strong> Chỉ cần khai báo ở những tiêu chí có sử dụng AI. Nếu bạn tự thực hiện thủ công hoàn toàn ở tiêu chí nào, hãy giữ nguyên trạng thái mặc định (<strong>Not Declared</strong>) và không cần điền thêm thông tin.
        </p>
      </div>

      <div className="grid grid-cols-12 gap-5 items-start w-full min-w-0">
        {/* Danh sách 5 Rubrics bên trái */}
        <div className="col-span-12 md:col-span-4 min-w-0 space-y-2">
          {rubricKeys.map((key, index) => {
            const meta = getRubricMeta(key, rubricConfigs);
            const item = declarations[key];
            const isActive = activeKey === key;
            const isTouched = isRubricTouched(item);
            const itemErrors = getRubricValidationErrors(item);
            const hasMissingFields = isTouched && Object.keys(itemErrors).length > 0;
            const hasBlurredError = (Object.keys(itemErrors) as RubricFormField[]).some(
              (f) => Boolean(blurredFields[`${safeIdx}::${key}::${f}`])
            );
            const isErrorState = hasMissingFields && (showValidationErrors || hasBlurredError);
            const isDone = isRubricDeclaredComplete(item) && !hasMissingFields;
            const isEdited = item?.isModified;
            const isPartially = isTouched && !isDone;

            return (
              <div
                key={key}
                onClick={() => setActiveKey(key)}
                className={`saf-rubric-item ${
                  isActive ? 'saf-rubric-item--active' : ''
                } ${
                  isErrorState ? 'saf-rubric-item--error border-rose-400' : ''
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-full font-bold text-xs flex items-center justify-center shrink-0 mt-0.5 ${
                    isErrorState
                      ? 'bg-rose-500 text-white'
                      : isDone
                      ? 'bg-emerald-500 text-white'
                      : isActive
                      ? 'bg-blue-600 text-white'
                      : isPartially
                      ? 'bg-amber-100 text-amber-700 border border-amber-300'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {isErrorState ? '!' : isDone ? <Check size={12} /> : index + 1}
                </span>

                <div className="leading-tight min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <div
                      className={`text-xs font-bold truncate ${
                        isErrorState
                          ? 'text-rose-800'
                          : isActive
                          ? 'text-blue-900'
                          : 'text-slate-700'
                      }`}
                    >
                      {meta.title}
                    </div>
                    {isErrorState && (
                      <span
                        className="w-2 h-2 rounded-full bg-rose-500 shrink-0"
                        title="Thiếu thông tin khai báo"
                      />
                    )}
                  </div>
                  <div className="flex items-center justify-between mt-1 gap-1.5">
                    <span
                      className={`text-[10px] uppercase font-semibold ${
                        isErrorState
                          ? 'text-rose-600 font-bold'
                          : isDone
                          ? 'text-emerald-600 font-bold'
                          : isEdited
                          ? 'text-amber-600 font-bold'
                          : isPartially
                          ? 'text-amber-500 font-medium'
                          : 'text-slate-400'
                      }`}
                    >
                      {isErrorState
                        ? 'THIẾU THÔNG TIN'
                        : isDone
                        ? (isNoAiToolValue(item?.aiTool) ? 'SELF-WRITTEN' : 'DECLARED')
                        : isEdited
                        ? 'EDITED'
                        : isPartially
                        ? 'INCOMPLETE'
                        : 'NOT DECLARED'}
                    </span>
                    <span className="text-[9px] text-slate-400 font-mono truncate">
                      {item?.aiTool || ''}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Form chi tiết bên phải */}
        <div
          ref={rubricDetailRef}
          className="col-span-12 md:col-span-8 min-w-0 bg-slate-50/70 border border-slate-200/80 rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 pb-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-sm shrink-0">
                <ActiveIcon size={20} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="text-xs font-bold text-slate-800">
                    {activeMeta.title}
                  </h4>
                  {activeItem?.isModified && (
                    <span className="bg-amber-100 text-amber-800 text-[9px] font-bold px-1.5 py-0.5 rounded">
                      Modified
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                  {activeMeta.description}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleClearRubric(activeKey)}
              disabled={!isRubricTouched(activeItem) && !(activeItem?.aiTool || '').trim() && !activeItem?.isModified}
              title="Đặt lại tiêu chí này về mặc định (Not Declared)"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-500 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 hover:border-rose-200 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
            >
              <RotateCcw size={12} />
              <span>Clear</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="saf-input-label">
                AI Tool Used <span className="text-rose-500">*</span>
              </label>
              <AiToolSelector
                key={`${safeIdx}-${activeKey}-tool`}
                rubricKey={`${safeIdx}-${activeKey}`}
                value={activeItem?.aiTool || ''}
                hasError={Boolean(activeVisibleErrors.aiTool)}
                onBlur={() => markFieldBlurred(activeKey, 'aiTool')}
                onChange={(val) =>
                  handleDeclarationChange(activeKey, 'aiTool', val)
                }
              />
              {activeVisibleErrors.aiTool && (
                <p className="text-xs text-rose-600 mt-1">{activeVisibleErrors.aiTool}</p>
              )}
            </div>

            {!isActiveNoAi ? (
              <div>
                <label className="saf-input-label">
                  Your Decision <span className="text-rose-500">*</span>
                </label>
                <AiDecisionSelector
                  key={`${safeIdx}-${activeKey}-decision`}
                  rubricKey={`${safeIdx}-${activeKey}`}
                  value={activeItem?.decision || NOT_DECLARED_DECISION}
                  hasError={Boolean(activeVisibleErrors.decision)}
                  onBlur={() => markFieldBlurred(activeKey, 'decision')}
                  onChange={(val) =>
                    handleDeclarationChange(activeKey, 'decision', val)
                  }
                />
                {activeVisibleErrors.decision && (
                  <p className="text-xs text-rose-600 mt-1">{activeVisibleErrors.decision}</p>
                )}
              </div>
            ) : (
              <div className="flex items-end">
                <div className="w-full px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-medium flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
                  <span>Tự thực hiện 100% — Không sử dụng AI</span>
                </div>
              </div>
            )}
          </div>

          {!isActiveNoAi && (
            <>
              <div>
                <label className="saf-input-label">
                  Prompt / Input Used <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={2}
                  value={activeItem?.prompt || ''}
                  onChange={(e) =>
                    handleDeclarationChange(activeKey, 'prompt', e.target.value)
                  }
                  onBlur={() => markFieldBlurred(activeKey, 'prompt')}
                  placeholder={activeMeta.placeholderPrompt}
                  className={`saf-textarea ${
                    activeVisibleErrors.prompt ? 'saf-textarea--error border-rose-500 bg-rose-50/30' : ''
                  }`}
                />
                {activeVisibleErrors.prompt && (
                  <p className="text-xs text-rose-600 mt-1">{activeVisibleErrors.prompt}</p>
                )}
              </div>

              <div>
                <label className="saf-input-label">
                  AI Response Summary <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={2}
                  value={activeItem?.responseSummary || ''}
                  onChange={(e) =>
                    handleDeclarationChange(activeKey, 'responseSummary', e.target.value)
                  }
                  onBlur={() => markFieldBlurred(activeKey, 'responseSummary')}
                  placeholder={activeMeta.placeholderResponse}
                  className={`saf-textarea ${
                    activeVisibleErrors.responseSummary ? 'saf-textarea--error border-rose-500 bg-rose-50/30' : ''
                  }`}
                />
                {activeVisibleErrors.responseSummary && (
                  <p className="text-xs text-rose-600 mt-1">{activeVisibleErrors.responseSummary}</p>
                )}
              </div>
            </>
          )}

          <div>
            <label className="saf-input-label">
              Student Self-Reflection & Evaluation{' '}
              <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={3}
              value={activeItem?.reflection || ''}
              onChange={(e) =>
                handleDeclarationChange(activeKey, 'reflection', e.target.value)
              }
              onBlur={() => markFieldBlurred(activeKey, 'reflection')}
              placeholder={
                isActiveNoAi
                  ? 'Mô tả ngắn gọn cách bạn tự phân tích, thiết kế hoặc kiểm chứng phần này...'
                  : 'Mô tả cách bạn đánh giá, chỉnh sửa và kiểm chứng kết quả từ AI...'
              }
              className={`saf-textarea ${
                activeVisibleErrors.reflection ? 'saf-textarea--error border-rose-500 bg-rose-50/30' : ''
              }`}
            />
            {activeVisibleErrors.reflection && (
              <p className="text-xs text-rose-600 mt-1">{activeVisibleErrors.reflection}</p>
            )}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-200/60">
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={handlePrevRubric}
              className="saf-btn-nav"
            >
              <ChevronDown size={14} className="rotate-90" />
              <span>Previous Rubric</span>
            </button>

            <button
              type="button"
              disabled={currentIdx === rubricKeys.length - 1}
              onClick={handleNextRubric}
              className="saf-btn-nav"
            >
              <span>Next Rubric</span>
              <ChevronDown size={14} className="-rotate-90" />
            </button>
          </div>
        </div>
      </div>
      </>
      )}

      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-slate-100">
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <button
            type="button"
            onClick={onPreviousStep}
            className="saf-btn-outline"
          >
            <ArrowLeft size={14} />
            <span>Quay lại tệp</span>
          </button>

          <button
            type="button"
            onClick={onCancel}
            className="saf-btn-outline"
          >
            Hủy
          </button>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
          <button
            type="button"
            disabled={isSubmittingPayload}
            onClick={isSupplementMode && onSupplementSubmit ? onSupplementSubmit : onSubmit}
            className="saf-btn-dark"
          >
            {isSubmittingPayload ? (
              <>
                <RefreshCw size={14} className="animate-spin" />
                <span>
                  {isSupplementMode
                    ? 'Đang lưu bổ sung...'
                    : isEditMode
                    ? (noAiUsed ? 'Đang cập nhật (Zero-AI)...' : 'Đang cập nhật bài nộp...')
                    : (noAiUsed ? 'Đang nộp bài (Zero-AI)...' : 'Đang nộp bài...')}
                </span>
              </>
            ) : (
              <>
                <span>
                  {noAiUsed
                    ? (isSupplementMode ? 'Lưu cam kết Zero-AI' : isEditMode ? 'Cập nhật bài nộp (Zero-AI)' : 'Nộp bài chính thức (Zero-AI)')
                    : (isSupplementMode ? 'Lưu bổ sung khai báo AI' : isEditMode ? 'Cập nhật bài nộp & Khai báo AI' : 'Nộp bài chính thức (Submit Final)')
                  }
                </span>
                <CheckCircle2 size={14} className="text-emerald-400" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ==========================================================================
   8b. SUB-COMPONENT: PRE-SUBMISSION AI SANITY FEEDBACK PANEL
   ========================================================================== */

interface PreSubmissionSanityPanelProps {
  result: SanityCheckResult;
  isSanityChecking?: boolean;
  onReRun?: () => void;
  onClose: () => void;
}

export const PreSubmissionSanityPanel: React.FC<PreSubmissionSanityPanelProps> = ({
  result: sanityData,
  isSanityChecking: isLoadingSanity = false,
  onReRun: handleReRunSanityCheck,
  onClose,
}) => {
  return (
    <div className="mb-6 rounded-2xl border border-indigo-100/80 bg-gradient-to-b from-white to-slate-50/40 shadow-xs p-5 transition-all">
      {/* Card Header */}
      <div className="flex items-center justify-between pb-3.5 border-b border-slate-100 gap-2">
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="w-7 h-7 rounded-lg bg-purple-50 border border-purple-100 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4 text-purple-600"/>
          </div>
          <h4 className="text-sm font-semibold text-slate-800 tracking-tight">
            Kết quả Pre-Check Sanity
          </h4>
          <span className="inline-flex items-center text-[11px] font-medium text-purple-700 bg-purple-50 border border-purple-200/60 px-2.5 py-0.5 rounded-full">
            Formative Feedback • Không tính điểm
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {handleReRunSanityCheck && (
            <button
              type="button"
              onClick={handleReRunSanityCheck}
              disabled={isLoadingSanity}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-purple-700 hover:bg-purple-50/60 border border-slate-200 rounded-lg transition cursor-pointer disabled:opacity-50"
              title="Kiểm tra lại sau khi bạn đã chỉnh sửa file hoặc nội dung khai báo"
            >
              <RotateCcw className={`w-3 h-3 ${isLoadingSanity ? 'animate-spin' : ''}`} />
              <span>{isLoadingSanity ? 'Đang kiểm tra...' : 'Kiểm tra lại'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-md transition cursor-pointer"
            title="Đóng nhận xét"
          >
            <X className="w-4 h-4"/>
          </button>
        </div>
      </div>

      {/* Content Sections */}
      <div className="mt-3.5 space-y-3">
        {/* 1. Trạng thái độ khớp đề bài */}
        <div className={`p-3 rounded-xl border flex items-start gap-2.5 ${
          sanityData.relevance_status === 'MATCH'
            ? 'bg-emerald-50/60 border-emerald-100 text-emerald-950'
            : 'bg-amber-50/60 border-amber-100 text-amber-950'
        }`}>
          {sanityData.relevance_status === 'MATCH' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"/>
          ) : (
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5"/>
          )}
          <div className="text-xs leading-relaxed">
            <span className="font-semibold">
              {sanityData.relevance_status === 'MATCH' ? 'Độ khớp đề bài: Đạt yêu cầu' : 'Độ khớp đề bài: Cần đối soát lại'}
            </span>
            {sanityData.relevance_reason && (
              <span className="text-slate-600 ml-1">({sanityData.relevance_reason})</span>
            )}
          </div>
        </div>

        {/* 2. Điểm cần lưu ý */}
        {sanityData.diagnostic_warnings && sanityData.diagnostic_warnings.length > 0 && (
          <div className="bg-white rounded-xl border border-slate-100 p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
            <div className="flex items-center gap-1.5 mb-2">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0"/>
              <span className="text-xs font-semibold text-slate-800">
                Điểm cần lưu ý trước khi chốt nộp:
              </span>
            </div>
            <div className="space-y-1.5 pl-5">
              {sanityData.diagnostic_warnings.map((warn: string, idx: number) => (
                <div key={idx} className="relative text-xs text-slate-600 leading-relaxed before:content-['•'] before:absolute before:-left-3 before:text-amber-500 before:font-bold">
                  {warn}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 3. Gợi ý nhanh */}
        {sanityData.micro_suggestions && sanityData.micro_suggestions.length > 0 && (
          <div className="p-3.5 rounded-xl border border-amber-200/70 bg-gradient-to-r from-amber-50/50 via-white to-amber-50/20 text-xs">
            <div className="flex items-start gap-2.5">
              <div className="w-5 h-5 rounded-md bg-amber-100/80 flex items-center justify-center shrink-0 mt-0.5">
                <Lightbulb className="w-3.5 h-3.5 text-amber-700"/>
              </div>
              <div className="text-slate-700 leading-relaxed">
                <span className="font-semibold text-slate-900 mr-1">Gợi ý nhanh:</span>
                {Array.isArray(sanityData.micro_suggestions)
                  ? sanityData.micro_suggestions.join(' ')
                  : sanityData.micro_suggestions}
              </div>
            </div>
          </div>
        )}

        {/* Footer Chú thích */}
        <div className="pt-2 flex items-center gap-1.5 text-[11px] text-slate-400">
          <Info className="w-3.5 h-3.5 shrink-0"/>
          <span>Đây là nhận xét tham khảo từ AI, không ảnh hưởng điểm số và không chặn quyền nộp bài của bạn.</span>
        </div>
      </div>
    </div>
  );
};

/* ==========================================================================
   9. MAIN CONTAINER: STUDENT ASSIGNMENT FLOW ORCHESTRATOR
   ========================================================================== */

interface StudentAssignmentFlowProps {
  initialAssignment?: Assignment;
  initialSubmission?: SubmissionData;
  onBackToCourse?: () => void;
  onSubmitApiHandler?: (payload: {
    assignmentId: string;
    file: File | SubmissionFile;
    declarations: Record<RubricKey, AiDeclarationRubric>;
    scopes?: AiScope[];
    isEdit: boolean;
    isDraft?: boolean;
    no_ai_used?: boolean;
    no_ai_note?: string;
  }) => Promise<boolean>;
  onSaveDraftApiHandler?: (payload: {
    assignmentId: string;
    file: File | SubmissionFile;
    declarations: Record<RubricKey, AiDeclarationRubric>;
    scopes?: AiScope[];
    isEdit: boolean;
    isDraft?: boolean;
    no_ai_used?: boolean;
    no_ai_note?: string;
  }) => Promise<boolean>;
  onSaveDraftFile?: (file: File, onUploadProgress?: (progressEvent: any) => void) => Promise<any>;
  onRemoveDraftFile?: () => Promise<any>;
  onSaveDraftDeclarations?: (payload: { scopes?: any[]; declarations?: any; note?: string; no_ai_used?: boolean; no_ai_note?: string }) => Promise<any>;
  onSupplementDeclarations?: (payload: { scopes?: any[]; declarations?: any; note?: string; no_ai_used?: boolean; no_ai_note?: string }) => Promise<any>;
  onRunSanityCheck?: (payload: { scopes?: any[]; ai_declarations?: any }) => Promise<any>;
  rightColumnExtra?: React.ReactNode;
}

export const EMPTY_SUBMISSION_STATE: SubmissionData = {
  status: 'No submission',
  submittedAt: null,
  file: null,
  declarations: INITIAL_DECLARATIONS,
};

export default function StudentAssignmentFlow({
  initialAssignment = DEFAULT_ASSIGNMENT,
  initialSubmission = null,
  onBackToCourse,
  onSubmitApiHandler,
  onSaveDraftApiHandler,
  onSaveDraftFile,
  onRemoveDraftFile,
  onSaveDraftDeclarations,
  onSupplementDeclarations,
  onRunSanityCheck,
  rightColumnExtra,
}: StudentAssignmentFlowProps) {
  const navigate = useNavigate();
  const location = useLocation();

  // State Machine Quản lý 2 Chế độ chính
  const [viewMode, setViewMode] = useState<ViewMode>('VIEW_STATUS');
  const [formStep, setFormStep] = useState<FormStep>(1);

  // Core Data States
  const [assignment, setAssignment] = useState<Assignment>(initialAssignment);
  const [submission, setSubmission] = useState<SubmissionData>(initialSubmission || EMPTY_SUBMISSION_STATE);

  const effectiveClassId =
    assignment?.classId ||
    assignment?.class_id ||
    (assignment as any)?.class?.id ||
    (initialAssignment as any)?.classId ||
    (initialAssignment as any)?.class_id ||
    location?.state?.classId ||
    location?.state?.class_id ||
    (assignment as any)?.course_id ||
    (assignment as any)?.courseId;

  const handleBackToCourseNavigation = () => {
    if (onBackToCourse) {
      onBackToCourse();
      return;
    }
    if (effectiveClassId) {
      navigate(`/student/classes/${effectiveClassId}`);
    } else {
      navigate('/student/classes');
    }
  };

  const activeRubricKeys = useMemo(() => {
    return getActiveRubricKeys(assignment?.rubric_configs || (assignment as any)?.rubricConfigs);
  }, [assignment?.rubric_configs, (assignment as any)?.rubricConfigs]);

  // Silent Auto-Save States
  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const debounceTimerRef = useRef<any>(null);

  // Pre-Submission AI Sanity Check States
  const [isSanityChecking, setIsSanityChecking] = useState(false);
  const [sanityCheckResult, setSanityCheckResult] = useState<SanityCheckResult | null>(null);
  const [showSanityPanel, setShowSanityPanel] = useState(false);

  // Dọn dẹp debounce timer khi unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  // Zero-AI Declaration States
  const [noAiUsed, setNoAiUsed] = useState<boolean>(Boolean(initialSubmission?.no_ai_used || initialSubmission?.noAiUsed));
  const [noAiNote, setNoAiNote] = useState<string>(initialSubmission?.no_ai_note || initialSubmission?.noAiNote || '');

  // Sync state with incoming props
  React.useEffect(() => {
    if (initialAssignment) {
      setAssignment(initialAssignment);
    }
  }, [initialAssignment]);

  React.useEffect(() => {
    if (initialSubmission) {
      setSubmission(initialSubmission);
      setDraftFile(initialSubmission.file);
      setNoAiUsed(Boolean(initialSubmission.no_ai_used || initialSubmission.noAiUsed));
      setNoAiNote(initialSubmission.no_ai_note || initialSubmission.noAiNote || '');
      if (initialSubmission.declarations) {
        setDraftDeclarations(initialSubmission.declarations);
      }
      if (initialSubmission.scopes && initialSubmission.scopes.length > 0) {
        setDraftScopes(initialSubmission.scopes);
      }
    } else {
      setSubmission(EMPTY_SUBMISSION_STATE);
      setDraftFile(null);
      setNoAiUsed(false);
      setNoAiNote('');
      setDraftDeclarations(INITIAL_DECLARATIONS);
      setDraftScopes(getInitialScopes(EMPTY_SUBMISSION_STATE));
    }
  }, [initialSubmission]);

  const isResubmitRequested =
    submission?.status?.toLowerCase() === 'resubmission_requested' ||
    submission?.status?.toLowerCase() === 'resubmit_requested' ||
    submission?.status?.toLowerCase() === 'resubmit requested' ||
    submission?.status?.toLowerCase() === 'resubmission requested';

  const isGraded = !isResubmitRequested && Boolean(
    submission?.status?.toUpperCase() === 'GRADED' ||
    (submission?.score !== null && submission?.score !== undefined) ||
    (submission?.grade?.score !== null && submission?.grade?.score !== undefined)
  );

  // Edit Mode Flag: true nếu bài đã nộp trước đó (và chưa bị khóa chấm điểm)
  const isEditMode = (submission.status === 'Submitted' || isResubmitRequested) && !isGraded;

  // Tự động giữ sinh viên ở VIEW_STATUS khi bài đã được chấm điểm
  useEffect(() => {
    if (isGraded && viewMode !== 'VIEW_STATUS') {
      setViewMode('VIEW_STATUS');
      setFormStep(1);
    }
  }, [isGraded, viewMode]);

  // Kiểm tra hạn nộp bài
  const isDeadlinePassed = Boolean(assignment.deadlineRaw && new Date() > new Date(assignment.deadlineRaw));
  // Khi GV đã yêu cầu nộp lại, bỏ qua kiểm tra hạn nộp
  const isLateBlocked = !isResubmitRequested && isDeadlinePassed && assignment.allowLateSubmission === false;

  // Supplement AI Declaration Mode (GV bật yêu cầu AI sau khi sinh viên đã nộp)
  const [isSupplementMode, setIsSupplementMode] = useState<boolean>(false);

  const hasCompletedDeclarations = useMemo(() => {
    if (!submission) return false;
    const scopes = submission.scopes;
    if (Array.isArray(scopes) && scopes.length > 0) {
      return scopes.some(s =>
        activeRubricKeys.some(k => isRubricDeclaredComplete(s?.declarations?.[k]))
      );
    }
    const decs = submission.declarations;
    if (decs && typeof decs === 'object') {
      return activeRubricKeys.some(k => isRubricDeclaredComplete(decs[k]));
    }
    return false;
  }, [submission, activeRubricKeys]);

  const isPendingAiSupplement = Boolean(
    !isGraded &&
    (submission.status === 'Submitted' || isResubmitRequested) &&
    submission.file &&
    assignment.aiDeclarationRequired !== false &&
    !hasCompletedDeclarations &&
    !submission.no_ai_used &&
    !submission.noAiUsed
  );

  // Draft States trong Form
  const [draftFile, setDraftFile] = useState<SubmissionFile | null>(submission.file);
  const [draftRawFile, setDraftRawFile] = useState<File | null>(null);
  const [draftDeclarations, setDraftDeclarations] = useState<
    Record<RubricKey, AiDeclarationRubric>
  >(submission.declarations);

  // Multi-Scope draft
  const getInitialScopes = (sub: SubmissionData): AiScope[] => {
    if (sub.scopes && sub.scopes.length > 0) return sub.scopes;
    // Migrate legacy single-scope to multi-scope
    return [{
      scopeId: 'scope-default',
      title: 'Khai báo chung',
      scope_title: 'Khai báo chung',
      description: '',
      scope_description: '',
      declarations: sub.declarations || makeDefaultDeclarations(assignment?.rubric_configs || (assignment as any)?.rubricConfigs),
    }];
  };

  const [draftScopes, setDraftScopes] = useState<AiScope[]>(getInitialScopes(submission));

  // Loading, Toast, Confirmation Modal States
  const [isSubmittingPayload, setIsSubmittingPayload] = useState(false);
  const [showSubmitConfirmModal, setShowSubmitConfirmModal] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showRubricValidation, setShowRubricValidation] = useState(false);
  const [validationFocusTarget, setValidationFocusTarget] = useState<RubricValidationFocusTarget | null>(null);

  const validateTouchedRubrics = (): { isValid: boolean; completedCount: number } => {
    const scopesToCheck =
      draftScopes && draftScopes.length > 0
        ? draftScopes
        : [{ scopeId: 'default', title: 'Khai báo chung', description: '', declarations: draftDeclarations }];

    let completedCount = 0;
    let firstInvalidTarget: RubricValidationFocusTarget | null = null;

    scopesToCheck.forEach((s, scopeIdx) => {
      activeRubricKeys.forEach((k) => {
        const item = s?.declarations?.[k];
        if (isRubricTouched(item)) {
          const errors = getRubricValidationErrors(item);
          if (Object.keys(errors).length > 0) {
            if (!firstInvalidTarget) {
              firstInvalidTarget = {
                scopeIdx,
                rubricKey: k,
                timestamp: Date.now(),
              };
            }
            return;
          }
        }
        if (isRubricDeclaredComplete(item)) {
          completedCount++;
        }
      });
    });

    if (firstInvalidTarget) {
      setShowRubricValidation(true);
      setValidationFocusTarget(firstInvalidTarget);
      return { isValid: false, completedCount };
    }

    return { isValid: true, completedCount };
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  const handleOpenForm = () => {
    if (isGraded) {
      alert('Bài nộp này đã được giảng viên chấm điểm chính thức, không thể chỉnh sửa hoặc nộp lại.');
      return;
    }
    if (isLateBlocked && !isResubmitRequested) {
      alert('Hạn nộp bài đã kết thúc và bài tập này không cho phép nộp muộn!');
      return;
    }

    setIsSupplementMode(false);
    // Populate draft state from existing submission
    setDraftFile(submission.file);
    setDraftRawFile(null);
    
    // Deep clone declarations
    const rConfigs = assignment?.rubric_configs || (assignment as any)?.rubricConfigs;
    const clonedDeclarations = {} as Record<RubricKey, AiDeclarationRubric>;
    const keys: RubricKey[] = activeRubricKeys;
    keys.forEach(k => {
      clonedDeclarations[k] = {
        ...(submission.declarations?.[k] || getDefaultDeclarationItem(k, rConfigs)),
        isModified: false,
      };
    });
    setDraftDeclarations(clonedDeclarations);

    // Clone scopes
    setDraftScopes(getInitialScopes(submission).map(s => ({
      ...s,
      declarations: Object.fromEntries(
        keys.map(k => [k, { ...(s.declarations[k] || getDefaultDeclarationItem(k, rConfigs)), isModified: false }])
      ) as Record<RubricKey, AiDeclarationRubric>,
    })));

    setShowRubricValidation(false);
    setValidationFocusTarget(null);
    setFormStep(1);
    setViewMode('FORM');
  };

  const handleStartSupplementAi = () => {
    if (isGraded) {
      alert('Bài nộp này đã được giảng viên chấm điểm chính thức, không thể chỉnh sửa hoặc nộp lại.');
      return;
    }
    setIsSupplementMode(true);
    setDraftFile(submission.file);
    setDraftRawFile(null);

    const rConfigs = assignment?.rubric_configs || (assignment as any)?.rubricConfigs;
    const clonedDeclarations = {} as Record<RubricKey, AiDeclarationRubric>;
    const keys: RubricKey[] = activeRubricKeys;
    keys.forEach(k => {
      clonedDeclarations[k] = {
        ...(submission.declarations?.[k] || getDefaultDeclarationItem(k, rConfigs)),
        isModified: false,
      };
    });
    setDraftDeclarations(clonedDeclarations);

    setDraftScopes(getInitialScopes(submission).map(s => ({
      ...s,
      declarations: Object.fromEntries(
        keys.map(k => [k, { ...(s.declarations[k] || getDefaultDeclarationItem(k, rConfigs)), isModified: false }])
      ) as Record<RubricKey, AiDeclarationRubric>,
    })));

    setShowRubricValidation(false);
    setValidationFocusTarget(null);
    setFormStep(2);
    setViewMode('FORM');
  };

  const handleCancelForm = () => {
    setIsSupplementMode(false);
    setShowRubricValidation(false);
    setValidationFocusTarget(null);
    setViewMode('VIEW_STATUS');
    setFormStep(1);
  };

  const handleSupplementSubmit = async () => {
    let completedCount = 0;
    if (!noAiUsed) {
      const validation = validateTouchedRubrics();
      if (!validation.isValid) {
        showToast('⚠️ Vui lòng điền đầy đủ thông tin ở các tiêu chí Rubric đang được đánh dấu đỏ.');
        return;
      }
      completedCount = validation.completedCount;
    }

    const minRequired = assignment.minAiInteractions || 1;
    if (!noAiUsed && completedCount < minRequired) {
      alert(`Bài tập yêu cầu hoàn thiện tối thiểu ${minRequired} tiêu chí khai báo AI tương tác trước khi lưu bổ sung! (Hiện có: ${completedCount})`);
      return;
    }

    try {
      setIsSubmittingPayload(true);
      const payloadScopes = normalizeScopesForPayload(draftScopes);
      const payloadDeclarations = normalizeDeclarationsForPayload(draftDeclarations);
      const notePayload = JSON.stringify({
        version: '2.0',
        scopes: payloadScopes,
        declarations: payloadDeclarations,
        isSupplement: true,
        no_ai_used: noAiUsed,
        no_ai_note: noAiNote,
        savedAt: new Date().toISOString(),
      });

      if (onSupplementDeclarations) {
        await onSupplementDeclarations({
          scopes: payloadScopes,
          declarations: payloadDeclarations,
          note: notePayload,
          no_ai_used: noAiUsed,
          no_ai_note: noAiNote,
        });
      } else {
        await SubmissionService.supplementDeclarations(assignment.id, {
          scopes: payloadScopes,
          ai_declarations: payloadDeclarations,
          note: notePayload,
          no_ai_used: noAiUsed,
          no_ai_note: noAiNote,
        });
      }

      const totalPossible = Math.max(1, activeRubricKeys.length);
      const calculatedScore = noAiUsed
        ? 100
        : Math.min(
            100,
            Math.max(60, Math.round((completedCount / totalPossible) * 35 + 65))
          );

      const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);

      setSubmission(prev => ({
        ...prev,
        scopes: draftScopes,
        declarations: draftDeclarations,
        no_ai_used: noAiUsed,
        no_ai_note: noAiNote,
        noAiUsed: noAiUsed,
        noAiNote: noAiNote,
        transparencyScore: calculatedScore,
        lastEditedAt: nowStr,
      }));

      setIsSupplementMode(false);
      setViewMode('VIEW_STATUS');
      setFormStep(1);

      showToast(
        'Bổ sung khai báo AI thành công! Thời gian nộp bài ban đầu của bạn được giữ nguyên.'
      );
    } catch (err: any) {
      console.error('Supplement AI declaration error:', err);
      alert('Không thể lưu bổ sung khai báo AI: ' + (err?.message || 'Lỗi kết nối'));
    } finally {
      setIsSubmittingPayload(false);
    }
  };

  // Pre-Submission AI Sanity Check (Chẩn đoán nhanh bài làm bằng AI)
  const handleRunSanityCheck = async () => {
    // 1. Kiểm tra đã có file bài làm chưa
    if (!draftFile && !draftRawFile && !submission.file) {
      showToast('⚠️ Vui lòng tải lên tệp bài làm trước khi kiểm tra nhanh bằng AI.');
      return;
    }

    try {
      setIsSanityChecking(true);
      const payload = {
        scopes: draftScopes,
        ai_declarations: draftDeclarations,
      };

      let resData: any;
      if (onRunSanityCheck) {
        resData = await onRunSanityCheck(payload);
      } else {
        const response = await SubmissionService.runSanityCheck(assignment.id, payload);
        resData = response?.data || response;
      }

      const result: SanityCheckResult = resData?.data || resData;
      setSanityCheckResult(result);
      setShowSanityPanel(true);
      showToast('✨ Đã hoàn thành chẩn đoán bài làm bằng AI.');
    } catch (error: any) {
      console.error('Error during pre-submission sanity check:', error);
      const errorMsg =
        error?.response?.data?.message ||
        error?.message ||
        'Không thể kiểm tra bài làm bằng AI lúc này. Vui lòng thử lại sau.';
      alert(errorMsg);
    } finally {
      setIsSanityChecking(false);
    }
  };

  // Tự động tải file và Silent Auto-Save lên server ngay khi chọn/kéo thả file
  const handleAutoSaveDraftFile = async (file: File) => {
    setDraftRawFile(file);
    const tempFileMeta: SubmissionFile = {
      name: file.name,
      size: file.size,
      type: file.type,
      lastModified: file.lastModified,
    };
    setDraftFile(tempFileMeta);
    setIsUploadingFile(true);
    setAutoSaveStatus('saving');
    setUploadProgress(0);

    try {
      const progressHandler = (progressEvent: any) => {
        if (progressEvent.total) {
          setUploadProgress(Math.round((progressEvent.loaded * 100) / progressEvent.total));
        }
      };

      let res: any;
      if (onSaveDraftFile) {
        res = await onSaveDraftFile(file, progressHandler);
      } else {
        res = await SubmissionService.saveDraftFile(assignment.id, file, progressHandler);
      }

      const savedFile = res?.data?.file || res?.data?.files?.[0];
      const finalFileMeta: SubmissionFile = {
        name: savedFile?.name || file.name,
        size: savedFile?.size || file.size,
        type: savedFile?.type || file.type,
        lastModified: file.lastModified,
        url: savedFile?.url,
      };

      setDraftFile(finalFileMeta);
      setSubmission((prev) => ({
        ...prev,
        id: res?.data?.submission_id || prev.id,
        status: prev.status === 'Submitted' || prev.status === 'Graded' ? prev.status : 'Draft',
        file: finalFileMeta,
      }));
      setAutoSaveStatus('saved');
    } catch (err: any) {
      console.error('Silent file auto-save failed:', err);
      setAutoSaveStatus('error');
    } finally {
      setIsUploadingFile(false);
      setUploadProgress(null);
    }
  };

  // Tự động xóa file trong draft ngầm
  const handleAutoRemoveDraftFile = async () => {
    setDraftFile(null);
    setDraftRawFile(null);
    setAutoSaveStatus('saving');

    try {
      if (onRemoveDraftFile) {
        await onRemoveDraftFile();
      } else {
        await SubmissionService.removeDraftFile(assignment.id);
      }
      setSubmission((prev) => ({ ...prev, file: null }));
      setAutoSaveStatus('saved');
    } catch (err: any) {
      console.warn('Remove draft file failed:', err);
      setAutoSaveStatus('saved');
    }
  };

  // Debounce Auto-Save Text Khai báo AI (1.5 giây sau khi dừng gõ)
  const triggerSaveDraftDeclarations = (
    nextScopes: AiScope[],
    currentNoAiUsed: boolean,
    currentNoAiNote: string
  ) => {
    setAutoSaveStatus('saving');

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(async () => {
      try {
        const notePayload = JSON.stringify({
          version: '2.0',
          scopes: nextScopes,
          declarations: nextScopes[0]?.declarations || draftDeclarations,
          isDraft: true,
          no_ai_used: currentNoAiUsed,
          no_ai_note: currentNoAiNote,
          savedAt: new Date().toISOString(),
        });

        if (onSaveDraftDeclarations) {
          await onSaveDraftDeclarations({
            scopes: nextScopes,
            declarations: nextScopes[0]?.declarations || draftDeclarations,
            note: notePayload,
            no_ai_used: currentNoAiUsed,
            no_ai_note: currentNoAiNote,
          });
        } else {
          await SubmissionService.saveDraftDeclarations(assignment.id, {
            scopes: nextScopes,
            ai_declarations: nextScopes[0]?.declarations || draftDeclarations,
            note: notePayload,
            no_ai_used: currentNoAiUsed,
            no_ai_note: currentNoAiNote,
          });
        }

        setAutoSaveStatus('saved');
        setSubmission((prev) => ({
          ...prev,
          status: prev.status === 'Submitted' || prev.status === 'Graded' ? prev.status : 'Draft',
          scopes: nextScopes,
          declarations: nextScopes[0]?.declarations || draftDeclarations,
          no_ai_used: currentNoAiUsed,
          no_ai_note: currentNoAiNote,
          noAiUsed: currentNoAiUsed,
          noAiNote: currentNoAiNote,
        }));
      } catch (err) {
        console.error('Debounce auto-save declarations failed:', err);
        setAutoSaveStatus('error');
      }
    }, 1500);
  };

  const handleScopesChangeWithDebounce = (nextScopes: AiScope[]) => {
    setDraftScopes(nextScopes);
    if (nextScopes[0]?.declarations) {
      setDraftDeclarations(nextScopes[0].declarations);
    }
    triggerSaveDraftDeclarations(nextScopes, noAiUsed, noAiNote);
  };

  const handleToggleNoAiUsed = (checked: boolean) => {
    setNoAiUsed(checked);
    if (checked) {
      setShowRubricValidation(false);
      setValidationFocusTarget(null);
    }
    triggerSaveDraftDeclarations(draftScopes, checked, noAiNote);
  };

  const handleChangeNoAiNote = (note: string) => {
    setNoAiNote(note);
    triggerSaveDraftDeclarations(draftScopes, noAiUsed, note);
  };

  // 2. Kích hoạt Modal xác nhận nộp bài chính thức
  const handleTriggerSubmitFinal = () => {
    if (isLateBlocked) {
      alert('Hạn nộp bài đã kết thúc và bài tập này không cho phép nộp muộn!');
      return;
    }

    const effectiveFile = draftRawFile || draftFile;
    if (!effectiveFile) {
      alert('Vui lòng chọn hoặc tải lên tệp bài nộp tại Bước 1 trước khi nộp chính thức!');
      setFormStep(1);
      return;
    }

    // Kiểm tra khai báo AI bắt buộc (Bỏ qua nếu sinh viên cam kết Zero-AI)
    if (assignment.aiDeclarationRequired !== false && !noAiUsed) {
      const validation = validateTouchedRubrics();
      if (!validation.isValid) {
        setFormStep(2);
        showToast('⚠️ Vui lòng điền đầy đủ thông tin ở các tiêu chí Rubric đang được đánh dấu đỏ.');
        return;
      }

      const minRequired = assignment.minAiInteractions || 1;
      if (validation.completedCount < minRequired) {
        alert(`Bài tập yêu cầu hoàn thiện tối thiểu ${minRequired} tiêu chí khai báo AI tương tác trước khi nộp chính thức! (Hiện có: ${validation.completedCount})`);
        setFormStep(2);
        return;
      }
    }

    setShowSubmitConfirmModal(true);
  };

  // 3. Thực thi nộp bài chính thức (sau khi sinh viên bấm Xác nhận trong modal)
  const executeFinalSubmit = async () => {
    if (isSubmittingPayload) return;
    setShowSubmitConfirmModal(false);
    await handleSubmitAssignment();
  };

  // Logic nộp bài chính thức (Submit Final / Update)
  const handleSubmitAssignment = async () => {
    if (isSubmittingPayload) return;
    if (isLateBlocked) {
      alert('Hạn nộp bài đã kết thúc và bài tập này không cho phép nộp muộn!');
      return;
    }

    // Determine effective file
    const effectiveFile = draftRawFile || draftFile;

    if (!effectiveFile) {
      alert('Vui lòng chọn hoặc tải lên tệp bài nộp tại Bước 1!');
      setFormStep(1);
      return;
    }

    try {
      setIsSubmittingPayload(true);

      // Nếu truyền REST API Handler bên ngoài (FormData Multipart)
      if (onSubmitApiHandler) {
        await onSubmitApiHandler({
          assignmentId: assignment.id,
          file: draftRawFile || effectiveFile,
          declarations: normalizeDeclarationsForPayload(draftDeclarations),
          scopes: normalizeScopesForPayload(draftScopes),
          isEdit: isEditMode,
          isDraft: false,
          no_ai_used: noAiUsed,
          no_ai_note: noAiNote,
        });
      } else {
        // Giả lập network latency 800ms
        await new Promise((resolve) => setTimeout(resolve, 800));
      }

      // Tính toán AI Transparency Score tự động (100% nếu Zero-AI)
      const completedCount = activeRubricKeys.filter(
        (k) => isRubricDeclaredComplete(draftDeclarations[k])
      ).length;
      const totalPossible = Math.max(1, activeRubricKeys.length);
      const calculatedScore = noAiUsed
        ? 100
        : Math.min(
            100,
            Math.max(60, Math.round((completedCount / totalPossible) * 35 + 65))
          );

      const now = new Date();
      const formattedTimestamp = now
        .toISOString()
        .replace('T', ' ')
        .substring(0, 19);

      // Cập nhật State sang SUBMITTED (hoặc tăng version nếu edit)
      const currentVer = submission.version || 1;
      const newSubmissionData: SubmissionData = {
        status: 'Submitted',
        submittedAt: submission.submittedAt || formattedTimestamp,
        lastEditedAt: formattedTimestamp,
        version: isEditMode ? currentVer + 1 : 1,
        file: effectiveFile,
        feedback: submission.feedback || 'Chưa có nhận xét. Bài nộp đã nộp chính thức thành công và đang chờ giảng viên chấm điểm.',
        transparencyScore: calculatedScore,
        declarations: draftDeclarations,
        scopes: draftScopes,
        no_ai_used: noAiUsed,
        no_ai_note: noAiNote,
        noAiUsed: noAiUsed,
        noAiNote: noAiNote,
      };

      setSubmission(newSubmissionData);
      setShowRubricValidation(false);
      setValidationFocusTarget(null);

      // Tự động chuyển State về VIEW_STATUS
      setViewMode('VIEW_STATUS');
      setFormStep(1);

      showToast(
        isEditMode
          ? `Cập nhật bài nộp và khai báo AI thành công (Phiên bản v${newSubmissionData.version}.0)!`
          : 'Nộp bài chính thức và gửi đến giảng viên thành công!'
      );
    } catch (err: any) {
      console.error('Submission error:', err);
      const serverMessage = err.response?.data?.message || err.message || '';
      let friendlyMsg = 'Có lỗi xảy ra khi gửi bài. Vui lòng thử lại!';

      if (serverMessage === 'DEADLINE_PASSED_AND_LATE_SUBMISSION_NOT_ALLOWED') {
        friendlyMsg = 'Hạn nộp bài đã kết thúc và bài tập này không cho phép nộp muộn!';
      } else if (serverMessage === 'NOT_ENROLLED_IN_CLASS') {
        friendlyMsg = 'Bạn chưa được ghi danh vào lớp học này!';
      } else if (
        serverMessage === 'ONLY_STUDENT_CAN_SUBMIT' ||
        serverMessage.includes('Insufficient permissions') ||
        serverMessage.includes('403')
      ) {
        friendlyMsg = 'Tài khoản hiện tại không có quyền nộp bài cho sinh viên!';
      } else if (serverMessage.startsWith('AI_DECLARATION_REQUIRED')) {
        friendlyMsg = serverMessage.replace('AI_DECLARATION_REQUIRED: ', '');
      } else if (serverMessage === 'SUBMISSION_EMPTY_CONTENT') {
        friendlyMsg = 'Vui lòng đính kèm tệp bài nộp hoặc ghi chú!';
      } else if (serverMessage === 'ASSIGNMENT_NOT_PUBLISHED') {
        friendlyMsg = 'Bài tập này chưa được công bố!';
      } else if (serverMessage === 'SUBMISSION_GRADED_LOCKED') {
        friendlyMsg = 'Bài nộp này đã được giảng viên chấm điểm chính thức, không thể chỉnh sửa hoặc nộp lại.';
      } else if (serverMessage === 'SUBMISSION_LOCKED') {
        friendlyMsg = 'Bài nộp đã bị khóa!';
      } else if (serverMessage) {
        friendlyMsg = serverMessage;
      }

      alert(friendlyMsg);
    } finally {
      setIsSubmittingPayload(false);
    }
  };

  return (
    <div
      className="w-full max-w-[1600px] mx-auto min-w-0 min-h-[calc(100vh-64px)] bg-[#F8FAFC] px-4 sm:px-5 lg:px-6 xl:px-8 pb-8 flex flex-col space-y-5"
      style={{
        marginTop: 'calc(-1 * var(--dashboard-header-height, 64px))',
        paddingTop: '20px',
      }}
    >
      {/* Toast Feedback */}
      {toastMessage && (
        <div className="fixed top-6 right-6 z-50 flex items-center gap-3 bg-slate-900 text-white px-5 py-3 rounded-2xl shadow-xl animate-in slide-in-from-top-4 duration-200">
          <CheckCircle2 size={18} className="text-emerald-400" />
          <span className="text-xs font-bold">{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-slate-400 hover:text-white"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Breadcrumbs */}
      <nav className="flex items-center gap-2 text-xs font-semibold text-slate-500">
        <button
          type="button"
          onClick={handleBackToCourseNavigation}
          className="hover:text-blue-600 transition flex items-center gap-1 cursor-pointer"
        >
          <ArrowLeft size={14} />
          <span>Back to {assignment.courseCode || 'N/A'}</span>
        </button>
        <span className="text-slate-300">/</span>
        <button
          type="button"
          onClick={handleBackToCourseNavigation}
          className="hover:text-blue-600 transition text-slate-500 truncate max-w-xs sm:max-w-md cursor-pointer text-left"
          title={assignment.courseTitle || 'N/A'}
        >
          {assignment.courseTitle || 'N/A'}
        </button>
        <span className="text-slate-300">/</span>
        <span className="text-slate-700 font-bold truncate max-w-xs sm:max-w-md" title={assignment.title || 'N/A'}>
          {assignment.title || 'N/A'}
        </span>
      </nav>

        {/* Header Tiêu đề & Status Badge */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                {assignment.title}
              </h1>
              {isGraded ? null : isResubmitRequested ? (
                <span className="bg-orange-50 text-orange-700 text-xs font-bold px-2.5 py-0.5 rounded-full border border-orange-200 flex items-center gap-1">
                  <RotateCcw size={12} className="text-orange-600" />
                  <span>Resubmit Requested</span>
                </span>
              ) : submission.status === 'Submitted' ? (
                <span className="bg-emerald-50 text-emerald-700 text-xs font-bold px-2.5 py-0.5 rounded-full border border-emerald-200 flex items-center gap-1">
                  <Check size={12} />
                  <span>Submitted</span>
                </span>
              ) : null}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Course: <span className="font-semibold">{assignment.courseCode || 'N/A'}</span> • Due Date: {assignment.dueDate || 'N/A'}
            </p>
          </div>

          {submission.status && submission.status !== 'Draft' && !isGraded && (
            <span
              className={`text-xs font-bold px-3 py-1.5 rounded-full border self-start sm:self-auto ${
                submission.status === 'Submitted'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              {submission.status}
            </span>
          )}
        </div>

        {/* Layout 2 Cột (Trái: 1/3, Phải: 2/3) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start w-full min-w-0 flex-1">
          {/* CỘT TRÁI */}
          <div className="col-span-12 lg:col-span-4 min-w-0">
            <AssignmentOverview
              assignment={assignment}
              activeAssignmentTitle={assignment.title}
              score={submission.score != null ? submission.score : (submission.status === 'Submitted' || submission.status === 'Graded' ? assignment.score : null)}
            />
          </div>

          {/* CỘT PHẢI (State Container) */}
          <div className="col-span-12 lg:col-span-8 min-w-0 space-y-5">
            <div className="saf-card bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xs">
            {viewMode === 'VIEW_STATUS' ? (
              /* CHẾ ĐỘ A: VIEW_STATUS */
              <SubmissionStatusView
                submission={submission}
                onAddOrEditClick={handleOpenForm}
                isPendingAiSupplement={isPendingAiSupplement}
                onSupplementAiClick={handleStartSupplementAi}
                maxScore={assignment.maxScore ?? 10}
                isLateBlocked={isLateBlocked}
                dueDate={assignment.dueDate}
                activeRubricKeys={activeRubricKeys}
                rubricConfigs={assignment.rubric_configs || (assignment as any).rubricConfigs}
                aiDeclarationRequired={assignment.aiDeclarationRequired !== false && (assignment as any).ai_declaration_required !== false}
              />
            ) : (
              /* CHẾ ĐỘ B: FORM STEPPER (ADD HOẶC EDIT) */
              <div className="space-y-6">
                {/* Stepper Header (1 -> 2) */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-lg font-bold text-slate-900 tracking-tight">
                        {isSupplementMode
                          ? 'Bổ sung khai báo AI Audit Log'
                          : isEditMode
                          ? (assignment.aiDeclarationRequired !== false ? 'Edit Submission & AI Declaration' : 'Edit Submission File')
                          : submission.status === 'Draft'
                          ? 'Tiếp tục chỉnh sửa bản nháp'
                          : 'Submit Assignment'}
                      </h2>
                      {isSupplementMode ? (
                        <span className="text-[10px] font-bold bg-amber-50 text-amber-700 px-2 py-0.5 rounded-full border border-amber-200">
                          Bổ sung khai báo AI
                        </span>
                      ) : isEditMode ? (
                        <span className="text-[10px] font-bold bg-amber-50 text-amber-700 px-2 py-0.5 rounded-full border border-amber-200">
                          Editing Mode
                        </span>
                      ) : submission.status === 'Draft' ? (
                        <span className="text-[10px] font-bold bg-amber-50 text-amber-700 px-2 py-0.5 rounded-full border border-amber-300">
                          Draft Mode
                        </span>
                      ) : null}

                      {/* Auto-Save Indicator (Top Header) */}
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-50 border border-slate-200/90 text-slate-600">
                        {autoSaveStatus === 'saving' || isUploadingFile ? (
                          <>
                            <RefreshCw size={11} className="animate-spin text-blue-600" />
                            <span className="text-blue-700">Đang tự động lưu...</span>
                          </>
                        ) : autoSaveStatus === 'saved' || draftFile || submission.status === 'Draft' ? (
                          <>
                            <Cloud size={12} className="text-emerald-600" />
                            <span className="text-emerald-700">Đã lưu tạm</span>
                          </>
                        ) : autoSaveStatus === 'error' ? (
                          <>
                            <AlertCircle size={11} className="text-rose-500" />
                            <span className="text-rose-600">Lỗi lưu tạm</span>
                          </>
                        ) : (
                          <>
                            <Cloud size={12} className="text-slate-400" />
                            <span className="text-slate-400">Tự động lưu bật</span>
                          </>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {isSupplementMode ? (
                        'Bổ sung khai báo minh bạch việc sử dụng GenAI • Tệp bài làm và thời gian nộp ban đầu được giữ nguyên'
                      ) : assignment.aiDeclarationRequired !== false ? (
                        <>
                          Step {formStep} of 2 •{' '}
                          {formStep === 1
                            ? isEditMode || submission.status === 'Draft' ? 'File Management' : 'File Upload'
                            : 'Computational Thinking Rubrics'}
                        </>
                      ) : (
                        'Upload your assignment submission file to complete'
                      )}
                    </p>
                  </div>

                  {assignment.aiDeclarationRequired !== false && (
                    <div className="flex items-center gap-2">
                      {/* Step 1 Indicator */}
                      <button
                        type="button"
                        onClick={() => setFormStep(1)}
                        className={`w-7 h-7 rounded-full font-bold text-xs flex items-center justify-center transition cursor-pointer ${
                          formStep === 1
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'bg-emerald-500 text-white'
                        }`}
                      >
                        {formStep > 1 ? <Check size={14} /> : 1}
                      </button>

                      {/* Step Connector */}
                      <div
                        className={`w-8 h-0.5 transition ${
                          formStep === 2 ? 'bg-emerald-500' : 'bg-slate-200'
                        }`}
                      />

                      {/* Step 2 Indicator */}
                      <button
                        type="button"
                        onClick={() => setFormStep(2)}
                        className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-bold text-xs transition cursor-pointer ${
                          formStep === 2
                            ? 'bg-blue-50 text-blue-600 border border-blue-200'
                            : 'text-slate-400'
                        }`}
                      >
                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${
                            formStep === 2
                              ? 'bg-blue-600 text-white'
                              : 'bg-slate-100 text-slate-400'
                          }`}
                        >
                          2
                        </span>
                        <span className="text-[10px] tracking-wider uppercase">
                          AI_DECLARATION
                        </span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Pre-submission AI Sanity Feedback Panel */}
                {showSanityPanel && sanityCheckResult && (
                  <PreSubmissionSanityPanel
                    result={sanityCheckResult}
                    isSanityChecking={isSanityChecking}
                    onReRun={handleRunSanityCheck}
                    onClose={() => {
                      setShowSanityPanel(false);
                      setSanityCheckResult(null);
                    }}
                  />
                )}

                {/* Banner: Yêu cầu chỉnh sửa từ Giảng viên (hiển thị bên trong FORM khi resubmit) */}
                {isResubmitRequested && (
                  <div className="p-4 bg-orange-50 border border-orange-200 rounded-2xl flex items-start gap-3 text-orange-900 shadow-xs">
                    <div className="w-7 h-7 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center shrink-0 mt-0.5">
                      <RotateCcw size={15} />
                    </div>
                    <div className="space-y-1 flex-1">
                      <div className="text-xs font-bold text-orange-800 uppercase tracking-wide">
                        Yêu cầu chỉnh sửa từ Giảng viên — Resubmission
                      </div>
                      {submission.resubmitReason && (
                        <p className="text-xs text-orange-800 leading-relaxed bg-orange-100/60 rounded-lg px-3 py-1.5 border border-orange-200/60 whitespace-pre-line">
                          <span className="font-semibold">Lý do: </span>{submission.resubmitReason}
                        </p>
                      )}
                      <p className="text-xs text-orange-700">
                        Chỉnh sửa tệp và/hoặc khai báo AI, sau đó bấm <strong>Nộp lại bài</strong>.
                      </p>
                    </div>
                  </div>
                )}

                {/* Form Step Body */}
                {formStep === 1 ? (
                  <FileUploader
                    currentFile={draftFile}
                    isEditMode={isEditMode}
                    onFileSelect={handleAutoSaveDraftFile}
                    onFileRemove={handleAutoRemoveDraftFile}
                    onCancel={handleCancelForm}
                    onNext={() => setFormStep(2)}
                    aiDeclarationRequired={assignment.aiDeclarationRequired !== false}
                    onSubmitDirect={handleTriggerSubmitFinal}
                    isSubmittingPayload={isSubmittingPayload}
                    isUploadingFile={isUploadingFile}
                    uploadProgress={uploadProgress}
                    autoSaveStatus={autoSaveStatus}
                    onRunSanityCheck={handleRunSanityCheck}
                    isSanityChecking={isSanityChecking}
                  />
                ) : (
                  <AiRubricForm
                    scopes={draftScopes}
                    isEditMode={isEditMode}
                    isSupplementMode={isSupplementMode}
                    onScopesChange={handleScopesChangeWithDebounce}
                    onPreviousStep={() => setFormStep(1)}
                    onCancel={handleCancelForm}
                    onSubmit={isSupplementMode ? handleSupplementSubmit : handleTriggerSubmitFinal}
                    onSupplementSubmit={handleSupplementSubmit}
                    isSubmittingPayload={isSubmittingPayload}
                    autoSaveStatus={autoSaveStatus}
                    onRunSanityCheck={handleRunSanityCheck}
                    isSanityChecking={isSanityChecking}
                    activeRubricKeys={activeRubricKeys}
                    rubricConfigs={assignment.rubric_configs || (assignment as any).rubricConfigs}
                    noAiUsed={noAiUsed}
                    onNoAiUsedChange={handleToggleNoAiUsed}
                    noAiNote={noAiNote}
                    onNoAiNoteChange={handleChangeNoAiNote}
                    showValidationErrors={showRubricValidation}
                    validationFocusTarget={validationFocusTarget}
                  />
                )}
              </div>
            )}
            </div>
            {rightColumnExtra}
          </div>
        </div>

      {/* Modal xác nhận nộp bài chính thức */}
      {showSubmitConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl border border-slate-100 space-y-5 animate-in zoom-in-95 duration-200">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0">
                <CheckCircle2 size={24} />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900 tracking-tight">
                  {isResubmitRequested ? 'Xác nhận nộp lại bài (Resubmit)' : 'Xác nhận nộp bài chính thức'}
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  {isResubmitRequested
                    ? 'Nộp lại bài theo yêu cầu của Giảng viên'
                    : 'Chuyển trạng thái từ bản nháp sang nộp bài hoàn tất'}
                </p>
              </div>
            </div>

            <div className="p-4 bg-amber-50/80 border border-amber-200 rounded-2xl space-y-2 text-xs text-amber-900">
              <div className="flex items-center gap-2 font-bold text-amber-800">
                <AlertTriangle size={15} className="text-amber-600 shrink-0" />
                <span>Thông báo quan trọng:</span>
              </div>
              <p className="leading-relaxed">
                Bạn có chắc chắn muốn nộp bài chính thức? Sau khi nộp, bài làm sẽ được chuyển đến giảng viên để chấm điểm.
              </p>
            </div>

            {/* Chi tiết tệp & AI declaration sẽ nộp */}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Tệp bài nộp:</span>
                <span className="font-semibold text-slate-800 truncate max-w-[220px]">
                  {(draftRawFile || draftFile)?.name || 'Chưa có tệp'}
                </span>
              </div>
              {assignment.aiDeclarationRequired !== false && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Khai báo AI Audit:</span>
                  {noAiUsed ? (
                    <span className="font-semibold text-emerald-600 flex items-center gap-1">
                      <Check size={13} />
                      Zero-AI (Cam kết tự thực hiện 100%) — Hợp lệ
                    </span>
                  ) : (
                    <span className="font-semibold text-emerald-600 flex items-center gap-1">
                      <Check size={13} />
                      Đã hoàn thiện các tiêu chí khai báo AI
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={isSubmittingPayload}
                onClick={() => setShowSubmitConfirmModal(false)}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              >
                Hủy / Kiểm tra lại
              </button>
              <button
                type="button"
                disabled={isSubmittingPayload}
                onClick={executeFinalSubmit}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white transition flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
              >
                {isSubmittingPayload ? (
                  <>
                    <RefreshCw size={14} className="animate-spin" />
                    <span>Đang nộp bài...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={15} />
                    <span>{isResubmitRequested ? 'Xác nhận nộp lại bài' : 'Xác nhận nộp bài'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
