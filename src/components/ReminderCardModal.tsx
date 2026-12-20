import React, { useMemo, useState } from 'react';
import {
  X,
  Copy,
  Check,
  Send,
  Share2,
  CalendarDays,
  Receipt,
  MessageCircle,
} from 'lucide-react';
import type { MatchAgreement, SessionLog } from '../types';
import { formatEthiopianDate } from '../utils/ethiopianDate';

interface ReminderCardModalProps {
  match: MatchAgreement;
  sessionLogs: SessionLog[];
  onClose: () => void;
}

export const ReminderCardModal: React.FC<ReminderCardModalProps> = ({
  match,
  sessionLogs,
  onClose,
}) => {
  const [cardType, setCardType] = useState<'lesson' | 'monthly'>('lesson');
  const [lessonDate, setLessonDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [lessonTime, setLessonTime] = useState('4:00 PM');
  const [lessonTopic, setLessonTopic] = useState('Review homework & next unit');
  const [copied, setCopied] = useState(false);

  const matchLogs = useMemo(
    () => sessionLogs.filter((l) => l.matchId === match.id),
    [sessionLogs, match.id]
  );

  const ethDate = useMemo(() => {
    try {
      return formatEthiopianDate(new Date(`${lessonDate}T12:00:00`), 'en');
    } catch {
      return '';
    }
  }, [lessonDate]);

  const confirmedHours = matchLogs
    .filter((l) => l.parentConfirmed)
    .reduce((acc, l) => acc + (Number(l.hours) || 0), 0);
  const totalLoggedHours = matchLogs.reduce((acc, l) => acc + (Number(l.hours) || 0), 0);
  const estimatedTuitionEtb = Math.round(confirmedHours * (Number(match.agreedHourlyRate) || 0));

  const cardText = useMemo(() => {
    if (cardType === 'lesson') {
      return [
        `Birhan Tutors — Lesson Reminder`,
        `Student: ${match.studentName} (${match.gradeLevel})`,
        `Tutor: ${match.tutorDisplayName}`,
        `Location: ${match.village}`,
        `Date: ${lessonDate}${ethDate ? ` (${ethDate})` : ''}`,
        `Time: ${lessonTime}`,
        `Focus: ${lessonTopic}`,
        ``,
        `Coordinator & Telegram: +251 948 039 021 (0948039021) · Jemo, Addis Ababa`,
      ].join('\n');
    }
    return [
      `Birhan Tutors — Monthly Tuition Summary`,
      `Student: ${match.studentName} (${match.gradeLevel})`,
      `Parent: ${match.parentDisplayName}`,
      `Tutor: ${match.tutorDisplayName}`,
      `Rate: ${match.agreedHourlyRate} ETB / hr`,
      `Logged Hours: ${totalLoggedHours.toFixed(1)} hrs (${confirmedHours.toFixed(1)} hrs confirmed)`,
      `Confirmed Total: ${estimatedTuitionEtb.toLocaleString()} ETB`,
      `Status: ${match.parentOfflineFeePaid && match.tutorOfflineFeePaid ? 'Coordinator fee settled' : 'Check agreement ledger'}`,
      ``,
      `Coordinator & Telegram: +251 948 039 021 (0948039021) · Jemo, Addis Ababa`,
    ].join('\n');
  }, [
    cardType,
    match,
    lessonDate,
    ethDate,
    lessonTime,
    lessonTopic,
    totalLoggedHours,
    confirmedHours,
    estimatedTuitionEtb,
  ]);

  const encodedText = encodeURIComponent(cardText);
  const telegramHref = `https://t.me/share/url?url=${encodeURIComponent(window.location.origin)}&text=${encodedText}`;
  const whatsappHref = `https://wa.me/?text=${encodedText}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(cardText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Birhan Tutors Reminder',
          text: cardText,
        });
      } catch {
        // User canceled share
      }
    } else {
      handleCopy();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 dark:bg-slate-950/80 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
          <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-slate-100">
            One-Tap Telegram &amp; WhatsApp Cards
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setCardType('lesson')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-semibold transition ${
                cardType === 'lesson'
                  ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                  : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              Lesson Reminder
            </button>
            <button
              type="button"
              onClick={() => setCardType('monthly')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-semibold transition ${
                cardType === 'monthly'
                  ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                  : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Receipt className="h-3.5 w-3.5" />
              Monthly Summary
            </button>
          </div>

          {cardType === 'lesson' && (
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Date
                </span>
                <input
                  type="date"
                  value={lessonDate}
                  onChange={(e) => setLessonDate(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Time
                </span>
                <input
                  type="text"
                  value={lessonTime}
                  onChange={(e) => setLessonTime(e.target.value)}
                  maxLength={30}
                  className="mt-1 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                />
              </label>
              <label className="block col-span-2">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Lesson Topic / Focus
                </span>
                <input
                  type="text"
                  value={lessonTopic}
                  onChange={(e) => setLessonTopic(e.target.value)}
                  maxLength={120}
                  className="mt-1 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                />
              </label>
            </div>
          )}

          <pre className="whitespace-pre-wrap rounded-lg border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B1120] p-3.5 text-xs leading-relaxed text-slate-800 dark:text-slate-200 font-sans">
            {cardText}
          </pre>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center justify-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            <a
              href={telegramHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1 rounded-md bg-sky-600 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-700"
            >
              <Send className="h-3.5 w-3.5" />
              Telegram
            </a>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1 rounded-md bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              WhatsApp
            </a>
            <button
              type="button"
              onClick={handleNativeShare}
              className="inline-flex items-center justify-center gap-1 rounded-md bg-[#1D4ED8] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A]"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
