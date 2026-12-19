import React from 'react';
import { Printer, X } from 'lucide-react';
import { formatGradeLabel, type TranslationDict } from '../i18n/translations';
import type { Language, MatchAgreement, SessionLog } from '../types';
import { formatEthiopianDate } from '../utils/ethiopianDate';

interface ReceiptModalProps {
  t: TranslationDict;
  lang: Language;
  match: MatchAgreement;
  logs: SessionLog[];
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  t,
  lang,
  match,
  logs,
  onClose,
}) => {
  const todayIso = new Date().toISOString().slice(0, 10);
  const todayEth = formatEthiopianDate(todayIso, lang);
  const totalHours = logs.reduce((sum, entry) => sum + (Number(entry.hours) || 0), 0);
  const confirmedHours = logs
    .filter((entry) => entry.parentConfirmed)
    .reduce((sum, entry) => sum + (Number(entry.hours) || 0), 0);
  const totalTuitionEtb = Math.round(totalHours * match.agreedHourlyRate);
  const totalCoordinatorFeeEtb =
    (match.parentOfflineFeePaid ? match.parentOfflineFeeEtb : 0) +
    (match.tutorOfflineFeePaid ? match.tutorOfflineFeeEtb : 0);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200/90 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-7 sm:p-8 space-y-6">
        <div className="border-b border-slate-200 pb-4 flex items-start justify-between gap-4">
          <div>
            <h3 className="font-display text-xl font-bold text-slate-900">
              {t.receiptTitle}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Birhan Tutors · Coordinator: Endalamaw Yemataw ·{' '}
              <span className="font-mono-nums">0703144821 / 0925783645</span> · Telegram: @index-19
            </p>
            <p className="text-[11px] font-mono-nums text-slate-400 mt-0.5">
              Ref: {match.id} · Issued: {todayIso}
              {todayEth ? ` (${todayEth})` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-xl no-print"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs sm:text-sm">
          <div>
            <dt className="text-xs text-slate-500">Parent / Student</dt>
            <dd className="font-semibold text-slate-900 mt-0.5">
              {match.parentDisplayName} ({match.studentName})
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Verified Tutor</dt>
            <dd className="font-semibold text-slate-900 mt-0.5">{match.tutorDisplayName}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Grade & Village</dt>
            <dd className="font-semibold text-slate-900 mt-0.5">
              {formatGradeLabel(match.gradeLevel, lang)} · {match.village}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Agreed Rate</dt>
            <dd className="font-mono-nums font-bold text-[#0F766E] mt-0.5">
              {match.agreedHourlyRate} ETB / hr
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">{t.totalHoursLabel}</dt>
            <dd className="font-mono-nums font-bold text-slate-900 mt-0.5">
              {totalHours} hrs ({confirmedHours} confirmed)
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">{t.estimatedTuitionLabel}</dt>
            <dd className="font-mono-nums font-bold text-[#0F766E] mt-0.5">
              {totalTuitionEtb.toLocaleString()} ETB
            </dd>
          </div>
        </dl>

        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-slate-200 text-xs font-bold text-slate-800">
            Offline Coordinator Placement Fees
          </div>
          <div className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <span className="text-slate-500 block">Parent Offline Fee</span>
              <span className="font-mono-nums font-semibold text-slate-900">
                {match.parentOfflineFeeEtb.toLocaleString()} ETB ·{' '}
                {match.parentOfflineFeePaid ? t.paidOffline : t.unpaidOffline}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Tutor Offline Fee</span>
              <span className="font-mono-nums font-semibold text-slate-900">
                {match.tutorOfflineFeeEtb.toLocaleString()} ETB ·{' '}
                {match.tutorOfflineFeePaid ? t.paidOffline : t.unpaidOffline}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Total Coordinator Received</span>
              <span className="font-mono-nums font-bold text-[#0F766E]">
                {totalCoordinatorFeeEtb.toLocaleString()} ETB
              </span>
            </div>
            {match.offlineFeeReceiptNote && (
              <div className="sm:col-span-3 pt-2 border-t border-slate-100 text-slate-600">
                Note / Ref: {match.offlineFeeReceiptNote}
              </div>
            )}
            {(match.promoCode || (match.discountEtb && match.discountEtb > 0)) && (
              <div className="sm:col-span-3 pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-slate-700">
                <span>
                  {t.promoAppliedLabel}:{' '}
                  <strong className="font-mono-nums text-[#0F766E]">
                    {match.promoCode || 'PROMO'}
                  </strong>
                </span>
                <span className="font-mono-nums font-semibold text-[#0F766E]">
                  -{Number(match.discountEtb || 0).toLocaleString()} ETB
                </span>
              </div>
            )}
            {match.paymentReference && match.paymentMethod && match.paymentMethod !== 'none' && (
              <div className="sm:col-span-3 pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-slate-700">
                <div>
                  <span className="text-slate-500">{t.paymentRefCodeLabel}: </span>
                  <strong className="font-mono-nums text-slate-900">
                    {match.paymentMethod.replace('_', ' ').toUpperCase()} · {match.paymentReference}
                  </strong>
                  {match.paymentAmountEtb ? (
                    <span className="font-mono-nums text-slate-600 ml-2">
                      ({match.paymentAmountEtb.toLocaleString()} ETB)
                    </span>
                  ) : null}
                </div>
                <span
                  className={`font-semibold px-2 py-0.5 rounded-full text-[11px] ${
                    match.paymentStatus === 'verified'
                      ? 'bg-emerald-50 text-[#0F766E] border border-emerald-200'
                      : 'bg-amber-50 text-amber-800 border border-amber-200'
                  }`}
                >
                  {match.paymentStatus === 'verified' ? t.paymentVerifiedLabel : t.paymentSubmittedLabel}
                </span>
              </div>
            )}
          </div>
        </div>

        {logs.length > 0 && (
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-slate-200 text-xs font-bold text-slate-800">
              Logged Tutoring Sessions ({logs.length})
            </div>
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-white border-b border-slate-100 text-slate-500 text-left">
                  <th className="py-2 px-3 font-semibold">Date</th>
                  <th className="py-2 px-3 font-semibold">Topic</th>
                  <th className="py-2 px-3 font-semibold text-right">Hours</th>
                  <th className="py-2 px-3 font-semibold text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[...logs]
                  .sort((a, b) => a.date.localeCompare(b.date))
                  .map((entry) => (
                    <tr key={entry.id}>
                      <td className="py-2 px-3 font-mono-nums text-slate-800 whitespace-nowrap">
                        <div>{entry.date}</div>
                        {formatEthiopianDate(entry.date, lang) && (
                          <div className="text-[10px] font-sans text-slate-500">
                            {formatEthiopianDate(entry.date, lang)}
                          </div>
                        )}
                      </td>
                      <td className="py-2 px-3 text-slate-700">{entry.topicNote}</td>
                      <td className="py-2 px-3 font-mono-nums text-right text-slate-800">
                        {entry.hours}
                      </td>
                      <td className="py-2 px-3 font-mono-nums text-right text-slate-900 font-medium">
                        {Math.round(entry.hours * match.agreedHourlyRate).toLocaleString()} ETB
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}

        <p className="text-[11px] text-slate-500 leading-relaxed">{t.noPaymentNote}</p>

        <div className="flex justify-end gap-2.5 no-print">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-xl hover:bg-slate-200"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-xl hover:bg-[#115E59]"
          >
            <Printer className="w-4 h-4" />
            <span>Print Receipt</span>
          </button>
        </div>
      </div>
    </div>
  );
};
