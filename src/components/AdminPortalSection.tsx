import React, { useEffect, useState } from 'react';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Lock,
  MessageSquare,
  Pencil,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { formatGradeLabel, type TranslationDict } from '../i18n/translations';
import {
  type ChatTarget,
  type Language,
  type MatchAgreement,
  type ParentRequest,
  type PrivateDocument,
  type TutorProfile,
} from '../types';
import {
  dataUrlToBlob,
  decodeTextDataUrl,
  downloadDocumentDataUrl,
  formatFileSize,
  generateSafeId,
  getDataUrlByteSize,
  reassemblePrivateDocumentData,
} from '../utils/fileUpload';

interface AdminPortalSectionProps {
  t: TranslationDict;
  lang: Language;
  user: User | null;
  isAdmin: boolean;
  allParents: ParentRequest[];
  allTutors: TutorProfile[];
  allMatches: MatchAgreement[];
  onSignIn: () => void;
  onRefresh: () => void;
  onOpenChat?: (target: ChatTarget) => void;
  onBack?: () => void;
}

export const AdminPortalSection: React.FC<AdminPortalSectionProps> = ({
  t,
  lang,
  user,
  isAdmin,
  allParents,
  allTutors,
  allMatches,
  onSignIn,
  onRefresh,
  onOpenChat,
  onBack,
}) => {
  const [activeTab, setActiveTab] = useState<'applications' | 'matches'>('applications');
  const [inspectedDoc, setInspectedDoc] = useState<PrivateDocument | null>(null);
  const [idPdfUrl, setIdPdfUrl] = useState<string | null>(null);
  const [cvPdfUrl, setCvPdfUrl] = useState<string | null>(null);
  const [loadingDoc, setLoadingDoc] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [editingBioId, setEditingBioId] = useState<string | null>(null);
  const [bioDraft, setBioDraft] = useState('');

  const handleSaveTutorBio = async (tut: TutorProfile) => {
    const trimmed = bioDraft.trim();
    if (trimmed.length < 10 || trimmed.length > 800) {
      setFeedback(t.bioLengthError);
      return;
    }
    setActionBusyId(`bio_${tut.id}`);
    setFeedback(null);
    try {
      await updateDoc(doc(db, 'tutors', tut.id), {
        bio: trimmed,
        updatedAt: serverTimestamp(),
      });
      setEditingBioId(null);
      setFeedback(t.bioUpdatedMsg);
      onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `tutors/${tut.id}`);
    } finally {
      setActionBusyId(null);
    }
  };

  useEffect(() => {
    if (!inspectedDoc) {
      setIdPdfUrl(null);
      setCvPdfUrl(null);
      setDownloadError(null);
      return;
    }

    const createdUrls: string[] = [];

    if (inspectedDoc.nationalIdDataUrl.startsWith('data:application/pdf')) {
      const blob = dataUrlToBlob(inspectedDoc.nationalIdDataUrl);
      if (blob) {
        const url = URL.createObjectURL(blob);
        createdUrls.push(url);
        setIdPdfUrl(url);
      } else {
        setIdPdfUrl(null);
      }
    } else {
      setIdPdfUrl(null);
    }

    if (inspectedDoc.cvDataUrl && inspectedDoc.cvDataUrl.startsWith('data:application/pdf')) {
      const blob = dataUrlToBlob(inspectedDoc.cvDataUrl);
      if (blob) {
        const url = URL.createObjectURL(blob);
        createdUrls.push(url);
        setCvPdfUrl(url);
      } else {
        setCvPdfUrl(null);
      }
    } else {
      setCvPdfUrl(null);
    }

    return () => {
      createdUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [inspectedDoc]);

  const handleDownloadDocument = (dataUrl: string, rawFileName: string) => {
    setDownloadError(null);
    const result = downloadDocumentDataUrl(dataUrl, rawFileName);
    if (!result.ok) {
      setDownloadError(result.error);
    }
  };

  // Direct Match Creator (Admin pairs any parent + tutor)
  const [pairParentId, setPairParentId] = useState('');
  const [pairTutorId, setPairTutorId] = useState('');
  const [pairRate, setPairRate] = useState(250);

  // Offline fee ledger drafts keyed by matchId
  const [ledgerDrafts, setLedgerDrafts] = useState<
    Record<
      string,
      {
        parentFee: number;
        tutorFee: number;
        parentPaid: boolean;
        tutorPaid: boolean;
        receiptNote: string;
        adminNote: string;
      }
    >
  >({});

  const getDraft = (m: MatchAgreement) =>
    ledgerDrafts[m.id] || {
      parentFee: m.parentOfflineFeeEtb,
      tutorFee: m.tutorOfflineFeeEtb,
      parentPaid: m.parentOfflineFeePaid,
      tutorPaid: m.tutorOfflineFeePaid,
      receiptNote: m.offlineFeeReceiptNote,
      adminNote: m.adminNote,
    };

  const setDraft = (
    m: MatchAgreement,
    patch: Partial<{
      parentFee: number;
      tutorFee: number;
      parentPaid: boolean;
      tutorPaid: boolean;
      receiptNote: string;
      adminNote: string;
    }>
  ) => {
    const current = getDraft(m);
    setLedgerDrafts((prev) => ({
      ...prev,
      [m.id]: { ...current, ...patch },
    }));
  };

  const inspectPrivateDocument = async (targetId: string) => {
    setLoadingDoc(true);
    setFeedback(null);
    setDownloadError(null);
    try {
      const snap = await getDoc(doc(db, 'privateDocuments', targetId));
      if (!snap.exists()) {
        setFeedback('No private National ID / CV document found for this entry.');
        return;
      }

      const rawDoc = snap.data() as Omit<PrivateDocument, 'id'>;
      const { nationalIdDataUrl, cvDataUrl, chunkError } = await reassemblePrivateDocumentData(
        db,
        targetId,
        rawDoc,
        { viewerUid: user?.uid, isAdmin }
      );

      if (chunkError) {
        setDownloadError(chunkError);
      }

      setInspectedDoc({
        id: snap.id,
        ...rawDoc,
        nationalIdDataUrl,
        cvDataUrl,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `privateDocuments/${targetId}`);
    } finally {
      setLoadingDoc(false);
    }
  };

  const verifyAndOpenParent = async (req: ParentRequest, approve: boolean) => {
    if (!req.hasNationalId && approve) {
      setFeedback('Cannot approve parent request without a National ID.');
      return;
    }
    setActionBusyId(req.id);
    try {
      await updateDoc(doc(db, 'parents', req.id), {
        nationalIdVerified: approve,
        status: approve ? 'open' : 'closed',
        updatedAt: serverTimestamp(),
      });
      setFeedback(approve ? `Approved parent request for ${req.studentName}.` : `Closed request.`);
      onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `parents/${req.id}`);
    } finally {
      setActionBusyId(null);
    }
  };

  const verifyAndApproveTutor = async (tutor: TutorProfile, approve: boolean) => {
    if ((!tutor.hasNationalId || !tutor.hasCv) && approve) {
      setFeedback('Cannot approve tutor without both National ID and CV.');
      return;
    }
    setActionBusyId(tutor.id);
    try {
      await updateDoc(doc(db, 'tutors', tutor.id), {
        nationalIdVerified: approve,
        cvVerified: approve,
        status: approve ? 'approved' : 'rejected',
        updatedAt: serverTimestamp(),
      });
      setFeedback(approve ? `Verified & approved tutor ${tutor.fullName}.` : `Declined tutor.`);
      onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `tutors/${tutor.id}`);
    } finally {
      setActionBusyId(null);
    }
  };

  const createDirectMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isAdmin) return;
    const parent = allParents.find((p) => p.id === pairParentId);
    const tutor = allTutors.find((tut) => tut.id === pairTutorId);
    if (!parent || !tutor) return;

    const matchId = generateSafeId('match');
    setActionBusyId('create_direct');
    try {
      await setDoc(doc(db, 'matchAgreements', matchId), {
        parentRequestId: parent.id,
        tutorProfileId: tutor.id,
        parentOwnerId: parent.ownerId,
        tutorOwnerId: tutor.ownerId,
        proposedByUid: user.uid,
        proposedByRole: 'admin',
        parentDisplayName: parent.parentFirstName,
        tutorDisplayName: tutor.fullName,
        studentName: parent.studentName,
        gradeLevel: parent.gradeLevel,
        village: parent.village,
        agreedHourlyRate: Math.max(50, Math.min(20000, Number(pairRate) || 250)),
        parentHasId: parent.hasNationalId,
        tutorHasId: tutor.hasNationalId,
        tutorHasCv: tutor.hasCv,
        status: 'pending_admin_approval',
        adminNote: '',
        parentOfflineFeeEtb: 0,
        tutorOfflineFeeEtb: 0,
        parentOfflineFeePaid: false,
        tutorOfflineFeePaid: false,
        offlineFeeReceiptNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setFeedback(`Created match proposal between ${parent.parentFirstName} and ${tutor.fullName}.`);
      onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `matchAgreements/${matchId}`);
    } finally {
      setActionBusyId(null);
    }
  };

  const handleMatchDecision = async (
    match: MatchAgreement,
    newStatus: 'approved' | 'rejected' | 'completed'
  ) => {
    const parentRecord = allParents.find((p) => p.id === match.parentRequestId);
    const tutorRecord = allTutors.find((tut) => tut.id === match.tutorProfileId);
    const parentHasId = parentRecord ? parentRecord.hasNationalId : match.parentHasId;
    const tutorHasId = tutorRecord ? tutorRecord.hasNationalId : match.tutorHasId;
    const tutorHasCv = tutorRecord ? tutorRecord.hasCv : match.tutorHasCv;

    if (newStatus === 'approved' && (!parentHasId || !tutorHasId || !tutorHasCv)) {
      setFeedback(t.bothIdsRequiredWarning);
      return;
    }

    const draft = getDraft(match);
    setActionBusyId(match.id);
    try {
      await updateDoc(doc(db, 'matchAgreements', match.id), {
        parentHasId,
        tutorHasId,
        tutorHasCv,
        status: newStatus,
        adminNote: draft.adminNote.slice(0, 400),
        parentOfflineFeeEtb: Math.max(0, Number(draft.parentFee) || 0),
        tutorOfflineFeeEtb: Math.max(0, Number(draft.tutorFee) || 0),
        parentOfflineFeePaid: draft.parentPaid,
        tutorOfflineFeePaid: draft.tutorPaid,
        offlineFeeReceiptNote: draft.receiptNote.slice(0, 300),
        updatedAt: serverTimestamp(),
      });

      if (newStatus === 'approved' && parentRecord) {
        await updateDoc(doc(db, 'parents', parentRecord.id), {
          nationalIdVerified: true,
          status: 'matched',
          updatedAt: serverTimestamp(),
        });
      }
      if (newStatus === 'approved' && tutorRecord) {
        await updateDoc(doc(db, 'tutors', tutorRecord.id), {
          nationalIdVerified: true,
          cvVerified: true,
          status: 'approved',
          updatedAt: serverTimestamp(),
        });
      }
      setFeedback(`Agreement ${match.id} updated to ${newStatus}.`);
      onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `matchAgreements/${match.id}`);
    } finally {
      setActionBusyId(null);
    }
  };

  const saveOfflineLedger = async (match: MatchAgreement) => {
    const draft = getDraft(match);
    setActionBusyId(match.id);
    try {
      await updateDoc(doc(db, 'matchAgreements', match.id), {
        adminNote: draft.adminNote.slice(0, 400),
        parentOfflineFeeEtb: Math.max(0, Number(draft.parentFee) || 0),
        tutorOfflineFeeEtb: Math.max(0, Number(draft.tutorFee) || 0),
        parentOfflineFeePaid: draft.parentPaid,
        tutorOfflineFeePaid: draft.tutorPaid,
        offlineFeeReceiptNote: draft.receiptNote.slice(0, 300),
        updatedAt: serverTimestamp(),
      });
      setFeedback(`Saved offline fee ledger for ${match.parentDisplayName} ↔ ${match.tutorDisplayName}.`);
      onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `matchAgreements/${match.id}`);
    } finally {
      setActionBusyId(null);
    }
  };

  const totalCollectedOffline = allMatches.reduce((sum, m) => {
    return (
      sum +
      (m.parentOfflineFeePaid ? m.parentOfflineFeeEtb : 0) +
      (m.tutorOfflineFeePaid ? m.tutorOfflineFeeEtb : 0)
    );
  }, 0);

  const adminInputClass =
    'w-full px-3.5 py-2 text-sm bg-[#F8FAFC] focus:bg-white border border-slate-200 rounded-xl text-slate-900 transition-colors focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E]';

  return (
    <section id="admin" className="py-10 lg:py-14 bg-[#F8FAFC] border-b border-slate-200">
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

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div className="space-y-2 max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight text-balance">
              {t.adminTitle}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">{t.adminSubtitle}</p>
          </div>

          {isAdmin && (
            <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl border border-slate-200/90 self-start">
              <button
                type="button"
                onClick={() => setActiveTab('applications')}
                className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-all whitespace-nowrap ${
                  activeTab === 'applications'
                    ? 'bg-white text-slate-900 shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ID & CV Verification{' '}
                <span className="font-mono-nums text-slate-500 ml-1">
                  ({allParents.length + allTutors.length})
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('matches')}
                className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-all whitespace-nowrap ${
                  activeTab === 'matches'
                    ? 'bg-white text-slate-900 shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Matches & Offline Fees{' '}
                <span className="font-mono-nums text-slate-500 ml-1">({allMatches.length})</span>
              </button>
            </div>
          )}
        </div>

        {!isAdmin ? (
          <div className="bg-white border border-slate-200/90 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="p-2.5 rounded-xl bg-slate-100 text-slate-600 shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="font-display text-base font-bold text-slate-900">
                  Coordinator Verification Gate
                </h3>
                <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">{t.adminOnlyNotice}</p>
                {user && (
                  <p className="text-xs text-slate-500 pt-1">
                    Currently signed in as: <span className="font-mono-nums">{user.email}</span>. Administrator access is verified server-side by Firebase Authentication and Firestore Security Rules.
                  </p>
                )}
              </div>
            </div>
            {!user && (
              <button
                type="button"
                onClick={onSignIn}
                className="px-5 py-2.5 text-xs font-semibold text-white bg-[#0F766E] rounded-xl hover:bg-[#115E59] transition-colors whitespace-nowrap shrink-0"
              >
                {t.signIn}
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-8">
            {/* Summary Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <div className="text-xs font-medium text-slate-500">Parent Requests</div>
                <div className="font-mono-nums text-2xl font-bold text-slate-900 mt-1.5">
                  {allParents.length}
                </div>
              </div>
              <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <div className="text-xs font-medium text-slate-500">Tutor Applications</div>
                <div className="font-mono-nums text-2xl font-bold text-slate-900 mt-1.5">
                  {allTutors.length}
                </div>
              </div>
              <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <div className="text-xs font-medium text-slate-500">Approved Agreements</div>
                <div className="font-mono-nums text-2xl font-bold text-[#0F766E] mt-1.5">
                  {allMatches.filter((m) => m.status === 'approved' || m.status === 'completed').length}
                </div>
              </div>
              <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <div className="text-xs font-medium text-slate-500">Offline Fees Received</div>
                <div className="font-mono-nums text-2xl font-bold text-slate-900 mt-1.5">
                  {totalCollectedOffline.toLocaleString()} ETB
                </div>
              </div>
            </div>

            {feedback && (
              <div className="p-4 bg-white border border-slate-200/90 rounded-2xl shadow-xs text-sm text-slate-800 flex items-center justify-between gap-4">
                <span>{feedback}</span>
                <button
                  type="button"
                  onClick={() => setFeedback(null)}
                  className="text-xs font-medium text-slate-500 hover:text-slate-900"
                >
                  Dismiss
                </button>
              </div>
            )}

            {activeTab === 'applications' ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Parent Applications */}
                <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-4">
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Parent Needs & National IDs{' '}
                    <span className="font-mono-nums text-slate-500 font-medium">
                      ({allParents.length})
                    </span>
                  </h3>
                  {allParents.length === 0 ? (
                    <p className="text-sm text-slate-500">No parent requests in database yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {allParents.map((req) => (
                        <div key={req.id} className="py-4 first:pt-0 last:pb-0 space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="text-sm font-bold text-slate-900">
                                {req.parentFirstName} — {req.studentName}
                              </p>
                              <p className="text-xs text-slate-600 mt-0.5">
                                {formatGradeLabel(req.gradeLevel, lang)} · {req.village} ·{' '}
                                <span className="font-mono-nums">{req.budgetMin}–{req.budgetMax} ETB/hr</span>
                              </p>
                              <p className="text-xs mt-1 font-medium text-slate-700">
                                Status: <span className="text-slate-900">{req.status}</span> · National ID:{' '}
                                <span className={req.hasNationalId ? 'text-[#0F766E]' : 'text-red-700'}>
                                  {req.hasNationalId ? 'Submitted' : 'Missing'}
                                </span>
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              {onOpenChat && !req.ownerId.startsWith('sample_') && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onOpenChat({
                                      kind: 'support',
                                      threadId: req.ownerId,
                                      userDisplayName: `${req.parentFirstName} (Parent)`,
                                      userRole: 'parent',
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#0F766E] bg-emerald-50 border border-emerald-200 rounded-xl hover:bg-emerald-100 transition-colors"
                                >
                                  <MessageSquare className="w-3.5 h-3.5" />
                                  <span>{t.chatOpenBtn}</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => inspectPrivateDocument(req.id)}
                                disabled={loadingDoc}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-[#F8FAFC] border border-slate-200 rounded-xl hover:bg-slate-100 shrink-0 transition-colors"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>{t.inspectDocsBtn}</span>
                              </button>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={!req.hasNationalId || actionBusyId === req.id}
                              onClick={() => verifyAndOpenParent(req, true)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0F766E] rounded-xl hover:bg-[#115E59] disabled:opacity-40 transition-colors"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Verify ID & Open</span>
                            </button>
                            <button
                              type="button"
                              disabled={actionBusyId === req.id}
                              onClick={() => verifyAndOpenParent(req, false)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 rounded-xl hover:bg-slate-200 transition-colors"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Close</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Tutor Applications */}
                <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-4">
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Tutor Applications, CVs & National IDs{' '}
                    <span className="font-mono-nums text-slate-500 font-medium">
                      ({allTutors.length})
                    </span>
                  </h3>
                  {allTutors.length === 0 ? (
                    <p className="text-sm text-slate-500">No tutor applications in database yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {allTutors.map((tut) => (
                        <div key={tut.id} className="py-4 first:pt-0 last:pb-0 space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3 min-w-0">
                              {tut.profilePhotoDataUrl ? (
                                <img
                                  src={tut.profilePhotoDataUrl}
                                  alt={tut.fullName}
                                  className="w-12 h-12 rounded-xl object-cover object-top ring-1 ring-slate-200 shrink-0 mt-0.5"
                                />
                              ) : (
                                <div className="w-12 h-12 rounded-xl bg-slate-100 ring-1 ring-slate-200 flex items-center justify-center text-xs font-bold text-slate-700 shrink-0 mt-0.5">
                                  {tut.fullName.slice(0, 2).toUpperCase()}
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-slate-900">{tut.fullName}</p>
                                <p className="text-xs text-slate-600 mt-0.5">
                                  {tut.villagesCovered.join(', ')} ·{' '}
                                  <span className="font-mono-nums">{tut.hourlyRateMin}–{tut.hourlyRateMax} ETB/hr</span>
                                </p>
                                <p className="text-xs text-slate-500 mt-0.5">
                                  Languages: {tut.languagesSpoken.join(', ')}
                                </p>
                                <p className="text-xs mt-1 font-medium text-slate-700">
                                  Status: <span className="text-slate-900">{tut.status}</span> · ID:{' '}
                                  <span className={tut.hasNationalId ? 'text-[#0F766E]' : 'text-red-700'}>
                                    {tut.hasNationalId ? 'Submitted' : 'Missing'}
                                  </span>{' '}
                                  · CV:{' '}
                                  <span className={tut.hasCv ? 'text-[#0F766E]' : 'text-red-700'}>
                                    {tut.hasCv ? 'Submitted' : 'Missing'}
                                  </span>
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              {onOpenChat && !tut.ownerId.startsWith('sample_') && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onOpenChat({
                                      kind: 'support',
                                      threadId: tut.ownerId,
                                      userDisplayName: `${tut.fullName} (Tutor)`,
                                      userRole: 'tutor',
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#0F766E] bg-emerald-50 border border-emerald-200 rounded-xl hover:bg-emerald-100 transition-colors"
                                >
                                  <MessageSquare className="w-3.5 h-3.5" />
                                  <span>{t.chatOpenBtn}</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => inspectPrivateDocument(tut.id)}
                                disabled={loadingDoc}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-[#F8FAFC] border border-slate-200 rounded-xl hover:bg-slate-100 shrink-0 transition-colors"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>{t.inspectDocsBtn}</span>
                              </button>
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
                                    disabled={actionBusyId === `bio_${tut.id}`}
                                    onClick={() => handleSaveTutorBio(tut)}
                                    className="px-3 py-1 text-[11px] font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] disabled:opacity-50"
                                  >
                                    {t.saveBioBtn}
                                  </button>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 border border-slate-200/70 rounded-xl px-3 py-2">
                              {tut.bio}
                            </p>
                          )}

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={!tut.hasNationalId || !tut.hasCv || actionBusyId === tut.id}
                              onClick={() => verifyAndApproveTutor(tut, true)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0F766E] rounded-xl hover:bg-[#115E59] disabled:opacity-40 transition-colors"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Verify ID & CV</span>
                            </button>
                            <button
                              type="button"
                              disabled={actionBusyId === tut.id}
                              onClick={() => verifyAndApproveTutor(tut, false)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 rounded-xl hover:bg-slate-200 transition-colors"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>{t.rejectBtn}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingBioId(tut.id);
                                setBioDraft(tut.bio || '');
                              }}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-[#0F766E] bg-emerald-50 border border-emerald-200 rounded-xl hover:bg-emerald-100 transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>{t.editBioBtn}</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Direct Match Pairing Form */}
                <form
                  onSubmit={createDirectMatch}
                  className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] grid grid-cols-1 sm:grid-cols-4 gap-4 items-end"
                >
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Parent Request
                    </label>
                    <select
                      required
                      value={pairParentId}
                      onChange={(e) => setPairParentId(e.target.value)}
                      className={adminInputClass}
                    >
                      <option value="">Select parent...</option>
                      {allParents.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.parentFirstName} ({p.studentName} · {formatGradeLabel(p.gradeLevel, lang)})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Tutor Profile
                    </label>
                    <select
                      required
                      value={pairTutorId}
                      onChange={(e) => setPairTutorId(e.target.value)}
                      className={adminInputClass}
                    >
                      <option value="">Select tutor...</option>
                      {allTutors.map((tut) => (
                        <option key={tut.id} value={tut.id}>
                          {tut.fullName} ({tut.hourlyRateMin}–{tut.hourlyRateMax} ETB)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Agreed Hourly Rate (ETB)
                    </label>
                    <input
                      type="number"
                      min={50}
                      max={20000}
                      value={pairRate}
                      onChange={(e) => setPairRate(Number(e.target.value))}
                      className={`${adminInputClass} font-mono-nums`}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={actionBusyId === 'create_direct'}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-xl hover:bg-[#115E59] transition-colors h-[38px]"
                  >
                    Create Match Agreement
                  </button>
                </form>

                {/* Match Agreements & Offline Fee Ledger */}
                {allMatches.length === 0 ? (
                  <div className="bg-white border border-slate-200/90 rounded-2xl p-10 text-center text-sm text-slate-600 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                    {t.emptyStateMatches}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {allMatches.map((match) => {
                      const draft = getDraft(match);
                      const parentLive = allParents.find((p) => p.id === match.parentRequestId);
                      const tutorLive = allTutors.find((tut) => tut.id === match.tutorProfileId);
                      const parentHasId = parentLive ? parentLive.hasNationalId : match.parentHasId;
                      const tutorHasId = tutorLive ? tutorLive.hasNationalId : match.tutorHasId;
                      const tutorHasCv = tutorLive ? tutorLive.hasCv : match.tutorHasCv;
                      const canApprove = parentHasId && tutorHasId && tutorHasCv;

                      return (
                        <div
                          key={match.id}
                          className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-5"
                        >
                          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                            <div>
                              <h4 className="font-display text-base font-bold text-slate-900">
                                {match.parentDisplayName} ({match.studentName}) ↔ {match.tutorDisplayName}
                              </h4>
                              <p className="text-xs text-slate-600 mt-1">
                                {formatGradeLabel(match.gradeLevel, lang)} · {match.village} ·{' '}
                                <span className="font-mono-nums font-semibold text-[#0F766E]">
                                  {match.agreedHourlyRate} ETB / hr
                                </span>{' '}
                                · Status: <span className="font-semibold text-slate-900">{match.status}</span>
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              {onOpenChat && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onOpenChat({
                                        kind: 'support',
                                        threadId: match.parentOwnerId,
                                        userDisplayName: `${match.parentDisplayName} (Parent)`,
                                        userRole: 'parent',
                                      })
                                    }
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0F766E] bg-emerald-50 border border-emerald-200 rounded-xl hover:bg-emerald-100 transition-colors"
                                  >
                                    <MessageSquare className="w-3.5 h-3.5" />
                                    <span>Chat Parent</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onOpenChat({
                                        kind: 'support',
                                        threadId: match.tutorOwnerId,
                                        userDisplayName: `${match.tutorDisplayName} (Tutor)`,
                                        userRole: 'tutor',
                                      })
                                    }
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0F766E] bg-emerald-50 border border-emerald-200 rounded-xl hover:bg-emerald-100 transition-colors"
                                  >
                                    <MessageSquare className="w-3.5 h-3.5" />
                                    <span>Chat Tutor</span>
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => inspectPrivateDocument(match.parentRequestId)}
                                className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-[#F8FAFC] border border-slate-200 rounded-xl hover:bg-slate-100 transition-colors"
                              >
                                Inspect Parent ID
                              </button>
                              <button
                                type="button"
                                onClick={() => inspectPrivateDocument(match.tutorProfileId)}
                                className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-[#F8FAFC] border border-slate-200 rounded-xl hover:bg-slate-100 transition-colors"
                              >
                                Inspect Tutor ID & CV
                              </button>
                            </div>
                          </div>

                          {/* Dual ID Gate Notice */}
                          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                            <div className="flex flex-wrap items-center gap-4">
                              <span className={parentHasId ? 'text-[#0F766E] font-semibold' : 'text-red-700 font-semibold'}>
                                Parent National ID: {parentHasId ? 'Submitted' : 'Missing'}
                              </span>
                              <span className={tutorHasId ? 'text-[#0F766E] font-semibold' : 'text-red-700 font-semibold'}>
                                Tutor National ID: {tutorHasId ? 'Submitted' : 'Missing'}
                              </span>
                              <span className={tutorHasCv ? 'text-[#0F766E] font-semibold' : 'text-red-700 font-semibold'}>
                                Tutor CV: {tutorHasCv ? 'Submitted' : 'Missing'}
                              </span>
                            </div>

                            {!canApprove && (
                              <span className="text-red-700 font-medium">{t.bothIdsRequiredWarning}</span>
                            )}
                          </div>

                          {/* Offline Fee Ledger (No Online Payment Integration) */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
                            <div>
                              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                {t.parentFeeLabel}
                              </label>
                              <input
                                type="number"
                                min={0}
                                value={draft.parentFee}
                                onChange={(e) => setDraft(match, { parentFee: Number(e.target.value) })}
                                className={`${adminInputClass} font-mono-nums`}
                              />
                              <label className="inline-flex items-center gap-2 mt-2 text-xs text-slate-700 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={draft.parentPaid}
                                  onChange={(e) => setDraft(match, { parentPaid: e.target.checked })}
                                  className="w-4 h-4 rounded border-slate-300 text-[#0F766E]"
                                />
                                <span>{draft.parentPaid ? t.paidOffline : t.markPaidOffline}</span>
                              </label>
                            </div>

                            <div>
                              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                {t.tutorFeeLabel}
                              </label>
                              <input
                                type="number"
                                min={0}
                                value={draft.tutorFee}
                                onChange={(e) => setDraft(match, { tutorFee: Number(e.target.value) })}
                                className={`${adminInputClass} font-mono-nums`}
                              />
                              <label className="inline-flex items-center gap-2 mt-2 text-xs text-slate-700 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={draft.tutorPaid}
                                  onChange={(e) => setDraft(match, { tutorPaid: e.target.checked })}
                                  className="w-4 h-4 rounded border-slate-300 text-[#0F766E]"
                                />
                                <span>{draft.tutorPaid ? t.paidOffline : t.markPaidOffline}</span>
                              </label>
                            </div>

                            <div>
                              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                {t.receiptNoteLabel}
                              </label>
                              <input
                                type="text"
                                maxLength={300}
                                value={draft.receiptNote}
                                onChange={(e) => setDraft(match, { receiptNote: e.target.value })}
                                placeholder="Cash / direct bank ref"
                                className={adminInputClass}
                              />
                            </div>

                            <div>
                              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Coordinator Note
                              </label>
                              <input
                                type="text"
                                maxLength={400}
                                value={draft.adminNote}
                                onChange={(e) => setDraft(match, { adminNote: e.target.value })}
                                placeholder="Approval terms or schedule note"
                                className={adminInputClass}
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                            <button
                              type="button"
                              disabled={actionBusyId === match.id}
                              onClick={() => saveOfflineLedger(match)}
                              className="px-3.5 py-2 text-xs font-semibold text-slate-800 bg-[#F8FAFC] border border-slate-200 rounded-xl hover:bg-slate-100 transition-colors"
                            >
                              {t.saveLedgerBtn}
                            </button>
                            <button
                              type="button"
                              disabled={actionBusyId === match.id}
                              onClick={() => handleMatchDecision(match, 'rejected')}
                              className="px-3.5 py-2 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl hover:bg-red-100 transition-colors"
                            >
                              {t.rejectBtn}
                            </button>
                            <button
                              type="button"
                              disabled={!canApprove || actionBusyId === match.id}
                              onClick={() => handleMatchDecision(match, 'approved')}
                              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-xl hover:bg-[#115E59] disabled:opacity-40 transition-colors"
                            >
                              <ShieldCheck className="w-4 h-4" />
                              <span>{t.approveBtn}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Private Document Inspection Modal */}
      {inspectedDoc && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200/90 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-7 space-y-5 animate-view-enter">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  Private Verification Documents ({inspectedDoc.role})
                </h3>
                <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>
                    ID Number:{' '}
                    <span className="font-mono-nums font-semibold text-slate-800">
                      {inspectedDoc.nationalIdNumber}
                    </span>
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="font-semibold text-[#0F766E]">{t.maxFileSizeBadge}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectedDoc(null)}
                className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {downloadError && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-900">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{downloadError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs pb-4 border-b border-slate-100">
              <div>
                <span className="text-slate-500 block">Phone</span>
                <span className="font-mono-nums font-semibold text-slate-900 mt-0.5 block">{inspectedDoc.phone}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Email</span>
                <span className="font-semibold text-slate-900 break-all mt-0.5 block">{inspectedDoc.email || '—'}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Exact Address</span>
                <span className="font-semibold text-slate-900 mt-0.5 block">{inspectedDoc.exactAddress}</span>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-slate-800">
                  National ID Card ({inspectedDoc.nationalIdFileName})
                  {getDataUrlByteSize(inspectedDoc.nationalIdDataUrl) > 0 && (
                    <span className="ml-1.5 font-mono-nums font-normal text-slate-500">
                      · {formatFileSize(getDataUrlByteSize(inspectedDoc.nationalIdDataUrl))}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleDownloadDocument(
                      inspectedDoc.nationalIdDataUrl,
                      inspectedDoc.nationalIdFileName
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>
                    {inspectedDoc.nationalIdDataUrl.startsWith('data:text/plain')
                      ? 'Download Receipt (.txt)'
                      : 'Download National ID'}
                  </span>
                </button>
              </div>

              {inspectedDoc.nationalIdDataUrl.startsWith('data:image/') ? (
                <img
                  src={inspectedDoc.nationalIdDataUrl}
                  alt="Submitted National ID"
                  className="max-h-72 rounded-xl border border-slate-200 object-contain bg-[#F8FAFC]"
                />
              ) : idPdfUrl ? (
                <object
                  data={idPdfUrl}
                  type="application/pdf"
                  className="w-full h-80 rounded-xl border border-slate-200 bg-[#F8FAFC]"
                >
                  <div className="p-4 text-xs text-slate-600 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#0F766E] shrink-0" />
                    <span>
                      Inline PDF preview is unavailable here — click <strong>Download National ID</strong> above to open it.
                    </span>
                  </div>
                </object>
              ) : decodeTextDataUrl(inspectedDoc.nationalIdDataUrl) ? (
                <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/70 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                    <FileText className="w-3.5 h-3.5" />
                    <span>Legacy Upload Receipt (submitted before 3 MB file storage was enabled)</span>
                  </div>
                  <pre className="text-xs text-slate-700 whitespace-pre-wrap font-sans">
                    {decodeTextDataUrl(inspectedDoc.nationalIdDataUrl)}
                  </pre>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] flex items-center gap-2 text-xs text-slate-600">
                  <FileText className="w-4 h-4 text-[#0F766E]" />
                  <span>Use the Download button above to view {inspectedDoc.nationalIdFileName}.</span>
                </div>
              )}
            </div>

            {inspectedDoc.role === 'tutor' && inspectedDoc.cvFileName && (
              <div className="space-y-2.5 pt-3 border-t border-slate-200">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-slate-800">
                    Tutor CV ({inspectedDoc.cvFileName})
                    {getDataUrlByteSize(inspectedDoc.cvDataUrl) > 0 && (
                      <span className="ml-1.5 font-mono-nums font-normal text-slate-500">
                        · {formatFileSize(getDataUrlByteSize(inspectedDoc.cvDataUrl))}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleDownloadDocument(inspectedDoc.cvDataUrl, inspectedDoc.cvFileName)
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>
                      {inspectedDoc.cvDataUrl.startsWith('data:text/plain')
                        ? 'Download Receipt (.txt)'
                        : 'Download CV'}
                    </span>
                  </button>
                </div>

                {inspectedDoc.cvDataUrl.startsWith('data:image/') ? (
                  <img
                    src={inspectedDoc.cvDataUrl}
                    alt="Submitted Tutor CV"
                    className="max-h-72 rounded-xl border border-slate-200 object-contain bg-[#F8FAFC]"
                  />
                ) : cvPdfUrl ? (
                  <object
                    data={cvPdfUrl}
                    type="application/pdf"
                    className="w-full h-80 rounded-xl border border-slate-200 bg-[#F8FAFC]"
                  >
                    <div className="p-4 text-xs text-slate-600 flex items-center gap-2">
                      <FileText className="w-4 h-4 text-[#0F766E] shrink-0" />
                      <span>
                        Inline PDF preview is unavailable here — click <strong>Download CV</strong> above to open it.
                      </span>
                    </div>
                  </object>
                ) : decodeTextDataUrl(inspectedDoc.cvDataUrl) ? (
                  <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/70 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                      <FileText className="w-3.5 h-3.5" />
                      <span>Legacy Upload Receipt (submitted before 3 MB file storage was enabled)</span>
                    </div>
                    <pre className="text-xs text-slate-700 whitespace-pre-wrap font-sans">
                      {decodeTextDataUrl(inspectedDoc.cvDataUrl)}
                    </pre>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] flex items-center gap-2 text-xs text-slate-600">
                    <FileText className="w-4 h-4 text-[#0F766E]" />
                    <span>Use the Download button above to view {inspectedDoc.cvFileName}.</span>
                  </div>
                )}
              </div>
            )}

            {inspectedDoc.studentPhotoDataUrl && (
              <div className="space-y-2 pt-3 border-t border-slate-200">
                <div className="text-xs font-semibold text-slate-800">Student Photo</div>
                <img
                  src={inspectedDoc.studentPhotoDataUrl}
                  alt="Student"
                  className="max-h-56 rounded-xl border border-slate-200 object-contain bg-[#F8FAFC]"
                />
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
