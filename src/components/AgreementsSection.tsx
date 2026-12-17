import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  MessageSquare,
  Pencil,
  Printer,
  ShieldAlert,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { formatGradeLabel, type TranslationDict } from '../i18n/translations';
import type { ChatTarget, Language, MatchAgreement, ParentRequest, TutorProfile } from '../types';
import { fetchAndDownloadPrivateFile } from '../utils/fileUpload';

interface AgreementsSectionProps {
  t: TranslationDict;
  lang: Language;
  user: User | null;
  myParentRequests: ParentRequest[];
  myTutorProfiles: TutorProfile[];
  myMatches: MatchAgreement[];
  onSignIn: () => void;
  onRefresh?: () => void;
  onOpenChat?: (target: ChatTarget) => void;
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
  onRefresh,
  onOpenChat,
  onBack,
}) => {
  const [printableMatch, setPrintableMatch] = useState<MatchAgreement | null>(null);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [downloadMsg, setDownloadMsg] = useState<{ type: 'error' | 'info'; text: string } | null>(null);
  const [editingBioId, setEditingBioId] = useState<string | null>(null);
  const [bioDraft, setBioDraft] = useState('');
  const [savingBio, setSavingBio] = useState(false);

  const handleStartEditBio = (tut: TutorProfile) => {
    setEditingBioId(tut.id);
    setBioDraft(tut.bio || '');
    setDownloadMsg(null);
  };

  const handleSaveBio = async (tut: TutorProfile) => {
    const trimmed = bioDraft.trim();
    if (trimmed.length < 10 || trimmed.length > 800) {
      setDownloadMsg({ type: 'error', text: t.bioLengthError });
      return;
    }
    setSavingBio(true);
    setDownloadMsg(null);
    try {
      await updateDoc(doc(db, 'tutors', tut.id), {
        bio: trimmed,
        updatedAt: serverTimestamp(),
      });
      setEditingBioId(null);
      setDownloadMsg({ type: 'info', text: t.bioUpdatedMsg });
      onRefresh?.();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `tutors/${tut.id}`);
    } finally {
      setSavingBio(false);
    }
  };

  const handleOwnFileDownload = async (targetId: string, kind: 'nationalId' | 'cv') => {
    if (!user) return;
    const busyKey = `${targetId}_${kind}`;
    setDownloadingKey(busyKey);
    setDownloadMsg(null);
    try {
      const res = await fetchAndDownloadPrivateFile(db, {
        targetId,
        kind,
        viewerUid: user.uid,
        isAdmin: false,
      });
      if (!res.ok) {
        setDownloadMsg({ type: 'error', text: res.error });
      }
    } catch (err) {
      setDownloadMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Download failed.',
      });
    } finally {
      setDownloadingKey(null);
    }
  };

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
    <section id="agreements" className="py-10 lg:py-14 bg-[#F8FAFC] border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {onBack && (
          <div className="pb-6 mb-6 border-b border-slate-200/80">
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

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div className="space-y-2">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight text-balance">
              {t.agreementsTitle}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">{t.agreementsSubtitle}</p>
          </div>

          {user && onOpenChat && (
            <button
              type="button"
              onClick={() =>
                onOpenChat({
                  kind: 'support',
                  threadId: user.uid,
                  userDisplayName: user.displayName || user.email?.split('@')[0] || 'Member',
                  userRole: myTutorProfiles.length > 0 && myParentRequests.length === 0 ? 'tutor' : 'parent',
                })
              }
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0F766E] rounded-xl hover:bg-[#115E59] transition-colors self-start shrink-0"
            >
              <MessageSquare className="w-4 h-4" />
              <span>{t.chatCoordinatorSupportTitle}</span>
            </button>
          )}
        </div>

        {!user ? (
          <div className="p-6 bg-white border border-slate-200/90 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-slate-700">{t.signInRequiredBanner}</p>
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-xl hover:bg-[#115E59] transition-colors"
            >
              {t.signIn}
            </button>
          </div>
        ) : (
          <div className="space-y-10">
            {downloadMsg && (
              <div
                className={`p-3.5 rounded-xl border flex items-start gap-2.5 text-xs ${
                  downloadMsg.type === 'error'
                    ? 'bg-red-50 border-red-200 text-red-900'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-950'
                }`}
              >
                {downloadMsg.type === 'error' ? (
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" />
                )}
                <span>{downloadMsg.text}</span>
              </div>
            )}

            {/* My Submitted Profiles Summary */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-slate-900">
                    My Parent Tutoring Needs{' '}
                    <span className="font-mono-nums text-slate-500 font-medium">
                      ({myParentRequests.length})
                    </span>
                  </h3>
                  <span className="text-[11px] font-medium text-slate-500">{t.maxFileSizeBadge}</span>
                </div>
                {myParentRequests.length === 0 ? (
                  <p className="text-xs text-slate-500">No parent requests submitted yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {myParentRequests.map((req) => (
                      <div key={req.id} className="py-3.5 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {req.studentName} · {formatGradeLabel(req.gradeLevel, lang)}
                          </p>
                          <p className="text-xs text-slate-600 mt-0.5">
                            {req.village} ·{' '}
                            <span className="font-mono-nums">
                              {req.budgetMin}–{req.budgetMax} {t.perHour}
                            </span>
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`text-xs font-semibold whitespace-nowrap ${
                              req.nationalIdVerified ? 'text-[#0F766E]' : 'text-amber-700'
                            }`}
                          >
                            {req.nationalIdVerified ? t.verifiedId : t.statusPendingReview}
                          </span>
                          {req.hasNationalId && (
                            <button
                              type="button"
                              disabled={downloadingKey === `${req.id}_nationalId`}
                              onClick={() => handleOwnFileDownload(req.id, 'nationalId')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-700 bg-[#F8FAFC] border border-slate-200 rounded-lg hover:bg-slate-100 disabled:opacity-50 transition-colors"
                            >
                              <Download className="w-3 h-3" />
                              <span>{t.downloadIdBtn}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-slate-900">
                    My Tutor Applications{' '}
                    <span className="font-mono-nums text-slate-500 font-medium">
                      ({myTutorProfiles.length})
                    </span>
                  </h3>
                  <span className="text-[11px] font-medium text-slate-500">{t.maxFileSizeBadge}</span>
                </div>
                {myTutorProfiles.length === 0 ? (
                  <p className="text-xs text-slate-500">No tutor applications submitted yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {myTutorProfiles.map((tut) => (
                      <div key={tut.id} className="py-3.5 first:pt-0 last:pb-0 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            {tut.profilePhotoDataUrl ? (
                              <img
                                src={tut.profilePhotoDataUrl}
                                alt={tut.fullName}
                                className="w-11 h-11 rounded-xl object-cover object-top ring-1 ring-slate-200 shrink-0"
                              />
                            ) : (
                              <div className="w-11 h-11 rounded-xl bg-slate-100 ring-1 ring-slate-200 flex items-center justify-center text-xs font-bold text-slate-700 shrink-0">
                                {tut.fullName.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 truncate">{tut.fullName}</p>
                              <p className="text-xs text-slate-600 mt-0.5">
                                {tut.villagesCovered.slice(0, 2).join(', ')} ·{' '}
                                <span className="font-mono-nums">
                                  {tut.hourlyRateMin}–{tut.hourlyRateMax} {t.perHour}
                                </span>
                              </p>
                              <p className="text-xs text-slate-500 truncate mt-0.5">
                                {tut.languagesSpoken.join(' · ')}
                              </p>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <span
                              className={`text-xs font-semibold whitespace-nowrap ${
                                tut.status === 'approved' ? 'text-[#0F766E]' : 'text-amber-700'
                              }`}
                            >
                              {tut.status === 'approved' ? t.statusApproved : t.statusPendingReview}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleStartEditBio(tut)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#0F766E] bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>{t.editBioBtn}</span>
                            </button>
                            {tut.hasNationalId && (
                              <button
                                type="button"
                                disabled={downloadingKey === `${tut.id}_nationalId`}
                                onClick={() => handleOwnFileDownload(tut.id, 'nationalId')}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-700 bg-[#F8FAFC] border border-slate-200 rounded-lg hover:bg-slate-100 disabled:opacity-50 transition-colors"
                              >
                                <Download className="w-3 h-3" />
                                <span>{t.downloadIdBtn}</span>
                              </button>
                            )}
                            {tut.hasCv && (
                              <button
                                type="button"
                                disabled={downloadingKey === `${tut.id}_cv`}
                                onClick={() => handleOwnFileDownload(tut.id, 'cv')}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-700 bg-[#F8FAFC] border border-slate-200 rounded-lg hover:bg-slate-100 disabled:opacity-50 transition-colors"
                              >
                                <Download className="w-3 h-3" />
                                <span>{t.downloadCvBtn}</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {editingBioId === tut.id ? (
                          <div className="p-3 bg-[#F8FAFC] border border-slate-200 rounded-xl space-y-2">
                            <textarea
                              rows={3}
                              minLength={10}
                              maxLength={800}
                              value={bioDraft}
                              onChange={(e) => setBioDraft(e.target.value)}
                              className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/25 focus:border-[#0F766E]"
                            />
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] text-slate-500 font-mono-nums">
                                {bioDraft.trim().length}/800
                              </span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingBioId(null)}
                                  className="px-3 py-1 text-[11px] font-semibold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-100"
                                >
                                  {t.chatCancelBtn}
                                </button>
                                <button
                                  type="button"
                                  disabled={savingBio}
                                  onClick={() => handleSaveBio(tut)}
                                  className="px-3 py-1 text-[11px] font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] disabled:opacity-50"
                                >
                                  {savingBio ? t.submitting : t.saveBioBtn}
                                </button>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs text-slate-600 leading-relaxed pl-14">
                            {tut.bio}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Match Agreements */}
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 mb-4">
                Match Agreements{' '}
                <span className="font-mono-nums text-slate-500 font-medium">
                  ({myMatches.length})
                </span>
              </h3>
              {myMatches.length === 0 ? (
                <div className="p-10 bg-white border border-slate-200/90 rounded-2xl text-center text-sm text-slate-600 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                  {t.emptyStateMatches}
                </div>
              ) : (
                <div className="space-y-4">
                  {myMatches.map((match) => (
                    <div
                      key={match.id}
                      className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-900">
                          <span>{match.parentDisplayName} ({match.studentName})</span>
                          <span aria-hidden="true" className="text-slate-400">↔</span>
                          <span>{match.tutorDisplayName}</span>
                        </div>
                        <div className="text-xs text-slate-600 flex flex-wrap gap-x-2 gap-y-1">
                          <span>{formatGradeLabel(match.gradeLevel, lang)}</span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span>{match.village}</span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="font-mono-nums font-semibold text-[#0F766E]">
                            {match.agreedHourlyRate} {t.perHour}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 flex flex-wrap gap-x-3 gap-y-1">
                          <span>Parent ID: {match.parentHasId ? 'Submitted' : 'Missing'}</span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span>Tutor ID: {match.tutorHasId ? 'Submitted' : 'Missing'}</span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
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

                        {onOpenChat && (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenChat({
                                kind: 'support',
                                threadId: user.uid,
                                userDisplayName:
                                  user.displayName || user.email?.split('@')[0] || 'Member',
                                userRole:
                                  myTutorProfiles.length > 0 && myParentRequests.length === 0
                                    ? 'tutor'
                                    : 'parent',
                              })
                            }
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F766E] bg-emerald-50 border border-emerald-200 rounded-xl hover:bg-emerald-100 transition-colors"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>{t.chatOpenBtn}</span>
                          </button>
                        )}

                        {match.status === 'approved' && (
                          <button
                            type="button"
                            onClick={() => setPrintableMatch(match)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-[#F8FAFC] border border-slate-200 rounded-xl hover:bg-slate-100 transition-colors"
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
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200/90 rounded-2xl shadow-2xl max-w-xl w-full p-8 space-y-6">
            <div className="border-b border-slate-200 pb-4 flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-xl font-bold text-slate-900">
                  Birhan Tutors — Official Placement Agreement
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Coordinator: Endalamaw Yemataw ·{' '}
                  <span className="font-mono-nums">0703144821 / 0925783645</span> · Telegram:{' '}
                  @index-19 · Agreement{' '}
                  <span className="font-mono-nums">#{printableMatch.id}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPrintableMatch(null)}
                className="text-xs font-medium text-slate-500 hover:text-slate-900 no-print"
              >
                Close
              </button>
            </div>

            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Parent / Guardian</dt>
                <dd className="font-semibold text-slate-900 mt-0.5">{printableMatch.parentDisplayName}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Verified Tutor</dt>
                <dd className="font-semibold text-slate-900 mt-0.5">{printableMatch.tutorDisplayName}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Student & Grade</dt>
                <dd className="font-semibold text-slate-900 mt-0.5">
                  {printableMatch.studentName} ({formatGradeLabel(printableMatch.gradeLevel, lang)})
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Village</dt>
                <dd className="font-semibold text-slate-900 mt-0.5">{printableMatch.village}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Agreed Hourly Rate</dt>
                <dd className="font-mono-nums font-bold text-[#0F766E] mt-0.5">
                  {printableMatch.agreedHourlyRate} ETB / hr
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">National ID Verification</dt>
                <dd className="font-semibold text-[#0F766E] mt-0.5">Both Parent & Tutor Verified</dd>
              </div>
            </dl>

            <div className="p-4 bg-[#F8FAFC] border border-slate-200/80 rounded-xl text-xs text-slate-600 leading-relaxed">
              {t.noPaymentNote}
            </div>

            <div className="flex justify-end gap-3 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0F766E] rounded-xl hover:bg-[#115E59] transition-colors"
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
