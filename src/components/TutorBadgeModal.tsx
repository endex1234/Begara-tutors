import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, Printer, ShieldCheck, X } from 'lucide-react';
import { formatGradeRangeSummary, type TranslationDict } from '../i18n/translations';
import type { Language, TutorProfile } from '../types';

interface TutorBadgeModalProps {
  t: TranslationDict;
  lang: Language;
  tutor: TutorProfile;
  onClose: () => void;
}

export const TutorBadgeModal: React.FC<TutorBadgeModalProps> = ({
  t,
  lang,
  tutor,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://birhan-tutors.app';
  const verifyUrl = `${origin}/?verifyTutor=${encodeURIComponent(tutor.id)}`;
  const shareText = `Birhan Tutors — Verified Home Tutor Card\nName: ${tutor.fullName}\nStatus: ${
    tutor.nationalIdVerified && tutor.cvVerified ? 'National ID & CV Verified' : 'Pending Review'
  }\nGrades: ${formatGradeRangeSummary(tutor.gradesTaught, lang)}\nSubjects: ${tutor.subjects
    .slice(0, 4)
    .join(', ')}\nAreas: ${tutor.villagesCovered.slice(0, 4).join(', ')}\nCoordinator: 0703144821 / 0925783645 (@index-19)\nVerify: ${verifyUrl}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-5">
        <div className="flex items-center justify-between gap-3 no-print">
          <h3 className="font-display text-base font-bold text-slate-900">
            {t.digitalBadgeTitle}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-xl"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Printable ID Card Surface (Zero Private Docs / Phone / Address) */}
        <div className="rounded-2xl border-2 border-[#0F766E]/30 bg-gradient-to-br from-white via-emerald-50/30 to-slate-50 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-emerald-200/70">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#0F766E]" />
              <div>
                <div className="font-display text-sm font-bold text-slate-900 leading-tight">
                  Birhan Tutors
                </div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#0F766E]">
                  Verified Home Tutor Pass
                </div>
              </div>
            </div>
            <span className="font-mono-nums text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-[#0F766E]">
              {tutor.nationalIdVerified && tutor.cvVerified ? 'ID + CV OK' : 'PENDING'}
            </span>
          </div>

          <div className="flex items-center gap-4">
            {tutor.profilePhotoDataUrl || tutor.samplePhotoUrl ? (
              <img
                src={tutor.profilePhotoDataUrl || tutor.samplePhotoUrl}
                alt={tutor.fullName}
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-2xl object-cover object-top ring-2 ring-white shadow-xs shrink-0"
              />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-[#0F766E] text-white flex items-center justify-center font-bold text-lg shrink-0">
                {tutor.fullName.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 space-y-1">
              <h4 className="font-display text-lg font-bold text-slate-900 truncate">
                {tutor.fullName}
              </h4>
              <p className="text-xs text-slate-600 truncate">{tutor.educationSummary}</p>
              <p className="text-[11px] font-semibold text-[#0F766E]">
                {formatGradeRangeSummary(tutor.gradesTaught, lang)} ·{' '}
                {tutor.villagesCovered.slice(0, 2).join(', ')}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 pt-3 border-t border-slate-200/80">
            <div className="text-[11px] text-slate-600 space-y-1 min-w-0">
              <p className="font-semibold text-slate-800 truncate">
                {tutor.subjects.slice(0, 3).join(' · ')}
              </p>
              <p className="text-[10px] text-slate-500">
                Coordinator check: <span className="font-mono-nums">0703144821 / 0925783645</span>
              </p>
              <p className="text-[10px] text-slate-400">
                No private ID number, phone, or home address shown.
              </p>
            </div>
            <div className="p-1.5 bg-white rounded-xl border border-slate-200 shrink-0">
              <QRCodeSVG value={verifyUrl} size={74} level="M" />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 no-print">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-[#F8FAFC] border border-slate-200 rounded-xl hover:bg-slate-100"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#0F766E]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy Details'}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-xl hover:bg-[#115E59]"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Card</span>
          </button>
        </div>
      </div>
    </div>
  );
};
