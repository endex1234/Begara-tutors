import React from 'react';
import { Award, Star, CheckCircle2, ShieldCheck } from 'lucide-react';
import type { TutorProfile } from '../types';
import { BADGE_META, type TutorLeaderboardEntry } from '../utils/tutorMatcher';

interface TutorLeaderboardPanelProps {
  entries: TutorLeaderboardEntry[];
  onSelectTutor: (tutor: TutorProfile) => void;
}

export const TutorLeaderboardPanel: React.FC<TutorLeaderboardPanelProps> = ({
  entries,
  onSelectTutor,
}) => {
  const top = entries.slice(0, 6);

  if (top.length === 0) return null;

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Award className="h-5 w-5 text-amber-500" />
            Verified Tutor Leaderboard &amp; Reliability
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Ranked from verified parent ratings, confirmed session logs, ID/CV verification, and open schedule slots.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {top.map((entry, idx) => (
          <button
            key={entry.tutor.id}
            type="button"
            onClick={() => onSelectTutor(entry.tutor)}
            className="text-left rounded-lg border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B1120] p-3.5 hover:border-[#1D4ED8] dark:hover:border-blue-500 transition flex flex-col justify-between gap-2.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-xs font-extrabold ${
                    idx === 0
                      ? 'bg-amber-500 text-white'
                      : idx === 1
                        ? 'bg-slate-500 text-white'
                        : idx === 2
                          ? 'bg-orange-600 text-white'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  #{idx + 1}
                </span>
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                    {entry.tutor.fullName}
                  </div>
                  <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {entry.tutor.villagesCovered.slice(0, 2).join(', ')} ·{' '}
                    {entry.tutor.experienceYears} yrs exp
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-xs font-bold text-[#1D4ED8] dark:text-blue-400">
                  {entry.score} pts
                </div>
                {entry.reviewCount > 0 ? (
                  <div className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                    <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                    {entry.avgRating} ({entry.reviewCount})
                  </div>
                ) : (
                  <div className="text-[10px] text-slate-400">New verified</div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {entry.badges.map((b) => {
                const meta = BADGE_META[b];
                return (
                  <span
                    key={b}
                    className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold ${meta.className}`}
                  >
                    {b === 'verified_pro' && <ShieldCheck className="h-3 w-3" />}
                    {b === 'reliable_logger' && <CheckCircle2 className="h-3 w-3" />}
                    {meta.label}
                  </span>
                );
              })}
              {entry.confirmedSessions > 0 && (
                <span className="text-[10px] text-slate-500 dark:text-slate-400 ml-auto">
                  {entry.confirmedSessions}/{entry.totalSessions} confirmed ({entry.confirmRate}%)
                </span>
              )}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};
