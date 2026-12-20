import React, { useState } from 'react';
import {
  Compass,
  Loader2,
  CheckCircle2,
  XCircle,
  Copy,
  Check,
  Bookmark,
  RotateCcw,
  Printer,
} from 'lucide-react';
import {
  GRADE_LEVELS,
  SUBJECT_OPTIONS,
  type GradeLevel,
  type Language,
  type RoadmapWeek,
} from '../types';

interface DiagnosticQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  topic: string;
}

interface DiagnosticRoadmapPanelProps {
  lang: Language;
  defaultGrade?: GradeLevel;
  defaultSubject?: string;
  canSave: boolean;
  onSaveRoadmap: (params: {
    title: string;
    gradeLevel: GradeLevel;
    subject: string;
    content: string;
    score: number;
    totalQuestions: number;
  }) => Promise<void>;
  onRequireSignIn: () => void;
}

export const DiagnosticRoadmapPanel: React.FC<DiagnosticRoadmapPanelProps> = ({
  lang,
  defaultGrade = 'Grade 8',
  defaultSubject = 'Mathematics',
  canSave,
  onSaveRoadmap,
  onRequireSignIn,
}) => {
  const [gradeLevel, setGradeLevel] = useState<GradeLevel>(defaultGrade);
  const [subject, setSubject] = useState<string>(defaultSubject);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [quiz, setQuiz] = useState<DiagnosticQuestion[]>([]);
  const [roadmap, setRoadmap] = useState<RoadmapWeek[]>([]);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleGenerate = async () => {
    setError(null);
    setLoading(true);
    setQuiz([]);
    setRoadmap([]);
    setAnswers({});
    setSubmitted(false);
    setSaved(false);
    try {
      const resp = await fetch('/api/learn/study', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'diagnostic',
          gradeLevel,
          subject,
          chapterTitle: `${gradeLevel} ${subject} Baseline Checkup`,
          prompt: notes.trim(),
          lang,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        quiz?: DiagnosticQuestion[];
        roadmap?: RoadmapWeek[];
        error?: string;
      };
      if (!resp.ok || !Array.isArray(data.quiz) || data.quiz.length === 0) {
        throw new Error(data.error || 'Could not start diagnostic checkup.');
      }
      setQuiz(data.quiz);
      setRoadmap(Array.isArray(data.roadmap) ? data.roadmap : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  const totalQuestions = quiz.length;
  const answeredCount = Object.keys(answers).length;
  const score = quiz.reduce(
    (acc, q, idx) => acc + (answers[idx] === q.correctIndex ? 1 : 0),
    0
  );
  const weakTopics = Array.from(
    new Set(
      quiz
        .filter((q, idx) => submitted && answers[idx] !== q.correctIndex)
        .map((q) => q.topic)
    )
  );

  const formatRoadmapText = () => {
    const lines = [
      `Birhan Tutors — 4-Week Study Roadmap (${gradeLevel} · ${subject})`,
      submitted ? `Diagnostic Score: ${score}/${totalQuestions}` : '',
      weakTopics.length > 0 ? `Focus Units to Strengthen: ${weakTopics.join(', ')}` : '',
      '',
      ...roadmap.map(
        (w) => `Week ${w.week}: ${w.focus}\n- Goal: ${w.goal}\n- Practice: ${w.practice}`
      ),
    ];
    return lines.filter((l) => l !== '').join('\n');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formatRoadmapText());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleSave = async () => {
    if (!canSave) {
      onRequireSignIn();
      return;
    }
    setSaving(true);
    try {
      await onSaveRoadmap({
        title: `Diagnostic Roadmap — ${gradeLevel} ${subject}`,
        gradeLevel,
        subject,
        content: formatRoadmapText(),
        score,
        totalQuestions,
      });
      setSaved(true);
    } catch {
      setError('Could not save roadmap right now.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Compass className="h-5 w-5 text-[#1D4ED8] dark:text-blue-400" />
            5-Minute Student Diagnostic &amp; 4-Week Roadmap
          </h3>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
            Find weak curriculum units quickly and generate a personalized tutoring plan before or after matching.
          </p>
        </div>
        {quiz.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setQuiz([]);
              setRoadmap([]);
              setAnswers({});
              setSubmitted(false);
              setSaved(false);
            }}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            New Checkup
          </button>
        )}
      </div>

      {/* Setup controls */}
      {quiz.length === 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="block">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Grade Level
            </span>
            <select
              value={gradeLevel}
              onChange={(e) => setGradeLevel(e.target.value as GradeLevel)}
              className="mt-1 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            >
              {GRADE_LEVELS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Subject
            </span>
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            >
              {SUBJECT_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Optional Note
            </span>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. fractions & word problems"
              maxLength={140}
              className="mt-1 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
            />
          </label>
          <div className="sm:col-span-3 flex items-center justify-end">
            <button
              type="button"
              disabled={loading}
              onClick={handleGenerate}
              className="inline-flex items-center gap-2 rounded-md bg-[#1D4ED8] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E3A8A] disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Building Diagnostic...
                </>
              ) : (
                <>
                  <Compass className="h-4 w-4" />
                  Start 5-Min Diagnostic
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Diagnostic questions */}
      {quiz.length > 0 && (
        <div className="space-y-4">
          {quiz.map((q, qIdx) => {
            const chosen = answers[qIdx];
            const isCorrect = chosen === q.correctIndex;
            return (
              <div
                key={qIdx}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B1120] p-4"
              >
                <div className="flex items-start justify-between gap-2 mb-2.5">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {qIdx + 1}. {q.question}
                  </div>
                  <span className="shrink-0 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                    {q.topic}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {q.options.map((opt, optIdx) => {
                    const selected = chosen === optIdx;
                    let cls =
                      'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 hover:border-[#1D4ED8] dark:hover:border-blue-500';
                    if (submitted) {
                      if (optIdx === q.correctIndex) {
                        cls =
                          'border-emerald-400 dark:border-emerald-600 bg-blue-50 dark:bg-blue-950/50 text-blue-900 dark:text-emerald-200 font-semibold';
                      } else if (selected) {
                        cls =
                          'border-rose-400 dark:border-rose-600 bg-rose-50 dark:bg-rose-950/50 text-rose-900 dark:text-rose-200';
                      }
                    } else if (selected) {
                      cls =
                        'border-[#1D4ED8] dark:border-blue-400 bg-blue-50 dark:bg-blue-950/40 text-blue-900 dark:text-blue-200 font-semibold';
                    }
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        disabled={submitted}
                        onClick={() =>
                          setAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))
                        }
                        className={`rounded-md border px-3 py-2 text-left text-xs transition ${cls}`}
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
                  <div className="mt-2.5 flex items-start gap-1.5 text-xs">
                    {isCorrect ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
                    ) : (
                      <XCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
                    )}
                    <span className="text-slate-600 dark:text-slate-300">
                      {q.explanation}
                    </span>
                  </div>
                )}
              </div>
            );
          })}

          {!submitted && (
            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Answered {answeredCount} / {totalQuestions}
              </span>
              <button
                type="button"
                disabled={answeredCount < totalQuestions}
                onClick={() => setSubmitted(true)}
                className="rounded-md bg-[#1D4ED8] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E3A8A] disabled:opacity-50"
              >
                Check Score &amp; Reveal Roadmap
              </button>
            </div>
          )}

          {/* Results & 4-Week Roadmap */}
          {submitted && (
            <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/25 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-[#1D4ED8] dark:text-blue-400">
                    Diagnostic Result
                  </div>
                  <div className="font-serif text-2xl font-bold text-slate-900 dark:text-slate-100">
                    {score} / {totalQuestions}{' '}
                    <span className="text-sm font-sans font-medium text-slate-600 dark:text-slate-400">
                      ({Math.round((score / Math.max(1, totalQuestions)) * 100)}%)
                    </span>
                  </div>
                  {weakTopics.length > 0 ? (
                    <p className="mt-1 text-xs text-amber-800 dark:text-amber-300">
                      Priority units to review: <strong>{weakTopics.join(', ')}</strong>
                    </p>
                  ) : (
                    <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-300">
                      Strong baseline across all checked units! Ready for enrichment and exam mastery.
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 print:hidden">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Copied' : 'Copy Plan'}
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Print
                  </button>
                  <button
                    type="button"
                    disabled={saving || saved}
                    onClick={handleSave}
                    className="inline-flex items-center gap-1 rounded-md bg-[#1D4ED8] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E3A8A] disabled:opacity-60"
                  >
                    <Bookmark className="h-3.5 w-3.5" />
                    {saved ? 'Saved!' : saving ? 'Saving...' : 'Save Roadmap'}
                  </button>
                </div>
              </div>

              {roadmap.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  {roadmap.map((w) => (
                    <div
                      key={w.week}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] p-3.5 space-y-1"
                    >
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8] dark:text-blue-400">
                        Week {w.week}
                      </div>
                      <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {w.focus}
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-300">
                        <span className="font-semibold">Goal:</span> {w.goal}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-semibold">Practice:</span> {w.practice}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
