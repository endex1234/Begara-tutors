import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  MessageSquare,
  Pencil,
  Printer,
  Receipt,
  Send,
  ShieldAlert,
  ShieldCheck,
  Star,
  Wallet,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { formatGradeLabel, type TranslationDict } from '../i18n/translations';
import type {
  ChatTarget,
  Language,
  MatchAgreement,
  ParentRequest,
  PaymentMethod,
  SavedStudyItem,
  SessionLog,
  TutorProfile,
  TutorReview,
} from '../types';
import {
  fetchAndDownloadPrivateFile,
  processHandwritingSampleUpload,
} from '../utils/fileUpload';
import { isSafeHttpsUrl } from '../utils/tutorMatcher';
import { SessionLogPanel } from './SessionLogPanel';
import { ClassTimetablePanel } from './ClassTimetablePanel';
import { ReceiptModal } from './ReceiptModal';
import { ReminderCardModal } from './ReminderCardModal';
import { SafetyGuaranteeModal } from './SafetyGuaranteeModal';
import { WeeklyReportModal } from './WeeklyReportModal';
import { formatSlotLabel, TutorAvailabilityGrid } from './TutorAvailabilityGrid';

interface AgreementsSectionProps {
  t: TranslationDict;
  lang: Language;
  user: User | null;
  myParentRequests: ParentRequest[];
  myTutorProfiles: TutorProfile[];
  myMatches: MatchAgreement[];
  sessionLogs?: SessionLog[];
  reviews?: TutorReview[];
  savedStudyItems?: SavedStudyItem[];
  isAdmin?: boolean;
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
  sessionLogs = [],
  reviews = [],
  savedStudyItems = [],
  isAdmin = false,
  onSignIn,
  onRefresh,
  onOpenChat,
  onBack,
}) => {
  const [printableMatch, setPrintableMatch] = useState<MatchAgreement | null>(null);
  const [receiptMatch, setReceiptMatch] = useState<MatchAgreement | null>(null);
  const [reportMatch, setReportMatch] = useState<MatchAgreement | null>(null);
  const [reminderMatch, setReminderMatch] = useState<MatchAgreement | null>(null);
  const [safetyMatch, setSafetyMatch] = useState<MatchAgreement | null>(null);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [downloadMsg, setDownloadMsg] = useState<{ type: 'error' | 'info'; text: string } | null>(null);
  const [editingBioId, setEditingBioId] = useState<string | null>(null);
  const [bioDraft, setBioDraft] = useState('');
  const [availDraft, setAvailDraft] = useState<string[]>([]);
  const [demoUrlDraft, setDemoUrlDraft] = useState('');
  const [sampleDraft, setSampleDraft] = useState('');
  const [savingBio, setSavingBio] = useState(false);

  const [reviewMatchId, setReviewMatchId] = useState<string | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [savingReview, setSavingReview] = useState(false);

  const [paymentMatchId, setPaymentMatchId] = useState<string | null>(null);
  const [payMethod, setPayMethod] = useState<Exclude<PaymentMethod, 'none'>>('telebirr');
  const [payRef, setPayRef] = useState('');
  const [payAmount, setPayAmount] = useState<number>(0);
  const [payNote, setPayNote] = useState('');
  const [savingPayment, setSavingPayment] = useState(false);

  const handleStartEditBio = (tut: TutorProfile) => {
    setEditingBioId(tut.id);
    setBioDraft(tut.bio || '');
    setAvailDraft(tut.weeklyAvailability || []);
    setDemoUrlDraft(tut.demoVideoUrl || '');
    setSampleDraft(tut.handwritingSampleDataUrl || '');
    setDownloadMsg(null);
  };

  const handleSaveBio = async (tut: TutorProfile) => {
    const trimmed = bioDraft.trim();
    if (trimmed.length < 10 || trimmed.length > 800) {
      setDownloadMsg({ type: 'error', text: t.bioLengthError });
      return;
    }
    const trimmedDemo = demoUrlDraft.trim();
    if (trimmedDemo && !isSafeHttpsUrl(trimmedDemo)) {
      setDownloadMsg({ type: 'error', text: 'Demo lesson URL must start with https://' });
      return;
    }
    setSavingBio(true);
    setDownloadMsg(null);
    try {
      await updateDoc(doc(db, 'tutors', tut.id), {
        bio: trimmed,
        weeklyAvailability: availDraft.slice(0, 21),
        demoVideoUrl: trimmedDemo.slice(0, 300),
        handwritingSampleDataUrl: sampleDraft,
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

  const handleSubmitReview = async (match: MatchAgreement) => {
    if (!user) return;
    const comment = reviewComment.trim();
    if (comment.length < 4) {
      setDownloadMsg({ type: 'error', text: 'Please write at least 4 characters for your review.' });
      return;
    }
    setSavingReview(true);
    setDownloadMsg(null);
    const reviewId = `rev_${match.id}`;
    try {
      await setDoc(doc(db, 'tutorReviews', reviewId), {
        tutorProfileId: match.tutorProfileId,
        matchId: match.id,
        parentOwnerId: user.uid,
        parentDisplayName: (match.parentDisplayName || user.displayName || 'Parent').slice(0, 80),
        rating: Math.max(1, Math.min(5, Math.round(reviewRating))),
        comment: comment.slice(0, 500),
        createdAt: serverTimestamp(),
      });
      setReviewMatchId(null);
      setReviewComment('');
      setReviewRating(5);
      setDownloadMsg({ type: 'info', text: t.reviewSubmittedLabel });
      onRefresh?.();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `tutorReviews/${reviewId}`);
    } finally {
      setSavingReview(false);
    }
  };

  const handleSubmitPaymentRef = async (match: MatchAgreement) => {
    if (!user) return;
    const refTrim = payRef.trim();
    if (refTrim.length < 3) {
      setDownloadMsg({ type: 'error', text: 'Please enter a valid payment reference (at least 3 characters).' });
      return;
    }
    setSavingPayment(true);
    setDownloadMsg(null);
    try {
      await updateDoc(doc(db, 'matchAgreements', match.id), {
        paymentMethod: payMethod,
        paymentReference: refTrim.slice(0, 100),
        paymentAmountEtb: Math.max(0, Math.min(500000, Number(payAmount) || 0)),
        paymentNote: payNote.trim().slice(0, 240),
        paymentStatus: 'submitted',
        updatedAt: serverTimestamp(),
      });
      setPaymentMatchId(null);
      setPayRef('');
      setPayNote('');
      setDownloadMsg({ type: 'info', text: t.paymentSubmittedLabel });
      onRefresh?.();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `matchAgreements/${match.id}`);
    } finally {
      setSavingPayment(false);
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
    <section id="agreements" className="py-10 lg:py-14 bg-[#F8FAFC] dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {onBack && (
          <div className="pb-6 mb-6 border-b border-slate-200/80 dark:border-slate-800/80">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{t.backToHome}</span>
            </button>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div className="space-y-2">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 tracking-tight text-balance">
              {t.agreementsTitle}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">{t.agreementsSubtitle}</p>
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
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] transition-colors self-start shrink-0"
            >
              <MessageSquare className="w-4 h-4" />
              <span>{t.chatCoordinatorSupportTitle}</span>
            </button>
          )}
        </div>

        {!user ? (
          <div className="p-6 bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-slate-700 dark:text-slate-300">{t.signInRequiredBanner}</p>
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] transition-colors"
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
                    ? 'bg-red-50 dark:bg-red-950/45 border-red-200 dark:border-red-900/70 text-red-900 dark:text-red-200'
                    : 'bg-blue-50 dark:bg-blue-950/45 border-blue-200 dark:border-blue-800/80 text-blue-950 dark:text-blue-100'
                }`}
              >
                {downloadMsg.type === 'error' ? (
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400 shrink-0 mt-0.5" />
                )}
                <span>{downloadMsg.text}</span>
              </div>
            )}

            {/* My Submitted Profiles Summary */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                    My Parent Tutoring Needs{' '}
                    <span className="font-mono-nums text-slate-500 dark:text-slate-400 font-medium">
                      ({myParentRequests.length})
                    </span>
                  </h3>
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{t.maxFileSizeBadge}</span>
                </div>
                {myParentRequests.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">No parent requests submitted yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {myParentRequests.map((req) => (
                      <div key={req.id} className="py-3.5 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {req.studentName} · {formatGradeLabel(req.gradeLevel, lang)}
                          </p>
                          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                            {req.village} ·{' '}
                            <span className="font-mono-nums">
                              {req.budgetMin}–{req.budgetMax} {t.perHour}
                            </span>
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`text-xs font-semibold whitespace-nowrap ${
                              req.nationalIdVerified ? 'text-[#1D4ED8] dark:text-blue-400' : 'text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            {req.nationalIdVerified ? t.verifiedId : t.statusPendingReview}
                          </span>
                          {req.hasNationalId && (
                            <button
                              type="button"
                              disabled={downloadingKey === `${req.id}_nationalId`}
                              onClick={() => handleOwnFileDownload(req.id, 'nationalId')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-300 bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors"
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

              <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                    My Tutor Applications{' '}
                    <span className="font-mono-nums text-slate-500 dark:text-slate-400 font-medium">
                      ({myTutorProfiles.length})
                    </span>
                  </h3>
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{t.maxFileSizeBadge}</span>
                </div>
                {myTutorProfiles.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">No tutor applications submitted yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {myTutorProfiles.map((tut) => (
                      <div key={tut.id} className="py-3.5 first:pt-0 last:pb-0 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            {tut.profilePhotoDataUrl ? (
                              <img
                                src={tut.profilePhotoDataUrl}
                                alt={tut.fullName}
                                className="w-11 h-11 rounded-xl object-cover object-top ring-1 ring-slate-200 dark:ring-slate-700 shrink-0"
                              />
                            ) : (
                              <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 ring-1 ring-slate-200 dark:ring-slate-700 flex items-center justify-center text-xs font-bold text-slate-700 dark:text-slate-300 shrink-0">
                                {tut.fullName.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">{tut.fullName}</p>
                              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                                {tut.villagesCovered.slice(0, 2).join(', ')} ·{' '}
                                <span className="font-mono-nums">
                                  {tut.hourlyRateMin}–{tut.hourlyRateMax} {t.perHour}
                                </span>
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                {tut.languagesSpoken.join(' · ')}
                              </p>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <span
                              className={`text-xs font-semibold whitespace-nowrap ${
                                tut.status === 'approved' ? 'text-[#1D4ED8] dark:text-blue-400' : 'text-amber-700 dark:text-amber-400'
                              }`}
                            >
                              {tut.status === 'approved' ? t.statusApproved : t.statusPendingReview}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleStartEditBio(tut)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8] dark:text-blue-400 bg-blue-50 dark:bg-blue-950/45 border border-blue-200 dark:border-blue-800/80 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>{t.editBioBtn}</span>
                            </button>
                            {tut.hasNationalId && (
                              <button
                                type="button"
                                disabled={downloadingKey === `${tut.id}_nationalId`}
                                onClick={() => handleOwnFileDownload(tut.id, 'nationalId')}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-300 bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors"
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
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-300 bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors"
                              >
                                <Download className="w-3 h-3" />
                                <span>{t.downloadCvBtn}</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {editingBioId === tut.id ? (
                          <div className="p-3 bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-xl space-y-3">
                            <textarea
                              rows={3}
                              minLength={10}
                              maxLength={800}
                              value={bioDraft}
                              onChange={(e) => setBioDraft(e.target.value)}
                              className="w-full px-3 py-2 text-xs text-slate-900 dark:text-slate-100 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/25 focus:border-[#1D4ED8]"
                            />
                            <div className="space-y-1.5">
                              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block">
                                {t.availabilityLabel}
                              </span>
                              <TutorAvailabilityGrid
                                t={t}
                                selectedSlots={availDraft}
                                onChange={setAvailDraft}
                                compact
                              />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                              <label className="block">
                                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                                  Demo Lesson URL (https://)
                                </span>
                                <input
                                  type="url"
                                  maxLength={300}
                                  value={demoUrlDraft}
                                  onChange={(e) => setDemoUrlDraft(e.target.value)}
                                  placeholder="https://youtube.com/..."
                                  className="mt-1 w-full px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg"
                                />
                              </label>
                              <div className="space-y-1">
                                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block">
                                  Handwriting / Notes Sample
                                </span>
                                <div className="flex items-center gap-2">
                                  <label className="flex-1 text-center px-2.5 py-1.5 text-[11px] font-semibold border border-dashed border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-300 cursor-pointer hover:border-[#1D4ED8]">
                                    {sampleDraft ? 'Replace Sample' : 'Upload Sample'}
                                    <input
                                      type="file"
                                      accept="image/*"
                                      className="hidden"
                                      onChange={async (e) => {
                                        const file = e.target.files?.[0];
                                        e.target.value = '';
                                        if (!file) return;
                                        try {
                                          const processed = await processHandwritingSampleUpload(file);
                                          setSampleDraft(processed.dataUrl);
                                          setDownloadMsg(null);
                                        } catch (err) {
                                          setDownloadMsg({
                                            type: 'error',
                                            text:
                                              err instanceof Error
                                                ? err.message
                                                : 'Could not load handwriting sample.',
                                          });
                                        }
                                      }}
                                    />
                                  </label>
                                  {sampleDraft && (
                                    <button
                                      type="button"
                                      onClick={() => setSampleDraft('')}
                                      className="px-2 py-1.5 text-[11px] font-semibold text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 rounded-lg"
                                    >
                                      Remove
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-nums">
                                {bioDraft.trim().length}/800
                              </span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingBioId(null)}
                                  className="px-3 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-400 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                                >
                                  {t.chatCancelBtn}
                                </button>
                                <button
                                  type="button"
                                  disabled={savingBio}
                                  onClick={() => handleSaveBio(tut)}
                                  className="px-3 py-1 text-[11px] font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] disabled:opacity-50"
                                >
                                  {savingBio ? t.submitting : t.saveBioBtn}
                                </button>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed pl-14">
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
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 mb-4">
                Match Agreements{' '}
                <span className="font-mono-nums text-slate-500 dark:text-slate-400 font-medium">
                  ({myMatches.length})
                </span>
              </h3>
              {myMatches.length === 0 ? (
                <div className="p-10 bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl text-center text-sm text-slate-600 dark:text-slate-400 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                  {t.emptyStateMatches}
                </div>
              ) : (
                <div className="space-y-4">
                  {myMatches.map((match) => {
                    const matchLogs = sessionLogs.filter((l) => l.matchId === match.id);
                    const existingReview = reviews.find((r) => r.matchId === match.id);
                    const isActiveMatch =
                      match.status === 'approved' || match.status === 'completed';
                    const canLeaveReview =
                      isActiveMatch && match.parentOwnerId === user.uid && !existingReview;
                    return (
                      <div
                        key={match.id}
                        className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-4"
                      >
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                              <span>{match.parentDisplayName} ({match.studentName})</span>
                              <span aria-hidden="true" className="text-slate-400 dark:text-slate-500">↔</span>
                              <span>{match.tutorDisplayName}</span>
                              {match.isTrial && (
                                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70">
                                  {t.trialBadge}
                                  {match.trialSlot ? ` · ${formatSlotLabel(match.trialSlot, t)}` : ''}
                                </span>
                              )}
                              {match.promoCode && (
                                <span className="text-[11px] font-mono-nums font-semibold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/45 text-[#1D4ED8] dark:text-blue-400 border border-blue-200 dark:border-blue-800/80">
                                  {match.promoCode}
                                  {match.discountEtb ? ` (-${match.discountEtb} ETB)` : ''}
                                </span>
                              )}
                              {match.paymentStatus && match.paymentStatus !== 'none' && (
                                <span
                                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                                    match.paymentStatus === 'verified'
                                      ? 'bg-blue-50 dark:bg-blue-950/45 text-[#1D4ED8] dark:text-blue-400 border-blue-200 dark:border-blue-800/80'
                                      : 'bg-sky-50 dark:bg-sky-950/45 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-800/70'
                                  }`}
                                >
                                  {match.paymentStatus === 'verified'
                                    ? t.paymentVerifiedLabel
                                    : t.paymentSubmittedLabel}
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-600 dark:text-slate-400 flex flex-wrap gap-x-2 gap-y-1">
                              <span>{formatGradeLabel(match.gradeLevel, lang)}</span>
                              <span aria-hidden="true" className="text-slate-300">·</span>
                              <span>{match.village}</span>
                              <span aria-hidden="true" className="text-slate-300">·</span>
                              <span className="font-mono-nums font-semibold text-[#1D4ED8] dark:text-blue-400">
                                {match.agreedHourlyRate} {t.perHour}
                              </span>
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-3 gap-y-1">
                              <span>Parent ID: {match.parentHasId ? 'Submitted' : 'Missing'}</span>
                              <span aria-hidden="true" className="text-slate-300">·</span>
                              <span>Tutor ID: {match.tutorHasId ? 'Submitted' : 'Missing'}</span>
                              <span aria-hidden="true" className="text-slate-300">·</span>
                              <span>Tutor CV: {match.tutorHasCv ? 'Submitted' : 'Missing'}</span>
                            </div>
                            {match.paymentReference && match.paymentMethod && match.paymentMethod !== 'none' && (
                              <p className="text-xs text-slate-600 dark:text-slate-400">
                                {t.paymentRefCodeLabel}:{' '}
                                <span className="font-mono-nums font-semibold text-slate-900 dark:text-slate-100">
                                  {match.paymentMethod.replace('_', ' ').toUpperCase()} · {match.paymentReference}
                                </span>
                                {match.paymentAmountEtb ? ` (${match.paymentAmountEtb.toLocaleString()} ETB)` : ''}
                              </p>
                            )}
                            {match.adminNote && (
                              <p className="text-xs text-slate-700 dark:text-slate-300 pt-1">Coordinator note: {match.adminNote}</p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                            {isActiveMatch ? (
                              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] dark:text-blue-400">
                                <CheckCircle2 className="w-4 h-4" />
                                <span>{statusText(match.status)}</span>
                              </span>
                            ) : match.status === 'rejected' ? (
                              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 dark:text-red-400">
                                <ShieldAlert className="w-4 h-4" />
                                <span>{statusText(match.status)}</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400">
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
                                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 bg-blue-50 dark:bg-blue-950/45 border border-blue-200 dark:border-blue-800/80 rounded-xl hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors"
                              >
                                <MessageSquare className="w-3.5 h-3.5" />
                                <span>{t.chatOpenBtn}</span>
                              </button>
                            )}

                            {isActiveMatch && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setReportMatch(match)}
                                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 bg-white dark:bg-[#111827] border border-slate-300 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors"
                                >
                                  <ClipboardList className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-blue-400" />
                                  <span>{t.weeklyReportBtn}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setReceiptMatch(match)}
                                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 bg-white dark:bg-[#111827] border border-[#1D4ED8]/40 rounded-xl hover:bg-blue-50 dark:hover:bg-blue-950/60 transition-colors"
                                >
                                  <Receipt className="w-3.5 h-3.5" />
                                  <span>{t.printReceiptBtn}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setReminderMatch(match)}
                                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 rounded-xl hover:bg-sky-100 dark:hover:bg-sky-950/70 transition-colors"
                                >
                                  <Send className="w-3.5 h-3.5" />
                                  <span>Remind (TG/WA)</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setSafetyMatch(match)}
                                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-blue-800 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-xl hover:bg-blue-100 dark:hover:bg-blue-950/70 transition-colors"
                                >
                                  <ShieldCheck className="w-3.5 h-3.5" />
                                  <span>Safety / Replace</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPrintableMatch(match)}
                                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                                >
                                  <Printer className="w-3.5 h-3.5" />
                                  <span>{t.printAgreementBtn}</span>
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        {match.parentOwnerId === user.uid &&
                          match.status !== 'rejected' && (
                            <div className="pt-1">
                              {paymentMatchId === match.id ? (
                                <div className="p-3.5 bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-xl space-y-3">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5">
                                      <Wallet className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-blue-400" />
                                      <span>{t.paymentRefTitle}</span>
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => setPaymentMatchId(null)}
                                      className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100"
                                    >
                                      {t.chatCancelBtn}
                                    </button>
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                                    <select
                                      value={payMethod}
                                      onChange={(e) =>
                                        setPayMethod(e.target.value as Exclude<PaymentMethod, 'none'>)
                                      }
                                      className="px-3 py-2 text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg"
                                    >
                                      <option value="telebirr">Telebirr</option>
                                      <option value="cbe_birr">CBE Birr</option>
                                      <option value="bank_transfer">Bank Transfer</option>
                                      <option value="cash">Cash</option>
                                    </select>
                                    <input
                                      type="text"
                                      maxLength={100}
                                      value={payRef}
                                      onChange={(e) => setPayRef(e.target.value)}
                                      placeholder={t.paymentRefCodeLabel}
                                      className="px-3 py-2 text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg font-mono-nums"
                                    />
                                    <input
                                      type="number"
                                      min={0}
                                      max={500000}
                                      value={payAmount}
                                      onChange={(e) => setPayAmount(Number(e.target.value))}
                                      placeholder="Amount (ETB)"
                                      className="px-3 py-2 text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg font-mono-nums"
                                    />
                                    <input
                                      type="text"
                                      maxLength={240}
                                      value={payNote}
                                      onChange={(e) => setPayNote(e.target.value)}
                                      placeholder="Optional note"
                                      className="px-3 py-2 text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg"
                                    />
                                  </div>
                                  <div className="flex justify-end">
                                    <button
                                      type="button"
                                      disabled={savingPayment}
                                      onClick={() => handleSubmitPaymentRef(match)}
                                      className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] disabled:opacity-50"
                                    >
                                      {savingPayment ? t.submitting : t.submitPaymentRefBtn}
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                match.paymentStatus !== 'verified' && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setPaymentMatchId(match.id);
                                      setPayMethod(
                                        match.paymentMethod && match.paymentMethod !== 'none'
                                          ? match.paymentMethod
                                          : 'telebirr'
                                      );
                                      setPayRef(match.paymentReference || '');
                                      setPayAmount(
                                        match.paymentAmountEtb ||
                                          match.parentOfflineFeeEtb ||
                                          match.agreedHourlyRate
                                      );
                                      setPayNote(match.paymentNote || '');
                                    }}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 bg-blue-50 dark:bg-blue-950/45 border border-blue-200 dark:border-blue-800/80 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors"
                                  >
                                    <Wallet className="w-3.5 h-3.5" />
                                    <span>
                                      {match.paymentStatus === 'submitted'
                                        ? t.submitPaymentRefBtn
                                        : t.paymentRefTitle}
                                    </span>
                                  </button>
                                )
                              )}
                            </div>
                          )}

                        {isActiveMatch && (
                          <div className="space-y-4">
                            <ClassTimetablePanel
                              lang={lang}
                              match={match}
                              currentUid={user.uid}
                              isAdmin={isAdmin}
                              onRefresh={() => onRefresh?.()}
                            />
                            <SessionLogPanel
                              t={t}
                              lang={lang}
                              match={match}
                              logs={matchLogs}
                              currentUid={user.uid}
                              isAdmin={isAdmin}
                              onRefresh={() => onRefresh?.()}
                            />
                          </div>
                        )}

                        {existingReview && (
                          <div className="p-3 bg-amber-50/50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/70 rounded-xl text-xs flex items-start justify-between gap-3">
                            <div>
                              <span className="font-semibold text-slate-900 dark:text-slate-100">
                                {t.reviewSubmittedLabel} ({existingReview.rating}/5):
                              </span>{' '}
                              <span className="text-slate-700 dark:text-slate-300">{existingReview.comment}</span>
                            </div>
                            <span className="inline-flex items-center gap-0.5 text-amber-500 font-bold shrink-0">
                              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                              <span>{existingReview.rating}</span>
                            </span>
                          </div>
                        )}

                        {canLeaveReview && (
                          <div className="pt-2">
                            {reviewMatchId === match.id ? (
                              <div className="p-3.5 bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-xl space-y-2.5">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                                    {t.leaveReviewTitle}
                                  </span>
                                  <div className="flex items-center gap-1">
                                    {[1, 2, 3, 4, 5].map((star) => (
                                      <button
                                        key={star}
                                        type="button"
                                        onClick={() => setReviewRating(star)}
                                        className="p-0.5"
                                        aria-label={`${star} star`}
                                      >
                                        <Star
                                          className={`w-4 h-4 ${
                                            star <= reviewRating
                                              ? 'fill-amber-400 text-amber-400'
                                              : 'text-slate-300'
                                          }`}
                                        />
                                      </button>
                                    ))}
                                  </div>
                                </div>
                                <textarea
                                  rows={2}
                                  maxLength={500}
                                  value={reviewComment}
                                  onChange={(e) => setReviewComment(e.target.value)}
                                  placeholder="Share how the tutor helped your student..."
                                  className="w-full px-3 py-2 text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                                />
                                <div className="flex justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setReviewMatchId(null)}
                                    className="px-3 py-1 text-xs font-medium text-slate-600 dark:text-slate-400 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg"
                                  >
                                    {t.chatCancelBtn}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={savingReview}
                                    onClick={() => handleSubmitReview(match)}
                                    className="px-3 py-1 text-xs font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] disabled:opacity-50"
                                  >
                                    {savingReview ? '...' : t.submitReviewBtn}
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setReviewMatchId(match.id);
                                  setReviewRating(5);
                                  setReviewComment('');
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 rounded-lg hover:bg-amber-100 dark:hover:bg-amber-900/60 transition-colors"
                              >
                                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                                <span>{t.leaveReviewTitle}</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Printable Agreement Modal */}
      {printableMatch && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-2xl max-w-xl w-full p-8 space-y-6">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-4 flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
                  Birhan Tutors — Official Placement Agreement
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Coordinator: Endalamaw Yemataw ·{' '}
                  <span className="font-mono-nums">0948039021</span> · Jemo, Addis Ababa · Telegram:{' '}
                  +251 948 039 021 · Agreement{' '}
                  <span className="font-mono-nums">#{printableMatch.id}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPrintableMatch(null)}
                className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white no-print"
              >
                Close
              </button>
            </div>

            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Parent / Guardian</dt>
                <dd className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">{printableMatch.parentDisplayName}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Verified Tutor</dt>
                <dd className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">{printableMatch.tutorDisplayName}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Student & Grade</dt>
                <dd className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {printableMatch.studentName} ({formatGradeLabel(printableMatch.gradeLevel, lang)})
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Village</dt>
                <dd className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">{printableMatch.village}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Agreed Hourly Rate</dt>
                <dd className="font-mono-nums font-bold text-[#1D4ED8] dark:text-blue-400 mt-0.5">
                  {printableMatch.agreedHourlyRate} ETB / hr
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">National ID Verification</dt>
                <dd className="font-semibold text-[#1D4ED8] dark:text-blue-400 mt-0.5">Both Parent & Tutor Verified</dd>
              </div>
            </dl>

            <div className="p-4 bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800/80 rounded-xl text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {t.noPaymentNote}
            </div>

            <div className="flex justify-end gap-3 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] transition-colors"
              >
                <Printer className="w-4 h-4" />
                <span>{t.printAgreementBtn}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {receiptMatch && (
        <ReceiptModal
          t={t}
          lang={lang}
          match={receiptMatch}
          logs={sessionLogs.filter((l) => l.matchId === receiptMatch.id)}
          onClose={() => setReceiptMatch(null)}
        />
      )}

      {reportMatch && (
        <WeeklyReportModal
          t={t}
          lang={lang}
          match={reportMatch}
          logs={sessionLogs.filter((l) => l.matchId === reportMatch.id)}
          studyItems={savedStudyItems}
          onClose={() => setReportMatch(null)}
        />
      )}

      {reminderMatch && (
        <ReminderCardModal
          match={reminderMatch}
          sessionLogs={sessionLogs}
          onClose={() => setReminderMatch(null)}
        />
      )}

      {safetyMatch && (
        <SafetyGuaranteeModal
          lang={lang}
          match={safetyMatch}
          onClose={() => setSafetyMatch(null)}
          onRequestReplacement={(prefill) => {
            setSafetyMatch(null);
            try {
              sessionStorage.setItem('birhan_chat_prefill', prefill);
            } catch {
              // Ignore storage errors
            }
            if (onOpenChat && user) {
              onOpenChat({
                kind: 'support',
                threadId: user.uid,
                userDisplayName: user.displayName || user.email?.split('@')[0] || 'Member',
                userRole:
                  myTutorProfiles.length > 0 && myParentRequests.length === 0
                    ? 'tutor'
                    : 'parent',
              });
            }
          }}
        />
      )}
    </section>
  );
};
