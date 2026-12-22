import React, { useEffect, useMemo, useState } from 'react';
import { doc, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Columns2,
  Filter,
  Home,
  Laptop,
  Search,
  ShieldCheck,
  Star,
  UserPlus,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { db } from '../firebase';
import type {
  AdminRole,
  AgencySettings,
  ParentRequest,
  TeacherEvaluation,
  TutorProfile,
} from '../types';
import {
  buildAssignmentRef,
  buildPaymentReference,
  calculateHomeCommission,
  DEFAULT_AGENCY_SETTINGS,
} from '../utils/commission';
import { createNotification, writeAuditLog } from '../utils/agencyActions';
import { generateSafeId } from '../utils/fileUpload';

interface AdminAssignTutorPanelProps {
  user: User;
  adminRole: AdminRole;
  canAssign: boolean;
  allParents: ParentRequest[];
  allTutors: TutorProfile[];
  settings: AgencySettings | null;
  evaluations?: TeacherEvaluation[];
  initialParentRequestId?: string;
  onAssigned: () => void;
  onEvaluationSaved?: () => void;
}

interface EvaluationCriterion {
  key: string;
  label: string;
  score: number; // 0..100
  weight: number;
  status: 'strong' | 'partial' | 'weak';
  detail: string;
}

function statusFromScore(score: number): 'strong' | 'partial' | 'weak' {
  if (score >= 80) return 'strong';
  if (score >= 50) return 'partial';
  return 'weak';
}

function evaluateTeacherForRequest(
  tutor: TutorProfile,
  req: ParentRequest,
  method: 'home' | 'online',
  savedEval?: TeacherEvaluation | null
): {
  criteria: EvaluationCriterion[];
  overallScore: number;
  strongCount: number;
  locationMatch: boolean;
  budgetMatch: boolean;
} {
  const criteria: EvaluationCriterion[] = [];

  // 1. Educational qualifications (weight 15%)
  const qualText = `${tutor.qualification || ''} ${tutor.educationSummary || ''}`.toLowerCase();
  let eduScore = 25;
  if (qualText.includes('msc') || qualText.includes('m.sc') || qualText.includes('master') || qualText.includes('phd')) {
    eduScore = 100;
  } else if (qualText.includes('bsc') || qualText.includes('b.sc') || qualText.includes('bachelor') || qualText.includes('bed') || qualText.includes('degree')) {
    eduScore = 90;
  } else if (qualText.includes('diploma') || tutor.university) {
    eduScore = 70;
  } else if (tutor.educationSummary) {
    eduScore = 55;
  }
  criteria.push({
    key: 'education',
    label: 'Education',
    score: eduScore,
    weight: 0.15,
    status: statusFromScore(eduScore),
    detail: tutor.qualification || tutor.educationSummary || 'Not specified',
  });

  // 2. Teaching experience (weight 15%)
  const expScore =
    tutor.experienceYears >= 5 ? 100 : tutor.experienceYears >= 3 ? 85 : tutor.experienceYears >= 1 ? 60 : 30;
  criteria.push({
    key: 'experience',
    label: 'Experience',
    score: expScore,
    weight: 0.15,
    status: statusFromScore(expScore),
    detail: `${tutor.experienceYears} yrs`,
  });

  // 3. Subject expertise (weight 20%)
  const matchedSubjects = req.subjects.filter((sub) =>
    tutor.subjects.some(
      (ts) => ts.toLowerCase().includes(sub.toLowerCase()) || sub.toLowerCase().includes(ts.toLowerCase())
    )
  );
  const subScore =
    req.subjects.length === 0 ? 70 : Math.round((matchedSubjects.length / req.subjects.length) * 100);
  criteria.push({
    key: 'subjects',
    label: 'Subjects',
    score: subScore,
    weight: 0.2,
    status: statusFromScore(subScore),
    detail:
      matchedSubjects.length > 0
        ? `${matchedSubjects.length}/${req.subjects.length} matched`
        : 'No direct overlap',
  });

  // 4. CV quality & completeness (weight 15%)
  let autoCvScore = tutor.hasCv ? 55 : 0;
  if (tutor.cvVerified) autoCvScore += 25;
  if (tutor.bio && tutor.bio.length >= 60) autoCvScore += 10;
  if (tutor.university && tutor.qualification) autoCvScore += 10;
  autoCvScore = Math.min(100, autoCvScore);
  const cvScore =
    savedEval && Number.isFinite(savedEval.cvQualityScore)
      ? Math.round(savedEval.cvQualityScore * 0.7 + autoCvScore * 0.3)
      : autoCvScore;
  criteria.push({
    key: 'cv',
    label: 'CV Quality',
    score: cvScore,
    weight: 0.15,
    status: statusFromScore(cvScore),
    detail: savedEval
      ? `Admin CV: ${savedEval.cvQualityScore}/100`
      : tutor.cvVerified
        ? 'CV verified'
        : tutor.hasCv
          ? 'Uploaded, pending review'
          : 'Missing CV',
  });

  // 5. Location compatibility (weight 15%)
  let locScore = 20;
  let locDetail = `Different city (${tutor.city})`;
  let locationMatch = false;
  if (method === 'online') {
    const onlineOk = tutor.tutoringMode === 'online' || tutor.tutoringMode === 'both';
    locScore = onlineOk ? 100 : 25;
    locDetail = onlineOk ? 'Supports online lessons' : 'Home-only preference';
    locationMatch = onlineOk;
  } else {
    const villageLower = req.village.trim().toLowerCase();
    const villageHit = tutor.villagesCovered.some(
      (v) => v.toLowerCase().includes(villageLower) || villageLower.includes(v.toLowerCase())
    );
    const sameCity = tutor.city.toLowerCase() === req.city.toLowerCase();
    if (villageHit) {
      locScore = 100;
      locDetail = `Covers ${req.village}`;
      locationMatch = true;
    } else if (sameCity) {
      locScore = 65;
      locDetail = `Same city (${req.city})`;
      locationMatch = true;
    }
  }
  criteria.push({
    key: 'location',
    label: 'Location',
    score: locScore,
    weight: 0.15,
    status: statusFromScore(locScore),
    detail: locDetail,
  });

  // 6. Availability (weight 5%)
  const slotCount = (tutor.weeklyAvailability || []).length;
  const availScore = slotCount >= 5 ? 100 : slotCount >= 3 ? 80 : slotCount >= 1 ? 55 : 25;
  criteria.push({
    key: 'availability',
    label: 'Availability',
    score: availScore,
    weight: 0.05,
    status: statusFromScore(availScore),
    detail: slotCount > 0 ? `${slotCount} weekly slots` : 'Not listed',
  });

  // 7. Expected salary vs budget (weight 5%)
  const inBudget = tutor.hourlyRateMin <= req.budgetMax && tutor.hourlyRateMax >= req.budgetMin;
  const fullInBudget = tutor.hourlyRateMax <= req.budgetMax;
  const salaryScore = fullInBudget ? 100 : inBudget ? 70 : 25;
  criteria.push({
    key: 'salary',
    label: 'Salary vs Budget',
    score: salaryScore,
    weight: 0.05,
    status: statusFromScore(salaryScore),
    detail: `${tutor.hourlyRateMin}–${tutor.hourlyRateMax} vs ${req.budgetMin}–${req.budgetMax}`,
  });

  // 8. Document verification (weight 10%)
  const verifiedBoth = tutor.nationalIdVerified && tutor.cvVerified;
  const verScore = verifiedBoth ? 100 : tutor.hasNationalId && tutor.hasCv ? 65 : tutor.hasNationalId ? 40 : 0;
  criteria.push({
    key: 'verification',
    label: 'Documents',
    score: verScore,
    weight: 0.1,
    status: statusFromScore(verScore),
    detail: verifiedBoth ? 'ID & CV Verified' : tutor.hasNationalId ? 'Submitted (pending)' : 'Unverified',
  });

  const overallScore = Math.round(criteria.reduce((sum, c) => sum + c.score * c.weight, 0));
  const strongCount = criteria.filter((c) => c.status === 'strong').length;
  return { criteria, overallScore, strongCount, locationMatch, budgetMatch: inBudget };
}

export const AdminAssignTutorPanel: React.FC<AdminAssignTutorPanelProps> = ({
  user,
  adminRole,
  canAssign,
  allParents,
  allTutors,
  settings,
  evaluations = [],
  initialParentRequestId,
  onAssigned,
  onEvaluationSaved,
}) => {
  const effectiveSettings = settings || DEFAULT_AGENCY_SETTINGS;
  const liveParents = useMemo(
    () => allParents.filter((p) => !p.isSample && p.status !== 'closed'),
    [allParents]
  );
  const liveTutors = useMemo(
    () => allTutors.filter((t) => !t.isSample && t.status !== 'rejected'),
    [allTutors]
  );

  const [selectedParentId, setSelectedParentId] = useState(
    initialParentRequestId || liveParents[0]?.id || ''
  );
  const [method, setMethod] = useState<'home' | 'online'>('home');
  const [agreedRate, setAgreedRate] = useState<number>(200);
  const [adminNote, setAdminNote] = useState('');
  const [busyTutorId, setBusyTutorId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Filters, sorting & comparison
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyVerified, setOnlyVerified] = useState(false);
  const [onlyLocationMatch, setOnlyLocationMatch] = useState(false);
  const [onlyBudgetMatch, setOnlyBudgetMatch] = useState(false);
  const [minScore, setMinScore] = useState(0);
  const [sortBy, setSortBy] = useState<'overall' | 'experience' | 'rate_asc' | 'name'>('overall');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompare, setShowCompare] = useState(false);

  // Admin CV evaluation editor
  const [editingEvalTutorId, setEditingEvalTutorId] = useState<string | null>(null);
  const [evalScoreDraft, setEvalScoreDraft] = useState<number>(75);
  const [evalCommentDraft, setEvalCommentDraft] = useState('');
  const [evalRecommendedDraft, setEvalRecommendedDraft] = useState(false);
  const [savingEval, setSavingEval] = useState(false);

  useEffect(() => {
    if (initialParentRequestId && liveParents.some((p) => p.id === initialParentRequestId)) {
      setSelectedParentId(initialParentRequestId);
      const target = liveParents.find((p) => p.id === initialParentRequestId);
      if (target) {
        setMethod(target.tutoringMethod === 'online' ? 'online' : 'home');
        setAgreedRate(Math.round((target.budgetMin + target.budgetMax) / 2) || 200);
      }
    }
  }, [initialParentRequestId, liveParents]);

  const evalByTutorId = useMemo(() => {
    const map = new Map<string, TeacherEvaluation>();
    evaluations.forEach((ev) => map.set(ev.tutorId, ev));
    return map;
  }, [evaluations]);

  const selectedParent = liveParents.find((p) => p.id === selectedParentId) || liveParents[0] || null;

  const allEvaluated = useMemo(() => {
    if (!selectedParent) return [];
    return liveTutors.map((tutor) => {
      const savedEval = evalByTutorId.get(tutor.id) || null;
      return {
        tutor,
        savedEval,
        ...evaluateTeacherForRequest(tutor, selectedParent, method, savedEval),
      };
    });
  }, [liveTutors, selectedParent, method, evalByTutorId]);

  const filteredCandidates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allEvaluated
      .filter(({ tutor, overallScore, locationMatch, budgetMatch }) => {
        if (onlyVerified && !(tutor.nationalIdVerified && tutor.cvVerified)) return false;
        if (onlyLocationMatch && !locationMatch) return false;
        if (onlyBudgetMatch && !budgetMatch) return false;
        if (overallScore < minScore) return false;
        if (q) {
          const hit =
            tutor.fullName.toLowerCase().includes(q) ||
            tutor.city.toLowerCase().includes(q) ||
            tutor.subjects.some((s) => s.toLowerCase().includes(q)) ||
            (tutor.university || '').toLowerCase().includes(q);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'experience') return b.tutor.experienceYears - a.tutor.experienceYears;
        if (sortBy === 'rate_asc') return a.tutor.hourlyRateMin - b.tutor.hourlyRateMin;
        if (sortBy === 'name') return a.tutor.fullName.localeCompare(b.tutor.fullName);
        return b.overallScore - a.overallScore;
      });
  }, [allEvaluated, searchQuery, onlyVerified, onlyLocationMatch, onlyBudgetMatch, minScore, sortBy]);

  const compareList = useMemo(
    () => allEvaluated.filter((item) => compareIds.includes(item.tutor.id)).slice(0, 3),
    [allEvaluated, compareIds]
  );

  const toggleCompare = (tutorId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(tutorId)) return prev.filter((id) => id !== tutorId);
      if (prev.length >= 3) return [...prev.slice(1), tutorId];
      return [...prev, tutorId];
    });
  };

  const openEvalEditor = (tutor: TutorProfile) => {
    const existing = evalByTutorId.get(tutor.id);
    setEditingEvalTutorId(tutor.id);
    setEvalScoreDraft(existing?.cvQualityScore ?? (tutor.cvVerified ? 80 : tutor.hasCv ? 60 : 0));
    setEvalCommentDraft(existing?.adminComment || '');
    setEvalRecommendedDraft(Boolean(existing?.recommended));
  };

  const handleSaveEvaluation = async (tutor: TutorProfile) => {
    setSavingEval(true);
    setFeedback(null);
    const existing = evalByTutorId.get(tutor.id);
    const cleanScore = Math.max(0, Math.min(100, Math.round(Number(evalScoreDraft) || 0)));
    const cleanComment = evalCommentDraft.trim().slice(0, 600);
    const email = (user.email || 'admin@birhan.local').slice(0, 120);
    try {
      await setDoc(doc(db, 'teacherEvaluations', tutor.id), {
        tutorId: tutor.id,
        cvQualityScore: cleanScore,
        adminComment: cleanComment,
        recommended: evalRecommendedDraft,
        evaluatedByUid: user.uid,
        evaluatedByEmail: email,
        updatedAt: serverTimestamp(),
      });

      await writeAuditLog(db, {
        actorUid: user.uid,
        actorEmail: email,
        actorRole: adminRole,
        action: 'evaluate_teacher',
        targetType: 'teacherEvaluations',
        targetId: tutor.id,
        summary: `Saved CV evaluation for ${tutor.fullName} (${cleanScore}/100${evalRecommendedDraft ? ', Recommended' : ''}).`,
        previousValue: existing ? `${existing.cvQualityScore}/100` : 'unrated',
        newValue: `${cleanScore}/100`,
      });

      setEditingEvalTutorId(null);
      setFeedback({ type: 'ok', text: `Saved admin evaluation for ${tutor.fullName} (${cleanScore}/100).` });
      onEvaluationSaved?.();
      onAssigned();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not save teacher evaluation.',
      });
    } finally {
      setSavingEval(false);
    }
  };

  const commissionPreview = calculateHomeCommission({
    agreedHourlyRate: agreedRate,
    tutoringMethod: method,
    settings: effectiveSettings,
  });

  const handleAssignTutor = async (tutor: TutorProfile) => {
    if (!canAssign || !selectedParent) return;
    if (!selectedParent.hasNationalId || !tutor.hasNationalId || !tutor.hasCv) {
      setFeedback({
        type: 'err',
        text: 'Both parent National ID and tutor National ID + CV must be submitted before assignment.',
      });
      return;
    }

    setBusyTutorId(tutor.id);
    setFeedback(null);
    const matchId = generateSafeId('match');
    const assignmentRef = buildAssignmentRef(matchId);
    const rate = Math.max(50, Math.min(20000, Math.round(Number(agreedRate) || 200)));
    const calc = calculateHomeCommission({
      agreedHourlyRate: rate,
      tutoringMethod: method,
      settings: effectiveSettings,
    });

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'matchAgreements', matchId), {
        parentRequestId: selectedParent.id,
        tutorProfileId: tutor.id,
        parentOwnerId: selectedParent.ownerId,
        tutorOwnerId: tutor.ownerId,
        proposedByUid: user.uid,
        proposedByRole: 'admin',
        parentDisplayName: selectedParent.parentFirstName,
        tutorDisplayName: tutor.fullName,
        studentName: selectedParent.studentName,
        gradeLevel: selectedParent.gradeLevel,
        village: selectedParent.village,
        agreedHourlyRate: rate,
        parentHasId: Boolean(selectedParent.hasNationalId),
        tutorHasId: Boolean(tutor.hasNationalId),
        tutorHasCv: Boolean(tutor.hasCv),
        status: 'approved',
        adminNote: adminNote.trim().slice(0, 400),
        parentOfflineFeeEtb: calc.parentCommissionEtb,
        tutorOfflineFeeEtb: calc.teacherCommissionEtb,
        parentOfflineFeePaid: false,
        tutorOfflineFeePaid: false,
        offlineFeeReceiptNote: '',
        assignmentRef,
        tutoringMethod: method,
        workflowStatus: calc.isCommissionApplicable ? 'payment_pending' : 'tutor_assigned',
        parentCommissionEtb: calc.parentCommissionEtb,
        teacherCommissionEtb: calc.teacherCommissionEtb,
        commissionRefHours: calc.referenceHours,
        commissionPercentParent: calc.parentPercent,
        commissionPercentTeacher: calc.teacherPercent,
        commissionExemptReason: calc.exemptReason,
        teacherResponse: 'pending',
        teacherResponseNote: '',
        historyNote: `Assigned by ${user.email || 'Admin'} on ${new Date().toISOString().slice(0, 10)}`.slice(0, 400),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.update(doc(db, 'parents', selectedParent.id), {
        nationalIdVerified: true,
        status: 'matched',
        updatedAt: serverTimestamp(),
      });

      batch.update(doc(db, 'tutors', tutor.id), {
        nationalIdVerified: true,
        cvVerified: true,
        status: 'approved',
        updatedAt: serverTimestamp(),
      });

      await batch.commit();

      const parentPayRef = buildPaymentReference(assignmentRef, 'parent');
      await createNotification(db, {
        recipientUid: selectedParent.ownerId,
        title: `Tutor Assigned: ${tutor.fullName}`,
        message: calc.isCommissionApplicable
          ? `Assignment ${assignmentRef} (Home-to-Home) is confirmed at ${rate} ETB/hr. One-time Month-1 agency commission due: ${calc.parentCommissionEtb.toLocaleString()} ETB (${calc.parentPercent}% of ${calc.referenceHours}-hr base). Payment Ref: ${parentPayRef}. Open My Matches to upload your Telebirr receipt.`
          : `Assignment ${assignmentRef} (Online Tutoring) is confirmed at ${rate} ETB/hr. Online tutoring is exempt from agency commission (0 ETB).`,
        category: calc.isCommissionApplicable ? 'payment_required' : 'assignment',
        relatedId: matchId,
        createdByUid: user.uid,
      });

      const teacherPayRef = buildPaymentReference(assignmentRef, 'teacher');
      await createNotification(db, {
        recipientUid: tutor.ownerId,
        title: `New Assignment: ${selectedParent.studentName} (${selectedParent.gradeLevel})`,
        message: calc.isCommissionApplicable
          ? `You have been assigned to ${assignmentRef} (Home-to-Home in ${selectedParent.village}) at ${rate} ETB/hr. One-time Month-1 agency commission due: ${calc.teacherCommissionEtb.toLocaleString()} ETB (${calc.teacherPercent}% of ${calc.referenceHours}-hr base). Payment Ref: ${teacherPayRef}. Open My Matches to accept and upload your Telebirr receipt.`
          : `You have been assigned to ${assignmentRef} (Online Tutoring) at ${rate} ETB/hr. Online tutoring is exempt from agency commission (0 ETB).`,
        category: calc.isCommissionApplicable ? 'payment_required' : 'assignment',
        relatedId: matchId,
        createdByUid: user.uid,
      });

      await writeAuditLog(db, {
        actorUid: user.uid,
        actorEmail: user.email || '',
        actorRole: adminRole,
        action: 'assign_tutor',
        targetType: 'matchAgreements',
        targetId: matchId,
        summary: `Assigned ${tutor.fullName} to ${selectedParent.parentFirstName} (${selectedParent.studentName}) [${assignmentRef}] · ${method} · ${rate} ETB/hr.`,
        newValue: `${tutor.fullName} (${rate} ETB/hr)`,
      });

      setFeedback({
        type: 'ok',
        text: `Assigned ${tutor.fullName} to ${selectedParent.studentName} (${assignmentRef}). Both parties notified.`,
      });
      setAdminNote('');
      onAssigned();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to assign tutor.',
      });
    } finally {
      setBusyTutorId(null);
    }
  };

  if (!canAssign) {
    return (
      <div className="p-5 rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
        Your administrator role does not have permission to assign tutors. Contact the Super Admin or Operations Admin.
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#1D4ED8] dark:text-blue-400" />
            Admin Candidate CV Scoring, Comparison &amp; Assign Tutor
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            Weighted 0–100 evaluation scorecard (admin-only). Compare up to 3 candidates side-by-side before assigning.
          </p>
        </div>
        {compareIds.length >= 2 && (
          <button
            type="button"
            onClick={() => setShowCompare((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700"
          >
            <Columns2 className="w-3.5 h-3.5" />
            <span>{showCompare ? 'Hide Comparison' : `Compare (${compareIds.length})`}</span>
          </button>
        )}
      </div>

      {liveParents.length === 0 || liveTutors.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Submit at least one live Parent Request and one Tutor Application to use the assignment console.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                1. Select Parent Tutoring Request
              </label>
              <select
                value={selectedParent?.id || ''}
                onChange={(e) => {
                  const p = liveParents.find((item) => item.id === e.target.value);
                  setSelectedParentId(e.target.value);
                  if (p) {
                    setMethod(p.tutoringMethod === 'online' ? 'online' : 'home');
                    setAgreedRate(Math.round((p.budgetMin + p.budgetMax) / 2) || 200);
                  }
                }}
                className="w-full px-3 py-2 text-xs bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
              >
                {liveParents.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.parentFirstName} — {p.studentName} ({p.gradeLevel}, {p.village}) [{p.status}]
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                2. Service Type
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setMethod('home')}
                  className={`inline-flex items-center justify-center gap-1 py-2 text-xs font-semibold rounded-xl border ${
                    method === 'home'
                      ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                      : 'bg-[#F8FAFC] dark:bg-[#0B1120] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Home className="w-3.5 h-3.5" />
                  <span>Home</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMethod('online')}
                  className={`inline-flex items-center justify-center gap-1 py-2 text-xs font-semibold rounded-xl border ${
                    method === 'online'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-[#F8FAFC] dark:bg-[#0B1120] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Laptop className="w-3.5 h-3.5" />
                  <span>Online</span>
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                3. Agreed Rate (ETB/hr)
              </label>
              <input
                type="number"
                min={50}
                max={20000}
                value={agreedRate}
                onChange={(e) => setAgreedRate(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono-nums bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          {/* Commission Preview Strip */}
          <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/50 dark:bg-blue-950/25 px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2">
            {commissionPreview.isCommissionApplicable ? (
              <>
                <span className="font-semibold text-[#1D4ED8] dark:text-blue-300">
                  Home-to-Home Month-1 Commission ({commissionPreview.referenceHours}-hr base ={' '}
                  {commissionPreview.baseSalaryEtb.toLocaleString()} ETB)
                </span>
                <span className="font-mono-nums font-bold text-slate-900 dark:text-slate-100">
                  Parent: {commissionPreview.parentCommissionEtb.toLocaleString()} ETB (
                  {commissionPreview.parentPercent}%) · Teacher:{' '}
                  {commissionPreview.teacherCommissionEtb.toLocaleString()} ETB (
                  {commissionPreview.teacherPercent}%) · Total:{' '}
                  {commissionPreview.totalCommissionEtb.toLocaleString()} ETB
                </span>
              </>
            ) : (
              <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                {commissionPreview.exemptReason} (0 ETB commission)
              </span>
            )}
          </div>

          {/* Filters & Sorting Bar */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B1120] p-3.5 space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by tutor name, city, subject, university..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 rounded-lg"
                />
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs">
                <Filter className="w-3.5 h-3.5 text-slate-400" />
                <select
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(e.target.value as 'overall' | 'experience' | 'rate_asc' | 'name')
                  }
                  className="px-2.5 py-1.5 text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 rounded-lg"
                >
                  <option value="overall">Sort: Overall Score (High → Low)</option>
                  <option value="experience">Sort: Experience (High → Low)</option>
                  <option value="rate_asc">Sort: Salary (Low → High)</option>
                  <option value="name">Sort: Name (A → Z)</option>
                </select>
              </div>
              <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 dark:text-slate-300">
                <span>Min Score:</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={minScore}
                  onChange={(e) => setMinScore(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                  className="w-14 px-2 py-1 text-xs font-mono-nums bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 rounded-lg"
                />
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-[11px]">
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={onlyVerified}
                  onChange={(e) => setOnlyVerified(e.target.checked)}
                />
                <span>Verified ID &amp; CV only</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={onlyLocationMatch}
                  onChange={(e) => setOnlyLocationMatch(e.target.checked)}
                />
                <span>Location/Mode match</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={onlyBudgetMatch}
                  onChange={(e) => setOnlyBudgetMatch(e.target.checked)}
                />
                <span>Within parent budget</span>
              </label>
              <span className="ml-auto text-slate-500 dark:text-slate-400">
                Showing {filteredCandidates.length} of {allEvaluated.length} · Select 2–3 to compare
              </span>
            </div>
          </div>

          <input
            type="text"
            maxLength={400}
            value={adminNote}
            onChange={(e) => setAdminNote(e.target.value)}
            placeholder="Optional assignment instructions / coordinator note..."
            className="w-full px-3 py-2 text-xs bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
          />

          {/* Side-by-Side Comparison Table */}
          {showCompare && compareList.length >= 2 && (
            <div className="rounded-2xl border-2 border-indigo-200 dark:border-indigo-900 bg-indigo-50/30 dark:bg-indigo-950/20 p-4 space-y-3 overflow-x-auto">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-display text-sm font-bold text-indigo-900 dark:text-indigo-200 inline-flex items-center gap-1.5">
                  <Columns2 className="w-4 h-4" />
                  Side-by-Side Candidate Comparison ({compareList.length})
                </h4>
                <button
                  type="button"
                  onClick={() => setShowCompare(false)}
                  className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-indigo-200 dark:border-indigo-900 text-left">
                    <th className="py-2 pr-3 font-semibold text-slate-600 dark:text-slate-400">Criterion</th>
                    {compareList.map(({ tutor, overallScore, savedEval }) => (
                      <th key={tutor.id} className="py-2 px-3 font-bold text-slate-900 dark:text-slate-100">
                        <div>{tutor.fullName}</div>
                        <div className="text-[11px] font-mono-nums text-[#1D4ED8] dark:text-blue-400">
                          Overall: {overallScore}/100{savedEval?.recommended ? ' ★' : ''}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-indigo-100 dark:divide-indigo-900/50">
                  {compareList[0].criteria.map((rowMeta, idx) => (
                    <tr key={rowMeta.key}>
                      <td className="py-2 pr-3 font-medium text-slate-600 dark:text-slate-400">
                        {rowMeta.label} ({Math.round(rowMeta.weight * 100)}%)
                      </td>
                      {compareList.map(({ tutor, criteria }) => {
                        const c = criteria[idx];
                        return (
                          <td key={tutor.id} className="py-2 px-3">
                            <span className="font-mono-nums font-bold">{c.score}</span>
                            <span className="text-slate-500 dark:text-slate-400 block text-[11px]">{c.detail}</span>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                  <tr>
                    <td className="py-2 pr-3 font-medium text-slate-600 dark:text-slate-400">Admin Comments</td>
                    {compareList.map(({ tutor, savedEval }) => (
                      <td key={tutor.id} className="py-2 px-3 text-[11px] text-slate-700 dark:text-slate-300">
                        {savedEval?.adminComment || '—'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2 pr-3 font-medium text-slate-600 dark:text-slate-400">Action</td>
                    {compareList.map(({ tutor }) => (
                      <td key={tutor.id} className="py-2 px-3">
                        <button
                          type="button"
                          disabled={busyTutorId === tutor.id}
                          onClick={() => handleAssignTutor(tutor)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-[#1D4ED8] text-white hover:bg-[#1E40AF] disabled:opacity-50"
                        >
                          <UserPlus className="w-3 h-3" />
                          <span>Assign Tutor</span>
                        </button>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          {feedback && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                feedback.type === 'ok'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                  : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
              }`}
            >
              {feedback.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Candidate evaluation cards */}
          <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
            {filteredCandidates.length === 0 ? (
              <p className="text-xs text-center text-slate-500 py-8">
                No candidates match your current filters.
              </p>
            ) : (
              filteredCandidates.map(({ tutor, criteria, overallScore, strongCount, savedEval }) => {
                const isCompared = compareIds.includes(tutor.id);
                const isEditing = editingEvalTutorId === tutor.id;
                return (
                  <div
                    key={tutor.id}
                    className={`rounded-xl border p-4 space-y-3 ${
                      savedEval?.recommended
                        ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/30 dark:bg-emerald-950/15'
                        : 'border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B1120]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <input
                          type="checkbox"
                          checked={isCompared}
                          onChange={() => toggleCompare(tutor.id)}
                          aria-label={`Compare ${tutor.fullName}`}
                          className="mt-1 rounded border-slate-300 text-indigo-600"
                        />
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                            <span>{tutor.fullName}</span>
                            <span
                              className={`font-mono-nums text-[11px] px-2 py-0.5 rounded-full border ${
                                overallScore >= 80
                                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                                  : overallScore >= 55
                                    ? 'bg-blue-50 dark:bg-blue-950/50 text-[#1D4ED8] dark:text-blue-300 border-blue-200 dark:border-blue-800'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              Score: {overallScore}/100
                            </span>
                            {savedEval?.recommended && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                                <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                                Recommended
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {tutor.city} · {tutor.subjects.slice(0, 3).join(', ')} · {strongCount}/8 strong criteria
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => (isEditing ? setEditingEvalTutorId(null) : openEvalEditor(tutor))}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <ClipboardCheck className="w-3.5 h-3.5" />
                          <span>{savedEval ? 'Edit CV Score' : 'Score CV'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyTutorId === tutor.id}
                          onClick={() => handleAssignTutor(tutor)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#1D4ED8] text-white hover:bg-[#1E40AF] disabled:opacity-50 whitespace-nowrap"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>{busyTutorId === tutor.id ? 'Assigning...' : 'Assign Tutor'}</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                      {criteria.map((c) => (
                        <div
                          key={c.key}
                          className={`rounded-lg border px-2.5 py-1.5 ${
                            c.status === 'strong'
                              ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-200'
                              : c.status === 'partial'
                                ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-200'
                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 font-semibold">
                            <span className="truncate">{c.label}</span>
                            <span className="font-mono-nums">{c.score}</span>
                          </div>
                          <div className="truncate opacity-90">{c.detail}</div>
                        </div>
                      ))}
                    </div>

                    {savedEval?.adminComment && !isEditing && (
                      <div className="text-[11px] px-3 py-2 rounded-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                        <strong className="text-slate-900 dark:text-slate-100">Admin Note (private):</strong>{' '}
                        {savedEval.adminComment}{' '}
                        <span className="text-slate-400">({savedEval.evaluatedByEmail})</span>
                      </div>
                    )}

                    {isEditing && (
                      <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-white dark:bg-[#111827] p-3.5 space-y-3 text-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                          <label className="space-y-1">
                            <span className="font-semibold text-slate-700 dark:text-slate-300 block">
                              CV Quality Score (0–100)
                            </span>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={evalScoreDraft}
                              onChange={(e) => setEvalScoreDraft(Number(e.target.value))}
                              className="w-full px-3 py-1.5 font-mono-nums bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg"
                            />
                          </label>
                          <label className="sm:col-span-2 flex items-center gap-2 pt-4 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={evalRecommendedDraft}
                              onChange={(e) => setEvalRecommendedDraft(e.target.checked)}
                            />
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              Mark as Admin-Recommended Candidate
                            </span>
                          </label>
                        </div>
                        <textarea
                          rows={2}
                          maxLength={600}
                          value={evalCommentDraft}
                          onChange={(e) => setEvalCommentDraft(e.target.value)}
                          placeholder="Private admin comments on CV completeness, degree authenticity, interview impression..."
                          className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingEvalTutorId(null)}
                            className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={savingEval}
                            onClick={() => handleSaveEvaluation(tutor)}
                            className="px-3.5 py-1.5 rounded-lg bg-[#1D4ED8] text-white font-semibold hover:bg-[#1E40AF] disabled:opacity-50"
                          >
                            {savingEval ? 'Saving...' : 'Save Evaluation'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </>
      )}
    </div>
  );
};
