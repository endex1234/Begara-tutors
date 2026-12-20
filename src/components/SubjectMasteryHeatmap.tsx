import React, { useMemo } from 'react';
import { BarChart2, Flame } from 'lucide-react';
import type { TranslationDict } from '../i18n/translations';
import type { SavedStudyItem } from '../types';

interface SubjectMasteryHeatmapProps {
  t: TranslationDict;
  savedItems: SavedStudyItem[];
}

interface SubjectStat {
  subject: string;
  attempts: number;
  correct: number;
  total: number;
  pct: number;
}

export const SubjectMasteryHeatmap: React.FC<SubjectMasteryHeatmapProps> = ({
  t,
  savedItems,
}) => {
  const stats = useMemo<SubjectStat[]>(() => {
    const map = new Map<string, { attempts: number; correct: number; total: number }>();
    savedItems.forEach((item) => {
      if (item.kind !== 'quiz' && item.kind !== 'exam') return;
      if (!item.totalQuestions || item.totalQuestions <= 0) return;
      const key = item.subject || 'General';
      const prev = map.get(key) || { attempts: 0, correct: 0, total: 0 };
      map.set(key, {
        attempts: prev.attempts + 1,
        correct: prev.correct + (Number(item.score) || 0),
        total: prev.total + (Number(item.totalQuestions) || 0),
      });
    });

    return Array.from(map.entries())
      .map(([subject, s]) => ({
        subject,
        ...s,
        pct: Math.round((s.correct / Math.max(1, s.total)) * 100),
      }))
      .sort((a, b) => b.pct - a.pct);
  }, [savedItems]);

  if (stats.length === 0) return null;

  const getTone = (pct: number) => {
    if (pct >= 80) return { bg: 'bg-blue-50 dark:bg-blue-950/45 border-blue-200 dark:border-blue-800/80', bar: 'bg-[#1D4ED8]', text: 'text-[#1D4ED8] dark:text-blue-400', label: 'Strong' };
    if (pct >= 55) return { bg: 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/70', bar: 'bg-amber-500', text: 'text-amber-800 dark:text-amber-300', label: 'Growing' };
    return { bg: 'bg-red-50 dark:bg-red-950/45 border-red-200 dark:border-red-900/70', bar: 'bg-red-500', text: 'text-red-700 dark:text-red-400', label: 'Focus' };
  };

  return (
    <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
          <BarChart2 className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400" />
          <span>{t.masteryHeatmapTitle}</span>
        </h3>
        <div className="flex items-center gap-3 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#1D4ED8]" /> ≥80% Strong
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" /> 55–79% Growing
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-red-500" /> &lt;55% Focus
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        {stats.map((row) => {
          const tone = getTone(row.pct);
          return (
            <div key={row.subject} className={`p-3 rounded-xl border space-y-1.5 ${tone.bg}`}>
              <div className="flex items-start justify-between gap-1">
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">{row.subject}</span>
                {row.pct < 55 && <Flame className="w-3.5 h-3.5 text-red-500 shrink-0" />}
              </div>
              <div className="flex items-baseline justify-between gap-1">
                <span className={`font-mono-nums text-lg font-bold ${tone.text}`}>{row.pct}%</span>
                <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                  {row.attempts} {row.attempts === 1 ? 'try' : 'tries'}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-white/80 dark:bg-slate-900/80 overflow-hidden">
                <div className={`h-full rounded-full ${tone.bar}`} style={{ width: `${row.pct}%` }} />
              </div>
              <span className={`text-[10px] font-semibold block ${tone.text}`}>{tone.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
