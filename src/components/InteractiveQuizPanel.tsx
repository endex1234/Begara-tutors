import React, { useMemo, useState } from 'react';
import { Award, BookmarkPlus, CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import type { QuizQuestion } from '../types';

interface InteractiveQuizPanelProps {
  questions: QuizQuestion[];
  title: string;
  canSave: boolean;
  onSaveResult?: (score: number, total: number, weakTopics: string[], summary: string) => void;
  saving?: boolean;
  saved?: boolean;
}

export const InteractiveQuizPanel: React.FC<InteractiveQuizPanelProps> = ({
  questions,
  title,
  canSave,
  onSaveResult,
  saving = false,
  saved = false,
}) => {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);

  const answeredCount = Object.keys(answers).length;

  const { score, weakTopics } = useMemo(() => {
    let correct = 0;
    const missedTopicCounts = new Map<string, number>();
    questions.forEach((q, idx) => {
      if (answers[idx] === q.correctIndex) {
        correct += 1;
      } else {
        const key = q.topic || 'General';
        missedTopicCounts.set(key, (missedTopicCounts.get(key) || 0) + 1);
      }
    });
    const weak = Array.from(missedTopicCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([topic]) => topic);
    return { score: correct, weakTopics: weak };
  }, [questions, answers]);

  const handleSave = () => {
    if (!onSaveResult) return;
    const summaryLines = questions.map((q, idx) => {
      const picked = answers[idx];
      const mark = picked === q.correctIndex ? '✓' : '✗';
      return `${mark} Q${idx + 1}: ${q.question} (Correct: ${q.options[q.correctIndex]})`;
    });
    const weakLine =
      weakTopics.length > 0
        ? `Weak topics to review: ${weakTopics.join(', ')}`
        : 'All topics mastered!';
    onSaveResult(
      score,
      questions.length,
      weakTopics,
      `Score: ${score}/${questions.length}\n${weakLine}\n\n${summaryLines.join('\n')}`.slice(0, 5800)
    );
  };

  const resetQuiz = () => {
    setAnswers({});
    setSubmitted(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/80 dark:border-slate-800/80">
        <div>
          <h4 className="text-xs font-bold text-[#1D4ED8] dark:text-blue-400 uppercase tracking-wider">
            Interactive Quiz · {title}
          </h4>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono-nums">
            {answeredCount} / {questions.length} answered
          </p>
        </div>
        {submitted && (
          <button
            type="button"
            onClick={resetQuiz}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Retry</span>
          </button>
        )}
      </div>

      {submitted && (
        <div
          className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            score >= Math.ceil(questions.length * 0.7)
              ? 'bg-blue-50 dark:bg-blue-950/45 border-blue-200 dark:border-blue-800/80 text-blue-950 dark:text-blue-100'
              : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/70 text-amber-950 dark:text-amber-100'
          }`}
        >
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-sm font-bold">
              <Award className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400" />
              <span className="font-mono-nums">
                Score: {score} / {questions.length} (
                {Math.round((score / Math.max(1, questions.length)) * 100)}%)
              </span>
            </div>
            <p className="text-xs">
              {weakTopics.length > 0
                ? `Focus next on: ${weakTopics.join(', ')}`
                : 'Great job — you answered every topic correctly!'}
            </p>
          </div>
          {canSave && onSaveResult && (
            <button
              type="button"
              disabled={saving || saved}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] disabled:opacity-60 shrink-0"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              <span>{saved ? 'Result Saved' : saving ? 'Saving...' : 'Save Quiz Result'}</span>
            </button>
          )}
        </div>
      )}

      <div className="space-y-3.5">
        {questions.map((q, qIdx) => {
          const picked = answers[qIdx];
          return (
            <div
              key={`${qIdx}-${q.question.slice(0, 12)}`}
              className="p-4 rounded-xl bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <span className="font-mono-nums text-[#1D4ED8] dark:text-blue-400 mr-1.5">Q{qIdx + 1}.</span>
                  {q.question}
                </p>
                <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded shrink-0">
                  {q.topic}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {q.options.map((opt, oIdx) => {
                  const isSelected = picked === oIdx;
                  const isCorrect = oIdx === q.correctIndex;
                  let btnClass =
                    'bg-[#F8FAFC] dark:bg-[#0B1120] border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-[#1D4ED8]/60 dark:hover:border-blue-500/70';
                  if (submitted) {
                    if (isCorrect) {
                      btnClass = 'bg-blue-50 dark:bg-blue-950/45 border-[#1D4ED8] text-blue-950 dark:text-blue-100 font-semibold';
                    } else if (isSelected && !isCorrect) {
                      btnClass = 'bg-red-50 dark:bg-red-950/45 border-red-400 text-red-900 dark:text-red-200';
                    } else {
                      btnClass = 'bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500';
                    }
                  } else if (isSelected) {
                    btnClass = 'bg-[#1D4ED8]/10 dark:bg-blue-500/15 border-[#1D4ED8] text-[#1D4ED8] dark:text-blue-400 font-semibold';
                  }

                  return (
                    <button
                      key={`${qIdx}-${oIdx}`}
                      type="button"
                      disabled={submitted}
                      onClick={() => setAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))}
                      className={`text-left px-3 py-2 text-xs rounded-lg border transition-colors flex items-start gap-2 ${btnClass}`}
                    >
                      <span className="font-mono-nums font-bold shrink-0">
                        {String.fromCharCode(65 + oIdx)}.
                      </span>
                      <span className="flex-1">{opt}</span>
                      {submitted && isCorrect && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-blue-400 shrink-0 mt-0.5" />
                      )}
                      {submitted && isSelected && !isCorrect && (
                        <XCircle className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
                      )}
                    </button>
                  );
                })}
              </div>

              {submitted && (
                <p className="text-[11px] text-slate-600 dark:text-slate-400 bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-100 dark:border-slate-800/80 rounded-lg px-3 py-2">
                  <strong className="text-slate-800 dark:text-slate-200">Explanation:</strong> {q.explanation}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {!submitted && (
        <div className="flex justify-end pt-2">
          <button
            type="button"
            disabled={answeredCount === 0}
            onClick={() => setSubmitted(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] disabled:opacity-40 transition-colors"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Check Score ({answeredCount}/{questions.length})</span>
          </button>
        </div>
      )}
    </div>
  );
};
