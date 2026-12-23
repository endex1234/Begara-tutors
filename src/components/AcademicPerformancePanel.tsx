import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  Download,
  Plus,
  Printer,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';
import type { AcademicRecord, AcademicSubjectScore, Language } from '../types';
import { computeAcademicSummary, getLetterGrade, NATIONWIDE_GRADES, NATIONWIDE_SUBJECTS } from '../utils/platformConfig';
import { generateSafeId } from '../utils/fileUpload';
import { downloadCsv } from '../utils/csvExport';

interface AcademicPerformancePanelProps {
  user: User;
  isAdmin: boolean;
  isTutor?: boolean;
  lang: Language;
  defaultTutorUid?: string;
}

export const AcademicPerformancePanel: React.FC<AcademicPerformancePanelProps> = ({
  user,
  isAdmin,
  isTutor = false,
  lang,
  defaultTutorUid = '',
}) => {
  const isAm = lang === 'am';
  const [records, setRecords] = useState<AcademicRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Create record form (admin / tutor)
  const [showNewForm, setShowNewForm] = useState(false);
  const [newStudentName, setNewStudentName] = useState('');
  const [newGrade, setNewGrade] = useState('Grade 9');
  const [newSchool, setNewSchool] = useState('');
  const [newTerm, setNewTerm] = useState('2026 Semester 1');
  const [newOwnerUid, setNewOwnerUid] = useState('');
  const [newParentUid, setNewParentUid] = useState('');
  const [newTutorUid, setNewTutorUid] = useState(defaultTutorUid || (isTutor ? user.uid : ''));

  // Add/update subject score form
  const [subjName, setSubjName] = useState('Mathematics');
  const [subjScore, setSubjScore] = useState('85');
  const [subjNote, setSubjNote] = useState('');
  const [saving, setSaving] = useState(false);

  const canCreateOrEdit = isAdmin || isTutor;

  const loadRecords = async () => {
    setLoading(true);
    setError('');
    try {
      const map = new Map<string, AcademicRecord>();
      if (isAdmin) {
        const snap = await getDocs(query(collection(db, 'academicRecords'), limit(100)));
        snap.docs.forEach((d) => map.set(d.id, { id: d.id, ...(d.data() as Omit<AcademicRecord, 'id'>) }));
      } else {
        const [byOwner, byParent, byTutor] = await Promise.allSettled([
          getDocs(query(collection(db, 'academicRecords'), where('ownerUid', '==', user.uid), limit(40))),
          getDocs(query(collection(db, 'academicRecords'), where('parentUid', '==', user.uid), limit(40))),
          getDocs(query(collection(db, 'academicRecords'), where('tutorUid', '==', user.uid), limit(40))),
        ]);
        [byOwner, byParent, byTutor].forEach((res) => {
          if (res.status === 'fulfilled') {
            res.value.docs.forEach((d) =>
              map.set(d.id, { id: d.id, ...(d.data() as Omit<AcademicRecord, 'id'>) })
            );
          }
        });
      }
      const list = Array.from(map.values()).sort((a, b) => (b.averageScore || 0) - (a.averageScore || 0));
      setRecords(list);
      setSelectedId((prev) => (prev && list.some((r) => r.id === prev) ? prev : list[0]?.id || ''));
    } catch {
      setError('Could not load academic records right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRecords();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.uid, isAdmin]);

  const activeRecord = useMemo(
    () => records.find((r) => r.id === selectedId) || null,
    [records, selectedId]
  );

  const summary = useMemo(
    () => computeAcademicSummary(activeRecord?.subjects || []),
    [activeRecord]
  );

  const canEditActive = useMemo(() => {
    if (!activeRecord) return false;
    return isAdmin || activeRecord.tutorUid === user.uid;
  }, [activeRecord, isAdmin, user.uid]);

  const rankedRecords = useMemo(
    () => [...records].sort((a, b) => (b.averageScore || 0) - (a.averageScore || 0)),
    [records]
  );

  const handleCreateRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!canCreateOrEdit) return;
    if (newStudentName.trim().length < 2) {
      setError('Please enter the learner full name.');
      return;
    }
    setSaving(true);
    try {
      const recId = generateSafeId('acad');
      const tutorUidFinal = isAdmin ? newTutorUid.trim() : user.uid;
      const docData = {
        studentName: newStudentName.trim().slice(0, 100),
        gradeLevel: newGrade,
        ownerUid: (newOwnerUid.trim() || newParentUid.trim() || (isAdmin ? user.uid : '')).slice(0, 128),
        parentUid: newParentUid.trim().slice(0, 128),
        tutorUid: tutorUidFinal.slice(0, 128),
        matchId: '',
        schoolName: newSchool.trim().slice(0, 120),
        term: (newTerm.trim() || '2026 Term 1').slice(0, 60),
        subjects: [] as AcademicSubjectScore[],
        history: [],
        totalScore: 0,
        averageScore: 0,
        updatedByUid: user.uid,
        updatedByEmail: (user.email || 'admin').slice(0, 120),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'academicRecords', recId), docData);
      setNotice(`Created academic record for ${docData.studentName}.`);
      setNewStudentName('');
      setNewSchool('');
      setNewOwnerUid('');
      setNewParentUid('');
      setShowNewForm(false);
      await loadRecords();
      setSelectedId(recId);
    } catch {
      setError('Could not create academic record. Verify permissions and fields.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSubjectScore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRecord || !canEditActive) return;
    setError('');
    setNotice('');
    const parsedScore = Math.min(100, Math.max(0, Number(subjScore)));
    if (!Number.isFinite(parsedScore)) {
      setError('Score must be a number between 0 and 100.');
      return;
    }
    const cleanSubj = subjName.trim();
    if (!cleanSubj) return;

    setSaving(true);
    try {
      const nowIso = new Date().toISOString();
      const updatedSubjects: AcademicSubjectScore[] = [...(activeRecord.subjects || [])];
      const idx = updatedSubjects.findIndex(
        (s) => s.subject.toLowerCase() === cleanSubj.toLowerCase()
      );
      const entry: AcademicSubjectScore = {
        subject: cleanSubj.slice(0, 60),
        score: Math.round(parsedScore * 10) / 10,
        term: activeRecord.term,
        note: subjNote.trim().slice(0, 200),
        updatedAtIso: nowIso,
      };
      if (idx >= 0) updatedSubjects[idx] = entry;
      else updatedSubjects.push(entry);

      const calc = computeAcademicSummary(updatedSubjects);
      const nextHistory = [
        ...(activeRecord.history || []),
        {
          dateIso: nowIso,
          label: `${cleanSubj.slice(0, 12)} (${nowIso.slice(5, 10)})`,
          averageScore: calc.averageScore,
          totalScore: calc.totalScore,
          subjectCount: updatedSubjects.length,
        },
      ].slice(-30);

      await updateDoc(doc(db, 'academicRecords', activeRecord.id), {
        subjects: updatedSubjects,
        history: nextHistory,
        totalScore: calc.totalScore,
        averageScore: calc.averageScore,
        updatedByUid: user.uid,
        updatedByEmail: (user.email || 'admin').slice(0, 120),
        updatedAt: serverTimestamp(),
      });
      setSubjNote('');
      setNotice(`Saved ${cleanSubj}: ${entry.score}/100 (avg ${calc.averageScore}%).`);
      await loadRecords();
    } catch {
      setError('Could not save score. Make sure you are authorized for this learner.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveSubject = async (subjectName: string) => {
    if (!activeRecord || !canEditActive) return;
    setSaving(true);
    try {
      const updatedSubjects = activeRecord.subjects.filter((s) => s.subject !== subjectName);
      const calc = computeAcademicSummary(updatedSubjects);
      await updateDoc(doc(db, 'academicRecords', activeRecord.id), {
        subjects: updatedSubjects,
        totalScore: calc.totalScore,
        averageScore: calc.averageScore,
        updatedByUid: user.uid,
        updatedByEmail: (user.email || 'admin').slice(0, 120),
        updatedAt: serverTimestamp(),
      });
      await loadRecords();
    } catch {
      setError('Could not remove subject.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportCsv = () => {
    if (!activeRecord) return;
    const rows = activeRecord.subjects.map((s) => [
      activeRecord.studentName,
      activeRecord.gradeLevel,
      activeRecord.term,
      s.subject,
      `${s.score}/100`,
      getLetterGrade(s.score),
      s.note || '',
    ]);
    downloadCsv(
      `birhan-academic-report-${activeRecord.studentName.replace(/\s+/g, '-').toLowerCase()}.csv`,
      ['Student', 'Grade', 'Term', 'Subject', 'Score', 'Letter Grade', 'Note'],
      rows
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
            {isAm ? 'የትምህርት አፈጻጸም እና ሪፖርቶች' : 'Academic Performance & Reports'}
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
            {isAdmin
              ? 'Manage all learner academic records, subject marks (/100), averages, rankings, and printable reports.'
              : 'Private academic progress view — you can only view records authorized for your account.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {activeRecord && (
            <>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Download className="w-3.5 h-3.5" />
                CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Printer className="w-3.5 h-3.5" />
                Print / PDF
              </button>
            </>
          )}
          {canCreateOrEdit && (
            <button
              type="button"
              onClick={() => setShowNewForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors"
            >
              <Plus className="w-4 h-4" />
              {showNewForm ? 'Cancel' : 'New Learner Record'}
            </button>
          )}
        </div>
      </div>

      {error && (
        <p className="rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-4 py-2.5 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}
      {notice && (
        <p className="rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-4 py-2.5 text-sm text-emerald-800 dark:text-emerald-300">
          {notice}
        </p>
      )}

      {showNewForm && canCreateOrEdit && (
        <form
          onSubmit={handleCreateRecord}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Student Full Name *</label>
            <input
              type="text"
              required
              value={newStudentName}
              onChange={(e) => setNewStudentName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Grade Level</label>
            <select
              value={newGrade}
              onChange={(e) => setNewGrade(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
            >
              {NATIONWIDE_GRADES.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Term / Semester</label>
            <input
              type="text"
              value={newTerm}
              onChange={(e) => setNewTerm(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">School Name</label>
            <input
              type="text"
              value={newSchool}
              onChange={(e) => setNewSchool(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Parent Account UID (optional)</label>
            <input
              type="text"
              value={newParentUid}
              onChange={(e) => setNewParentUid(e.target.value)}
              placeholder="Links record privately to parent"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Learner UID (optional)</label>
            <input
              type="text"
              value={newOwnerUid}
              onChange={(e) => setNewOwnerUid(e.target.value)}
              placeholder="Links record privately to learner"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
            />
          </div>
          {isAdmin && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Assigned Tutor UID (optional)</label>
              <input
                type="text"
                value={newTutorUid}
                onChange={(e) => setNewTutorUid(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
              />
            </div>
          )}
          <div className="sm:col-span-2 lg:col-span-3 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold disabled:opacity-60"
            >
              {saving ? 'Creating...' : 'Create Academic Record'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="h-44 rounded-xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
      ) : records.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-8 text-center">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            No academic records linked to this account yet.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {canCreateOrEdit
              ? 'Click "New Learner Record" above to record subjects and examination marks.'
              : 'Once your assigned tutor or admin adds examination marks, your full report card will appear here.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Sidebar ranking list */}
          <aside className="lg:col-span-4 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 px-1">
              {rankedRecords.length > 1 ? 'Learners Ranked by Average' : 'Academic Record'}
            </p>
            <div className="space-y-2">
              {rankedRecords.map((rec, idx) => (
                <button
                  key={rec.id}
                  type="button"
                  onClick={() => setSelectedId(rec.id)}
                  className={`w-full text-left rounded-xl border p-3.5 transition-colors ${
                    rec.id === selectedId
                      ? 'border-emerald-600 bg-emerald-50/60 dark:bg-emerald-950/30 dark:border-emerald-500'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                      #{idx + 1} · {rec.studentName}
                    </span>
                    <span className="text-sm font-bold text-emerald-700 dark:text-emerald-400 tabular-nums shrink-0">
                      {rec.averageScore}%
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                    {rec.gradeLevel} · {rec.term} · {rec.subjects?.length || 0} subjects
                  </p>
                </button>
              ))}
            </div>
          </aside>

          {/* Main detail report */}
          {activeRecord && (
            <section className="lg:col-span-8 space-y-5">
              {/* Summary KPIs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Total Score</p>
                  <p className="text-xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">
                    {summary.totalScore}/{activeRecord.subjects.length * 100}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Average</p>
                  <p className="text-xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums mt-1">
                    {summary.averageScore}%
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Overall Grade</p>
                  <p className="text-xl font-bold text-slate-900 dark:text-white mt-1">
                    {getLetterGrade(summary.averageScore)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Class Rank</p>
                  <p className="text-xl font-bold text-slate-900 dark:text-white tabular-nums mt-1 flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-amber-500" />
                    #{rankedRecords.findIndex((r) => r.id === activeRecord.id) + 1}/{rankedRecords.length}
                  </p>
                </div>
              </div>

              {/* Per-Subject Results Table */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                      {activeRecord.studentName} — {activeRecord.gradeLevel}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {activeRecord.term}{activeRecord.schoolName ? ` · ${activeRecord.schoolName}` : ''}
                    </p>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 dark:bg-slate-900/60 text-xs uppercase text-slate-500 dark:text-slate-400">
                      <tr>
                        <th className="text-left px-5 py-2.5 font-semibold">Subject</th>
                        <th className="text-right px-4 py-2.5 font-semibold">Score</th>
                        <th className="text-center px-4 py-2.5 font-semibold">Grade</th>
                        <th className="text-left px-4 py-2.5 font-semibold min-w-[140px]">Progress</th>
                        {canEditActive && <th className="text-right px-4 py-2.5 font-semibold">Action</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {activeRecord.subjects.length === 0 ? (
                        <tr>
                          <td colSpan={canEditActive ? 5 : 4} className="px-5 py-6 text-center text-slate-500 dark:text-slate-400 text-xs">
                            No subjects added yet.
                          </td>
                        </tr>
                      ) : (
                        activeRecord.subjects.map((s) => (
                          <tr key={s.subject} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                            <td className="px-5 py-3 font-medium text-slate-900 dark:text-white">
                              {s.subject}
                              {s.note && <p className="text-xs font-normal text-slate-500 dark:text-slate-400">{s.note}</p>}
                            </td>
                            <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900 dark:text-white">
                              {s.score}/100
                            </td>
                            <td className="px-4 py-3 text-center font-semibold text-slate-700 dark:text-slate-300">
                              {getLetterGrade(s.score)}
                            </td>
                            <td className="px-4 py-3">
                              <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    s.score >= 80
                                      ? 'bg-emerald-600'
                                      : s.score >= 70
                                      ? 'bg-sky-600'
                                      : 'bg-amber-500'
                                  }`}
                                  style={{ width: `${Math.min(100, Math.max(0, s.score))}%` }}
                                />
                              </div>
                            </td>
                            {canEditActive && (
                              <td className="px-4 py-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleRemoveSubject(s.subject)}
                                  aria-label={`Remove ${s.subject}`}
                                  className="p-1 text-slate-400 hover:text-rose-600 transition-colors"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </td>
                            )}
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Strengths & Improvement Areas */}
              {activeRecord.subjects.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-4">
                    <h5 className="text-xs font-semibold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
                      Academic Strengths (80+)
                    </h5>
                    <p className="text-sm text-slate-800 dark:text-slate-200 mt-1.5">
                      {summary.strengths.length > 0
                        ? summary.strengths.map((s) => `${s.subject} (${s.score})`).join(' · ')
                        : 'Keep building consistency across subjects.'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 p-4">
                    <h5 className="text-xs font-semibold uppercase tracking-wide text-amber-800 dark:text-amber-300">
                      Needs Improvement (&lt;70)
                    </h5>
                    <p className="text-sm text-slate-800 dark:text-slate-200 mt-1.5">
                      {summary.needsImprovement.length > 0
                        ? summary.needsImprovement.map((s) => `${s.subject} (${s.score})`).join(' · ')
                        : 'All recorded subjects are at or above 70/100.'}
                    </p>
                  </div>
                </div>
              )}

              {/* Progress Over Time Chart */}
              {activeRecord.history && activeRecord.history.length > 1 && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3">
                  <h5 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                    Average Score Progress Over Time
                  </h5>
                  <div className="h-32 flex items-end gap-2 pt-2">
                    {activeRecord.history.slice(-10).map((pt, idx) => (
                      <div key={`${pt.dateIso}-${idx}`} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                        <span className="text-[10px] font-semibold tabular-nums text-slate-600 dark:text-slate-300">
                          {pt.averageScore}
                        </span>
                        <div className="w-full max-w-[36px] bg-slate-100 dark:bg-slate-800 rounded-t-md h-20 flex items-end overflow-hidden">
                          <div
                            className="w-full bg-emerald-600 dark:bg-emerald-500 rounded-t-md"
                            style={{ height: `${Math.min(100, Math.max(4, pt.averageScore))}%` }}
                          />
                        </div>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate w-full text-center">
                          {pt.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Enter / Update Subject Score */}
              {canEditActive && (
                <form
                  onSubmit={handleSaveSubjectScore}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 space-y-3"
                >
                  <h5 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Add or Update Subject Mark (/100)
                  </h5>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <select
                      value={subjName}
                      onChange={(e) => setSubjName(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                    >
                      {NATIONWIDE_SUBJECTS.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={0.5}
                      value={subjScore}
                      onChange={(e) => setSubjScore(e.target.value)}
                      placeholder="Score (0–100)"
                      className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white tabular-nums"
                    />
                    <input
                      type="text"
                      value={subjNote}
                      onChange={(e) => setSubjNote(e.target.value)}
                      placeholder="Brief note (optional)"
                      className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold disabled:opacity-60"
                    >
                      {saving ? 'Saving...' : 'Save Subject Score'}
                    </button>
                  </div>
                </form>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
};
