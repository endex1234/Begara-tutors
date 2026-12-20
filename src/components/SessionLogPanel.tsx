import React, { useEffect, useMemo, useState } from 'react';
import { CalendarCheck2, CheckCircle2, Clock, Plus, Trash2 } from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { TranslationDict } from '../i18n/translations';
import type { Language, MatchAgreement, SessionLog } from '../types';
import { formatEthiopianDate } from '../utils/ethiopianDate';
import { generateSafeId } from '../utils/fileUpload';
import { TIMER_DRAFT_STORAGE_KEY } from './StudyTimerWidget';

interface SessionLogPanelProps {
  t: TranslationDict;
  lang?: Language;
  match: MatchAgreement;
  logs: SessionLog[];
  currentUid: string;
  isAdmin: boolean;
  onRefresh: () => void;
}

export const SessionLogPanel: React.FC<SessionLogPanelProps> = ({
  t,
  lang = 'en',
  match,
  logs,
  currentUid,
  isAdmin,
  onRefresh,
}) => {
  const isTutor = match.tutorOwnerId === currentUid;
  const isParent = match.parentOwnerId === currentUid;
  const todayStr = new Date().toISOString().slice(0, 10);

  const [showForm, setShowForm] = useState(false);
  const [date, setDate] = useState(todayStr);
  const [hours, setHours] = useState(2);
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

  const totalHours = useMemo(
    () => sortedLogs.reduce((sum, entry) => sum + (Number(entry.hours) || 0), 0),
    [sortedLogs]
  );
  const confirmedHours = useMemo(
    () =>
      sortedLogs
        .filter((e) => e.parentConfirmed)
        .reduce((sum, entry) => sum + (Number(entry.hours) || 0), 0),
    [sortedLogs]
  );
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
      setErrorMsg('Please add a short lesson topic or progress note.');
      return;
    }
    setBusyId('create');
    setErrorMsg(null);
    const logId = generateSafeId('sess');
    try {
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
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setTopicNote('');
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
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 font-bold text-slate-900 dark:text-slate-100">
            <CalendarCheck2 className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400" />
            <span>{t.attendanceTitle}</span>
          </span>
          <span className="font-mono-nums text-slate-600 dark:text-slate-400">
            {t.totalHoursLabel}: <strong className="text-slate-900 dark:text-slate-100">{totalHours} hrs</strong> ({confirmedHours} confirmed)
          </span>
          <span className="font-mono-nums text-[#1D4ED8] dark:text-blue-400 font-semibold">
            {t.estimatedTuitionLabel}: {estimatedTuition.toLocaleString()} ETB
          </span>
        </div>

        {(isTutor || isAdmin) && (
          <button
            type="button"
            onClick={() => setShowForm((prev) => !prev)}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t.logSessionBtn}</span>
          </button>
        )}
      </div>

      {showForm && (
        <form
          onSubmit={handleAddSession}
          className="p-3.5 bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-xl grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
        >
          <div className="sm:col-span-3">
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Date</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
            />
            {formatEthiopianDate(date, lang) && (
              <p className="text-[10px] text-[#1D4ED8] dark:text-blue-400 font-medium mt-0.5">
                {formatEthiopianDate(date, lang)}
              </p>
            )}
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Hours</label>
            <input
              type="number"
              required
              min={0.5}
              max={12}
              step={0.5}
              value={hours}
              onChange={(e) => setHours(Number(e.target.value))}
              className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg font-mono-nums focus:outline-none focus:border-[#1D4ED8]"
            />
            {timerDraftApplied !== null && (
              <p className="text-[10px] text-[#1D4ED8] dark:text-blue-400 font-medium mt-0.5">
                From timer ({timerDraftApplied}h)
              </p>
            )}
          </div>
          <div className="sm:col-span-5">
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Lesson Topic / Student Progress Note
            </label>
            <input
              type="text"
              required
              maxLength={500}
              value={topicNote}
              onChange={(e) => setTopicNote(e.target.value)}
              placeholder="e.g. Fractions practice — solved 8/10 correctly"
              className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>
          <div className="sm:col-span-2 flex gap-1.5">
            <button
              type="submit"
              disabled={busyId === 'create'}
              className="flex-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] disabled:opacity-50"
            >
              {busyId === 'create' ? '...' : 'Save'}
            </button>
          </div>
        </form>
      )}

      {errorMsg && <p className="text-xs text-red-700 dark:text-red-400">{errorMsg}</p>}

      {sortedLogs.length === 0 ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">No lesson sessions logged yet.</p>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border border-slate-200/80 dark:border-slate-800/80 rounded-xl bg-[#F8FAFC]/60 dark:bg-slate-900/50">
          {sortedLogs.map((entry) => (
            <div
              key={entry.id}
              className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-nums font-semibold text-slate-900 dark:text-slate-100">{entry.date}</span>
                  {formatEthiopianDate(entry.date, lang) && (
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                      ({formatEthiopianDate(entry.date, lang)})
                    </span>
                  )}
                  <span className="font-mono-nums font-semibold text-[#1D4ED8] dark:text-blue-400">
                    {entry.hours} hrs
                  </span>
                  <span className="text-slate-700 dark:text-slate-300">{entry.topicNote}</span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {entry.parentConfirmed ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] dark:text-blue-400">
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
                        className="px-2.5 py-1 text-[11px] font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] disabled:opacity-50"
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
          ))}
        </div>
      )}
    </div>
  );
};
