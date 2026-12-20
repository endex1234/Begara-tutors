import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Circle,
  CloudCheck,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Sparkles,
  Target,
  Trash2,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  WEEK_DAYS,
  type ExamPlan,
  type ExamStudyTask,
  type ExamTrack,
  type Language,
  type WeekDay,
} from '../types';
import { NationalExamLinks } from './NationalExamLinks';

interface ExamCountdownPlannerProps {
  lang: Language;
  user: User | null;
  onSignIn: () => void;
}

const LOCAL_STORAGE_KEY = 'birhan_exam_plan_v1';

interface TrackMeta {
  id: ExamTrack;
  labelEn: string;
  labelAm: string;
  shortEn: string;
  shortAm: string;
  defaultMonthDay: string; // MM-DD
  starterTasks: Array<{ day: WeekDay; subject: string; topic: string }>;
}

const TRACK_CONFIG: TrackMeta[] = [
  {
    id: 'G12_NATURAL',
    labelEn: 'Grade 12 · Natural Science (ESSLCE)',
    labelAm: '12ኛ ክፍል · የተፈጥሮ ሳይንስ (ESSLCE)',
    shortEn: 'G12 Natural',
    shortAm: '12ኛ ተፈጥሮ',
    defaultMonthDay: '06-15',
    starterTasks: [
      { day: 'Mon', subject: 'Mathematics', topic: 'Limits, derivatives & past-paper questions' },
      { day: 'Tue', subject: 'Physics', topic: 'Kinematics, Newton’s laws & work-energy problems' },
      { day: 'Wed', subject: 'Chemistry', topic: 'Chemical equilibrium, acids/bases & stoichiometry' },
      { day: 'Thu', subject: 'Biology', topic: 'Genetics, cellular respiration & DNA notes' },
      { day: 'Fri', subject: 'English', topic: 'Reading comprehension & grammar timed drill' },
      { day: 'Sat', subject: 'SAT / Aptitude', topic: 'Analytical reasoning & quantitative mock set' },
      { day: 'Sun', subject: 'Review', topic: 'Review weak topics & 1 full timed mock paper' },
    ],
  },
  {
    id: 'G12_SOCIAL',
    labelEn: 'Grade 12 · Social Science (ESSLCE)',
    labelAm: '12ኛ ክፍል · የማህበራዊ ሳይንስ (ESSLCE)',
    shortEn: 'G12 Social',
    shortAm: '12ኛ ማህበራዊ',
    defaultMonthDay: '06-15',
    starterTasks: [
      { day: 'Mon', subject: 'Mathematics', topic: 'Statistics, probability & linear programming' },
      { day: 'Tue', subject: 'Economics', topic: 'Supply/demand, GDP & fiscal policy review' },
      { day: 'Wed', subject: 'Geography', topic: 'Map reading, Ethiopia relief & climate zones' },
      { day: 'Thu', subject: 'History', topic: 'Modern Ethiopian & African history timeline' },
      { day: 'Fri', subject: 'English', topic: 'Vocabulary, sentence completion & passage practice' },
      { day: 'Sat', subject: 'SAT / Aptitude', topic: 'Verbal analogies & quantitative reasoning drill' },
      { day: 'Sun', subject: 'Review', topic: 'Review flashcards & take 1 timed mock exam' },
    ],
  },
  {
    id: 'G8_MINISTRY',
    labelEn: 'Grade 8 · Ministry Exam',
    labelAm: '8ኛ ክፍል · ሚኒስትሪ ፈተና',
    shortEn: 'G8 Ministry',
    shortAm: '8ኛ ሚኒስትሪ',
    defaultMonthDay: '06-08',
    starterTasks: [
      { day: 'Mon', subject: 'Mathematics', topic: 'Algebraic expressions, equations & ratios' },
      { day: 'Tue', subject: 'General Science', topic: 'Matter, cells, ecosystems & energy basics' },
      { day: 'Wed', subject: 'English', topic: 'Tenses, comprehension & vocabulary practice' },
      { day: 'Thu', subject: 'Social Studies', topic: 'Ethiopian regions, resources & citizenship' },
      { day: 'Fri', subject: 'Amharic', topic: 'Reading passage, grammar & essay structure' },
      { day: 'Sat', subject: 'IT / Mock', topic: 'Solve 1 past Grade 8 Ministry paper' },
      { day: 'Sun', subject: 'Review', topic: 'Revise mistakes from Saturday’s mock exam' },
    ],
  },
  {
    id: 'G6_MINISTRY',
    labelEn: 'Grade 6 · Ministry Exam',
    labelAm: '6ኛ ክፍል · ሚኒስትሪ ፈተና',
    shortEn: 'G6 Ministry',
    shortAm: '6ኛ ሚኒስትሪ',
    defaultMonthDay: '06-05',
    starterTasks: [
      { day: 'Mon', subject: 'Mathematics', topic: 'Fractions, decimals, perimeter & area drills' },
      { day: 'Tue', subject: 'English', topic: 'Short reading stories & grammar fill-in-the-blank' },
      { day: 'Wed', subject: 'Environmental Science', topic: 'Human body, plants, water & weather review' },
      { day: 'Thu', subject: 'Amharic', topic: 'Reading comprehension & spelling practice' },
      { day: 'Fri', subject: 'Moral Education', topic: 'Citizenship, ethics & short practice quiz' },
      { day: 'Sat', subject: 'Mock Practice', topic: 'Complete 20–30 mixed Grade 6 questions' },
      { day: 'Sun', subject: 'Review', topic: 'Go over tricky problems with a parent or tutor' },
    ],
  },
];

function getNextDefaultDate(monthDay: string): string {
  const now = new Date();
  const [m, d] = monthDay.split('-').map(Number);
  let year = now.getFullYear();
  const candidate = new Date(year, m - 1, d);
  if (candidate.getTime() <= now.getTime() + 86400000) {
    year += 1;
  }
  return `${year}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function buildStarterTasks(track: ExamTrack): ExamStudyTask[] {
  const cfg = TRACK_CONFIG.find((t) => t.id === track) || TRACK_CONFIG[0];
  return cfg.starterTasks.map((t, idx) => ({
    id: `task_${track}_${idx + 1}`,
    day: t.day,
    subject: t.subject,
    topic: t.topic,
    done: false,
  }));
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function printStudyPlan(
  trackLabel: string,
  targetDate: string,
  dailyHours: number,
  tasks: ExamStudyTask[],
  isAm: boolean
) {
  const rows = tasks
    .map(
      (t) => `
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-weight:700;color:#1e3a8a;">${escapeHtml(t.day)}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-weight:600;">${escapeHtml(t.subject)}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">${escapeHtml(t.topic)}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:center;">${t.done ? '✓' : '☐'}</td>
      </tr>`
    )
    .join('');

  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Birhan Tutors Study Plan</title></head>
  <body style="font-family:system-ui,-apple-system,sans-serif;padding:28px;color:#0f172a;max-width:820px;margin:0 auto;">
    <div style="border-bottom:3px solid #f59e0b;padding-bottom:12px;margin-bottom:20px;">
      <div style="font-size:12px;font-weight:700;color:#1e3a8a;letter-spacing:.08em;text-transform:uppercase;">Birhan Tutors · ብርሃን ቱተርስ</div>
      <h1 style="margin:6px 0 4px;font-size:22px;color:#0f172a;">${isAm ? 'ሳምንታዊ የብሔራዊ ፈተና ጥናት እቅድ' : 'Weekly National Exam Study Plan'}</h1>
      <div style="font-size:13px;color:#475569;">${escapeHtml(trackLabel)} &nbsp;|&nbsp; Target: <strong>${escapeHtml(targetDate)}</strong> &nbsp;|&nbsp; Daily Goal: <strong>${dailyHours} hrs/day</strong></div>
    </div>
    <table style="width:100%;border-collapse:collapse;font-size:13px;">
      <thead>
        <tr style="background:#0f172a;color:#fbbf24;">
          <th style="padding:9px 10px;text-align:left;">Day</th>
          <th style="padding:9px 10px;text-align:left;">Subject</th>
          <th style="padding:9px 10px;text-align:left;">Topic / Goal</th>
          <th style="padding:9px 10px;text-align:center;">Done</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    <p style="margin-top:20px;font-size:11px;color:#64748b;">Birhan Tutors · Jemo, Addis Ababa · 0948039021</p>
  </body></html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);
  const docWin = iframe.contentWindow;
  if (!docWin) {
    iframe.remove();
    return;
  }
  docWin.document.open();
  docWin.document.write(html);
  docWin.document.close();
  iframe.onload = () => {
    docWin.focus();
    docWin.print();
    window.setTimeout(() => iframe.remove(), 1200);
  };
}

export const ExamCountdownPlanner: React.FC<ExamCountdownPlannerProps> = ({
  lang,
  user,
  onSignIn,
}) => {
  const isAm = lang === 'am';

  const [track, setTrack] = useState<ExamTrack>('G12_NATURAL');
  const [targetDate, setTargetDate] = useState<string>(() => getNextDefaultDate('06-15'));
  const [dailyHours, setDailyHours] = useState<number>(3);
  const [tasks, setTasks] = useState<ExamStudyTask[]>(() => buildStarterTasks('G12_NATURAL'));
  const [dayFilter, setDayFilter] = useState<'ALL' | WeekDay>('ALL');

  // Add task form
  const [newDay, setNewDay] = useState<WeekDay>('Mon');
  const [newSubject, setNewSubject] = useState('');
  const [newTopic, setNewTopic] = useState('');

  // Cloud sync state
  const [hasRemoteDoc, setHasRemoteDoc] = useState(false);
  const [loadingPlan, setLoadingPlan] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Live countdown tick (pure local clock — zero DB writes!)
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Load saved plan from Firestore (signed-in) or localStorage (guest)
  const loadPlan = useCallback(async () => {
    if (user && user.emailVerified) {
      setLoadingPlan(true);
      try {
        const snap = await getDoc(doc(db, 'examPlans', user.uid));
        if (snap.exists()) {
          const data = snap.data() as Partial<ExamPlan>;
          const loadedTrack: ExamTrack =
            data.track && ['G6_MINISTRY', 'G8_MINISTRY', 'G12_NATURAL', 'G12_SOCIAL'].includes(data.track)
              ? data.track
              : 'G12_NATURAL';
          setTrack(loadedTrack);
          if (typeof data.targetDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.targetDate)) {
            setTargetDate(data.targetDate);
          }
          if (typeof data.dailyHours === 'number' && data.dailyHours >= 0.5 && data.dailyHours <= 12) {
            setDailyHours(data.dailyHours);
          }
          if (Array.isArray(data.tasks)) {
            setTasks(data.tasks.slice(0, 40));
          }
          setHasRemoteDoc(true);
          setDirty(false);
          return;
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `examPlans/${user.uid}`);
      } finally {
        setLoadingPlan(false);
      }
    }

    // Fallback to localStorage draft if no remote doc yet
    try {
      const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<ExamPlan>;
        if (parsed.track && ['G6_MINISTRY', 'G8_MINISTRY', 'G12_NATURAL', 'G12_SOCIAL'].includes(parsed.track)) {
          setTrack(parsed.track);
        }
        if (typeof parsed.targetDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.targetDate)) {
          setTargetDate(parsed.targetDate);
        }
        if (typeof parsed.dailyHours === 'number' && parsed.dailyHours >= 0.5 && parsed.dailyHours <= 12) {
          setDailyHours(parsed.dailyHours);
        }
        if (Array.isArray(parsed.tasks) && parsed.tasks.length > 0) {
          setTasks(parsed.tasks.slice(0, 40));
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, [user]);

  useEffect(() => {
    loadPlan();
  }, [loadPlan]);

  // Persist guest draft smoothly to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(
        LOCAL_STORAGE_KEY,
        JSON.stringify({ track, targetDate, dailyHours, tasks })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [track, targetDate, dailyHours, tasks]);

  const activeTrackCfg = useMemo(
    () => TRACK_CONFIG.find((t) => t.id === track) || TRACK_CONFIG[0],
    [track]
  );

  // Countdown math
  const countdown = useMemo(() => {
    const [y, m, d] = targetDate.split('-').map(Number);
    const targetMs = new Date(y || 2027, (m || 6) - 1, d || 15, 8, 0, 0).getTime();
    const diff = Math.max(0, targetMs - nowMs);
    const days = Math.floor(diff / 86400000);
    const hours = Math.floor((diff % 86400000) / 3600000);
    const mins = Math.floor((diff % 3600000) / 60000);
    const secs = Math.floor((diff % 60000) / 1000);
    return { days, hours, mins, secs, reached: diff === 0 };
  }, [targetDate, nowMs]);

  const completedCount = tasks.filter((t) => t.done).length;
  const progressPct = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;
  const estimatedHoursLeft = Math.round(countdown.days * dailyHours);

  const visibleTasks = useMemo(
    () => (dayFilter === 'ALL' ? tasks : tasks.filter((t) => t.day === dayFilter)),
    [tasks, dayFilter]
  );

  const handleTrackSwitch = (nextTrack: ExamTrack) => {
    const cfg = TRACK_CONFIG.find((t) => t.id === nextTrack) || TRACK_CONFIG[0];
    setTrack(nextTrack);
    setTargetDate(getNextDefaultDate(cfg.defaultMonthDay));
    setTasks(buildStarterTasks(nextTrack));
    setDirty(true);
    setBanner(null);
  };

  const handleToggleTask = (id: string) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
    setDirty(true);
  };

  const handleDeleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
    setDirty(true);
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSub = newSubject.trim().slice(0, 50);
    const cleanTopic = newTopic.trim().slice(0, 140);
    if (!cleanSub || !cleanTopic) return;
    if (tasks.length >= 40) {
      setBanner({
        type: 'err',
        text: isAm ? 'ቢበዛ 40 የጥናት ተግባራት ማስገባት ይችላሉ።' : 'Maximum 40 weekly study tasks allowed.',
      });
      return;
    }
    setTasks((prev) => [
      ...prev,
      {
        id: `task_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        day: newDay,
        subject: cleanSub,
        topic: cleanTopic,
        done: false,
      },
    ]);
    setNewSubject('');
    setNewTopic('');
    setDirty(true);
  };

  const handleSaveCloud = async () => {
    if (!user || !user.emailVerified) {
      onSignIn();
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
      setBanner({ type: 'err', text: 'Please select a valid target exam date.' });
      return;
    }
    setSaving(true);
    setBanner(null);
    try {
      const ref = doc(db, 'examPlans', user.uid);
      const clampedHours = Math.max(0.5, Math.min(12, Math.round(dailyHours * 2) / 2));
      const cleanTasks = tasks.slice(0, 40).map((t) => ({
        id: String(t.id).slice(0, 40),
        day: t.day,
        subject: String(t.subject).trim().slice(0, 50),
        topic: String(t.topic).trim().slice(0, 140),
        done: Boolean(t.done),
      }));
      const payload = {
        ownerId: user.uid,
        track,
        targetDate,
        dailyHours: clampedHours,
        tasks: cleanTasks,
        updatedAt: serverTimestamp(),
      };
      if (hasRemoteDoc) {
        await updateDoc(ref, {
          track: payload.track,
          targetDate: payload.targetDate,
          dailyHours: payload.dailyHours,
          tasks: payload.tasks,
          updatedAt: payload.updatedAt,
        });
      } else {
        await setDoc(ref, {
          ...payload,
          createdAt: serverTimestamp(),
        });
        setHasRemoteDoc(true);
      }
      setDirty(false);
      setBanner({
        type: 'ok',
        text: isAm
          ? 'የፈተና ቆጠራ እና ሳምንታዊ እቅድዎ በመለያዎ ላይ ተቀምጧል።'
          : 'Your exam countdown and weekly study plan are saved to your account.',
      });
    } catch (err) {
      handleFirestoreError(err, hasRemoteDoc ? OperationType.UPDATE : OperationType.CREATE, `examPlans/${user.uid}`);
      setBanner({
        type: 'err',
        text: isAm ? 'እቅድዎን ማስቀመጥ አልተቻለም።' : 'Could not save your study plan. Please try again.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-7">
      {/* Hero Countdown Card */}
      <div className="rounded-3xl bg-gradient-to-br from-[#0F172A] via-[#1E3A8A] to-[#1D4ED8] text-white p-6 sm:p-8 shadow-lg space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-400/45 text-xs font-bold text-amber-300">
              <CalendarClock className="w-3.5 h-3.5" />
              <span>
                {isAm
                  ? 'የብሔራዊ ፈተና ቆጠራ እና ሳምንታዊ እቅድ'
                  : 'National Exam Countdown & Weekly Planner'}
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
              {isAm ? activeTrackCfg.labelAm : activeTrackCfg.labelEn}
            </h2>
            <p className="text-sm text-blue-100 leading-relaxed">
              {isAm
                ? 'የፈተና ቀንዎን ያዘጋጁ፣ ቀሪውን ጊዜ ይከታተሉ እና ሳምንታዊ የጥናት ዝርዝርዎን በመለያዎ ውስጥ ያስቀምጡ።'
                : 'Track the days left to your Grade 6, Grade 8, or Grade 12 exam and stay on top of every subject with a saved weekly checklist.'}
            </p>
          </div>

          {/* Live Countdown Tiles */}
          <div className="grid grid-cols-4 gap-2.5 sm:gap-3 shrink-0">
            {[
              { value: countdown.days, label: isAm ? 'ቀናት' : 'Days' },
              { value: countdown.hours, label: isAm ? 'ሰዓት' : 'Hours' },
              { value: countdown.mins, label: isAm ? 'ደቂቃ' : 'Mins' },
              { value: countdown.secs, label: isAm ? 'ሰከንድ' : 'Secs' },
            ].map((box) => (
              <div
                key={box.label}
                className="min-w-[66px] sm:min-w-[80px] rounded-2xl bg-white/10 border border-white/15 backdrop-blur-sm px-2 py-3.5 text-center"
              >
                <div className="font-mono-nums text-2xl sm:text-3xl font-extrabold text-amber-300 leading-none">
                  {String(box.value).padStart(2, '0')}
                </div>
                <div className="text-[10px] sm:text-[11px] text-blue-100 font-semibold mt-1">
                  {box.label}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Track Selector Pills */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
          {TRACK_CONFIG.map((cfg) => {
            const active = cfg.id === track;
            return (
              <button
                key={cfg.id}
                type="button"
                onClick={() => handleTrackSwitch(cfg.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                  active
                    ? 'bg-amber-400 text-[#0F172A] shadow-sm'
                    : 'bg-white/10 text-white hover:bg-white/20 border border-white/15'
                }`}
              >
                {isAm ? cfg.shortAm : cfg.shortEn}
              </button>
            );
          })}
        </div>
      </div>

      {/* Settings & Stats Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                {isAm ? 'የፈተና ቀን' : 'Target Exam Date'}
              </label>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => {
                  setTargetDate(e.target.value);
                  setDirty(true);
                }}
                className="w-full px-3 py-2 text-sm font-mono-nums bg-slate-50 dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                {isAm ? 'የዕለት የጥናት ግብ (ሰዓት)' : 'Daily Study Goal (hours)'}
              </label>
              <input
                type="number"
                min={0.5}
                max={12}
                step={0.5}
                value={dailyHours}
                onChange={(e) => {
                  setDailyHours(Number(e.target.value) || 1);
                  setDirty(true);
                }}
                className="w-full px-3 py-2 text-sm font-mono-nums bg-slate-50 dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                printStudyPlan(
                  isAm ? activeTrackCfg.labelAm : activeTrackCfg.labelEn,
                  targetDate,
                  dailyHours,
                  tasks,
                  isAm
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{isAm ? 'PDF አትም' : 'Print Plan'}</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveCloud}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white text-xs font-bold shadow-xs disabled:opacity-50 transition-colors"
            >
              {user && !dirty && hasRemoteDoc ? (
                <CloudCheck className="w-4 h-4 text-amber-300" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>
                {saving
                  ? isAm
                    ? 'በማስቀመጥ ላይ…'
                    : 'Saving…'
                  : user
                    ? dirty || !hasRemoteDoc
                      ? isAm
                        ? 'ወደ መለያ አስቀምጥ'
                        : 'Save to Account'
                      : isAm
                        ? 'ተቀምጧል'
                        : 'Saved'
                    : isAm
                      ? 'ለማስቀመጥ ይግቡ'
                      : 'Sign in to Sync'}
              </span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-blue-400" />
              <span>{isAm ? 'ጠቅላላ የጥናት ሰዓት ግምት' : 'Estimated Study Hours Left'}</span>
            </span>
            <div className="font-mono-nums text-2xl font-extrabold text-[#0F172A] dark:text-white">
              {estimatedHoursLeft.toLocaleString()} {isAm ? 'ሰዓት' : 'hrs'}
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {completedCount}/{tasks.length} {isAm ? 'የሳምንት ተግባራት ተጠናቀዋል' : 'weekly tasks done'}
            </span>
          </div>
          <div className="w-16 h-16 rounded-full border-4 border-amber-400 bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center shrink-0">
            <span className="font-mono-nums text-sm font-extrabold text-[#1E3A8A] dark:text-amber-300">
              {progressPct}%
            </span>
          </div>
        </div>
      </div>

      {banner && (
        <div
          className={`p-3.5 rounded-xl border text-xs sm:text-sm flex items-center gap-2.5 ${
            banner.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-red-900 dark:text-red-200'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{banner.text}</span>
        </div>
      )}

      {/* Weekly Revision Checklist */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base sm:text-lg font-extrabold text-[#0F172A] dark:text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>{isAm ? 'ሳምንታዊ የጥናት ዝርዝር' : 'Weekly Revision Checklist'}</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {loadingPlan
                ? isAm
                  ? 'እቅድዎን በመጫን ላይ…'
                  : 'Loading your saved plan…'
                : isAm
                  ? 'የጨረሱትን ተግባር ምልክት ያድርጉ ወይም አዲስ ይጨምሩ።'
                  : 'Check off each completed study block or add your own custom revision goals.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setTasks(buildStarterTasks(track));
              setDirty(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 self-start"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{isAm ? 'የተመከረ እቅድ መልስ' : 'Reset Preset'}</span>
          </button>
        </div>

        {/* Progress Bar */}
        <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#1E3A8A] via-[#1D4ED8] to-amber-400 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Day Filter Chips */}
        <div className="flex flex-wrap gap-1.5">
          {(['ALL', ...WEEK_DAYS] as const).map((day) => {
            const active = dayFilter === day;
            return (
              <button
                key={day}
                type="button"
                onClick={() => setDayFilter(day)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                  active
                    ? 'bg-[#0F172A] text-amber-300'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-blue-50'
                }`}
              >
                {day === 'ALL' ? (isAm ? 'ሁሉም ቀናት' : 'All Days') : day}
              </button>
            );
          })}
        </div>

        {/* Task List */}
        <div className="space-y-2.5">
          {visibleTasks.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-6">
              {isAm ? 'ለዚህ ቀን ተግባር የለም። ከታች አዲስ ይጨምሩ!' : 'No tasks scheduled for this day. Add one below!'}
            </p>
          ) : (
            visibleTasks.map((task) => (
              <div
                key={task.id}
                className={`flex items-start gap-3 p-3.5 rounded-xl border transition-all ${
                  task.done
                    ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/60'
                    : 'bg-slate-50/70 dark:bg-[#0B1120] border-slate-200 dark:border-slate-800 hover:border-blue-300'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleToggleTask(task.id)}
                  className="mt-0.5 shrink-0 text-[#1D4ED8] dark:text-amber-400"
                  aria-label={task.done ? 'Mark incomplete' : 'Mark complete'}
                >
                  {task.done ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Circle className="w-5 h-5 text-slate-400 hover:text-[#1D4ED8]" />
                  )}
                </button>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-[#1E3A8A] text-amber-300 text-[10px] font-extrabold">
                      {task.day}
                    </span>
                    <span className="text-xs font-extrabold text-[#0F172A] dark:text-white">
                      {task.subject}
                    </span>
                  </div>
                  <p
                    className={`text-xs sm:text-sm mt-1 ${
                      task.done
                        ? 'line-through text-slate-400 dark:text-slate-500'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {task.topic}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteTask(task.id)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 shrink-0"
                  aria-label="Delete task"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>

        {/* Add New Task Form */}
        <form
          onSubmit={handleAddTask}
          className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-4 border-t border-slate-200 dark:border-slate-800"
        >
          <select
            value={newDay}
            onChange={(e) => setNewDay(e.target.value as WeekDay)}
            aria-label="Day"
            className="sm:col-span-2 px-3 py-2 text-xs font-bold bg-slate-50 dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
          >
            {WEEK_DAYS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            maxLength={50}
            value={newSubject}
            onChange={(e) => setNewSubject(e.target.value)}
            placeholder={isAm ? 'ትምህርት (ምሳሌ፡ ፊዚክስ)' : 'Subject (e.g., Physics)'}
            className="sm:col-span-3 px-3 py-2 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
          />
          <input
            type="text"
            required
            maxLength={140}
            value={newTopic}
            onChange={(e) => setNewTopic(e.target.value)}
            placeholder={isAm ? 'የሚጠና ርዕስ ወይም ልምምድ' : 'Topic or practice goal'}
            className="sm:col-span-5 px-3 py-2 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
          />
          <button
            type="submit"
            className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F172A] text-xs font-extrabold transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>{isAm ? 'ጨምር' : 'Add'}</span>
          </button>
        </form>
      </div>

      {/* Direct Links to National Exam Prep Platforms */}
      <NationalExamLinks lang={lang} variant="section" />
    </div>
  );
};
