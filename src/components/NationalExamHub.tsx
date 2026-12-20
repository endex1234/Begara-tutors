import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  GraduationCap,
  Loader2,
  Play,
  RotateCcw,
  Save,
  Timer,
} from 'lucide-react';
import type { TranslationDict } from '../i18n/translations';
import type { GradeLevel, Language, QuizQuestion } from '../types';
import { formatEthiopianDate } from '../utils/ethiopianDate';

interface NationalExamHubProps {
  t: TranslationDict;
  lang: Language;
  isSignedIn: boolean;
  onSaveExamResult: (payload: {
    gradeLevel: GradeLevel;
    subject: string;
    title: string;
    score: number;
    totalQuestions: number;
    weakTopics: string[];
  }) => Promise<void>;
}

const EXAM_SUBJECTS: Record<'Grade 8' | 'Grade 12', string[]> = {
  'Grade 8': [
    'Mathematics',
    'English',
    'General Science',
    'Social Studies & History',
    'Amharic',
  ],
  'Grade 12': [
    'Mathematics',
    'English',
    'Physics',
    'Chemistry',
    'Biology',
    'Social Studies & History',
  ],
};

const EXAM_DURATION_SECONDS = 20 * 60;

function getDaysUntil(dateStr: string): number {
  const target = new Date(`${dateStr}T08:00:00`);
  if (Number.isNaN(target.getTime())) return 0;
  const diff = Math.ceil((target.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  return Math.max(0, diff);
}

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const NationalExamHub: React.FC<NationalExamHubProps> = ({
  t,
  lang,
  isSignedIn,
  onSaveExamResult,
}) => {
  const [examGrade, setExamGrade] = useState<'Grade 8' | 'Grade 12'>('Grade 12');
  const [subject, setSubject] = useState<string>('Mathematics');
  const [g8Date, setG8Date] = useState<string>(() => {
    if (typeof window === 'undefined') return '2027-06-15';
    return window.localStorage.getItem('birhan_g8_exam_date') || '2027-06-15';
  });
  const [g12Date, setG12Date] = useState<string>(() => {
    if (typeof window === 'undefined') return '2027-06-28';
    return window.localStorage.getItem('birhan_g12_exam_date') || '2027-06-28';
  });

  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(EXAM_DURATION_SECONDS);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const availableSubjects = EXAM_SUBJECTS[examGrade];
  useEffect(() => {
    if (!availableSubjects.includes(subject)) {
      setSubject(availableSubjects[0]);
    }
  }, [examGrade, availableSubjects, subject]);

  useEffect(() => {
    if (questions.length === 0 || submitted) return;
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setSubmitted(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [questions.length, submitted]);

  const handleDateChange = (grade: 'g8' | 'g12', value: string) => {
    if (grade === 'g8') {
      setG8Date(value);
      window.localStorage.setItem('birhan_g8_exam_date', value);
    } else {
      setG12Date(value);
      window.localStorage.setItem('birhan_g12_exam_date', value);
    }
  };

  const handleStartExam = async () => {
    setLoading(true);
    setError(null);
    setSaved(false);
    setSubmitted(false);
    setAnswers({});
    try {
      const res = await fetch('/api/learn/study', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'exam',
          gradeLevel: examGrade,
          subject,
          chapterTitle: `${examGrade} National Exam Mock Test — ${subject}`,
          lang,
        }),
      });
      const data = (await res.json()) as { quiz?: QuizQuestion[]; error?: string };
      if (!res.ok || !Array.isArray(data.quiz) || data.quiz.length === 0) {
        throw new Error(data.error || 'Could not generate mock exam right now.');
      }
      setQuestions(data.quiz);
      setSecondsLeft(EXAM_DURATION_SECONDS);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start mock exam.');
    } finally {
      setLoading(false);
    }
  };

  const score = useMemo(
    () => questions.filter((q, idx) => answers[idx] === q.correctIndex).length,
    [questions, answers]
  );

  const weakTopics = useMemo(() => {
    const missed = new Map<string, number>();
    questions.forEach((q, idx) => {
      if (answers[idx] !== q.correctIndex) {
        const topic = q.topic || subject;
        missed.set(topic, (missed.get(topic) || 0) + 1);
      }
    });
    return Array.from(missed.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([topic]) => topic);
  }, [questions, answers, subject]);

  const handleSave = async () => {
    if (questions.length === 0 || saving || saved) return;
    setSaving(true);
    try {
      await onSaveExamResult({
        gradeLevel: examGrade,
        subject,
        title: `${examGrade} ${subject} Mock Exam`,
        score,
        totalQuestions: questions.length,
        weakTopics,
      });
      setSaved(true);
    } finally {
      setSaving(false);
    }
  };

  const pct = questions.length > 0 ? Math.round((score / questions.length) * 100) : 0;

  return (
    <div className="space-y-5">
      {/* Countdown Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-xl border border-blue-200 dark:border-blue-800/80 bg-blue-50/70 dark:bg-blue-950/45 p-4 flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold text-blue-800 dark:text-blue-200 uppercase tracking-wide">
              <GraduationCap className="h-4 w-4" /> Grade 8 Regional Exam
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-xs text-blue-700 dark:text-blue-400">
              <Calendar className="h-3.5 w-3.5" />
              <input
                type="date"
                value={g8Date}
                onChange={(e) => handleDateChange('g8', e.target.value)}
                className="bg-white/80 dark:bg-slate-900/80 border border-blue-200 dark:border-blue-800/80 rounded px-1.5 py-0.5 text-xs text-slate-800 dark:text-slate-200"
                aria-label="Grade 8 exam date"
              />
            </div>
            {formatEthiopianDate(g8Date, lang) && (
              <div className="mt-1 text-[11px] font-medium text-blue-800/80">
                {formatEthiopianDate(g8Date, lang)}
              </div>
            )}
          </div>
          <div className="text-right shrink-0">
            <div className="text-2xl font-bold text-blue-900 dark:text-blue-100 tabular-nums">
              {getDaysUntil(g8Date)}
            </div>
            <div className="text-[11px] font-medium text-blue-700 dark:text-blue-400">days left</div>
          </div>
        </div>

        <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/40 p-4 flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900 dark:text-amber-200 uppercase tracking-wide">
              <GraduationCap className="h-4 w-4" /> Grade 12 ESSLCE National
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-xs text-amber-800 dark:text-amber-300">
              <Calendar className="h-3.5 w-3.5" />
              <input
                type="date"
                value={g12Date}
                onChange={(e) => handleDateChange('g12', e.target.value)}
                className="bg-white/80 dark:bg-slate-900/80 border border-amber-200 dark:border-amber-800/70 rounded px-1.5 py-0.5 text-xs text-slate-800 dark:text-slate-200"
                aria-label="Grade 12 exam date"
              />
            </div>
            {formatEthiopianDate(g12Date, lang) && (
              <div className="mt-1 text-[11px] font-medium text-amber-900/80 dark:text-amber-200/80">
                {formatEthiopianDate(g12Date, lang)}
              </div>
            )}
          </div>
          <div className="text-right shrink-0">
            <div className="text-2xl font-bold text-amber-900 dark:text-amber-200 tabular-nums">
              {getDaysUntil(g12Date)}
            </div>
            <div className="text-[11px] font-medium text-amber-800 dark:text-amber-300">days left</div>
          </div>
        </div>
      </div>

      {/* Exam Configurator */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{t.examHubTitle}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              10-question timed mock exam modeled on Ethiopian Ministry of Education exams (20 min).
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
            {(['Grade 8', 'Grade 12'] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => {
                  setExamGrade(g);
                  setQuestions([]);
                  setSubmitted(false);
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  examGrade === g
                    ? 'bg-blue-700 text-white shadow-xs'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Exam Subject
            </label>
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
            >
              {availableSubjects.map((subj) => (
                <option key={subj} value={subj}>
                  {subj}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={handleStartExam}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60 transition-colors"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Play className="h-4 w-4" />
            )}
            {loading ? 'Generating Mock Exam...' : 'Start Timed Mock Exam'}
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/45 px-3 py-2 text-xs text-rose-800 dark:text-rose-300 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Active Timed Exam */}
      {questions.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70">
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {examGrade} · {subject} ({Object.keys(answers).length}/{questions.length} answered)
            </div>
            <div
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold tabular-nums ${
                secondsLeft < 180 && !submitted
                  ? 'bg-rose-100 dark:bg-rose-900/50 text-rose-700 dark:text-rose-400'
                  : 'bg-blue-100 dark:bg-blue-900/55 text-blue-800 dark:text-blue-200'
              }`}
            >
              <Timer className="h-3.5 w-3.5" />
              {submitted ? 'Finished' : formatTimer(secondsLeft)}
            </div>
          </div>

          {submitted && (
            <div className="p-5 bg-blue-50/70 dark:bg-blue-950/45 border-b border-blue-100 dark:border-blue-900/70 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Award className="h-8 w-8 text-amber-600" />
                <div>
                  <div className="text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                    Score: {score} / {questions.length} ({pct}%)
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-400">
                    {weakTopics.length > 0
                      ? `Focus areas to review: ${weakTopics.slice(0, 4).join(', ')}`
                      : 'Excellent work! Every topic answered correctly.'}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {isSignedIn && (
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={saving || saved}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {saved ? 'Saved to History' : saving ? 'Saving...' : 'Save Result'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setAnswers({});
                    setSubmitted(false);
                    setSaved(false);
                    setSecondsLeft(EXAM_DURATION_SECONDS);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Retry
                </button>
              </div>
            </div>
          )}

          <div className="p-5 space-y-5 divide-y divide-slate-100 dark:divide-slate-800/80">
            {questions.map((q, qIdx) => {
              const chosen = answers[qIdx];
              return (
                <div key={qIdx} className="pt-4 first:pt-0 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {qIdx + 1}. {q.question}
                    </p>
                    <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                      {q.topic}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt, optIdx) => {
                      const isPicked = chosen === optIdx;
                      const isRight = optIdx === q.correctIndex;
                      let cls =
                        'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80';
                      if (submitted) {
                        if (isRight) {
                          cls = 'border-emerald-500 bg-blue-50 dark:bg-blue-950/45 text-blue-900 dark:text-blue-200 font-semibold';
                        } else if (isPicked && !isRight) {
                          cls = 'border-rose-400 bg-rose-50 dark:bg-rose-950/45 text-rose-900 dark:text-rose-200';
                        }
                      } else if (isPicked) {
                        cls = 'border-blue-600 bg-blue-50 dark:bg-blue-950/45 text-blue-900 dark:text-blue-100 font-semibold';
                      }
                      return (
                        <button
                          key={optIdx}
                          type="button"
                          disabled={submitted}
                          onClick={() =>
                            setAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))
                          }
                          className={`text-left rounded-lg border px-3 py-2 text-xs sm:text-sm transition-colors ${cls}`}
                        >
                          <span className="font-bold mr-1.5">
                            {String.fromCharCode(65 + optIdx)}.
                          </span>
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {submitted && (
                    <p className="text-xs text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/70 rounded-lg px-3 py-2 border border-slate-200 dark:border-slate-800">
                      <CheckCircle2 className="h-3.5 w-3.5 inline text-emerald-600 mr-1" />
                      <strong>Answer {String.fromCharCode(65 + q.correctIndex)}:</strong>{' '}
                      {q.explanation}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {!submitted && (
            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 flex items-center justify-between gap-2">
              <span className="text-xs text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                Submit when ready or auto-submits when time runs out.
              </span>
              <button
                type="button"
                onClick={() => setSubmitted(true)}
                className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                Submit Mock Exam
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
