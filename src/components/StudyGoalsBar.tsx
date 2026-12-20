import React from 'react';
import { Award, Flame, Lightbulb, Target, Trophy } from 'lucide-react';
import type { TranslationDict } from '../i18n/translations';
import type { SavedStudyItem, StudyGoal } from '../types';

interface StudyGoalsBarProps {
  t: TranslationDict;
  goal: StudyGoal | null;
  savedItems: SavedStudyItem[];
  isSignedIn: boolean;
  onUpdateTarget: (newTarget: number) => Promise<void>;
}

export const StudyGoalsBar: React.FC<StudyGoalsBarProps> = ({
  t,
  goal,
  savedItems,
  isSignedIn,
  onUpdateTarget,
}) => {
  const weekAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const completedThisWeek = savedItems.filter((item) => {
    if (item.kind !== 'quiz' && item.kind !== 'exam') return false;
    const raw = item.createdAt as { toMillis?: () => number } | string | undefined;
    const ms =
      typeof raw === 'object' && raw?.toMillis
        ? raw.toMillis()
        : typeof raw === 'string'
        ? Date.parse(raw)
        : 0;
    return !ms || ms >= weekAgoMs;
  }).length;

  const target = goal?.weeklyQuizTarget || 5;
  const streak = goal?.currentStreak || 0;
  const progressPct = Math.min(100, Math.round((completedThisWeek / Math.max(1, target)) * 100));

  const badges = [
    {
      label: 'First Quiz',
      earned: (goal?.totalQuizzesCompleted || 0) >= 1,
      icon: Award,
    },
    {
      label: '3-Day Streak',
      earned: (goal?.longestStreak || 0) >= 3,
      icon: Flame,
    },
    {
      label: 'Exam Ready',
      earned: (goal?.totalExamsCompleted || 0) >= 1,
      icon: Trophy,
    },
    {
      label: 'Hint Learner',
      earned: (goal?.totalHintsUsed || 0) >= 1,
      icon: Lightbulb,
    },
  ];

  return (
    <div className="mb-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2.5">
          <div className="h-10 w-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 flex items-center justify-center">
            <Flame className="h-5 w-5 text-amber-600" />
          </div>
          <div>
            <div className="text-lg font-bold text-slate-900 dark:text-slate-100 leading-none tabular-nums">
              {streak}
            </div>
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
              {t.studyStreakLabel}
            </div>
          </div>
        </div>

        <div className="h-8 w-px bg-slate-200 dark:bg-slate-700 hidden sm:block" />

        <div className="min-w-[200px] flex-1">
          <div className="flex items-center justify-between gap-2 text-xs mb-1">
            <span className="font-semibold text-slate-700 dark:text-slate-300 inline-flex items-center gap-1">
              <Target className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
              {t.weeklyGoalLabel}: {completedThisWeek}/{target}
            </span>
            {isSignedIn && (
              <select
                value={target}
                onChange={(e) => void onUpdateTarget(Number(e.target.value))}
                className="text-[11px] border border-slate-200 dark:border-slate-800 rounded px-1.5 py-0.5 bg-slate-50 dark:bg-slate-900/70 text-slate-700 dark:text-slate-300"
                aria-label="Weekly quiz target"
              >
                {[3, 5, 7, 10, 15].map((n) => (
                  <option key={n} value={n}>
                    Target: {n}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-blue-600 rounded-full transition-all"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {badges.map(({ label, earned, icon: Icon }) => (
          <span
            key={label}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
              earned
                ? 'bg-blue-50 dark:bg-blue-950/45 text-blue-800 dark:text-blue-200 border-blue-200 dark:border-blue-800/80'
                : 'bg-slate-50 dark:bg-slate-900/70 text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-800'
            }`}
          >
            <Icon className="h-3 w-3" />
            {label}
          </span>
        ))}
      </div>
    </div>
  );
};
