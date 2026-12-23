import React, { useEffect, useRef, useState } from 'react';
import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { ArrowLeft, CheckCircle2, ChevronDown, Plus, Upload, AlertCircle, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { formatGradeLabel, type TranslationDict } from '../i18n/translations';
import {
  ETHIOPIAN_CITIES,
  GRADE_LEVELS,
  SUBJECT_OPTIONS,
  VILLAGE_SUGGESTIONS,
  WEEK_DAYS,
  type GradeLevel,
  type Language,
  type ParentChildProfile,
  type ParentHousehold,
  type TutorProfile,
} from '../types';
import {
  cleanupPrivateFileChunks,
  commitPrivateFileChunks,
  formatFileSize,
  generateSafeId,
  processDocumentUpload,
  type ProcessedUpload,
} from '../utils/fileUpload';
import { sendTelegramAlert } from '../utils/telegramAlert';
import { matchNewParentAgainstTutors } from '../utils/locationMatch';

interface ParentApplicationFormProps {
  t: TranslationDict;
  lang: Language;
  user: User | null;
  existingTutors?: TutorProfile[];
  onSignIn: () => void;
  onSuccess: () => void;
  onBack?: () => void;
  onSwitchRole?: () => void;
}

export const ParentApplicationForm: React.FC<ParentApplicationFormProps> = ({
  t,
  lang,
  user,
  existingTutors = [],
  onSignIn,
  onSuccess,
  onBack,
  onSwitchRole,
}) => {
  const [parentFirstName, setParentFirstName] = useState(user?.displayName?.split(' ')[0] || '');
  const [studentName, setStudentName] = useState('');
  const [isBabyOrToddler, setIsBabyOrToddler] = useState(false);
  const [gradeLevel, setGradeLevel] = useState<GradeLevel>('KG 1');
  const [subjects, setSubjects] = useState<string[]>(['Early Childhood & Phonics']);
  const [customSubject, setCustomSubject] = useState('');
  const [subjectMenuOpen, setSubjectMenuOpen] = useState(false);
  const subjectDropdownRef = useRef<HTMLDivElement | null>(null);

  const [village, setVillage] = useState('');
  const [placeChoice, setPlaceChoice] = useState('');
  const [city, setCity] = useState('Addis Ababa');
  const [customCity, setCustomCity] = useState('');
  const [subCity, setSubCity] = useState('');
  const [tutoringMethod, setTutoringMethod] = useState<'home' | 'online'>('home');
  const [budgetMin, setBudgetMin] = useState(150);
  const [budgetMax, setBudgetMax] = useState(350);
  const [scheduleNote, setScheduleNote] = useState('');
  const [preferredDays, setPreferredDays] = useState<string[]>(['Mon', 'Wed', 'Fri']);
  const [preferredTimeSlot, setPreferredTimeSlot] = useState('Afternoon (2:00 PM – 6:00 PM)');
  const [childProfileId, setChildProfileId] = useState('');
  const [savedChildren, setSavedChildren] = useState<ParentChildProfile[]>([]);
  const [notes, setNotes] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState(user?.email || '');
  const [exactAddress, setExactAddress] = useState('');
  const [nationalIdNumber, setNationalIdNumber] = useState('');
  const [nationalIdUpload, setNationalIdUpload] = useState<ProcessedUpload | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setSavedChildren([]);
      return;
    }
    let cancelled = false;
    getDoc(doc(db, 'parentHouseholds', user.uid))
      .then((snap) => {
        if (!cancelled && snap.exists()) {
          const data = snap.data() as ParentHousehold;
          const active = Array.isArray(data.children) ? data.children.filter((c) => !c.archived) : [];
          setSavedChildren(active);
          if (data.defaultCity && !village) setCity(data.defaultCity);
          if (data.defaultVillage && !village) setVillage(data.defaultVillage);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('birhan_budget_draft');
      if (!raw) return;
      const draft = JSON.parse(raw) as {
        hourlyMin?: number;
        hourlyMax?: number;
        scheduleSummary?: string;
        note?: string;
      };
      if (typeof draft.hourlyMin === 'number' && draft.hourlyMin >= 50) {
        setBudgetMin(Math.min(10000, Math.round(draft.hourlyMin)));
      }
      if (typeof draft.hourlyMax === 'number' && draft.hourlyMax >= 50) {
        setBudgetMax(Math.min(20000, Math.round(draft.hourlyMax)));
      }
      if (typeof draft.scheduleSummary === 'string' && draft.scheduleSummary.trim()) {
        setScheduleNote(draft.scheduleSummary.slice(0, 240));
      }
      if (typeof draft.note === 'string' && draft.note.trim()) {
        setNotes(draft.note.slice(0, 600));
      }
      localStorage.removeItem('birhan_budget_draft');
    } catch {
      // Ignore invalid draft
    }
  }, []);

  useEffect(() => {
    if (!subjectMenuOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (
        subjectDropdownRef.current &&
        !subjectDropdownRef.current.contains(event.target as Node)
      ) {
        setSubjectMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSubjectMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [subjectMenuOpen]);

  const toggleSubject = (subj: string) => {
    setSubjects((prev) => {
      if (prev.includes(subj)) {
        return prev.length > 1 ? prev.filter((s) => s !== subj) : prev;
      }
      if (prev.length >= 8) return prev;
      return [...prev, subj];
    });
  };

  const parseCommaEntries = (raw: string): string[] =>
    raw
      .split(',')
      .map((item) => item.trim())
      .filter((item) => item.length > 0);

  const addCustomSubject = () => {
    const entries = parseCommaEntries(customSubject);
    if (entries.length === 0) return;
    setSubjects((prev) => {
      const next = [...prev];
      for (const entry of entries) {
        if (!next.includes(entry) && next.length < 8) {
          next.push(entry);
        }
      }
      return next;
    });
    setCustomSubject('');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const processed = await processDocumentUpload(file);
      setNationalIdUpload(processed);
    } catch (err) {
      setNationalIdUpload(null);
      e.target.value = '';
      setErrorMsg(err instanceof Error ? err.message : 'Failed to process file.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onSignIn();
      return;
    }
    setErrorMsg(null);

    if (!nationalIdUpload) {
      setErrorMsg('Please upload your National ID Card to submit your request.');
      return;
    }
    if (nationalIdNumber.trim().length < 3) {
      setErrorMsg('Please enter a valid National ID / Kebele ID number.');
      return;
    }
    if (budgetMax < budgetMin) {
      setErrorMsg('Maximum hourly budget must be greater than or equal to minimum budget.');
      return;
    }
    if (!village.trim()) {
      setErrorMsg('Please enter the village or neighborhood you live in.');
      return;
    }
    const resolvedCity = city === 'Other' ? customCity.trim() : city.trim();
    if (!resolvedCity) {
      setErrorMsg('Please write your city or town name.');
      return;
    }
    if (!subCity.trim()) {
      setErrorMsg('Please enter your sub-city.');
      return;
    }

    const pendingSubjects = parseCommaEntries(customSubject);
    const finalSubjects = [...subjects];
    for (const entry of pendingSubjects) {
      if (!finalSubjects.includes(entry) && finalSubjects.length < 8) {
        finalSubjects.push(entry);
      }
    }
    if (finalSubjects.length === 0) {
      setErrorMsg('Please select at least one subject.');
      return;
    }

    setSubmitting(true);
    const reqId = generateSafeId('req');
    let committedChunkIds: string[] = [];

    try {
      committedChunkIds = await commitPrivateFileChunks(db, {
        ownerId: user.uid,
        targetId: reqId,
        uploads: [{ kind: 'nationalId', upload: nationalIdUpload }],
      });

      const batch = writeBatch(db);
      const reqRef = doc(db, 'parents', reqId);
      const privRef = doc(db, 'privateDocuments', reqId);

      batch.set(reqRef, {
        ownerId: user.uid,
        parentFirstName: (parentFirstName.trim() || user.displayName || 'Parent').slice(0, 80),
        studentName: studentName.trim().slice(0, 80),
        isBabyOrToddler,
        gradeLevel,
        subjects: finalSubjects.slice(0, 8),
        village: village.trim().slice(0, 100),
        subCity: subCity.trim().slice(0, 80),
        city: resolvedCity.slice(0, 60),
        tutoringMethod,
        budgetMin: Math.max(50, Math.min(10000, Number(budgetMin) || 150)),
        budgetMax: Math.max(Number(budgetMin) || 150, Math.min(20000, Number(budgetMax) || 350)),
        scheduleNote: scheduleNote.trim().slice(0, 240),
        preferredDays: preferredDays.slice(0, 7),
        preferredTimeSlot: preferredTimeSlot.slice(0, 60),
        ...(childProfileId ? { childProfileId: childProfileId.slice(0, 80) } : {}),
        notes: (notes.trim() || 'Looking for a verified home tutor.').slice(0, 600),
        preferredLanguage: lang,
        hasNationalId: true,
        nationalIdVerified: false,
        status: 'pending_review',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(privRef, {
        ownerId: user.uid,
        role: 'parent',
        targetId: reqId,
        phone: phone.trim().slice(0, 40),
        email: (email.trim() || user.email || '').slice(0, 120),
        exactAddress: exactAddress.trim().slice(0, 240),
        nationalIdNumber: nationalIdNumber.trim().slice(0, 60),
        nationalIdFileName: nationalIdUpload.fileName,
        nationalIdMimeType: nationalIdUpload.mimeType,
        nationalIdDataUrl: nationalIdUpload.dataUrl,
        cvFileName: '',
        cvMimeType: '',
        cvDataUrl: '',
        studentPhotoDataUrl: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      const resolvedCityAlert = city === 'Other' ? customCity.trim() || 'Other' : city;
      void sendTelegramAlert(
        user,
        'parent_request',
        {
          gradeLevel,
          subjects: finalSubjects.slice(0, 6).join(', '),
          city: resolvedCityAlert,
          subCity: subCity.trim(),
          tutoringMethod,
          budgetMin,
          budgetMax,
        },
        { dedupeKey: `parent_req_${reqId}` }
      );
      const villageHit = matchNewParentAgainstTutors(
        {
          ownerId: user.uid,
          city: resolvedCityAlert,
          village: village.trim(),
          subCity: subCity.trim(),
          subjects: finalSubjects,
          gradeLevel,
        },
        existingTutors
      );
      if (villageHit.count > 0) {
        void sendTelegramAlert(user, 'same_location_match', {
          trigger: 'New Parent Request',
          city: resolvedCityAlert,
          village: villageHit.matchedLocation,
          matchCount: villageHit.count,
          sharedSubjects: villageHit.sharedSubjects.join(', '),
          gradeLevel,
        });
      }
      setSubmittedId(reqId);
      setStudentName('');
      setVillage('');
      setPlaceChoice('');
      setCustomSubject('');
      setNotes('');
      setNationalIdUpload(null);
      onSuccess();
    } catch (err) {
      if (committedChunkIds.length > 0) {
        await cleanupPrivateFileChunks(db, reqId, committedChunkIds).catch(() => undefined);
      }
      try {
        handleFirestoreError(err, OperationType.WRITE, `parents/${reqId}`);
      } catch (wrapped) {
        setErrorMsg(wrapped instanceof Error ? wrapped.message : 'Submission failed.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full px-3.5 py-2.5 text-sm bg-[#F8FAFC] dark:bg-[#0B1120] focus:bg-white dark:focus:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]';

  return (
    <section id="parent-apply" className="py-10 lg:py-14 bg-[#F8FAFC] dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {(onBack || onSwitchRole) && (
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-6 border-b border-slate-200/80 dark:border-slate-800/80">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{t.backToHome}</span>
              </button>
            )}
            {onSwitchRole && (
              <button
                type="button"
                onClick={onSwitchRole}
                className="text-xs sm:text-sm font-semibold text-[#1D4ED8] dark:text-blue-400 hover:text-[#1E40AF] dark:hover:text-blue-300 hover:underline"
              >
                {t.heroSecondaryCta}
              </button>
            )}
          </div>
        )}

        <div className="space-y-2 mb-8">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 tracking-tight text-balance">
            {t.parentFormTitle}
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">{t.parentFormSubtitle}</p>
        </div>

        {!user && (
          <div className="mb-6 p-4 sm:p-5 bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-slate-700 dark:text-slate-300">{t.signInRequiredBanner}</p>
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0"
            >
              {t.signIn}
            </button>
          </div>
        )}

        {submittedId && (
          <div className="mb-6 p-4 sm:p-5 bg-blue-50/80 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800/80 rounded-2xl flex items-start gap-3 text-sm text-blue-900 dark:text-blue-200">
            <CheckCircle2 className="w-5 h-5 text-[#1D4ED8] dark:text-blue-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Application submitted for coordinator National ID review.</p>
              <p className="text-xs text-blue-800 dark:text-blue-300 mt-1">
                Reference ID: <span className="font-mono-nums">{submittedId}</span>. Endalamaw Yemataw will review your National ID before opening your request for matches.
              </p>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="mb-6 p-4 sm:p-5 bg-red-50 dark:bg-red-950/45 border border-red-200 dark:border-red-900/70 rounded-2xl flex items-start gap-3 text-sm text-red-900 dark:text-red-200">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <p className="break-words">{errorMsg}</p>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="space-y-8 bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 sm:p-9 shadow-[0_1px_3px_rgba(15,23,42,0.04)]"
        >
          {/* 01. Student & Grade */}
          <div className="space-y-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1D4ED8] dark:text-blue-400">
              <span className="font-mono-nums">01.</span>
              <span className="text-slate-900 dark:text-slate-100">Student & Family Details</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  {t.parentFirstNameLabel} *
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={parentFirstName}
                  onChange={(e) => setParentFirstName(e.target.value)}
                  placeholder="e.g., Tigist Alemu"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  {t.studentNameLabel} *
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="e.g., Dawit (Age 4) or Meron"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  {t.gradeLevelLabel} *
                </label>
                <select
                  value={gradeLevel}
                  onChange={(e) => setGradeLevel(e.target.value as GradeLevel)}
                  className={inputClass}
                >
                  {GRADE_LEVELS.map((g) => (
                    <option key={g} value={g}>
                      {formatGradeLabel(g, lang)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2.5 text-sm text-slate-800 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isBabyOrToddler}
                    onChange={(e) => {
                      setIsBabyOrToddler(e.target.checked);
                      if (e.target.checked) setGradeLevel('KG 1');
                    }}
                    className="w-4 h-4 rounded border-slate-300 dark:border-slate-700 text-[#1D4ED8] dark:text-blue-400 focus:ring-[#1D4ED8]"
                  />
                  <span>{t.isBabyLabel}</span>
                </label>
              </div>
            </div>
          </div>

          {/* 02. Subjects, Location & Budget */}
          <div className="pt-7 border-t border-slate-200/80 dark:border-slate-800/80 space-y-6">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1D4ED8] dark:text-blue-400">
              <span className="font-mono-nums">02.</span>
              <span className="text-slate-900 dark:text-slate-100">Subjects, Village & Hourly Budget</span>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t.subjectsLabel} *
                </label>
                <span className="font-mono-nums text-[11px] font-semibold text-[#1D4ED8] dark:text-blue-400">
                  {subjects.length}/8
                </span>
              </div>

              <div ref={subjectDropdownRef} className="relative">
                <button
                  type="button"
                  onClick={() => setSubjectMenuOpen((prev) => !prev)}
                  aria-expanded={subjectMenuOpen}
                  aria-haspopup="listbox"
                  className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm bg-[#F8FAFC] dark:bg-[#0B1120] hover:bg-white dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl text-left transition-colors focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
                >
                  <span className="truncate text-slate-800 dark:text-slate-200">
                    {subjects.length > 0 ? subjects.join(', ') : 'Select subjects...'}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0 transition-transform ${
                      subjectMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {subjectMenuOpen && (
                  <div className="absolute z-20 left-0 right-0 mt-1.5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden">
                    <ul
                      className="divide-y divide-slate-100 dark:divide-slate-800/80 max-h-56 overflow-y-auto"
                      aria-label={t.subjectsLabel}
                    >
                      {[
                        ...SUBJECT_OPTIONS,
                        ...subjects.filter(
                          (s) => !SUBJECT_OPTIONS.includes(s as (typeof SUBJECT_OPTIONS)[number])
                        ),
                      ].map((subj) => {
                        const selected = subjects.includes(subj);
                        const disabled = !selected && subjects.length >= 8;
                        return (
                          <li key={subj}>
                            <label
                              className={`flex items-center justify-between gap-3 px-3.5 py-2 text-xs sm:text-sm transition-colors ${
                                disabled
                                  ? 'opacity-50 cursor-not-allowed'
                                  : 'cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/80'
                              }`}
                            >
                              <span className="flex items-center gap-2.5 text-slate-800 dark:text-slate-200 font-medium">
                                <input
                                  type="checkbox"
                                  checked={selected}
                                  disabled={disabled}
                                  onChange={() => toggleSubject(subj)}
                                  className="w-4 h-4 rounded border-slate-300 dark:border-slate-700 text-[#1D4ED8] dark:text-blue-400 focus:ring-[#1D4ED8]"
                                />
                                <span>{subj}</span>
                              </span>
                              {selected && (
                                <span className="text-[11px] font-semibold text-[#1D4ED8] dark:text-blue-400">
                                  Selected
                                </span>
                              )}
                            </label>
                          </li>
                        );
                      })}
                    </ul>

                    <div className="p-2.5 bg-[#F8FAFC] dark:bg-[#0B1120] border-t border-slate-200 dark:border-slate-800 flex items-center gap-2">
                      <input
                        type="text"
                        maxLength={60}
                        value={customSubject}
                        onChange={(e) => setCustomSubject(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addCustomSubject();
                          }
                        }}
                        placeholder="Write other subject..."
                        className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
                      />
                      <button
                        type="button"
                        onClick={addCustomSubject}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSubjectMenuOpen(false)}
                        className="px-2.5 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] shrink-0"
                      >
                        Done
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {subjects.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2.5">
                  {subjects.map((selectedSubj) => (
                    <button
                      key={selectedSubj}
                      type="button"
                      onClick={() => toggleSubject(selectedSubj)}
                      title={subjects.length > 1 ? 'Click to remove' : ''}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#1D4ED8] dark:text-blue-400 bg-blue-50 dark:bg-blue-950/45 border border-blue-200/80 dark:border-blue-800/80 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors"
                    >
                      <span>{selectedSubj}</span>
                      {subjects.length > 1 && <X className="w-3 h-3" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="sm:col-span-2 space-y-2.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t.villageLabel} *
                </label>
                <select
                  required
                  value={placeChoice}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPlaceChoice(val);
                    if (val === '__other__') {
                      setVillage('');
                    } else {
                      setVillage(val);
                    }
                  }}
                  aria-label={t.villageLabel}
                  className={inputClass}
                >
                  <option value="">Select place / village...</option>
                  {VILLAGE_SUGGESTIONS.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                  <option value="__other__">Other (Write your village)</option>
                </select>

                {placeChoice === '__other__' && (
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={village}
                    onChange={(e) => setVillage(e.target.value)}
                    placeholder="Write your village or neighborhood..."
                    className={inputClass}
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  {t.cityLabel} *
                </label>
                <select
                  required
                  value={city}
                  onChange={(e) => {
                    setCity(e.target.value);
                    if (e.target.value !== 'Other') setCustomCity('');
                  }}
                  className={inputClass}
                >
                  {ETHIOPIAN_CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c === 'Other' ? 'Other (Write your city/town)' : c}
                    </option>
                  ))}
                </select>
                {city === 'Other' && (
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={customCity}
                    onChange={(e) => setCustomCity(e.target.value)}
                    placeholder="Write your city or town..."
                    className={`${inputClass} mt-2`}
                  />
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    {t.hourlyMinLabel}
                  </label>
                  <input
                    type="number"
                    required
                    min={50}
                    max={10000}
                    value={budgetMin}
                    onChange={(e) => setBudgetMin(Number(e.target.value))}
                    className={`${inputClass} font-mono-nums`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    {t.hourlyMaxLabel}
                  </label>
                  <input
                    type="number"
                    required
                    min={50}
                    max={20000}
                    value={budgetMax}
                    onChange={(e) => setBudgetMax(Number(e.target.value))}
                    className={`${inputClass} font-mono-nums`}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Tutoring Method *
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTutoringMethod('home')}
                    className={`px-3 py-2.5 text-xs font-semibold rounded-xl border transition-colors ${
                      tutoringMethod === 'home'
                        ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                        : 'bg-[#F8FAFC] dark:bg-[#0B1120] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-blue-300'
                    }`}
                  >
                    Home-to-Home
                  </button>
                  <button
                    type="button"
                    onClick={() => setTutoringMethod('online')}
                    className={`px-3 py-2.5 text-xs font-semibold rounded-xl border transition-colors ${
                      tutoringMethod === 'online'
                        ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                        : 'bg-[#F8FAFC] dark:bg-[#0B1120] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-blue-300'
                    }`}
                  >
                    Online
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  {tutoringMethod === 'home'
                    ? 'One-time first-month commission applies after admin assigns a tutor.'
                    : 'Online tutoring is exempt from the home tutoring commission.'}
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Sub-City *
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={subCity}
                  onChange={(e) => setSubCity(e.target.value)}
                  placeholder="e.g., Nifas Silk-Lafto, Bole"
                  className={inputClass}
                />
              </div>
            </div>

            <div className="space-y-4">
              {savedChildren.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Quick-fill from your registered children
                  </label>
                  <select
                    value={childProfileId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setChildProfileId(id);
                      const chosen = savedChildren.find((c) => c.id === id);
                      if (chosen) {
                        setStudentName(chosen.nickname);
                        setGradeLevel(chosen.gradeLevel);
                        setIsBabyOrToddler(
                          chosen.gradeLevel.toLowerCase().includes('baby') ||
                            chosen.gradeLevel.toLowerCase().includes('toddler')
                        );
                        if (chosen.subjects.length > 0) setSubjects(chosen.subjects.slice(0, 8));
                        if (chosen.learningFocus) setNotes(chosen.learningFocus);
                      }
                    }}
                    className={inputClass}
                  >
                    <option value="">— Select a saved child (optional) —</option>
                    {savedChildren.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nickname} ({formatGradeLabel(c.gradeLevel, lang)})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Preferred Tutoring Days
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {WEEK_DAYS.map((day) => {
                    const selected = preferredDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() =>
                          setPreferredDays((prev) =>
                            prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
                          )
                        }
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                          selected
                            ? 'bg-[#142C4F] text-[#F2B93B] border-[#142C4F]'
                            : 'bg-white dark:bg-[#0B1120] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Preferred Time Slot
                  </label>
                  <select
                    value={preferredTimeSlot}
                    onChange={(e) => setPreferredTimeSlot(e.target.value)}
                    className={inputClass}
                  >
                    <option value="Morning (8:00 AM – 12:00 PM)">Morning (8:00 AM – 12:00 PM)</option>
                    <option value="Afternoon (2:00 PM – 6:00 PM)">Afternoon (2:00 PM – 6:00 PM)</option>
                    <option value="Evening (6:00 PM – 8:30 PM)">Evening (6:00 PM – 8:30 PM)</option>
                    <option value="Weekends Flexible">Weekends Flexible</option>
                    <option value="Flexible Schedule">Flexible Schedule</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    {t.scheduleLabel}
                  </label>
                  <input
                    type="text"
                    maxLength={240}
                    value={scheduleNote}
                    onChange={(e) => setScheduleNote(e.target.value)}
                    placeholder="e.g., 4:00 PM – 5:30 PM after school"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  {t.notesLabel}
                </label>
                <input
                  type="text"
                  maxLength={600}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Reading readiness, homework help, gentle approach..."
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          {/* 03. Private Contact & Mandatory National ID */}
          <div className="pt-7 border-t border-slate-200/80 dark:border-slate-800/80 space-y-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1D4ED8] dark:text-blue-400">
              <span className="font-mono-nums">03.</span>
              <span className="text-slate-900 dark:text-slate-100">Private Contact & Mandatory National ID</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  {t.phoneLabel} *
                </label>
                <input
                  type="tel"
                  required
                  minLength={6}
                  maxLength={40}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+251 9..."
                  className={`${inputClass} font-mono-nums`}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  {t.emailLabel}
                </label>
                <input
                  type="email"
                  maxLength={120}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  {t.exactAddressLabel} *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={240}
                  value={exactAddress}
                  onChange={(e) => setExactAddress(e.target.value)}
                  placeholder="Sub-city, Woreda, landmark near home"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  {t.nationalIdNumberLabel} *
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={60}
                  value={nationalIdNumber}
                  onChange={(e) => setNationalIdNumber(e.target.value)}
                  placeholder="Fayda / National / Kebele ID #"
                  className={`${inputClass} font-mono-nums`}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {t.nationalIdUploadLabel} *
              </label>
              <label
                className={`flex flex-col items-center justify-center p-5 border border-dashed rounded-xl cursor-pointer transition-all ${
                  nationalIdUpload
                    ? 'bg-blue-50/50 dark:bg-blue-950/35 border-[#1D4ED8]/60'
                    : 'bg-[#F8FAFC] dark:bg-[#0B1120] border-slate-300 dark:border-slate-700 hover:border-[#1D4ED8] dark:hover:border-blue-500 hover:bg-blue-50/20 dark:hover:bg-blue-950/30'
                }`}
              >
                {nationalIdUpload ? (
                  <CheckCircle2 className="w-5 h-5 text-[#1D4ED8] dark:text-blue-400 mb-1.5" />
                ) : (
                  <Upload className="w-5 h-5 text-slate-400 dark:text-slate-500 mb-1.5" />
                )}
                <span className="text-xs font-medium text-slate-800 dark:text-slate-200 text-center break-all">
                  {nationalIdUpload
                    ? `${nationalIdUpload.fileName} (${formatFileSize(nationalIdUpload.originalSizeBytes)})`
                    : t.nationalIdRequiredHint}
                </span>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div className="pt-6 border-t border-slate-200/80 dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xl leading-relaxed">{t.noPaymentNote}</p>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-3 text-sm font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] disabled:opacity-60 transition-all shadow-sm hover:-translate-y-[1px] whitespace-nowrap shrink-0"
            >
              {submitting ? t.submitting : t.submitParentBtn}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
};
