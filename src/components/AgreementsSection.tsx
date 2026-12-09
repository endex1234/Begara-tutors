import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, Clock, Printer, ShieldAlert } from 'lucide-react';
import type { User } from 'firebase/auth';
import { formatGradeLabel, type TranslationDict } from '../i18n/translations';
import type { Language, MatchAgreement, ParentRequest, TutorProfile } from '../types';

interface AgreementsSectionProps {
  t: TranslationDict;
  lang: Language;
  user: User | null;
  myParentRequests: ParentRequest[];
  myTutorProfiles: TutorProfile[];
  myMatches: MatchAgreement[];
  onSignIn: () => void;
  onBack?: () => void;
}

export const AgreementsSection: React.FC<AgreementsSectionProps> = ({
  t,
  lang,
  user,
  myParentRequests,
  myTutorProfiles,
  myMatches,
  onSignIn,
  onBack,
}) => {
  const [printableMatch, setPrintableMatch] = useState<MatchAgreement | null>(null);

  const statusText = (status: MatchAgreement['status']) => {
    switch (status) {
      case 'approved':
        return t.statusApproved;
      case 'rejected':
        return t.statusRejected;
      case 'completed':
        return t.statusCompleted;
      default:
        return t.statusPendingAdmin;
    }
  };

  return (
    <section id="agreements" className="py-10 lg:py-14 bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {onBack && (
          <div className="pb-6 mb-6 border-b border-slate-200">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{t.backToHome}</span>
            </button>
          </div>
        )}

        <div className="space-y-2 mb-8">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            {t.agreementsTitle}
          </h2>
          <p className="text-sm sm:text-base text-slate-600">{t.agreementsSubtitle}</p>
        </div>

        {!user ? (
          <div className="p-6 bg-[#F8FAFC] border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-slate-700">{t.signInRequiredBanner}</p>
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59]"
            >
              {t.signIn}
            </button>
          </div>
        ) : (
          <div className="space-y-10">
            {/* My Submitted Profiles Summary */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-6 space-y-4">
                <h3 className="text-sm font-bold text-slate-900">
                  My Parent Tutoring Needs ({myParentRequests.length})
                </h3>
                {myParentRequests.length === 0 ? (
                  <p className="text-xs text-slate-500">No parent requests submitted yet.</p>
                ) : (
                  <div className="divide-y divide-slate-200">
                    {myParentRequests.map((req) => (
                      <div key={req.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {req.studentName} · {formatGradeLabel(req.gradeLevel, lang)}
                          </p>
                          <p className="text-xs text-slate-600">
                            {req.village} · <span className="font-mono-nums">{req.budgetMin}–{req.budgetMax} {t.perHour}</span>
                          </p>
                        </div>
                        <span className="text-xs font-medium text-slate-700 whitespace-nowrap shrink-0">
                          {req.nationalIdVerified ? t.verifiedId : t.statusPendingReview}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-6 space-y-4">
                <h3 className="text-sm font-bold text-slate-900">
                  My Tutor Applications ({myTutorProfiles.length})
                </h3>
                {myTutorProfiles.length === 0 ? (
                  <p className="text-xs text-slate-500">No tutor applications submitted yet.</p>
                ) : (
                  <div className="divide-y divide-slate-200">
                    {myTutorProfiles.map((tut) => (
                      <div key={tut.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">{tut.fullName}</p>
                          <p className="text-xs text-slate-600">
                            {tut.villagesCovered.slice(0, 2).join(', ')} ·{' '}
                            <span className="font-mono-nums">{tut.hourlyRateMin}–{tut.hourlyRateMax} {t.perHour}</span>
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            {tut.languagesSpoken.join(' · ')}
                          </p>
                        </div>
                        <span className="text-xs font-medium text-slate-700 whitespace-nowrap shrink-0">
                          {tut.status === 'approved' ? t.statusApproved : t.statusPendingReview}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Match Agreements */}
            <div>
              <h3 className="text-base font-bold text-slate-900 mb-4">
                Match Agreements ({myMatches.length})
              </h3>
              {myMatches.length === 0 ? (
                <div className="p-8 bg-[#F8FAFC] border border-slate-200 rounded-xl text-center text-sm text-slate-600">
                  {t.emptyStateMatches}
                </div>
              ) : (
                <div className="space-y-4">
                  {myMatches.map((match) => (
                    <div
                      key={match.id}
                      className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-900">
                          <span>{match.parentDisplayName} ({match.studentName})</span>
                          <span aria-hidden="true">↔</span>
                          <span>{match.tutorDisplayName}</span>
                        </div>
                        <div className="text-xs text-slate-600 flex flex-wrap gap-x-2 gap-y-1">
                          <span>{formatGradeLabel(match.gradeLevel, lang)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{match.village}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-nums font-semibold text-[#0F766E]">
                            {match.agreedHourlyRate} {t.perHour}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 flex flex-wrap gap-x-3 gap-y-1">
                          <span>Parent ID: {match.parentHasId ? 'Submitted' : 'Missing'}</span>
                          <span>Tutor ID: {match.tutorHasId ? 'Submitted' : 'Missing'}</span>
                          <span>Tutor CV: {match.tutorHasCv ? 'Submitted' : 'Missing'}</span>
                        </div>
                        {match.adminNote && (
                          <p className="text-xs text-slate-700 pt-1">Coordinator note: {match.adminNote}</p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-3 shrink-0">
                        {match.status === 'approved' || match.status === 'completed' ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E]">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>{statusText(match.status)}</span>
                          </span>
                        ) : match.status === 'rejected' ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
                            <ShieldAlert className="w-4 h-4" />
                            <span>{statusText(match.status)}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                            <Clock className="w-4 h-4" />
                            <span>{statusText(match.status)}</span>
                          </span>
                        )}

                        {match.status === 'approved' && (
                          <button
                            type="button"
                            onClick={() => setPrintableMatch(match)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>{t.printAgreementBtn}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Printable Agreement Modal */}
      {printableMatch && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-xl w-full p-8 space-y-6">
            <div className="border-b border-slate-200 pb-4 flex items-start justify-between">
              <div>
                <h3 className="font-display text-xl font-bold text-slate-900">
                  Begara Tutors — Official Placement Agreement
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Coordinator: Endalamaw Yemataw · Agreement #{printableMatch.id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPrintableMatch(null)}
                className="text-xs text-slate-500 hover:text-slate-900 no-print"
              >
                Close
              </button>
            </div>

            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Parent / Guardian</dt>
                <dd className="font-semibold text-slate-900">{printableMatch.parentDisplayName}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Verified Tutor</dt>
                <dd className="font-semibold text-slate-900">{printableMatch.tutorDisplayName}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Student & Grade</dt>
                <dd className="font-semibold text-slate-900">
                  {printableMatch.studentName} ({formatGradeLabel(printableMatch.gradeLevel, lang)})
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Village</dt>
                <dd className="font-semibold text-slate-900">{printableMatch.village}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Agreed Hourly Rate</dt>
                <dd className="font-mono-nums font-bold text-[#0F766E]">
                  {printableMatch.agreedHourlyRate} ETB / hr
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">National ID Verification</dt>
                <dd className="font-semibold text-[#0F766E]">Both Parent & Tutor Verified</dd>
              </div>
            </dl>

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 leading-relaxed">
              {t.noPaymentNote}
            </div>

            <div className="flex justify-end gap-3 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59]"
              >
                <Printer className="w-4 h-4" />
                <span>{t.printAgreementBtn}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
