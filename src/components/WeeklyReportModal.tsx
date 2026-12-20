import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, ClipboardCheck, Copy, Printer, Share2, X } from 'lucide-react';
import type { TranslationDict } from '../i18n/translations';
import type { Language, MatchAgreement, SavedStudyItem, SessionLog } from '../types';
import { formatEthiopianDate } from '../utils/ethiopianDate';

interface WeeklyReportModalProps {
  t: TranslationDict;
  lang?: Language;
  match: MatchAgreement;
  logs: SessionLog[];
  studyItems?: SavedStudyItem[];
  onClose: () => void;
}

export const WeeklyReportModal: React.FC<WeeklyReportModalProps> = ({
  t,
  lang = 'en',
  match,
  logs,
  studyItems = [],
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const weekAgoStr = weekAgo.toISOString().slice(0, 10);

  const weeklyLogs = useMemo(
    () =>
      logs
        .filter((l) => l.date >= weekAgoStr)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [logs, weekAgoStr]
  );

  const displayLogs = weeklyLogs.length > 0 ? weeklyLogs : logs.slice(0, 6);
  const totalHours = displayLogs.reduce((acc, l) => acc + (Number(l.hours) || 0), 0);
  const confirmedCount = displayLogs.filter((l) => l.parentConfirmed).length;
  const attendancePct =
    displayLogs.length > 0 ? Math.round((confirmedCount / displayLogs.length) * 100) : 0;
  const quizResults = studyItems.filter((item) => item.kind === 'quiz' || item.kind === 'exam');
  const avgQuizPct =
    quizResults.length > 0
      ? Math.round(
          (quizResults.reduce(
            (acc, q) => acc + (q.totalQuestions > 0 ? q.score / q.totalQuestions : 0),
            0
          ) /
            quizResults.length) *
            100
        )
      : null;

  const summaryText = [
    `Birhan Tutors — Weekly Progress Report`,
    `Student: ${match.studentName} (${match.gradeLevel})`,
    `Tutor: ${match.tutorDisplayName}`,
    `Village: ${match.village}`,
    `Logged Hours: ${totalHours.toFixed(1)} hrs (${displayLogs.length} session(s), ${confirmedCount} confirmed)`,
    avgQuizPct !== null ? `Average Quiz/Exam Score: ${avgQuizPct}%` : null,
    displayLogs.length > 0
      ? `Recent Topics: ${displayLogs
          .slice(0, 3)
          .map((l) => `${l.date}: ${l.topicNote}`)
          .join(' | ')}`
      : 'No sessions logged yet.',
  ]
    .filter(Boolean)
    .join('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Birhan Tutors Report — ${match.studentName}`,
          text: summaryText,
        });
        return;
      } catch {
        // User cancelled or share unsupported
      }
    }
    void handleCopy();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-8">
        <div className="no-print flex items-center justify-between px-5 py-3.5 bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-4 w-4 text-blue-700 dark:text-blue-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{t.weeklyReportTitle}</h3>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80"
            >
              <Copy className="h-3.5 w-3.5" />
              {copied ? 'Copied' : 'Copy'}
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 rounded-md"
              aria-label="Close report"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                Birhan Tutors · ብርሃን ቲውተርስ
              </p>
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                {match.studentName}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                {match.gradeLevel} · {match.village} · Tutor: <strong>{match.tutorDisplayName}</strong>
              </p>
            </div>
            <div className="text-right text-xs text-slate-500 dark:text-slate-400">
              <div className="font-semibold text-slate-700 dark:text-slate-300">
                {weeklyLogs.length > 0 ? 'Last 7 Days Summary' : 'Recent Sessions Summary'}
              </div>
              <div>
                Generated {now.toISOString().slice(0, 10)}
                {formatEthiopianDate(now, lang) && (
                  <span className="block text-[11px] text-[#1D4ED8] dark:text-blue-400 font-medium">
                    {formatEthiopianDate(now, lang)}
                  </span>
                )}
              </div>
              <div>Ref: {match.id.slice(0, 10).toUpperCase()}</div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-lg bg-blue-50 dark:bg-blue-950/45 border border-blue-100 dark:border-blue-900/70 p-3">
              <div className="text-xl font-bold text-blue-800 dark:text-blue-200 tabular-nums">
                {totalHours.toFixed(1)}h
              </div>
              <div className="text-[11px] font-medium text-blue-700 dark:text-blue-400">Logged Hours</div>
            </div>
            <div className="rounded-lg bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {displayLogs.length}
              </div>
              <div className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Sessions</div>
            </div>
            <div className="rounded-lg bg-blue-50 dark:bg-blue-950/45 border border-blue-100 dark:border-blue-900/70 p-3">
              <div className="text-xl font-bold text-blue-800 dark:text-blue-300 tabular-nums">
                {attendancePct}%
              </div>
              <div className="text-[11px] font-medium text-emerald-700 dark:text-blue-400">Parent Confirmed</div>
            </div>
            <div className="rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-100 dark:border-amber-900/60 p-3">
              <div className="text-xl font-bold text-amber-800 dark:text-amber-300 tabular-nums">
                {avgQuizPct !== null ? `${avgQuizPct}%` : '—'}
              </div>
              <div className="text-[11px] font-medium text-amber-700 dark:text-amber-400">Avg Quiz Score</div>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
              Tutor Session & Progress Notes
            </h4>
            {displayLogs.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 rounded-lg border border-dashed border-slate-200 dark:border-slate-800 p-4 text-center">
                No tutoring sessions have been logged yet for this agreement.
              </p>
            ) : (
              <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden divide-y divide-slate-100 dark:divide-slate-800/80">
                {displayLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-wrap items-start justify-between gap-2 px-4 py-2.5 text-sm"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{log.date}</span>
                        {formatEthiopianDate(log.date, lang) && (
                          <span className="text-[10px] text-slate-500 dark:text-slate-400">
                            ({formatEthiopianDate(log.date, lang)})
                          </span>
                        )}
                        <span>· {log.hours} hr(s)</span>
                        {log.parentConfirmed && (
                          <span className="inline-flex items-center gap-0.5 text-emerald-700 dark:text-blue-400 font-semibold">
                            <CheckCircle2 className="h-3 w-3" /> Confirmed
                          </span>
                        )}
                      </div>
                      <p className="text-slate-700 dark:text-slate-300 mt-0.5 text-xs sm:text-sm">
                        {log.topicNote}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {quizResults.length > 0 && (
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2 flex items-center gap-1.5">
                <Award className="h-3.5 w-3.5 text-amber-600" />
                Recent Online Quiz & Exam Scores
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {quizResults.slice(0, 4).map((q) => (
                  <div
                    key={q.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">{q.title}</div>
                      <div className="text-slate-500 dark:text-slate-400">{q.subject}</div>
                    </div>
                    <span className="shrink-0 font-bold text-blue-700 dark:text-blue-400 tabular-nums">
                      {q.score}/{q.totalQuestions}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>Parent: {match.parentDisplayName}</span>
            <span>Estimated Tuition (logged): {(totalHours * match.agreedHourlyRate).toLocaleString()} {t.etb}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
