import React, { useEffect, useMemo, useState } from 'react';
import { CalendarCheck2, CheckCircle2, Clock, Plus, Trash2 } from 'lucide-react';
import type { User } from 'firebase/auth';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { TranslationDict } from '../i18n/translations';
import type {
  AttendanceStatus,
  HomeworkStatus,
  Language,
  MatchAgreement,
  SessionLog,
} from '../types';
import { formatEthiopianDate } from '../utils/ethiopianDate';
import { generateSafeId } from '../utils/fileUpload';
import { sendTelegramAlert } from '../utils/telegramAlert';
import { TIMER_DRAFT_STORAGE_KEY } from './StudyTimerWidget';

interface SessionLogPanelProps {
  t: TranslationDict;
  lang?: Language;
  match: MatchAgreement;
  logs: SessionLog[];
  currentUid: string;
  currentUser?: User | null;
  isAdmin: boolean;
  onRefresh: () => void;
}

const ATTENDANCE_BADGES: Record<AttendanceStatus, { label: string; cls: string }> = {
  present: {
    label: 'Present',
    cls: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  },
  late: {
    label: 'Late',
    cls: 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  },
  absent: {
    label: 'Absent',
    cls: 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800',
  },
  cancelled: {
    label: 'Cancelled',
    cls: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  },
};

const HOMEWORK_LABELS: Record<HomeworkStatus, string> = {
  completed: 'HW Done',
  partial: 'HW Partial',
  pending: 'HW Pending',
  none: 'No HW',
};

export const SessionLogPanel: React.FC<SessionLogPanelProps> = ({
  t,
  lang = 'en',
  match,
  logs,
  currentUid,
  currentUser = null,
  isAdmin,
  onRefresh,
}) => {
  const isTutor = match.tutorOwnerId === currentUid;
  const isParent = match.parentOwnerId === currentUid;
  const todayStr = new Date().toISOString().slice(0, 10);

  const [showForm, setShowForm] = useState(false);
  const [date, setDate] = useState(todayStr);
  const [hours, setHours] = useState(2);
  const [attendanceStatus, setAttendanceStatus] = useState<AttendanceStatus>('present');
  const [homeworkStatus, setHomeworkStatus] = useState<HomeworkStatus>('completed');
  const [progressNote, setProgressNote] = useState('');
  const [timerDraftApplied, setTimerDraftApplied] = useState<number | null>(null);
  const [topicNote, setTopicNote] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!showForm) return;
    try {
      const raw = localStorage.getItem(TIMER_DRAFT_STORAGE_KEY);
      if (!raw) return;
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed >= 0.5 && parsed <= 12) {
        setHours(parsed);
        setTimerDraftApplied(parsed);
      }
    } catch {
      // ignore storage errors
    }
  }, [showForm]);

  const sortedLogs = useMemo(
    () => [...logs].sort((a, b) => b.date.localeCompare(a.date)),
    [logs]
  );

  const billableLogs = useMemo(
    () => sortedLogs.filter((l) => l.attendanceStatus !== 'cancelled' && l.attendanceStatus !== 'absent'),
    [sortedLogs]
  );

  const totalHours = useMemo(
    () => billableLogs.reduce((sum, entry) => sum + (Number(entry.hours) || 0), 0),
    [billableLogs]
  );
  const confirmedHours = useMemo(
    () =>
      billableLogs
        .filter((e) => e.parentConfirmed)
        .reduce((sum, entry) => sum + (Number(entry.hours) || 0), 0),
    [billableLogs]
  );
  const attendanceRatePct = useMemo(() => {
    const scheduled = sortedLogs.filter((l) => l.attendanceStatus !== 'cancelled');
    if (scheduled.length === 0) return null;
    const attended = scheduled.filter(
      (l) => !l.attendanceStatus || l.attendanceStatus === 'present' || l.attendanceStatus === 'late'
    ).length;
    return Math.round((attended / scheduled.length) * 100);
  }, [sortedLogs]);

  const estimatedTuition = Math.round(totalHours * match.agreedHourlyRate);

  const handleAddSession = async (e: React.FormEvent) => {
    e.preventDefault();
    const note = topicNote.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setErrorMsg('Please select a valid lesson date.');
      return;
    }
    const cleanHours = Math.max(0.5, Math.min(12, Number(hours) || 1));
    if (note.length < 2) {
      setErrorMsg('Please add a short lesson topic or attendance note.');
      return;
    }
    setBusyId('create');
    setErrorMsg(null);
    const logId = generateSafeId('sess');
    try {
      const cleanProgress = progressNote.trim().slice(0, 400);
      await setDoc(doc(db, 'sessionLogs', logId), {
        matchId: match.id,
        parentOwnerId: match.parentOwnerId,
        tutorOwnerId: match.tutorOwnerId,
        studentName: match.studentName.slice(0, 80),
        tutorDisplayName: match.tutorDisplayName.slice(0, 100),
        date,
        hours: cleanHours,
        topicNote: note.slice(0, 500),
        parentConfirmed: false,
        attendanceStatus,
        homeworkStatus,
        ...(cleanProgress ? { progressNote: cleanProgress } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (currentUser) {
        void sendTelegramAlert(
          currentUser,
          'attendance_updated',
          {
            attendanceStatus,
            gradeLevel: match.gradeLevel,
            hours: cleanHours,
            parentConfirmed: false,
          },
          { dedupeKey: `att_${logId}` }
        );
        if (cleanProgress) {
          void sendTelegramAlert(
            currentUser,
            'progress_report',
            {
              gradeLevel: match.gradeLevel,
              homeworkStatus,
            },
            { dedupeKey: `prog_${logId}` }
          );
        }
      }

      setTopicNote('');
      setProgressNote('');
      setAttendanceStatus('present');
      setHomeworkStatus('completed');
      setShowForm(false);
      setTimerDraftApplied(null);
      try {
        localStorage.removeItem(TIMER_DRAFT_STORAGE_KEY);
      } catch {
        // ignore storage errors
      }
      onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `sessionLogs/${logId}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirm = async (entry: SessionLog) => {
    setBusyId(entry.id);
    setErrorMsg(null);
    try {
      await updateDoc(doc(db, 'sessionLogs', entry.id), {
        parentConfirmed: true,
        updatedAt: serverTimestamp(),
      });
      if (currentUser) {
        void sendTelegramAlert(
          currentUser,
          'attendance_updated',
          {
            attendanceStatus: entry.attendanceStatus || 'present',
            gradeLevel: match.gradeLevel,
            hours: Number(entry.hours) || 0,
            parentConfirmed: true,
          },
          { dedupeKey: `att_conf_${entry.id}` }
        );
      }
      onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `sessionLogs/${entry.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (entry: SessionLog) => {
    setBusyId(entry.id);
    setErrorMsg(null);
    try {
      await deleteDoc(doc(db, 'sessionLogs', entry.id));
      onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `sessionLogs/${entry.id}`);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <span className="inline-flex items-center gap-1.5 font-bold text-slate-900 dark:text-slate-100">
            <CalendarCheck2 className="w-4 h-4 text-[#142C4F] dark:text-[#F2B93B]" />
            <span>{t.attendanceTitle}</span>
          </span>
          <span className="font-mono-nums text-slate-600 dark:text-slate-400">
            {t.totalHoursLabel}: <strong className="text-slate-900 dark:text-slate-100">{totalHours} hrs</strong> ({confirmedHours} confirmed)
          </span>
          {attendanceRatePct !== null && (
            <span className="font-mono-nums font-semibold text-emerald-700 dark:text-emerald-400">
              Attendance: {attendanceRatePct}%
            </span>
          )}
          <span className="font-mono-nums text-[#142C4F] dark:text-[#F2B93B] font-semibold">
            {t.estimatedTuitionLabel}: {estimatedTuition.toLocaleString()} ETB
          </span>
        </div>

        {(isTutor || isAdmin) && (
          <button
            type="button"
            onClick={() => setShowForm((prev) => !prev)}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-bold text-white bg-[#142C4F] rounded-lg hover:bg-[#0B1F3A] transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t.logSessionBtn}</span>
          </button>
        )}
      </div>

      {showForm && (
        <form
          onSubmit={handleAddSession}
          className="p-4 bg-[#F7F9FC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-xl space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Date
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:border-[#142C4F]"
              />
              {formatEthiopianDate(date, lang) && (
                <p className="text-[10px] text-[#142C4F] dark:text-[#F2B93B] font-medium mt-0.5">
                  {formatEthiopianDate(date, lang)}
                </p>
              )}
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Hours
              </label>
              <input
                type="number"
                required
                min={0.5}
                max={12}
                step={0.5}
                value={hours}
                onChange={(e) => setHours(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg font-mono-nums focus:outline-none focus:border-[#142C4F]"
              />
              {timerDraftApplied !== null && (
                <p className="text-[10px] text-[#142C4F] dark:text-[#F2B93B] font-medium mt-0.5">
                  From timer ({timerDraftApplied}h)
                </p>
              )}
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Attendance Status
              </label>
              <select
                value={attendanceStatus}
                onChange={(e) => setAttendanceStatus(e.target.value as AttendanceStatus)}
                className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg"
              >
                <option value="present">Present</option>
                <option value="late">Late</option>
                <option value="absent">Absent</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Homework Status
              </label>
              <select
                value={homeworkStatus}
                onChange={(e) => setHomeworkStatus(e.target.value as HomeworkStatus)}
                className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg"
              >
                <option value="completed">Completed</option>
                <option value="partial">Partially Completed</option>
                <option value="pending">Pending</option>
                <option value="none">No Homework</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Lesson Topic *
              </label>
              <input
                type="text"
                required
                maxLength={500}
                value={topicNote}
                onChange={(e) => setTopicNote(e.target.value)}
                placeholder="e.g. Fractions practice — solved 8/10 correctly"
                className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:border-[#142C4F]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Progress Report Note (optional)
              </label>
              <input
                type="text"
                maxLength={400}
                value={progressNote}
                onChange={(e) => setProgressNote(e.target.value)}
                placeholder="Strengths, challenges, next lesson goal..."
                className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:border-[#142C4F]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:underline"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busyId === 'create'}
              className="px-4 py-1.5 text-xs font-bold text-white bg-[#142C4F] rounded-lg hover:bg-[#0B1F3A] disabled:opacity-50"
            >
              {busyId === 'create' ? 'Saving…' : 'Save Attendance & Progress'}
            </button>
          </div>
        </form>
      )}

      {errorMsg && <p className="text-xs text-red-700 dark:text-red-400">{errorMsg}</p>}

      {sortedLogs.length === 0 ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">No lesson sessions logged yet.</p>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border border-slate-200/80 dark:border-slate-800/80 rounded-xl bg-[#F7F9FC]/60 dark:bg-slate-900/50">
          {sortedLogs.map((entry) => {
            const attMeta = ATTENDANCE_BADGES[entry.attendanceStatus || 'present'] || ATTENDANCE_BADGES.present;
            return (
              <div
                key={entry.id}
                className="px-3.5 py-2.5 flex flex-wrap items-start justify-between gap-2 text-xs"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-nums font-semibold text-slate-900 dark:text-slate-100">{entry.date}</span>
                    {formatEthiopianDate(entry.date, lang) && (
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                        ({formatEthiopianDate(entry.date, lang)})
                      </span>
                    )}
                    <span className={`px-1.5 py-0.5 text-[10px] font-bold rounded border ${attMeta.cls}`}>
                      {attMeta.label}
                    </span>
                    {entry.homeworkStatus && entry.homeworkStatus !== 'none' && (
                      <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                        {HOMEWORK_LABELS[entry.homeworkStatus]}
                      </span>
                    )}
                    <span className="font-mono-nums font-semibold text-[#142C4F] dark:text-[#F2B93B]">
                      {entry.hours} hrs
                    </span>
                  </div>
                  <div className="text-slate-800 dark:text-slate-200">{entry.topicNote}</div>
                  {entry.progressNote && (
                    <div className="text-[11px] text-slate-600 dark:text-slate-400 italic">
                      Progress: {entry.progressNote}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0 pt-0.5">
                  {entry.parentConfirmed ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{t.sessionConfirmedLabel}</span>
                    </span>
                  ) : (
                    <>
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                        <Clock className="w-3 h-3" />
                        <span>{t.awaitingParentConfirm}</span>
                      </span>
                      {isParent && (
                        <button
                          type="button"
                          disabled={busyId === entry.id}
                          onClick={() => handleConfirm(entry)}
                          className="px-2.5 py-1 text-[11px] font-bold text-white bg-[#142C4F] rounded-lg hover:bg-[#0B1F3A] disabled:opacity-50"
                        >
                          {t.confirmSessionBtn}
                        </button>
                      )}
                      {(isTutor || isAdmin) && (
                        <button
                          type="button"
                          disabled={busyId === entry.id}
                          onClick={() => handleDelete(entry)}
                          className="p-1 text-slate-400 dark:text-slate-500 hover:text-red-600 dark:hover:text-red-400 rounded"
                          title="Delete unconfirmed session"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
