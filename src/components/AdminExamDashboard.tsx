import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Bell,
  BookOpen,
  CheckCircle2,
  Database,
  Download,
  Eye,
  KeyRound,
  Loader2,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Settings,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../firebase';
import type {
  AdminExamNotification,
  AiEvaluationRecord,
  ExamBankQuestion,
  ExamClassification,
  ExamSettings,
  ExaminationAttempt,
  ExaminationRecord,
  ExaminationResult,
  PublicEntranceExam,
  TeacherAnswersDoc,
} from '../types';
import { downloadCsv } from '../utils/csvExport';
import {
  DEFAULT_EXAM_SETTINGS,
  GRAMMAR_SKILL_TAGS,
  adminRevealExamVaultApi,
  classifyExamScore,
  getClassificationBadgeClass,
  parseMcqMap,
  parsePublicExam,
  parseRubricScores,
} from '../utils/examConfig';

interface AdminExamDashboardProps {
  user: User;
  isSuperAdmin: boolean;
  onUnreadCountChange?: (count: number) => void;
  onTeacherStatusChanged?: () => void;
}

type SubTab = 'results' | 'notifications' | 'bank' | 'settings';

export const AdminExamDashboard: React.FC<AdminExamDashboardProps> = ({
  user,
  isSuperAdmin,
  onUnreadCountChange,
  onTeacherStatusChanged,
}) => {
  const [subTab, setSubTab] = useState<SubTab>('results');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const [results, setResults] = useState<ExaminationResult[]>([]);
  const [attempts, setAttempts] = useState<ExaminationAttempt[]>([]);
  const [notifications, setNotifications] = useState<AdminExamNotification[]>([]);
  const [bankQuestions, setBankQuestions] = useState<ExamBankQuestion[]>([]);
  const [settings, setSettings] = useState<ExamSettings>(DEFAULT_EXAM_SETTINGS);

  // Filters & sorting
  const [searchText, setSearchText] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [locationFilter, setLocationFilter] = useState('all');
  const [classFilter, setClassFilter] = useState<'all' | ExamClassification | 'pending'>('all');
  const [sortBy, setSortBy] = useState<'highest' | 'lowest' | 'newest'>('highest');

  // Review drawer state
  const [selectedResult, setSelectedResult] = useState<ExaminationResult | null>(null);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [drawerExam, setDrawerExam] = useState<ExaminationRecord | null>(null);
  const [drawerPublic, setDrawerPublic] = useState<PublicEntranceExam | null>(null);
  const [drawerAnswers, setDrawerAnswers] = useState<TeacherAnswersDoc | null>(null);
  const [drawerEval, setDrawerEval] = useState<AiEvaluationRecord | null>(null);
  const [revealedVault, setRevealedVault] = useState<{
    answerKey: Record<string, { correctIndex: number; marks: number; section: string; skillTag: string }>;
    listeningTranscript: string;
  } | null>(null);
  const [revealing, setRevealing] = useState(false);
  const [adjustDelta, setAdjustDelta] = useState('0');
  const [adjustReason, setAdjustReason] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  // Question Bank form
  const [newQSection, setNewQSection] = useState<'B' | 'C' | 'D' | 'E'>('B');
  const [newQSkill, setNewQSkill] = useState<string>(GRAMMAR_SKILL_TAGS[0]);
  const [newQTopic, setNewQTopic] = useState('');
  const [newQPrompt, setNewQPrompt] = useState('');
  const [newQPassage, setNewQPassage] = useState('');
  const [newQOptions, setNewQOptions] = useState<[string, string, string, string]>(['', '', '', '']);
  const [newQCorrect, setNewQCorrect] = useState(0);
  const [newQMarks, setNewQMarks] = useState(3);
  const [savingQuestion, setSavingQuestion] = useState(false);

  // Settings draft
  const [savingSettings, setSavingSettings] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [resSnap, attSnap, notifSnap, bankSnap, cfgSnap] = await Promise.all([
        getDocs(query(collection(db, 'examinationResults'), limit(150))),
        getDocs(query(collection(db, 'examinationAttempts'), limit(150))),
        getDocs(query(collection(db, 'adminNotifications'), limit(100))),
        getDocs(query(collection(db, 'examinationQuestions'), limit(150))),
        getDoc(doc(db, 'examSettings', 'config')),
      ]);

      const resList = resSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<ExaminationResult, 'id'>) }))
        .sort((a, b) => (b.examDateIso || '').localeCompare(a.examDateIso || ''));
      const attList = attSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<ExaminationAttempt, 'id'>) }))
        .sort((a, b) => (b.startedAtIso || '').localeCompare(a.startedAtIso || ''));
      const notifList = notifSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<AdminExamNotification, 'id'>) }))
        .sort((a, b) => (b.examDateIso || '').localeCompare(a.examDateIso || ''));
      const bankList = bankSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ExamBankQuestion, 'id'>),
      }));

      setResults(resList);
      setAttempts(attList);
      setNotifications(notifList);
      setBankQuestions(bankList);
      if (cfgSnap.exists()) {
        setSettings({ ...DEFAULT_EXAM_SETTINGS, ...(cfgSnap.data() as Partial<ExamSettings>) });
      }
      onUnreadCountChange?.(notifList.filter((n) => !n.read).length);
    } catch (err) {
      console.error('Admin exam dashboard load error:', err);
      setError('Could not load examination records. Verify administrator permissions.');
    } finally {
      setLoading(false);
    }
  }, [onUnreadCountChange]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // KPI metrics
  const metrics = useMemo(() => {
    const totalApplicants = new Set([
      ...attempts.map((a) => a.tutorId),
      ...results.map((r) => r.tutorId),
    ]).size;
    const completed = results.length;
    const pending = attempts.filter((a) => a.status === 'in_progress').length;
    const qualified = results.filter(
      (r) =>
        r.classification === 'Excellent' ||
        r.classification === 'Very Good' ||
        r.classification === 'Qualified'
    ).length;
    const needsReview = results.filter(
      (r) =>
        r.classification === 'Manual Review' ||
        r.aiEvaluationStatus === 'pending_review' ||
        r.listeningStatus === 'pending_review' ||
        r.approvalStatus === 'pending_review'
    ).length;
    const scores = results.map((r) => r.totalScore);
    const avg = scores.length
      ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10
      : 0;
    const highest = scores.length ? Math.max(...scores) : 0;
    const lowest = scores.length ? Math.min(...scores) : 0;

    const distribution = {
      Excellent: results.filter((r) => r.classification === 'Excellent').length,
      'Very Good': results.filter((r) => r.classification === 'Very Good').length,
      Qualified: results.filter((r) => r.classification === 'Qualified').length,
      'Manual Review': results.filter((r) => r.classification === 'Manual Review').length,
      'Not Qualified': results.filter((r) => r.classification === 'Not Qualified').length,
    };

    const sectionAvgs = {
      A: completed ? Math.round((results.reduce((s, r) => s + r.selfIntroScore, 0) / completed) * 10) / 10 : 0,
      B: completed ? Math.round((results.reduce((s, r) => s + r.grammarScore, 0) / completed) * 10) / 10 : 0,
      C: completed ? Math.round((results.reduce((s, r) => s + r.readingScore, 0) / completed) * 10) / 10 : 0,
      D: completed ? Math.round((results.reduce((s, r) => s + r.writingScore, 0) / completed) * 10) / 10 : 0,
      E: completed ? Math.round((results.reduce((s, r) => s + r.listeningScore, 0) / completed) * 10) / 10 : 0,
    };

    return {
      totalApplicants,
      completed,
      pending,
      qualified,
      needsReview,
      avg,
      highest,
      lowest,
      distribution,
      sectionAvgs,
    };
  }, [attempts, results]);

  const uniqueSubjects = useMemo(() => {
    const s = new Set<string>();
    results.forEach((r) => {
      if (r.subject) s.add(r.subject);
    });
    return Array.from(s).sort();
  }, [results]);

  const uniqueLocations = useMemo(() => {
    const s = new Set<string>();
    results.forEach((r) => {
      if (r.location) s.add(r.location);
    });
    return Array.from(s).sort();
  }, [results]);

  const filteredResults = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return results
      .filter((r) => {
        if (
          q &&
          !r.teacherName.toLowerCase().includes(q) &&
          !r.tutorId.toLowerCase().includes(q)
        ) {
          return false;
        }
        if (subjectFilter !== 'all' && r.subject !== subjectFilter) return false;
        if (locationFilter !== 'all' && r.location !== locationFilter) return false;
        if (classFilter === 'pending') {
          if (r.approvalStatus !== 'pending_review') return false;
        } else if (classFilter !== 'all' && r.classification !== classFilter) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'highest') return b.totalScore - a.totalScore;
        if (sortBy === 'lowest') return a.totalScore - b.totalScore;
        return (b.examDateIso || '').localeCompare(a.examDateIso || '');
      });
  }, [results, searchText, subjectFilter, locationFilter, classFilter, sortBy]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  // Open full review drawer
  const openReviewDrawer = async (res: ExaminationResult) => {
    setSelectedResult(res);
    setRevealedVault(null);
    setAdjustDelta('0');
    setAdjustReason(res.manualAdjustmentReason || '');
    setDrawerLoading(true);
    try {
      const [examSnap, ansSnap, evalSnap] = await Promise.all([
        getDoc(doc(db, 'examinations', res.attemptId)),
        getDoc(doc(db, 'teacherAnswers', res.attemptId)),
        getDoc(doc(db, 'aiEvaluations', res.attemptId)),
      ]);
      if (examSnap.exists()) {
        const rec = { id: examSnap.id, ...(examSnap.data() as Omit<ExaminationRecord, 'id'>) };
        setDrawerExam(rec);
        setDrawerPublic(parsePublicExam(rec.publicExamJson));
      } else {
        setDrawerExam(null);
        setDrawerPublic(null);
      }
      setDrawerAnswers(
        ansSnap.exists()
          ? { id: ansSnap.id, ...(ansSnap.data() as Omit<TeacherAnswersDoc, 'id'>) }
          : null
      );
      setDrawerEval(
        evalSnap.exists()
          ? { id: evalSnap.id, ...(evalSnap.data() as Omit<AiEvaluationRecord, 'id'>) }
          : null
      );
    } catch (err) {
      console.error('Failed loading review drawer:', err);
    } finally {
      setDrawerLoading(false);
    }
  };

  const handleRevealAdminVault = async () => {
    if (!drawerExam) return;
    setRevealing(true);
    setError(null);
    try {
      const revealed = await adminRevealExamVaultApi(user, drawerExam.sealedVault);
      setRevealedVault({
        answerKey: revealed.answerKey,
        listeningTranscript: revealed.listeningTranscript,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reveal answer key.');
    } finally {
      setRevealing(false);
    }
  };

  const writeAuditLog = async (action: string, targetId: string, detail: string) => {
    try {
      const logId = `exam_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await setDoc(doc(db, 'auditLogs', logId), {
        actorUid: user.uid,
        actorEmail: user.email || '',
        actorRole: isSuperAdmin ? 'super_admin' : 'admin',
        action,
        targetType: 'examinationResult',
        targetId,
        summary: detail.slice(0, 400),
        createdAt: serverTimestamp(),
      });
    } catch {
      // Non-blocking audit log fallback
    }
  };

  const handleAdjustMarks = async () => {
    if (!selectedResult) return;
    const delta = Number(adjustDelta);
    if (!Number.isFinite(delta) || delta === 0) {
      setError('Enter a non-zero mark adjustment (e.g. +5 or -2).');
      return;
    }
    if (adjustReason.trim().length < 5) {
      setError('Please enter a clear reason (at least 5 characters) for manual mark adjustment.');
      return;
    }
    setActionBusy(true);
    setError(null);
    try {
      const newTotal = Math.max(0, Math.min(100, Math.round((selectedResult.autoTotalScore + delta) * 10) / 10));
      const newClass = classifyExamScore(newTotal, settings);
      const nowIso = new Date().toISOString();
      await updateDoc(doc(db, 'examinationResults', selectedResult.id), {
        totalScore: newTotal,
        manualAdjustmentDelta: delta,
        manualAdjustmentReason: adjustReason.trim().slice(0, 600),
        classification: newClass,
        reviewedByUid: user.uid,
        reviewedByEmail: user.email || '',
        reviewedAtIso: nowIso,
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog(
        'exam_mark_adjusted',
        selectedResult.id,
        `Adjusted ${selectedResult.teacherName} (${selectedResult.tutorId}) by ${delta > 0 ? '+' : ''}${delta} to ${newTotal}/100. Reason: ${adjustReason.trim()}`
      );
      setBanner(`Updated score to ${newTotal}/100 (${newClass}) with recorded reason.`);
      setSelectedResult((prev) =>
        prev
          ? {
              ...prev,
              totalScore: newTotal,
              manualAdjustmentDelta: delta,
              manualAdjustmentReason: adjustReason.trim(),
              classification: newClass,
            }
          : null
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to adjust marks.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleDecision = async (decision: 'approved' | 'rejected' | 'retake_authorized') => {
    if (!selectedResult) return;
    setActionBusy(true);
    setError(null);
    try {
      const nowIso = new Date().toISOString();
      await updateDoc(doc(db, 'examinationResults', selectedResult.id), {
        approvalStatus: decision,
        retakeAuthorized: decision === 'retake_authorized',
        reviewedByUid: user.uid,
        reviewedByEmail: user.email || '',
        reviewedAtIso: nowIso,
        updatedAt: serverTimestamp(),
      });
      if (decision === 'retake_authorized') {
        await updateDoc(doc(db, 'examinationAttempts', selectedResult.attemptId), {
          retakeAuthorized: true,
          retakeAuthorizedByEmail: user.email || '',
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
      if (decision === 'approved' || decision === 'rejected') {
        await updateDoc(doc(db, 'tutors', selectedResult.tutorId), {
          status: decision,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
        onTeacherStatusChanged?.();
      }
      await writeAuditLog(
        `exam_${decision}`,
        selectedResult.id,
        `Marked ${selectedResult.teacherName} (${selectedResult.tutorId}) exam as ${decision}.`
      );
      setBanner(
        decision === 'retake_authorized'
          ? `Retake authorized for ${selectedResult.teacherName}.`
          : `Teacher ${selectedResult.teacherName} marked as ${decision}.`
      );
      setSelectedResult((prev) =>
        prev
          ? {
              ...prev,
              approvalStatus: decision,
              retakeAuthorized: decision === 'retake_authorized',
            }
          : null
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update decision.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleMarkNotificationRead = async (notifId: string) => {
    try {
      await updateDoc(doc(db, 'adminNotifications', notifId), { read: true });
      const next = notifications.map((n) => (n.id === notifId ? { ...n, read: true } : n));
      setNotifications(next);
      onUnreadCountChange?.(next.filter((n) => !n.read).length);
    } catch {
      // Non-blocking
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Full Name',
      'Teacher ID',
      'Subject',
      'Location',
      'Exam Date',
      'Self-Intro (/10)',
      'Grammar (/30)',
      'Reading (/20)',
      'Writing (/10)',
      'Listening (/30)',
      'Total (/100)',
      'Classification',
      'AI Evaluation Status',
      'Approval Status',
      'Manual Adjustment',
      'Adjustment Reason',
    ];
    const rows = filteredResults.map((r) => [
      r.teacherName,
      r.tutorId,
      r.subject,
      r.location,
      r.examDateIso ? r.examDateIso.slice(0, 10) : '',
      r.selfIntroScore,
      r.grammarScore,
      r.readingScore,
      r.writingScore,
      r.listeningScore,
      r.totalScore,
      r.classification,
      r.aiEvaluationStatus,
      r.approvalStatus,
      r.manualAdjustmentDelta,
      r.manualAdjustmentReason,
    ]);
    downloadCsv('birhan-tutors-entrance-exam-results.csv', headers, rows);
  };

  const handleAddBankQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newQPrompt.trim().length < 5) {
      setError('Question prompt must be at least 5 characters.');
      return;
    }
    if (newQOptions.some((o) => !o.trim())) {
      setError('Please fill in all 4 options (A, B, C, D).');
      return;
    }
    setSavingQuestion(true);
    setError(null);
    try {
      const qId = `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      await setDoc(doc(db, 'examinationQuestions', qId), {
        ownerId: user.uid,
        section: newQSection,
        skillTag: newQSkill.trim() || 'General',
        topic: newQTopic.trim() || 'English Proficiency',
        prompt: newQPrompt.trim().slice(0, 800),
        passage: newQPassage.trim().slice(0, 4000),
        options: newQOptions.map((o) => o.trim()),
        correctIndex: newQCorrect,
        marks: newQMarks,
        approved: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNewQPrompt('');
      setNewQPassage('');
      setNewQOptions(['', '', '', '']);
      setBanner('Added question to admin-only Question Bank.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save question.');
    } finally {
      setSavingQuestion(false);
    }
  };

  const handleDeleteBankQuestion = async (qId: string) => {
    try {
      await deleteDoc(doc(db, 'examinationQuestions', qId));
      setBankQuestions((prev) => prev.filter((q) => q.id !== qId));
    } catch {
      setError('Could not delete bank question.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setError(null);
    try {
      await setDoc(doc(db, 'examSettings', 'config'), {
        durationMinutes: Math.max(15, Math.min(180, Math.round(settings.durationMinutes))),
        passingScore: Math.max(0, Math.min(100, Math.round(settings.passingScore))),
        excellentMin: Math.max(0, Math.min(100, Math.round(settings.excellentMin))),
        veryGoodMin: Math.max(0, Math.min(100, Math.round(settings.veryGoodMin))),
        qualifiedMin: Math.max(0, Math.min(100, Math.round(settings.qualifiedMin))),
        manualReviewMin: Math.max(0, Math.min(100, Math.round(settings.manualReviewMin))),
        maxAudioPlays: Math.max(1, Math.min(5, Math.round(settings.maxAudioPlays))),
        requireExamForTeachers: Boolean(settings.requireExamForTeachers),
        useQuestionBankFirst: Boolean(settings.useQuestionBankFirst),
        updatedByUid: user.uid,
        updatedByEmail: user.email || '',
        updatedAt: serverTimestamp(),
      });
      setBanner('Entrance examination settings saved successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save examination settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Award className="h-5 w-5 text-blue-600" /> English Entrance Examination
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            AI-powered 30-question teacher proficiency grading, manual review, question bank, and thresholds.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadAll()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
          >
            <Download className="h-3.5 w-3.5" /> Export Excel (CSV)
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
          >
            <Printer className="h-3.5 w-3.5" /> Print / PDF
          </button>
        </div>
      </div>

      {banner && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
          <span>{banner}</span>
          <button type="button" onClick={() => setBanner(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      {error && (
        <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-700">
        {[
          { id: 'results' as const, label: 'Results & Reviews', icon: Award },
          { id: 'notifications' as const, label: `Notifications (${unreadCount})`, icon: Bell },
          { id: 'bank' as const, label: `Question Bank (${bankQuestions.length})`, icon: Database },
          { id: 'settings' as const, label: 'Exam Settings', icon: Settings },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center dark:border-slate-700 dark:bg-slate-900">
          <Loader2 className="mx-auto h-7 w-7 animate-spin text-blue-600" />
          <p className="mt-2 text-xs text-slate-500">Loading examination data…</p>
        </div>
      ) : (
        <>
          {/* ===== SUB-TAB: RESULTS & ANALYTICS ===== */}
          {subTab === 'results' && (
            <div className="space-y-6">
              {/* 8 KPI Metrics */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
                {[
                  { label: 'Applicants', value: metrics.totalApplicants, tone: 'text-slate-900 dark:text-white' },
                  { label: 'Completed', value: metrics.completed, tone: 'text-blue-600 dark:text-blue-400' },
                  { label: 'Pending', value: metrics.pending, tone: 'text-amber-600 dark:text-amber-400' },
                  { label: 'Qualified', value: metrics.qualified, tone: 'text-emerald-600 dark:text-emerald-400' },
                  { label: 'Need Review', value: metrics.needsReview, tone: 'text-orange-600 dark:text-orange-400' },
                  { label: 'Average', value: `${metrics.avg}`, tone: 'text-indigo-600 dark:text-indigo-400' },
                  { label: 'Highest', value: `${metrics.highest}`, tone: 'text-emerald-700 dark:text-emerald-300' },
                  { label: 'Lowest', value: `${metrics.lowest}`, tone: 'text-red-600 dark:text-red-400' },
                ].map((k) => (
                  <div
                    key={k.label}
                    className="rounded-xl border border-slate-200 bg-white p-3 text-center dark:border-slate-700 dark:bg-slate-900"
                  >
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {k.label}
                    </div>
                    <div className={`mt-1 text-xl font-extrabold font-mono-nums ${k.tone}`}>
                      {k.value}
                    </div>
                  </div>
                ))}
              </div>

              {/* Visual Score Distribution & Section Averages Chart */}
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Performance Distribution
                  </h3>
                  <div className="mt-3 space-y-2.5">
                    {(
                      [
                        ['Excellent', 'bg-emerald-500'],
                        ['Very Good', 'bg-blue-500'],
                        ['Qualified', 'bg-teal-500'],
                        ['Manual Review', 'bg-amber-500'],
                        ['Not Qualified', 'bg-red-500'],
                      ] as const
                    ).map(([label, color]) => {
                      const count = metrics.distribution[label];
                      const pct = metrics.completed ? Math.round((count / metrics.completed) * 100) : 0;
                      return (
                        <div key={label} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="font-medium text-slate-700 dark:text-slate-300">{label}</span>
                            <span className="font-mono font-semibold text-slate-900 dark:text-white">
                              {count} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                            <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Average Section Scores
                  </h3>
                  <div className="mt-3 space-y-2.5">
                    {[
                      { label: 'A: Self-Introduction', avg: metrics.sectionAvgs.A, max: 10 },
                      { label: 'B: Grammar', avg: metrics.sectionAvgs.B, max: 30 },
                      { label: 'C: Reading', avg: metrics.sectionAvgs.C, max: 20 },
                      { label: 'D: Writing', avg: metrics.sectionAvgs.D, max: 10 },
                      { label: 'E: Listening', avg: metrics.sectionAvgs.E, max: 30 },
                    ].map((row) => {
                      const pct = Math.min(100, Math.round((row.avg / row.max) * 100));
                      return (
                        <div key={row.label} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="font-medium text-slate-700 dark:text-slate-300">{row.label}</span>
                            <span className="font-mono font-semibold text-slate-900 dark:text-white">
                              {row.avg} / {row.max} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                            <div className="h-full rounded-full bg-blue-600" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Search, Filter & Sort Toolbar */}
              <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    placeholder="Search teacher name or ID…"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <select
                  value={subjectFilter}
                  onChange={(e) => setSubjectFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <option value="all">All Subjects</option>
                  {uniqueSubjects.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <select
                  value={locationFilter}
                  onChange={(e) => setLocationFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <option value="all">All Locations</option>
                  {uniqueLocations.map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
                <select
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value as typeof classFilter)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <option value="all">All Bands</option>
                  <option value="pending">Pending Decision</option>
                  <option value="Excellent">Excellent</option>
                  <option value="Very Good">Very Good</option>
                  <option value="Qualified">Qualified</option>
                  <option value="Manual Review">Manual Review</option>
                  <option value="Not Qualified">Not Qualified</option>
                </select>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <option value="highest">Highest Score First</option>
                  <option value="lowest">Lowest Score First</option>
                  <option value="newest">Most Recent First</option>
                </select>
              </div>

              {/* Results Table */}
              <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
                <table className="w-full min-w-[980px] text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    <tr>
                      <th className="px-4 py-3">Teacher / ID</th>
                      <th className="px-3 py-3">Subject & Location</th>
                      <th className="px-3 py-3">Date</th>
                      <th className="px-2 py-3 text-center">Intro</th>
                      <th className="px-2 py-3 text-center">Gram</th>
                      <th className="px-2 py-3 text-center">Read</th>
                      <th className="px-2 py-3 text-center">Write</th>
                      <th className="px-2 py-3 text-center">Listen</th>
                      <th className="px-3 py-3 text-center">Total</th>
                      <th className="px-3 py-3">Performance</th>
                      <th className="px-3 py-3">Approval</th>
                      <th className="px-3 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredResults.length === 0 ? (
                      <tr>
                        <td colSpan={12} className="px-4 py-10 text-center text-slate-500">
                          No examination results match your filters yet.
                        </td>
                      </tr>
                    ) : (
                      filteredResults.map((r) => (
                        <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          <td className="px-4 py-3">
                            <div className="font-bold text-slate-900 dark:text-white">{r.teacherName}</div>
                            <div className="font-mono text-[10px] text-slate-500">{r.tutorId}</div>
                          </td>
                          <td className="px-3 py-3">
                            <div className="max-w-[170px] truncate text-slate-700 dark:text-slate-200">{r.subject}</div>
                            <div className="text-[11px] text-slate-500">{r.location}</div>
                          </td>
                          <td className="px-3 py-3 text-slate-600 dark:text-slate-300">
                            {r.examDateIso ? r.examDateIso.slice(0, 10) : '-'}
                          </td>
                          <td className="px-2 py-3 text-center font-mono">{r.selfIntroScore}/10</td>
                          <td className="px-2 py-3 text-center font-mono">{r.grammarScore}/30</td>
                          <td className="px-2 py-3 text-center font-mono">{r.readingScore}/20</td>
                          <td className="px-2 py-3 text-center font-mono">{r.writingScore}/10</td>
                          <td className="px-2 py-3 text-center font-mono">
                            {r.listeningStatus === 'pending_review' ? 'Rev' : `${r.listeningScore}/30`}
                          </td>
                          <td className="px-3 py-3 text-center">
                            <span className="font-mono text-sm font-extrabold text-blue-700 dark:text-blue-400">
                              {r.totalScore}
                            </span>
                            {r.manualAdjustmentDelta !== 0 && (
                              <span className="ml-1 text-[10px] text-amber-600">
                                ({r.manualAdjustmentDelta > 0 ? '+' : ''}{r.manualAdjustmentDelta})
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3">
                            <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${getClassificationBadgeClass(r.classification)}`}>
                              {r.classification}
                            </span>
                          </td>
                          <td className="px-3 py-3 capitalize text-slate-700 dark:text-slate-300">
                            {r.approvalStatus.replace(/_/g, ' ')}
                          </td>
                          <td className="px-3 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => void openReviewDrawer(r)}
                              className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-[11px] font-bold text-blue-700 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300"
                            >
                              <Eye className="h-3.5 w-3.5" /> Review
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ===== SUB-TAB: NOTIFICATIONS ===== */}
          {subTab === 'notifications' && (
            <div className="space-y-3">
              {notifications.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900">
                  No examination notifications yet.
                </div>
              ) : (
                notifications.map((n) => {
                  const linkedResult = results.find((r) => r.attemptId === n.attemptId);
                  return (
                    <div
                      key={n.id}
                      className={`rounded-2xl border p-4 shadow-sm transition ${
                        n.read
                          ? 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900'
                          : 'border-blue-300 bg-blue-50/40 dark:border-blue-800 dark:bg-blue-950/30'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1 text-xs">
                          <div className="text-sm font-bold text-slate-900 dark:text-white">
                            Birhan Tutors – New Examination Result
                          </div>
                          <div className="grid gap-x-6 gap-y-0.5 text-slate-700 sm:grid-cols-2 dark:text-slate-300">
                            <span><strong>Teacher name:</strong> {n.teacherName}</span>
                            <span><strong>Teacher ID:</strong> <span className="font-mono">{n.tutorId}</span></span>
                            <span><strong>Subject:</strong> {n.subject}</span>
                            <span><strong>Location:</strong> {n.location}</span>
                            <span><strong>Examination date:</strong> {n.examDateIso.slice(0, 16).replace('T', ' ')} UTC</span>
                            <span><strong>Grammar score:</strong> {n.grammarScore}/30</span>
                            <span><strong>Reading score:</strong> {n.readingScore}/20</span>
                            <span><strong>Writing score:</strong> {n.writingScore}/10</span>
                            <span><strong>Listening score:</strong> {n.listeningScore}/30</span>
                            <span><strong>Self-introduction score:</strong> {n.selfIntroScore}/10</span>
                            <span><strong>Total score:</strong> <strong>{n.totalScore}/100</strong></span>
                            <span><strong>Performance:</strong> {n.classification}</span>
                          </div>
                          <p className="pt-1 text-slate-600 dark:text-slate-300">
                            <strong>AI recommendation:</strong> {n.aiRecommendation}
                          </p>
                        </div>
                        <div className="flex flex-col gap-2 shrink-0">
                          {linkedResult && (
                            <button
                              type="button"
                              onClick={() => {
                                void handleMarkNotificationRead(n.id);
                                void openReviewDrawer(linkedResult);
                              }}
                              className="rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-700"
                            >
                              View Complete Result
                            </button>
                          )}
                          {!n.read && (
                            <button
                              type="button"
                              onClick={() => void handleMarkNotificationRead(n.id)}
                              className="rounded-xl border border-slate-300 px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200"
                            >
                              Mark as Read
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* ===== SUB-TAB: QUESTION BANK ===== */}
          {subTab === 'bank' && (
            <div className="space-y-6">
              <form
                onSubmit={(e) => void handleAddBankQuestion(e)}
                className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900"
              >
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <Plus className="h-4 w-4 text-blue-600" /> Add Admin-Approved Question (Private Bank)
                </h3>
                <div className="grid gap-3 sm:grid-cols-4">
                  <select
                    value={newQSection}
                    onChange={(e) => setNewQSection(e.target.value as 'B' | 'C' | 'D' | 'E')}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="B">Section B (Grammar)</option>
                    <option value="C">Section C (Reading)</option>
                    <option value="D">Section D (Writing)</option>
                    <option value="E">Section E (Listening)</option>
                  </select>
                  <input
                    type="text"
                    value={newQSkill}
                    onChange={(e) => setNewQSkill(e.target.value)}
                    placeholder="Skill tag (e.g. English Tenses)"
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                  <input
                    type="text"
                    value={newQTopic}
                    onChange={(e) => setNewQTopic(e.target.value)}
                    placeholder="Topic"
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={newQMarks}
                    onChange={(e) => setNewQMarks(Number(e.target.value))}
                    placeholder="Marks"
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <textarea
                  value={newQPrompt}
                  onChange={(e) => setNewQPrompt(e.target.value)}
                  rows={2}
                  placeholder="Question prompt…"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
                {(newQSection === 'C' || newQSection === 'E') && (
                  <textarea
                    value={newQPassage}
                    onChange={(e) => setNewQPassage(e.target.value)}
                    rows={3}
                    placeholder="Optional passage or audio transcript…"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                )}
                <div className="grid gap-2 sm:grid-cols-2">
                  {(['A', 'B', 'C', 'D'] as const).map((letter, idx) => (
                    <div key={letter} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="correctOpt"
                        checked={newQCorrect === idx}
                        onChange={() => setNewQCorrect(idx)}
                      />
                      <input
                        type="text"
                        value={newQOptions[idx]}
                        onChange={(e) => {
                          const next = [...newQOptions] as [string, string, string, string];
                          next[idx] = e.target.value;
                          setNewQOptions(next);
                        }}
                        placeholder={`Option ${letter}`}
                        className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                      />
                    </div>
                  ))}
                </div>
                <button
                  type="submit"
                  disabled={savingQuestion}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" /> {savingQuestion ? 'Saving…' : 'Save to Question Bank'}
                </button>
              </form>

              <div className="space-y-2">
                {bankQuestions.map((q) => (
                  <div
                    key={q.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    <div>
                      <span className="rounded bg-blue-50 px-1.5 py-0.5 font-bold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                        Section {q.section}
                      </span>{' '}
                      <span className="font-semibold text-slate-500">{q.skillTag}</span> · {q.marks} pts
                      <p className="mt-1 font-medium text-slate-900 dark:text-white">{q.prompt}</p>
                      <p className="mt-0.5 text-[11px] text-emerald-700 dark:text-emerald-400">
                        Correct: {['A', 'B', 'C', 'D'][q.correctIndex]} — {q.options[q.correctIndex]}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteBankQuestion(q.id)}
                      className="rounded-lg p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ===== SUB-TAB: SETTINGS ===== */}
          {subTab === 'settings' && (
            <form
              onSubmit={(e) => void handleSaveSettings(e)}
              className="max-w-2xl space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900"
            >
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Examination Duration, Audio Limit & Classification Thresholds
              </h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Duration (minutes)</span>
                  <input
                    type="number"
                    min={15}
                    max={180}
                    value={settings.durationMinutes}
                    onChange={(e) => setSettings((s) => ({ ...s, durationMinutes: Number(e.target.value) }))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-800"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Passing Score (/100)</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={settings.passingScore}
                    onChange={(e) => setSettings((s) => ({ ...s, passingScore: Number(e.target.value) }))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-800"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Excellent Min</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={settings.excellentMin}
                    onChange={(e) => setSettings((s) => ({ ...s, excellentMin: Number(e.target.value) }))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-800"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Very Good Min</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={settings.veryGoodMin}
                    onChange={(e) => setSettings((s) => ({ ...s, veryGoodMin: Number(e.target.value) }))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-800"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Qualified Min</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={settings.qualifiedMin}
                    onChange={(e) => setSettings((s) => ({ ...s, qualifiedMin: Number(e.target.value) }))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-800"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Manual Review Min</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={settings.manualReviewMin}
                    onChange={(e) => setSettings((s) => ({ ...s, manualReviewMin: Number(e.target.value) }))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-800"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Max Listening Audio Plays</span>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={settings.maxAudioPlays}
                    onChange={(e) => setSettings((s) => ({ ...s, maxAudioPlays: Number(e.target.value) }))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-800"
                  />
                </label>
              </div>
              <div className="space-y-2 pt-1 text-xs">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={settings.requireExamForTeachers}
                    onChange={(e) => setSettings((s) => ({ ...s, requireExamForTeachers: e.target.checked }))}
                  />
                  <span>Prompt all newly registering teachers to complete the English Entrance Exam</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={settings.useQuestionBankFirst}
                    onChange={(e) => setSettings((s) => ({ ...s, useQuestionBankFirst: e.target.checked }))}
                  />
                  <span>Prefer approved Question Bank items when assembling exams (lowers API cost)</span>
                </label>
              </div>
              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                <Save className="h-4 w-4" /> {savingSettings ? 'Saving…' : 'Save Settings'}
              </button>
            </form>
          )}
        </>
      )}

      {/* ===== REVIEW DRAWER MODAL ===== */}
      {selectedResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-sm sm:p-6">
          <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-700">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  {selectedResult.teacherName} — Entrance Exam Review
                </h3>
                <p className="text-xs text-slate-500">
                  ID: <span className="font-mono">{selectedResult.tutorId}</span> · {selectedResult.subject} · {selectedResult.location}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedResult(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {drawerLoading ? (
              <div className="py-12 text-center">
                <Loader2 className="mx-auto h-6 w-6 animate-spin text-blue-600" />
              </div>
            ) : (
              <div className="mt-4 space-y-5 text-xs">
                {/* Score Summary Strip */}
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                  <div className="rounded-xl bg-slate-50 p-2.5 text-center dark:bg-slate-800">
                    <div className="text-slate-500">Intro</div>
                    <div className="font-bold">{selectedResult.selfIntroScore}/10</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-2.5 text-center dark:bg-slate-800">
                    <div className="text-slate-500">Grammar</div>
                    <div className="font-bold">{selectedResult.grammarScore}/30</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-2.5 text-center dark:bg-slate-800">
                    <div className="text-slate-500">Reading</div>
                    <div className="font-bold">{selectedResult.readingScore}/20</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-2.5 text-center dark:bg-slate-800">
                    <div className="text-slate-500">Writing</div>
                    <div className="font-bold">{selectedResult.writingScore}/10</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-2.5 text-center dark:bg-slate-800">
                    <div className="text-slate-500">Listening</div>
                    <div className="font-bold">{selectedResult.listeningScore}/30</div>
                  </div>
                  <div className="rounded-xl bg-blue-50 p-2.5 text-center dark:bg-blue-950/60">
                    <div className="text-blue-600 dark:text-blue-300">Total</div>
                    <div className="text-base font-extrabold text-blue-700 dark:text-blue-200">
                      {selectedResult.totalScore}/100
                    </div>
                  </div>
                </div>

                {/* Admin-Only Reveal Listening Transcript & Answer Key */}
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 dark:border-indigo-900 dark:bg-indigo-950/20">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-bold text-indigo-900 dark:text-indigo-200">
                      <KeyRound className="h-4 w-4" /> Admin-Only Answer Key & Listening Transcript
                    </div>
                    {!revealedVault && isSuperAdmin && (
                      <button
                        type="button"
                        disabled={revealing}
                        onClick={() => void handleRevealAdminVault()}
                        className="rounded-lg bg-indigo-600 px-3 py-1.5 font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                      >
                        {revealing ? 'Decrypting…' : 'Reveal Transcript & Key'}
                      </button>
                    )}
                  </div>
                  {revealedVault && (
                    <div className="mt-3 space-y-2">
                      <div className="rounded-lg border border-indigo-200 bg-white p-3 dark:border-indigo-800 dark:bg-slate-900">
                        <div className="font-bold text-indigo-800 dark:text-indigo-300">
                          Listening Passage Transcript (Hidden from Teachers)
                        </div>
                        <p className="mt-1 whitespace-pre-line text-slate-700 dark:text-slate-200">
                          {revealedVault.listeningTranscript}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Written Answers + AI Evaluation */}
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                    <div className="font-bold text-slate-900 dark:text-white">Section A: Self-Introduction Answer</div>
                    <p className="mt-1 whitespace-pre-line text-slate-700 dark:text-slate-300">
                      {drawerAnswers?.selfIntro || '(No answer submitted)'}
                    </p>
                    {drawerEval && parseRubricScores(drawerEval.selfIntroRubricJson) && (
                      <p className="mt-2 border-t border-slate-100 pt-2 text-[11px] text-blue-700 dark:border-slate-800 dark:text-blue-300">
                        {parseRubricScores(drawerEval.selfIntroRubricJson)?.feedback}
                      </p>
                    )}
                  </div>
                  <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                    <div className="font-bold text-slate-900 dark:text-white">
                      Section D: Writing Answer {drawerPublic ? `(${drawerPublic.sectionD.topic})` : ''}
                    </div>
                    <p className="mt-1 whitespace-pre-line text-slate-700 dark:text-slate-300">
                      {drawerAnswers?.writing || '(No answer submitted)'}
                    </p>
                    {drawerEval && parseRubricScores(drawerEval.writingRubricJson) && (
                      <p className="mt-2 border-t border-slate-100 pt-2 text-[11px] text-blue-700 dark:border-slate-800 dark:text-blue-300">
                        {parseRubricScores(drawerEval.writingRubricJson)?.feedback}
                      </p>
                    )}
                  </div>
                </div>

                {/* MCQ Answer Comparison */}
                {drawerPublic && drawerAnswers && (
                  <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                    <div className="mb-2 flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                      <BookOpen className="h-4 w-4 text-blue-600" /> MCQ Answer Review
                    </div>
                    <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                      {(() => {
                        const ansMap = parseMcqMap(drawerAnswers.mcqAnswersJson || '{}');
                        const allMcqs = [
                          ...drawerPublic.sectionB,
                          ...drawerPublic.sectionC.questions,
                          ...drawerPublic.sectionE.questions,
                        ];
                        return allMcqs.map((q) => {
                          const picked = ansMap[String(q.questionNumber)];
                          const correctIdx = revealedVault?.answerKey?.[String(q.questionNumber)]?.correctIndex;
                          const isCorrect = typeof correctIdx === 'number' && picked === correctIdx;
                          return (
                            <div
                              key={q.questionNumber}
                              className="flex items-start justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 dark:bg-slate-800/60"
                            >
                              <div>
                                <span className="font-bold">Q{q.questionNumber} ({q.section}):</span> {q.prompt}
                                <div className="text-[11px] text-slate-500">
                                  Picked: {typeof picked === 'number' ? `${['A', 'B', 'C', 'D'][picked]} — ${q.options[picked]}` : 'Unanswered'}
                                  {typeof correctIdx === 'number' && (
                                    <span className={isCorrect ? ' ml-2 text-emerald-600 font-semibold' : ' ml-2 text-red-600 font-semibold'}>
                                      | Key: {['A', 'B', 'C', 'D'][correctIdx]}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        });
                      })()}
                    </div>
                  </div>
                )}

                {/* Manual Mark Adjustment */}
                <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 dark:border-amber-800 dark:bg-amber-950/20">
                  <div className="mb-2 flex items-center gap-1.5 font-bold text-amber-900 dark:text-amber-200">
                    <AlertTriangle className="h-4 w-4" /> Manual Mark Adjustment (Recorded in Audit Log)
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="number"
                      step="0.5"
                      value={adjustDelta}
                      onChange={(e) => setAdjustDelta(e.target.value)}
                      placeholder="Delta (e.g. +5 or -2)"
                      className="w-28 rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 dark:border-amber-700 dark:bg-slate-900"
                    />
                    <input
                      type="text"
                      value={adjustReason}
                      onChange={(e) => setAdjustReason(e.target.value)}
                      placeholder="Required reason for adjusting marks…"
                      className="flex-1 min-w-[200px] rounded-lg border border-amber-300 bg-white px-3 py-1.5 dark:border-amber-700 dark:bg-slate-900"
                    />
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void handleAdjustMarks()}
                      className="rounded-lg bg-amber-600 px-3.5 py-1.5 font-bold text-white hover:bg-amber-700 disabled:opacity-50"
                    >
                      Apply Adjustment
                    </button>
                  </div>
                </div>

                {/* Final Decision Buttons */}
                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700">
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => void handleDecision('retake_authorized')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-blue-300 bg-blue-50 px-4 py-2 font-bold text-blue-700 hover:bg-blue-100 disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Authorize Retake
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => void handleDecision('rejected')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 font-bold text-white hover:bg-red-700 disabled:opacity-50"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Reject Teacher
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => void handleDecision('approved')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve Teacher
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
