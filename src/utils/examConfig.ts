import type { User } from 'firebase/auth';
import type {
  ExamClassification,
  ExamSettings,
  PublicEntranceExam,
  RubricScores,
} from '../types';

export const DEFAULT_EXAM_SETTINGS: ExamSettings = {
  id: 'config',
  durationMinutes: 60,
  passingScore: 70,
  excellentMin: 90,
  veryGoodMin: 80,
  qualifiedMin: 70,
  manualReviewMin: 60,
  maxAudioPlays: 2,
  requireExamForTeachers: true,
  useQuestionBankFirst: true,
  updatedByUid: '',
  updatedByEmail: '',
};

export const EXAM_SECTION_META = [
  { id: 'A' as const, label: 'Self-Introduction', short: 'Intro', questions: 'Q1', count: 1, maxMarks: 10 },
  { id: 'B' as const, label: 'Grammar', short: 'Grammar', questions: 'Q2–11', count: 10, maxMarks: 30 },
  { id: 'C' as const, label: 'Reading Comprehension', short: 'Reading', questions: 'Q12–21', count: 10, maxMarks: 20 },
  { id: 'D' as const, label: 'Writing', short: 'Writing', questions: 'Q22', count: 1, maxMarks: 10 },
  { id: 'E' as const, label: 'Listening Comprehension', short: 'Listening', questions: 'Q23–30', count: 8, maxMarks: 30 },
];

export const GRAMMAR_SKILL_TAGS = [
  'English Tenses',
  'Subject-Verb Agreement',
  'Prepositions',
  'Articles',
  'Active & Passive Voice',
  'Reported Speech',
  'Conditional Sentences',
  'Sentence Correction',
  'Pronouns',
  'Vocabulary',
] as const;

export function classifyExamScore(
  totalScore: number,
  settings: Partial<ExamSettings> = DEFAULT_EXAM_SETTINGS
): ExamClassification {
  const s = Math.max(0, Math.min(100, Math.round(totalScore)));
  const excellent = settings.excellentMin ?? DEFAULT_EXAM_SETTINGS.excellentMin;
  const veryGood = settings.veryGoodMin ?? DEFAULT_EXAM_SETTINGS.veryGoodMin;
  const qualified = settings.qualifiedMin ?? DEFAULT_EXAM_SETTINGS.qualifiedMin;
  const manual = settings.manualReviewMin ?? DEFAULT_EXAM_SETTINGS.manualReviewMin;
  if (s >= excellent) return 'Excellent';
  if (s >= veryGood) return 'Very Good';
  if (s >= qualified) return 'Qualified';
  if (s >= manual) return 'Manual Review';
  return 'Not Qualified';
}

export function getClassificationBadgeClass(cls: ExamClassification): string {
  switch (cls) {
    case 'Excellent':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800';
    case 'Very Good':
      return 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800';
    case 'Qualified':
      return 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800';
    case 'Manual Review':
      return 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800';
    case 'Not Qualified':
      return 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800';
  }
}

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export function countEffectiveLines(text: string, charsPerLine = 65): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  const explicitLines = trimmed
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  let total = 0;
  for (const line of explicitLines) {
    total += Math.max(1, Math.ceil(line.length / charsPerLine));
  }
  return total;
}

export function formatExamTimer(secondsRemaining: number): string {
  const clamped = Math.max(0, Math.floor(secondsRemaining));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function parsePublicExam(json: string): PublicEntranceExam | null {
  try {
    const parsed = JSON.parse(json) as PublicEntranceExam;
    if (!parsed || !parsed.sectionA || !Array.isArray(parsed.sectionB) || !parsed.sectionC || !parsed.sectionD || !parsed.sectionE) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function parseMcqMap(json: string): Record<string, number> {
  try {
    const parsed = JSON.parse(json) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 3) {
        out[k] = v;
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function parseRubricScores(json: string): RubricScores | null {
  try {
    const parsed = JSON.parse(json) as RubricScores;
    if (!parsed || typeof parsed.total !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

// ===== SAFE CLIENT API CALLERS =====

export interface GenerateExamResponse {
  ok: boolean;
  publicExam: PublicEntranceExam;
  sealedVault: string;
}

export async function generateTeacherExamApi(
  user: User,
  params: {
    attemptId: string;
    tutorId: string;
    teacherName: string;
    subject: string;
    durationMinutes: number;
    maxAudioPlays: number;
    bankQuestions?: Array<{
      section: 'B' | 'C' | 'D' | 'E';
      skillTag: string;
      topic: string;
      prompt: string;
      passage?: string;
      options?: [string, string, string, string];
      correctIndex?: number;
      marks?: number;
    }>;
  }
): Promise<GenerateExamResponse> {
  const idToken = await user.getIdToken();
  const res = await fetch('/api/exam/generate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(params),
  });
  const data = (await res.json().catch(() => ({}))) as Partial<GenerateExamResponse> & { error?: string };
  if (!res.ok || !data.publicExam || !data.sealedVault) {
    throw new Error(data.error || 'Could not generate your entrance examination. Please try again.');
  }
  return {
    ok: true,
    publicExam: data.publicExam,
    sealedVault: data.sealedVault,
  };
}

export interface ExamAudioResponse {
  ok: boolean;
  audioBase64?: string;
  mimeType?: string;
  audioUnavailable?: boolean;
  error?: string;
}

export async function fetchExamAudioApi(
  user: User,
  sealedVault: string
): Promise<ExamAudioResponse> {
  const idToken = await user.getIdToken();
  const res = await fetch('/api/exam/audio', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ sealedVault }),
  });
  const data = (await res.json().catch(() => ({}))) as ExamAudioResponse;
  if (!res.ok) {
    return {
      ok: false,
      audioUnavailable: true,
      error: data.error || 'Audio could not be generated right now.',
    };
  }
  return data;
}

export interface GradeExamResponse {
  ok: boolean;
  selfIntroScore: number;
  grammarScore: number;
  readingScore: number;
  writingScore: number;
  listeningScore: number;
  totalScore: number;
  classification: ExamClassification;
  aiRecommendation: string;
  aiEvaluationStatus: 'completed' | 'pending_review';
  aiErrorReason: string;
  listeningStatus: 'graded' | 'pending_review';
  selfIntroRubric: RubricScores;
  writingRubric: RubricScores;
  grammarAssessment: string;
  vocabularyAssessment: string;
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  overallExplanation: string;
  channelsNotified?: {
    telegram: boolean;
    email: boolean;
  };
}

export async function gradeTeacherExamApi(
  user: User,
  params: {
    attemptId: string;
    tutorId: string;
    teacherName: string;
    subject: string;
    location: string;
    sealedVault: string;
    selfIntro: string;
    writing: string;
    mcqAnswers: Record<string, number>;
    audioUnavailable: boolean;
    thresholds: {
      excellentMin: number;
      veryGoodMin: number;
      qualifiedMin: number;
      manualReviewMin: number;
    };
  }
): Promise<GradeExamResponse> {
  const idToken = await user.getIdToken();
  const res = await fetch('/api/exam/grade', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(params),
  });
  const data = (await res.json().catch(() => ({}))) as Partial<GradeExamResponse> & { error?: string };
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Failed to evaluate examination. Your answers are saved safely.');
  }
  return data as GradeExamResponse;
}

export interface AdminRevealResponse {
  ok: boolean;
  answerKey: Record<string, { correctIndex: number; marks: number; section: string; skillTag: string }>;
  listeningTranscript: string;
}

export async function adminRevealExamVaultApi(
  user: User,
  sealedVault: string
): Promise<AdminRevealResponse> {
  const idToken = await user.getIdToken();
  const res = await fetch('/api/exam/admin-reveal', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ sealedVault }),
  });
  const data = (await res.json().catch(() => ({}))) as Partial<AdminRevealResponse> & { error?: string };
  if (!res.ok || !data.ok || !data.answerKey) {
    throw new Error(data.error || 'Could not reveal admin answer key and transcript.');
  }
  return {
    ok: true,
    answerKey: data.answerKey,
    listeningTranscript: data.listeningTranscript || '',
  };
}
