import React, { useEffect, useRef, useState } from 'react';
import { BellRing, Check, Pause, Play, RotateCcw, Timer } from 'lucide-react';
import type { TranslationDict } from '../i18n/translations';

interface StudyTimerWidgetProps {
  t: TranslationDict;
  onApplyHoursToDraft?: (hours: number) => void;
}

const PRESETS = [
  { id: '25', label: '25m Focus', seconds: 25 * 60 },
  { id: '50', label: '50m Deep', seconds: 50 * 60 },
  { id: '60', label: '1h Lesson', seconds: 60 * 60 },
  { id: '90', label: '1.5h Lesson', seconds: 90 * 60 },
  { id: '5', label: '5m Break', seconds: 5 * 60 },
];

export const TIMER_DRAFT_STORAGE_KEY = 'birhan_timer_draft_hours';

function playGentleChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.8);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.85);
  } catch {
    // Ignore audio context restrictions
  }
}

export const StudyTimerWidget: React.FC<StudyTimerWidgetProps> = ({
  t,
  onApplyHoursToDraft,
}) => {
  const [presetSeconds, setPresetSeconds] = useState(25 * 60);
  const [remaining, setRemaining] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [savedDraftNotice, setSavedDraftNotice] = useState<number | null>(null);
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    if (!running) {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
      return;
    }
    intervalRef.current = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          setRunning(false);
          setFinished(true);
          playGentleChime();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
    };
  }, [running]);

  const elapsedSeconds = Math.max(0, presetSeconds - remaining);
  const suggestedHours = Math.max(0.5, Math.min(12, Math.round((elapsedSeconds / 3600) * 2) / 2));

  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;
  const pct = presetSeconds > 0 ? Math.round(((presetSeconds - remaining) / presetSeconds) * 100) : 0;

  const selectPreset = (seconds: number) => {
    setRunning(false);
    setFinished(false);
    setPresetSeconds(seconds);
    setRemaining(seconds);
    setSavedDraftNotice(null);
  };

  const handleSaveHoursDraft = () => {
    const hrs = elapsedSeconds >= 60 ? suggestedHours : Math.round((presetSeconds / 3600) * 2) / 2;
    const clamped = Math.max(0.5, Math.min(12, hrs));
    try {
      localStorage.setItem(TIMER_DRAFT_STORAGE_KEY, String(clamped));
    } catch {
      // ignore storage errors
    }
    setSavedDraftNotice(clamped);
    onApplyHoursToDraft?.(clamped);
    window.setTimeout(() => setSavedDraftNotice(null), 2600);
  };

  return (
    <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Timer className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400" />
          <span className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
            {t.timerWidgetTitle}
          </span>
          {finished && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70">
              <BellRing className="w-3 h-3" /> Time&apos;s up!
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => selectPreset(p.seconds)}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg border transition-colors ${
                presetSeconds === p.seconds
                  ? 'bg-slate-900 dark:bg-slate-700 text-white border-slate-900 dark:border-slate-600'
                  : 'bg-[#F8FAFC] dark:bg-[#0B1120] text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="font-mono-nums text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
          </span>
          <div className="w-28 sm:w-40 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                finished ? 'bg-amber-500' : 'bg-[#1D4ED8]'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setFinished(false);
              setRunning((prev) => !prev);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF]"
          >
            {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{running ? 'Pause' : 'Start'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setRunning(false);
              setFinished(false);
              setRemaining(presetSeconds);
            }}
            className="p-1.5 text-slate-500 dark:text-slate-400 bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Reset timer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleSaveHoursDraft}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 bg-blue-50 dark:bg-blue-950/45 border border-blue-200 dark:border-blue-800/80 rounded-xl hover:bg-blue-100 dark:hover:bg-blue-900/60"
          >
            {savedDraftNotice !== null ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Drafted {savedDraftNotice}h</span>
              </>
            ) : (
              <span>{t.useInSessionLogBtn}</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
