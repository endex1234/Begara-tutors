import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  FileText,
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
import { collection, doc, getDocs, limit, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { formatGradeLabel, type TranslationDict } from '../i18n/translations';
import type {
  AgencyComplaint,
  AgencySettings,
  ChatTarget,
  Language,
  MatchAgreement,
  ParentRequest,
  PaymentMethod,
  PaymentReceipt,
  SavedStudyItem,
  SessionLog,
  TutorProfile,
  TutorReview,
  ExaminationAttempt,
  ExaminationResult,
} from '../types';
import { getClassificationBadgeClass } from '../utils/examConfig';
import { TeacherEntranceExam } from './TeacherEntranceExam';
import {
  getEffectiveAssignmentRef,
  getEffectiveTutoringMethod,
  RECEIPT_STATUS_META,
  WORKFLOW_STATUS_META,
} from '../utils/commission';
import { createNotification } from '../utils/agencyActions';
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
import { TelebirrReceiptModal } from './TelebirrReceiptModal';
import { ComplaintsPanel } from './ComplaintsPanel';
import { SubscriptionAndReferralPanel } from './SubscriptionAndReferralPanel';
import { AcademicPerformancePanel } from './AcademicPerformancePanel';
import { ParentChildrenManager } from './ParentChildrenManager';
import { sendTelegramAlert } from '../utils/telegramAlert';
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
  agencySettings?: AgencySettings | null;
  myReceipts?: PaymentReceipt[];
  myComplaints?: AgencyComplaint[];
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
  agencySettings = null,
  myReceipts = [],
  myComplaints = [],
  isAdmin = false,
  onSignIn,
  onRefresh,
  onOpenChat,
  onBack,
}) => {
  const [telebirrTarget, setTelebirrTarget] = useState<{
    match: MatchAgreement;
    payerRole: 'parent' | 'teacher';
  } | null>(null);
  const [decliningMatchId, setDecliningMatchId] = useState<string | null>(null);
  const [declineNote, setDeclineNote] = useState('');
  const [savingResponseId, setSavingResponseId] = useState<string | null>(null);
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
  const [matchFilter, setMatchFilter] = useState<'all' | 'active' | 'pending' | 'completed' | 'history'>('all');

  // English Teacher Entrance Examination dashboard state
  const [activeExamTutor, setActiveExamTutor] = useState<TutorProfile | null>(null);
  const [examSummaryByTutor, setExamSummaryByTutor] = useState<
    Record<string, { attempt?: ExaminationAttempt; result?: ExaminationResult }>
  >({});

  useEffect(() => {
    if (!user || myTutorProfiles.length === 0) return;
    let cancelled = false;
    async function loadExamSummaries() {
      try {
        const [attSnap, resSnap] = await Promise.all([
          getDocs(
            query(
              collection(db, 'examinationAttempts'),
              where('ownerId', '==', user!.uid),
              limit(20)
            )
          ),
          getDocs(
            query(
              collection(db, 'examinationResults'),
              where('ownerId', '==', user!.uid),
              limit(20)
            )
          ),
        ]);
        const map: Record<string, { attempt?: ExaminationAttempt; result?: ExaminationResult }> = {};
        for (const d of attSnap.docs) {
          const data = { id: d.id, ...(d.data() as Omit<ExaminationAttempt, 'id'>) };
          const cur = map[data.tutorId] || {};
          if (!cur.attempt || (data.attemptNumber || 0) >= (cur.attempt.attemptNumber || 0)) {
            cur.attempt = data;
          }
          map[data.tutorId] = cur;
        }
        for (const d of resSnap.docs) {
          const data = { id: d.id, ...(d.data() as Omit<ExaminationResult, 'id'>) };
          const cur = map[data.tutorId] || {};
          if (!cur.result || (data.examDateIso || '').localeCompare(cur.result.examDateIso || '') >= 0) {
            cur.result = data;
          }
          map[data.tutorId] = cur;
        }
        if (!cancelled) setExamSummaryByTutor(map);
      } catch {
        // Non-blocking
      }
    }
    void loadExamSummaries();
    return () => {
      cancelled = true;
    };
  }, [user, myTutorProfiles.length]);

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
      void sendTelegramAlert(
        user,
        'feedback_submitted',
        {
          reporterRole: 'parent',
          rating: Math.max(1, Math.min(5, Math.round(reviewRating))),
          gradeLevel: match.gradeLevel,
        },
        { dedupeKey: `review_${reviewId}` }
      );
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

            {/* My Action Summary Strip */}
            {(() => {
              const activeCount = myMatches.filter((m) => m.status === 'approved' || m.status === 'completed').length;
              const pendingHomeReceipts = myMatches
                .filter((m) => {
                  if (m.status !== 'approved' && m.status !== 'completed') return false;
                  if (getEffectiveTutoringMethod(m) === 'online') return false;
                  const role: 'parent' | 'teacher' | null =
                    m.parentOwnerId === user.uid ? 'parent' : m.tutorOwnerId === user.uid ? 'teacher' : null;
                  if (!role) return false;
                  const rec = myReceipts.find((r) => r.matchId === m.id && r.payerRole === role);
                  const feePaid = role === 'parent' ? m.parentOfflineFeePaid : m.tutorOfflineFeePaid;
                  return !feePaid && rec?.status !== 'approved' && rec?.status !== 'pending_verification';
                })
                .map((m) => ({
                  match: m,
                  payerRole: (m.parentOwnerId === user.uid ? 'parent' : 'teacher') as 'parent' | 'teacher',
                }));
              const pendingReviewReceipts = myReceipts.filter((r) => r.status === 'pending_verification').length;
              const openComplaintsCount = myComplaints.filter((c) =>
                ['open', 'submitted', 'under_review', 'under_investigation', 'awaiting_response'].includes(c.status)
              ).length;

              return (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4">
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Active Assignments</div>
                      <div className="font-mono-nums text-xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                        {activeCount}
                      </div>
                    </div>
                    <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4">
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Receipts Needed</div>
                      <div className={`font-mono-nums text-xl font-bold mt-1 ${pendingHomeReceipts.length > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-900 dark:text-slate-100'}`}>
                        {pendingHomeReceipts.length}
                      </div>
                    </div>
                    <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4">
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Awaiting Verification</div>
                      <div className="font-mono-nums text-xl font-bold text-[#1D4ED8] dark:text-blue-400 mt-1">
                        {pendingReviewReceipts}
                      </div>
                    </div>
                    <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4">
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Open Complaints</div>
                      <div className="font-mono-nums text-xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                        {openComplaintsCount}
                      </div>
                    </div>
                  </div>
                  {pendingHomeReceipts.length > 0 && (
                    <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5 text-xs text-amber-950 dark:text-amber-100">
                        <Wallet className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                        <span>
                          You have <strong>{pendingHomeReceipts.length}</strong> first-month home tutoring commission receipt{pendingHomeReceipts.length === 1 ? '' : 's'} ready to upload via Telebirr. Online tutoring is exempt (0 ETB).
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTelebirrTarget(pendingHomeReceipts[0])}
                        className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shrink-0"
                      >
                        Upload Receipt Now
                      </button>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Teacher English Proficiency Entrance Examination Card */}
            {user && myTutorProfiles.length > 0 && (
              <div className="space-y-4">
                {myTutorProfiles.map((tut) => {
                  const summary = examSummaryByTutor[tut.id];
                  const latestResult = summary?.result;
                  const activeAtt = summary?.attempt?.status === 'in_progress' ? summary.attempt : undefined;
                  const canRetake =
                    latestResult?.retakeAuthorized === true ||
                    latestResult?.approvalStatus === 'retake_authorized';
                  const isActivePanel = activeExamTutor?.id === tut.id;

                  return (
                    <div
                      key={`exam-card-${tut.id}`}
                      className="bg-white dark:bg-[#111827] border border-blue-200 dark:border-blue-800/80 rounded-2xl p-5 shadow-sm space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-start gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#1D4ED8] dark:bg-blue-950/60 dark:text-blue-400">
                            {latestResult ? <Award className="h-5 w-5" /> : <FileText className="h-5 w-5" />}
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                                English Proficiency Entrance Examination
                              </h3>
                              {latestResult && !canRetake ? (
                                <span
                                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${getClassificationBadgeClass(latestResult.classification)}`}
                                >
                                  {latestResult.totalScore}/100 · {latestResult.classification}
                                </span>
                              ) : activeAtt ? (
                                <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                                  In Progress
                                </span>
                              ) : canRetake ? (
                                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                                  Retake Authorized
                                </span>
                              ) : (
                                <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                  Not Started
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                              Teacher: <strong>{tut.fullName}</strong> · ID: <span className="font-mono">{tut.id}</span> · 30 Questions · 100 Marks
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setActiveExamTutor(isActivePanel ? null : tut)}
                          className="rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-bold text-white hover:bg-[#1E40AF] transition-colors shrink-0"
                        >
                          {isActivePanel
                            ? 'Hide Exam'
                            : activeAtt
                              ? 'Resume Examination'
                              : canRetake
                                ? 'Start Retake Exam'
                                : latestResult
                                  ? 'View Result & Feedback'
                                  : 'Start Examination'}
                        </button>
                      </div>

                      {isActivePanel && (
                        <TeacherEntranceExam
                          user={user}
                          tutorId={tut.id}
                          teacherName={tut.fullName}
                          subject={tut.subjects?.slice(0, 4).join(', ') || 'General'}
                          location={`${tut.city || 'Ethiopia'}${tut.villagesCovered?.[0] ? ` — ${tut.villagesCovered[0]}` : ''}`}
                          onClose={() => setActiveExamTutor(null)}
                          onExamCompleted={(res) => {
                            setExamSummaryByTutor((prev) => ({
                              ...prev,
                              [tut.id]: { ...prev[tut.id], result: res },
                            }));
                            onRefresh?.();
                          }}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Home-to-Home Overview KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Tutoring Requests</div>
                <div className="mt-1 font-display text-2xl font-bold font-mono-nums text-[#142C4F] dark:text-white">
                  {myParentRequests.length}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {myParentRequests.filter((r) => r.status === 'open' || r.status === 'matched').length} open / matched
                </div>
              </div>
              <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Active Assignments</div>
                <div className="mt-1 font-display text-2xl font-bold font-mono-nums text-[#142C4F] dark:text-white">
                  {myMatches.filter((m) => m.status === 'approved').length}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {myMatches.filter((m) => m.status === 'pending_admin_approval').length} pending approval
                </div>
              </div>
              <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Lessons Logged</div>
                <div className="mt-1 font-display text-2xl font-bold font-mono-nums text-[#142C4F] dark:text-white">
                  {sessionLogs.length}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {sessionLogs.filter((l) => l.parentConfirmed).length} confirmed
                </div>
              </div>
              <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Attendance Rate</div>
                <div className="mt-1 font-display text-2xl font-bold font-mono-nums text-emerald-700 dark:text-emerald-400">
                  {(() => {
                    const scheduled = sessionLogs.filter((l) => l.attendanceStatus !== 'cancelled');
                    if (scheduled.length === 0) return '—';
                    const attended = scheduled.filter(
                      (l) => !l.attendanceStatus || l.attendanceStatus === 'present' || l.attendanceStatus === 'late'
                    ).length;
                    return `${Math.round((attended / scheduled.length) * 100)}%`;
                  })()}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  present &amp; late / scheduled
                </div>
              </div>
            </div>

            {/* Parent Multi-Child Manager (no separate student login) */}
            {(myParentRequests.length > 0 || myTutorProfiles.length === 0) && (
              <ParentChildrenManager
                user={user}
                lang={lang}
                existingRequests={myParentRequests}
              />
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

            {/* Match Agreements & Assignment History */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Assignments &amp; Match Agreements{' '}
                  <span className="font-mono-nums text-slate-500 dark:text-slate-400 font-medium">
                    ({myMatches.length})
                  </span>
                </h3>
                {myMatches.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700">
                    {(
                      [
                        { id: 'all', label: 'All' },
                        { id: 'active', label: 'Active' },
                        { id: 'pending', label: 'Pending' },
                        { id: 'completed', label: 'Completed' },
                        { id: 'history', label: 'History' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setMatchFilter(opt.id)}
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-colors ${
                          matchFilter === opt.id
                            ? 'bg-white dark:bg-[#111827] text-[#142C4F] dark:text-[#F2B93B] shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {myMatches.length === 0 ? (
                <div className="p-10 bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl text-center text-sm text-slate-600 dark:text-slate-400 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                  {t.emptyStateMatches}
                </div>
              ) : (
                <div className="space-y-4">
                  {myMatches
                    .filter((m) => {
                      if (matchFilter === 'active') return m.status === 'approved';
                      if (matchFilter === 'pending') return m.status === 'pending_admin_approval';
                      if (matchFilter === 'completed') return m.status === 'completed';
                      if (matchFilter === 'history') return m.status === 'completed' || m.status === 'rejected';
                      return true;
                    })
                    .map((match) => {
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
                              <span className="font-mono-nums text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                {getEffectiveAssignmentRef(match)}
                              </span>
                              {(() => {
                                const method = getEffectiveTutoringMethod(match);
                                return (
                                  <span
                                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                      method === 'online'
                                        ? 'bg-sky-50 dark:bg-sky-950/45 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-800'
                                        : 'bg-indigo-50 dark:bg-indigo-950/45 text-indigo-800 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800'
                                    }`}
                                  >
                                    {method === 'online' ? 'Online · Commission Exempt' : 'Home Tutoring'}
                                  </span>
                                );
                              })()}
                              {match.workflowStatus && WORKFLOW_STATUS_META[match.workflowStatus] && (
                                <span
                                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${WORKFLOW_STATUS_META[match.workflowStatus].badgeClass}`}
                                >
                                  {WORKFLOW_STATUS_META[match.workflowStatus].label}
                                </span>
                              )}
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

                        {/* Visual Assignment Progress Stepper */}
                        {match.status !== 'rejected' && (() => {
                          const method = getEffectiveTutoringMethod(match);
                          const isApproved = match.status === 'approved' || match.status === 'completed';
                          const pRec = myReceipts.find((r) => r.matchId === match.id && r.payerRole === 'parent');
                          const tRec = myReceipts.find((r) => r.matchId === match.id && r.payerRole === 'teacher');
                          const isMyRoleParent = match.parentOwnerId === user.uid;
                          const myRec = isMyRoleParent ? pRec : tRec;
                          const myPaid = isMyRoleParent ? match.parentOfflineFeePaid : match.tutorOfflineFeePaid;
                          const feeStepDone = method === 'online' || myPaid || myRec?.status === 'approved';
                          const feeStepPending = method === 'home' && !feeStepDone && myRec?.status === 'pending_verification';
                          const steps = [
                            { label: 'Submitted', state: 'done' as const },
                            { label: 'ID/CV Check', state: match.parentHasId && match.tutorHasId && match.tutorHasCv ? ('done' as const) : ('active' as const) },
                            { label: 'Assigned', state: isApproved ? ('done' as const) : ('active' as const) },
                            {
                              label: method === 'online' ? 'Exempt (0 ETB)' : 'Month-1 Fee',
                              state: feeStepDone ? ('done' as const) : feeStepPending ? ('pending' as const) : isApproved ? ('active' as const) : ('todo' as const),
                            },
                            { label: 'Active', state: match.status === 'completed' || (isApproved && feeStepDone) ? ('done' as const) : ('todo' as const) },
                          ];
                          return (
                            <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80">
                              <div className="grid grid-cols-5 gap-1.5">
                                {steps.map((step, idx) => (
                                  <div key={step.label} className="space-y-1">
                                    <div
                                      className={`h-1.5 rounded-full ${
                                        step.state === 'done'
                                          ? 'bg-emerald-500'
                                          : step.state === 'pending'
                                            ? 'bg-amber-400'
                                            : step.state === 'active'
                                              ? 'bg-[#1D4ED8]'
                                              : 'bg-slate-200 dark:bg-slate-800'
                                      }`}
                                    />
                                    <div className="text-[10px] font-medium text-slate-600 dark:text-slate-400 truncate">
                                      {idx + 1}. {step.label}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })()}

                        {/* One-Time Home Tutoring Commission (Telebirr Receipt Upload) & Online Exemption */}
                        {match.status !== 'rejected' && (match.parentOwnerId === user.uid || match.tutorOwnerId === user.uid) && (() => {
                          const method = getEffectiveTutoringMethod(match);
                          const payerRole: 'parent' | 'teacher' =
                            match.parentOwnerId === user.uid ? 'parent' : 'teacher';
                          const myReceipt = myReceipts.find(
                            (r) => r.matchId === match.id && r.payerRole === payerRole
                          );
                          const feePaid =
                            payerRole === 'parent' ? match.parentOfflineFeePaid : match.tutorOfflineFeePaid;

                          if (method === 'online') {
                            return (
                              <div className="px-3.5 py-2.5 rounded-xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200/80 dark:border-sky-800/60 text-xs text-sky-900 dark:text-sky-200">
                                <strong>Online Tutoring:</strong> Exempt from the one-time home-to-home agency commission (0 ETB due).
                              </div>
                            );
                          }

                          if (match.status !== 'approved' && match.status !== 'completed') {
                            return null;
                          }

                          const statusMeta = myReceipt ? RECEIPT_STATUS_META[myReceipt.status] : null;
                          return (
                            <div className="px-3.5 py-3 rounded-xl bg-blue-50/60 dark:bg-blue-950/25 border border-blue-200/80 dark:border-blue-900/60 flex flex-wrap items-center justify-between gap-3">
                              <div className="space-y-0.5 text-xs">
                                <div className="font-semibold text-slate-900 dark:text-slate-100 flex flex-wrap items-center gap-2">
                                  <span>
                                    First-Month Home Tutoring Commission ({payerRole === 'parent' ? 'Parent' : 'Teacher'})
                                  </span>
                                  {statusMeta ? (
                                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${statusMeta.badgeClass}`}>
                                      {statusMeta.label}
                                    </span>
                                  ) : feePaid ? (
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border bg-emerald-50 dark:bg-emerald-950/45 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800">
                                      Approved · Paid
                                    </span>
                                  ) : (
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border bg-amber-50 dark:bg-amber-950/45 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800">
                                      Payment Required
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                                  One-time Month 1 payment only via Telebirr. No recurring monthly commission.
                                  {myReceipt?.rejectionReason && (
                                    <span className="block text-rose-700 dark:text-rose-300 font-medium mt-0.5">
                                      Admin note: {myReceipt.rejectionReason}
                                    </span>
                                  )}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => setTelebirrTarget({ match, payerRole })}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] transition-colors shrink-0"
                              >
                                <Wallet className="w-3.5 h-3.5" />
                                <span>
                                  {myReceipt?.status === 'approved' || feePaid
                                    ? 'View Receipt'
                                    : myReceipt?.status === 'resubmission_required' || myReceipt?.status === 'rejected'
                                      ? 'Re-upload Receipt'
                                      : myReceipt
                                        ? 'View Submission'
                                        : 'Upload Payment Receipt'}
                                </span>
                              </button>
                            </div>
                          );
                        })()}

                        {/* Tutor Response Panel (Accept or Request Decline via Admin) */}
                        {match.tutorOwnerId === user.uid && match.status !== 'rejected' && match.status !== 'completed' && (
                          <div className="px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="text-slate-600 dark:text-slate-400">
                              Teacher Assignment Response:{' '}
                              <strong className="text-slate-900 dark:text-slate-100 uppercase">
                                {match.teacherResponse || 'pending'}
                              </strong>
                            </span>
                            {match.teacherResponse !== 'accepted' && decliningMatchId !== match.id && (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={savingResponseId === match.id}
                                  onClick={async () => {
                                    setSavingResponseId(match.id);
                                    setDownloadMsg(null);
                                    try {
                                      await updateDoc(doc(db, 'matchAgreements', match.id), {
                                        teacherResponse: 'accepted',
                                        teacherResponseNote: 'Accepted via portal',
                                        updatedAt: serverTimestamp(),
                                      });
                                      await createNotification(db, {
                                        recipientUid: match.parentOwnerId,
                                        category: 'assignment',
                                        title: 'Tutor Confirmed Assignment',
                                        message: `${match.tutorDisplayName} confirmed assignment ${getEffectiveAssignmentRef(match)}.`,
                                        relatedId: match.id,
                                        createdByUid: user.uid,
                                      });
                                      void sendTelegramAlert(
                                        user,
                                        'tutor_assignment_response',
                                        {
                                          accepted: true,
                                          assignmentRef: getEffectiveAssignmentRef(match),
                                          gradeLevel: match.gradeLevel,
                                          tutoringMethod: getEffectiveTutoringMethod(match),
                                        },
                                        { dedupeKey: `tut_resp_acc_${match.id}` }
                                      );
                                      setDownloadMsg({
                                        type: 'info',
                                        text: `Confirmed assignment ${getEffectiveAssignmentRef(match)}.`,
                                      });
                                      onRefresh?.();
                                    } catch (err) {
                                      setDownloadMsg({
                                        type: 'error',
                                        text: err instanceof Error ? err.message : 'Could not confirm assignment.',
                                      });
                                    } finally {
                                      setSavingResponseId(null);
                                    }
                                  }}
                                  className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg disabled:opacity-50"
                                >
                                  Accept Assignment
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDecliningMatchId(match.id);
                                    setDeclineNote('');
                                  }}
                                  className="px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-lg hover:bg-rose-100"
                                >
                                  Request Decline
                                </button>
                              </div>
                            )}
                            {decliningMatchId === match.id && (
                              <div className="w-full flex flex-wrap items-center gap-2 pt-1">
                                <input
                                  type="text"
                                  maxLength={240}
                                  value={declineNote}
                                  onChange={(e) => setDeclineNote(e.target.value)}
                                  placeholder="Reason for admin review..."
                                  className="flex-1 min-w-[200px] px-3 py-1.5 text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg"
                                />
                                <button
                                  type="button"
                                  disabled={savingResponseId === match.id || !declineNote.trim()}
                                  onClick={async () => {
                                    setSavingResponseId(match.id);
                                    setDownloadMsg(null);
                                    try {
                                      await updateDoc(doc(db, 'matchAgreements', match.id), {
                                        teacherResponse: 'declined_requested',
                                        teacherResponseNote: declineNote.trim().slice(0, 240),
                                        updatedAt: serverTimestamp(),
                                      });
                                      void sendTelegramAlert(
                                        user,
                                        'tutor_assignment_response',
                                        {
                                          accepted: false,
                                          assignmentRef: getEffectiveAssignmentRef(match),
                                          gradeLevel: match.gradeLevel,
                                          tutoringMethod: getEffectiveTutoringMethod(match),
                                        },
                                        { dedupeKey: `tut_resp_dec_${match.id}` }
                                      );
                                      setDecliningMatchId(null);
                                      setDeclineNote('');
                                      setDownloadMsg({
                                        type: 'info',
                                        text: 'Your decline request was submitted to the administrator for review.',
                                      });
                                      onRefresh?.();
                                    } catch (err) {
                                      setDownloadMsg({
                                        type: 'error',
                                        text: err instanceof Error ? err.message : 'Could not send decline request to admin.',
                                      });
                                    } finally {
                                      setSavingResponseId(null);
                                    }
                                  }}
                                  className="px-3 py-1.5 text-xs font-semibold text-white bg-rose-600 rounded-lg disabled:opacity-50"
                                >
                                  Send to Admin
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDecliningMatchId(null)}
                                  className="px-2.5 py-1.5 text-xs text-slate-600 dark:text-slate-400"
                                >
                                  Cancel
                                </button>
                              </div>
                            )}
                          </div>
                        )}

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
                              currentUser={user}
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

            {/* Complaints & Tutor Replacement Requests */}
            <div className="pt-4">
              <ComplaintsPanel
                user={user}
                mode="user"
                complaints={myComplaints}
                myMatches={myMatches}
                defaultReporterRole={
                  myTutorProfiles.length > 0 && myParentRequests.length === 0 ? 'tutor' : 'parent'
                }
                onRefresh={() => onRefresh?.()}
              />
            </div>

            {/* Online Tutoring Subscription (3-Day Free Trial & Manual Telebirr) + Referral System */}
            <div className="pt-6 border-t border-slate-200 dark:border-slate-800">
              <SubscriptionAndReferralPanel
                user={user}
                lang={lang}
                agencySettings={agencySettings}
                parentRequests={myParentRequests}
                tutors={myTutorProfiles}
              />
            </div>

            {/* Private Academic Performance & Reports */}
            <div className="pt-6 border-t border-slate-200 dark:border-slate-800">
              <AcademicPerformancePanel
                user={user}
                isAdmin={Boolean(isAdmin)}
                isTutor={myTutorProfiles.length > 0}
                lang={lang}
              />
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
      {telebirrTarget && user && (
        <TelebirrReceiptModal
          user={user}
          match={telebirrTarget.match}
          payerRole={telebirrTarget.payerRole}
          existingReceipt={
            myReceipts.find(
              (r) =>
                r.matchId === telebirrTarget.match.id &&
                r.payerRole === telebirrTarget.payerRole
            ) || null
          }
          settings={agencySettings}
          onClose={() => setTelebirrTarget(null)}
          onSuccess={() => {
            onRefresh?.();
          }}
        />
      )}
    </section>
  );
};
