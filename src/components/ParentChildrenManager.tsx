import React, { useCallback, useEffect, useState } from 'react';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  AlertCircle,
  Archive,
  Baby,
  CheckCircle2,
  GraduationCap,
  Pencil,
  Plus,
  Save,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { db } from '../firebase';
import {
  GRADE_LEVELS,
  SUBJECT_OPTIONS,
  type GradeLevel,
  type Language,
  type ParentChildProfile,
  type ParentHousehold,
  type ParentRequest,
} from '../types';
import { formatGradeLabel } from '../i18n/translations';
import { generateSafeId } from '../utils/fileUpload';

interface ParentChildrenManagerProps {
  user: User;
  lang: Language;
  existingRequests: ParentRequest[];
  onSelectChildForRequest?: (child: ParentChildProfile, defaults: { city: string; village: string }) => void;
}

const inputCls =
  'w-full px-3 py-2 text-xs bg-[#F7F9FC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#142C4F]/20 dark:focus:ring-[#F2B93B]/30';

export const ParentChildrenManager: React.FC<ParentChildrenManagerProps> = ({
  user,
  lang,
  existingRequests,
  onSelectChildForRequest,
}) => {
  const [children, setChildren] = useState<ParentChildProfile[]>([]);
  const [defaultCity, setDefaultCity] = useState('Addis Ababa');
  const [defaultVillage, setDefaultVillage] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nickname, setNickname] = useState('');
  const [gradeLevel, setGradeLevel] = useState<GradeLevel>('Grade 5');
  const [subjects, setSubjects] = useState<string[]>(['Mathematics', 'English']);
  const [schoolName, setSchoolName] = useState('');
  const [learningFocus, setLearningFocus] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState<Language>(lang);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  const loadHousehold = useCallback(async () => {
    setLoading(true);
    try {
      const snap = await getDoc(doc(db, 'parentHouseholds', user.uid));
      if (snap.exists()) {
        const data = snap.data() as ParentHousehold;
        setChildren(Array.isArray(data.children) ? data.children : []);
        if (data.defaultCity) setDefaultCity(data.defaultCity);
        if (data.defaultVillage) setDefaultVillage(data.defaultVillage);
      } else if (existingRequests.length > 0) {
        // Hydrate unique children from historical requests without mutating DB yet
        const seen = new Set<string>();
        const derived: ParentChildProfile[] = [];
        for (const req of existingRequests) {
          const key = `${req.studentName.trim().toLowerCase()}|${req.gradeLevel}`;
          if (seen.has(key) || derived.length >= 10) continue;
          seen.add(key);
          derived.push({
            id: req.childProfileId || generateSafeId('child'),
            nickname: req.studentName.trim().slice(0, 60),
            gradeLevel: req.gradeLevel,
            subjects: req.subjects.slice(0, 8),
            preferredLanguage: req.preferredLanguage || lang,
            learningFocus: req.notes ? req.notes.slice(0, 140) : '',
          });
        }
        setChildren(derived);
        setDefaultCity(existingRequests[0].city || 'Addis Ababa');
        setDefaultVillage(existingRequests[0].village || '');
      }
    } catch {
      setMsg({ kind: 'err', text: 'Could not load saved child profiles right now.' });
    } finally {
      setLoading(false);
    }
  }, [user.uid, existingRequests, lang]);

  useEffect(() => {
    loadHousehold();
  }, [loadHousehold]);

  const persistHousehold = async (nextChildren: ParentChildProfile[], city = defaultCity, village = defaultVillage) => {
    setSaving(true);
    setMsg(null);
    try {
      await setDoc(doc(db, 'parentHouseholds', user.uid), {
        parentUid: user.uid,
        children: nextChildren.slice(0, 10),
        defaultCity: city.trim().slice(0, 60),
        defaultVillage: village.trim().slice(0, 100),
        updatedAt: serverTimestamp(),
      });
      setChildren(nextChildren.slice(0, 10));
      return true;
    } catch (err) {
      setMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed to save child profile.',
      });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setNickname('');
    setGradeLevel('Grade 5');
    setSubjects(['Mathematics', 'English']);
    setSchoolName('');
    setLearningFocus('');
    setPreferredLanguage(lang);
    setShowForm(false);
  };

  const startEdit = (child: ParentChildProfile) => {
    setEditingId(child.id);
    setNickname(child.nickname);
    setGradeLevel(child.gradeLevel);
    setSubjects(child.subjects.length > 0 ? child.subjects : ['Mathematics']);
    setSchoolName(child.schoolName || '');
    setLearningFocus(child.learningFocus || '');
    setPreferredLanguage(child.preferredLanguage || lang);
    setShowForm(true);
    setConfirmRemoveId(null);
  };

  const toggleSubject = (sub: string) => {
    setSubjects((prev) => {
      if (prev.includes(sub)) return prev.filter((s) => s !== sub);
      if (prev.length >= 8) return prev;
      return [...prev, sub];
    });
  };

  const handleSaveChild = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nickname.trim().slice(0, 60);
    if (cleanName.length < 2) {
      setMsg({ kind: 'err', text: 'Please enter the child name or nickname (at least 2 characters).' });
      return;
    }
    if (subjects.length === 0) {
      setMsg({ kind: 'err', text: 'Select at least one subject needed.' });
      return;
    }
    if (!editingId && children.length >= 10) {
      setMsg({ kind: 'err', text: 'Maximum of 10 child profiles per parent account.' });
      return;
    }

    const entry: ParentChildProfile = {
      id: editingId || generateSafeId('child'),
      nickname: cleanName,
      gradeLevel,
      subjects: subjects.slice(0, 8),
      schoolName: schoolName.trim().slice(0, 80),
      learningFocus: learningFocus.trim().slice(0, 160),
      preferredLanguage,
      archived: false,
    };

    const next = editingId
      ? children.map((c) => (c.id === editingId ? entry : c))
      : [...children, entry];

    const ok = await persistHousehold(next);
    if (ok) {
      setMsg({ kind: 'ok', text: editingId ? `Updated ${cleanName}.` : `Added ${cleanName} to your account.` });
      resetForm();
    }
  };

  const handleToggleArchive = async (child: ParentChildProfile) => {
    const next = children.map((c) => (c.id === child.id ? { ...c, archived: !c.archived } : c));
    const ok = await persistHousehold(next);
    if (ok) {
      setMsg({
        kind: 'ok',
        text: `${child.nickname} ${child.archived ? 'restored' : 'archived'}.`,
      });
    }
  };

  const handleRemove = async (child: ParentChildProfile) => {
    const next = children.filter((c) => c.id !== child.id);
    const ok = await persistHousehold(next);
    if (ok) {
      setConfirmRemoveId(null);
      setMsg({ kind: 'ok', text: `Removed ${child.nickname}.` });
    }
  };

  const activeChildren = children.filter((c) => !c.archived);

  return (
    <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
            <Users className="w-4 h-4 text-[#142C4F] dark:text-[#F2B93B]" />
            <span>My Children ({activeChildren.length})</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Register and manage multiple children directly under your parent account—no separate student login required.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (showForm) resetForm();
            else setShowForm(true);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl bg-[#142C4F] hover:bg-[#0B1F3A] text-white transition-colors"
        >
          {showForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
          <span>{showForm ? 'Close Form' : 'Add Child'}</span>
        </button>
      </div>

      {msg && (
        <div
          className={`mx-5 mt-4 flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-xs ${
            msg.kind === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-800 dark:text-red-200'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {msg.kind === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            {msg.text}
          </span>
          <button type="button" onClick={() => setMsg(null)} aria-label="Dismiss">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSaveChild} className="p-5 border-b border-slate-200 dark:border-slate-800 bg-[#F7F9FC]/70 dark:bg-[#0B1120]/60 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Child Name / Nickname *</span>
              <input
                type="text"
                required
                maxLength={60}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="e.g. Liya"
                className={inputCls}
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Grade Level *</span>
              <select
                value={gradeLevel}
                onChange={(e) => setGradeLevel(e.target.value as GradeLevel)}
                className={inputCls}
              >
                {GRADE_LEVELS.map((g) => (
                  <option key={g} value={g}>
                    {formatGradeLabel(g, lang)}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">School (optional)</span>
              <input
                type="text"
                maxLength={80}
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                placeholder="School name"
                className={inputCls}
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Preferred Language</span>
              <select
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value as Language)}
                className={inputCls}
              >
                <option value="en">English</option>
                <option value="am">Amharic (አማርኛ)</option>
                <option value="om">Afaan Oromo</option>
                <option value="ti">Tigrinya (ትግርኛ)</option>
              </select>
            </label>
          </div>

          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
              Subjects Needed ({subjects.length}/8)
            </span>
            <div className="flex flex-wrap gap-1.5">
              {SUBJECT_OPTIONS.map((sub) => {
                const active = subjects.includes(sub);
                return (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => toggleSubject(sub)}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg border transition-colors ${
                      active
                        ? 'bg-[#142C4F] text-[#F2B93B] border-[#142C4F]'
                        : 'bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#142C4F]/40'
                    }`}
                  >
                    {sub}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Default City</span>
              <input
                type="text"
                maxLength={60}
                value={defaultCity}
                onChange={(e) => setDefaultCity(e.target.value)}
                placeholder="Addis Ababa"
                className={inputCls}
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Neighborhood / Village</span>
              <input
                type="text"
                maxLength={100}
                value={defaultVillage}
                onChange={(e) => setDefaultVillage(e.target.value)}
                placeholder="e.g. Jemo, Bole, Ayat"
                className={inputCls}
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Learning Goal / Focus</span>
              <input
                type="text"
                maxLength={160}
                value={learningFocus}
                onChange={(e) => setLearningFocus(e.target.value)}
                placeholder="e.g. Reading fluency, Grade 8 exam prep"
                className={inputCls}
              />
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={resetForm}
              className="px-3.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:underline"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-[#142C4F] hover:bg-[#0B1F3A] text-white disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving…' : editingId ? 'Update Child' : 'Save Child'}</span>
            </button>
          </div>
        </form>
      )}

      <div className="p-5">
        {loading ? (
          <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Loading saved children…
          </div>
        ) : children.length === 0 ? (
          <div className="py-8 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              No children registered yet
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Add each child once to track their home tutoring requests, schedules, attendance, and progress reports under one parent account.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {children.map((child) => {
              const linkedCount = existingRequests.filter(
                (r) =>
                  r.childProfileId === child.id ||
                  r.studentName.trim().toLowerCase() === child.nickname.trim().toLowerCase()
              ).length;
              const isBaby = child.gradeLevel.toLowerCase().includes('baby') || child.gradeLevel.toLowerCase().includes('toddler');
              return (
                <div
                  key={child.id}
                  className={`p-4 rounded-xl border space-y-3 transition-colors ${
                    child.archived
                      ? 'bg-slate-50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 opacity-75'
                      : 'bg-[#F7F9FC] dark:bg-[#0B1120] border-slate-200/90 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="p-2 rounded-lg bg-[#142C4F]/10 dark:bg-[#F2B93B]/15 text-[#142C4F] dark:text-[#F2B93B] shrink-0">
                        {isBaby ? <Baby className="w-4 h-4" /> : <GraduationCap className="w-4 h-4" />}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                            {child.nickname}
                          </span>
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200">
                            {formatGradeLabel(child.gradeLevel, lang)}
                          </span>
                          {child.archived && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                              Archived
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {linkedCount} linked tutoring {linkedCount === 1 ? 'request' : 'requests'}
                          {child.schoolName ? ` · ${child.schoolName}` : ''}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEdit(child)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-[#142C4F] hover:bg-white dark:hover:bg-slate-800"
                        aria-label={`Edit ${child.nickname}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleArchive(child)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-amber-700 hover:bg-white dark:hover:bg-slate-800"
                        aria-label={child.archived ? `Restore ${child.nickname}` : `Archive ${child.nickname}`}
                      >
                        <Archive className="w-3.5 h-3.5" />
                      </button>
                      {confirmRemoveId === child.id ? (
                        <button
                          type="button"
                          onClick={() => handleRemove(child)}
                          className="px-2 py-1 text-[10px] font-bold rounded-lg bg-red-600 text-white"
                        >
                          Confirm
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveId(child.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-white dark:hover:bg-slate-800"
                          aria-label={`Remove ${child.nickname}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {child.subjects.map((s) => (
                      <span
                        key={s}
                        className="text-[11px] font-medium px-2 py-0.5 rounded bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700"
                      >
                        {s}
                      </span>
                    ))}
                  </div>

                  {child.learningFocus && (
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      Goal: {child.learningFocus}
                    </p>
                  )}

                  {!child.archived && onSelectChildForRequest && (
                    <button
                      type="button"
                      onClick={() =>
                        onSelectChildForRequest(child, {
                          city: defaultCity || 'Addis Ababa',
                          village: defaultVillage || '',
                        })
                      }
                      className="w-full py-2 text-xs font-bold rounded-xl bg-[#F2B93B] hover:bg-[#e5aa2b] text-[#0B1F3A] transition-colors"
                    >
                      Request Home Tutor for {child.nickname}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
