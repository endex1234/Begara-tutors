import React, { useState } from 'react';
import {
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Pencil,
  Video,
  X,
} from 'lucide-react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { WEEK_DAYS, type Language, type MatchAgreement } from '../types';
import { isSafeHttpsUrl } from '../utils/tutorMatcher';

interface ClassTimetablePanelProps {
  lang: Language;
  match: MatchAgreement;
  currentUid: string;
  isAdmin: boolean;
  onRefresh?: () => void;
}

function detectMeetingPlatform(url: string): string {
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (host.includes('meet.google.com')) return 'Google Meet';
    if (host.includes('zoom.us')) return 'Zoom';
    if (host.includes('meet.jit.si')) return 'Jitsi Meet';
    if (host.includes('teams.microsoft.com') || host.includes('teams.live.com')) return 'Microsoft Teams';
    return 'Live Class';
  } catch {
    return 'Live Class';
  }
}

export const ClassTimetablePanel: React.FC<ClassTimetablePanelProps> = ({
  lang,
  match,
  currentUid,
  isAdmin,
  onRefresh,
}) => {
  const isAm = lang === 'am';
  const canEdit = isAdmin || match.tutorOwnerId === currentUid;

  const [editing, setEditing] = useState(false);
  const [days, setDays] = useState<string[]>(match.classDays || []);
  const [classTime, setClassTime] = useState(match.classTime || '');
  const [meetingUrl, setMeetingUrl] = useState(match.classMeetingUrl || '');
  const [scheduleNote, setScheduleNote] = useState(match.classScheduleNote || '');
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const safeUrl =
    match.classMeetingUrl && isSafeHttpsUrl(match.classMeetingUrl)
      ? match.classMeetingUrl
      : '';
  const platformName = safeUrl ? detectMeetingPlatform(safeUrl) : '';
  const hasAnySchedule =
    Boolean(safeUrl) ||
    Boolean(match.classDays && match.classDays.length > 0) ||
    Boolean(match.classTime?.trim()) ||
    Boolean(match.classScheduleNote?.trim());

  const openEditor = () => {
    setDays(match.classDays || []);
    setClassTime(match.classTime || '');
    setMeetingUrl(match.classMeetingUrl || '');
    setScheduleNote(match.classScheduleNote || '');
    setStatusMsg(null);
    setEditing(true);
  };

  const toggleDay = (day: string) => {
    setDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].slice(0, 7)
    );
  };

  const handleCopy = async () => {
    if (!safeUrl) return;
    try {
      await navigator.clipboard.writeText(safeUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures on restricted contexts
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    const trimmedUrl = meetingUrl.trim().slice(0, 300);
    if (trimmedUrl && !isSafeHttpsUrl(trimmedUrl)) {
      setStatusMsg({
        type: 'err',
        text: isAm
          ? 'እባክዎ ትክክለኛ https:// የGoogle Meet፣ Zoom ወይም Jitsi ሊንክ ያስገቡ።'
          : 'Please enter a valid https:// Google Meet, Zoom, or Jitsi meeting link.',
      });
      return;
    }

    setSaving(true);
    try {
      await updateDoc(doc(db, 'matchAgreements', match.id), {
        classMeetingUrl: trimmedUrl,
        classDays: days.slice(0, 7),
        classTime: classTime.trim().slice(0, 40),
        classScheduleNote: scheduleNote.trim().slice(0, 240),
        updatedAt: serverTimestamp(),
      });
      setEditing(false);
      setStatusMsg({
        type: 'ok',
        text: isAm
          ? 'የክፍል ሰሌዳ እና የቀጥታ ትምህርት ሊንክ ተቀምጧል።'
          : 'Live class timetable and meeting link saved.',
      });
      onRefresh?.();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `matchAgreements/${match.id}`);
      setStatusMsg({
        type: 'err',
        text: isAm
          ? 'ሰሌዳውን ማስቀመጥ አልተቻለም።'
          : 'Could not save the timetable. Please try again.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 rounded-xl bg-gradient-to-br from-blue-50/70 via-white to-amber-50/40 dark:from-[#0B1120] dark:via-[#0F172A] dark:to-[#0B1120] border border-blue-200/80 dark:border-blue-900/70 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-[#1E3A8A] text-amber-300">
            <CalendarClock className="w-4 h-4" />
          </div>
          <div>
            <h5 className="text-xs sm:text-sm font-extrabold text-[#0F172A] dark:text-white">
              {isAm ? 'የቀጥታ ትምህርት ሰሌዳ እና ሊንክ' : 'Live Class Timetable & Meeting Link'}
            </h5>
            {platformName && (
              <span className="text-[10px] font-bold text-[#1D4ED8] dark:text-blue-400">
                {platformName}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {safeUrl && !editing && (
            <>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#111827] border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{isAm ? 'ተቀድቷል' : 'Copied'}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>{isAm ? 'ሊንክ ቅዳ' : 'Copy Link'}</span>
                  </>
                )}
              </button>
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white text-xs font-bold shadow-xs transition-colors"
              >
                <Video className="w-3.5 h-3.5 text-amber-300" />
                <span>{isAm ? 'ቀጥታ ትምህርት ይግቡ' : 'Join Live Class'}</span>
                <ExternalLink className="w-3 h-3 opacity-80" />
              </a>
            </>
          )}
          {canEdit && !editing && (
            <button
              type="button"
              onClick={openEditor}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 dark:bg-amber-950/60 dark:hover:bg-amber-900/60 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-800 text-xs font-bold"
            >
              <Pencil className="w-3 h-3" />
              <span>
                {hasAnySchedule
                  ? isAm
                    ? 'አስተካክል'
                    : 'Edit Schedule'
                  : isAm
                    ? 'ሰሌዳ እና ሊንክ አዘጋጅ'
                    : 'Set Schedule & Link'}
              </span>
            </button>
          )}
        </div>
      </div>

      {statusMsg && (
        <div
          className={`px-3 py-2 rounded-lg text-xs flex items-center gap-2 ${
            statusMsg.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800'
              : 'bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200 border border-red-200 dark:border-red-900'
          }`}
        >
          {statusMsg.type === 'ok' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {!editing ? (
        hasAnySchedule ? (
          <div className="space-y-2 text-xs">
            {match.classDays && match.classDays.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {match.classDays.map((day) => (
                  <span
                    key={day}
                    className="px-2 py-0.5 rounded-md bg-[#1E3A8A] text-amber-300 font-bold text-[11px]"
                  >
                    {day}
                  </span>
                ))}
                {match.classTime && (
                  <span className="ml-1 font-mono-nums font-bold text-slate-800 dark:text-slate-200">
                    {match.classTime}
                  </span>
                )}
              </div>
            )}
            {(!match.classDays || match.classDays.length === 0) && match.classTime && (
              <div className="font-mono-nums font-bold text-slate-800 dark:text-slate-200">
                {match.classTime}
              </div>
            )}
            {match.classScheduleNote && (
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                {match.classScheduleNote}
              </p>
            )}
          </div>
        ) : (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isAm
              ? 'ሳምንታዊ የክፍል ቀናት፣ ሰዓት እና የGoogle Meet/Zoom ሊንክ ገና አልተዘጋጀም።'
              : 'No recurring class timetable or meeting link set yet. The assigned tutor or admin can add one anytime.'}
          </p>
        )
      ) : (
        <form onSubmit={handleSave} className="space-y-3 pt-2 border-t border-blue-200/60 dark:border-blue-900/60">
          <div>
            <span className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              {isAm ? 'ሳምንታዊ የትምህርት ቀናት' : 'Recurring Weekly Days'}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {WEEK_DAYS.map((day) => {
                const selected = days.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleDay(day)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors ${
                      selected
                        ? 'bg-[#1E3A8A] text-amber-300 border-[#1E3A8A]'
                        : 'bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:border-[#1D4ED8]'
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isAm ? 'ሰዓት' : 'Class Time'}
              </label>
              <input
                type="text"
                maxLength={40}
                value={classTime}
                onChange={(e) => setClassTime(e.target.value)}
                placeholder="e.g., 4:00 PM – 5:30 PM"
                className="w-full px-3 py-2 text-xs bg-white dark:bg-[#111827] border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isAm ? 'የGoogle Meet / Zoom / Jitsi ሊንክ' : 'Google Meet / Zoom / Jitsi Link (HTTPS)'}
              </label>
              <input
                type="url"
                maxLength={300}
                value={meetingUrl}
                onChange={(e) => setMeetingUrl(e.target.value)}
                placeholder="https://meet.google.com/abc-defg-hij"
                className="w-full px-3 py-2 text-xs bg-white dark:bg-[#111827] border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
              {isAm ? 'የሰሌዳ ማስታወሻ (አማራጭ)' : 'Schedule Note (optional)'}
            </label>
            <input
              type="text"
              maxLength={240}
              value={scheduleNote}
              onChange={(e) => setScheduleNote(e.target.value)}
              placeholder={
                isAm
                  ? 'ምሳሌ፡ በኦንላይን 1-ለ-1 ትምህርት — ደብተር ያዘጋጁ'
                  : 'e.g., Bring Grade 10 Physics workbook and calculator'
              }
              className="w-full px-3 py-2 text-xs bg-white dark:bg-[#111827] border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              <X className="w-3.5 h-3.5" />
              <span>{isAm ? 'ሰርዝ' : 'Cancel'}</span>
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white text-xs font-bold disabled:opacity-50"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{saving ? (isAm ? 'በማስቀመጥ ላይ…' : 'Saving…') : isAm ? 'አስቀምጥ' : 'Save Timetable'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
