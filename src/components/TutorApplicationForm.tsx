import React, { useEffect, useRef, useState } from 'react';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { AlertCircle, ArrowLeft, Camera, CheckCircle2, ChevronDown, Plus, Upload, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { formatGradeLabel, type TranslationDict } from '../i18n/translations';
import {
  GRADE_LEVELS,
  SUBJECT_OPTIONS,
  VILLAGE_SUGGESTIONS,
  type Language,
} from '../types';
import {
  cleanupPrivateFileChunks,
  commitPrivateFileChunks,
  formatFileSize,
  generateSafeId,
  processDocumentUpload,
  processProfilePhotoUpload,
  type ProcessedUpload,
  type ProfilePhotoUpload,
} from '../utils/fileUpload';
import { TutorAvailabilityGrid } from './TutorAvailabilityGrid';

interface TutorApplicationFormProps {
  t: TranslationDict;
  lang: Language;
  user: User | null;
  onSignIn: () => void;
  onSuccess: () => void;
  onBack?: () => void;
  onSwitchRole?: () => void;
}

export const TutorApplicationForm: React.FC<TutorApplicationFormProps> = ({
  t,
  lang,
  user,
  onSignIn,
  onSuccess,
  onBack,
  onSwitchRole,
}) => {
  const [fullName, setFullName] = useState(user?.displayName || '');
  const [educationSummary, setEducationSummary] = useState('');
  const [experienceYears, setExperienceYears] = useState(2);
  const [bio, setBio] = useState('');
  const [gradesTaught, setGradesTaught] = useState<string[]>(['KG 1', 'KG 2', 'KG 3', 'Grade 1', 'Grade 2']);
  const [subjects, setSubjects] = useState<string[]>(['Mathematics', 'English']);
  const [customSubject, setCustomSubject] = useState('');
  const [subjectMenuOpen, setSubjectMenuOpen] = useState(false);
  const subjectDropdownRef = useRef<HTMLDivElement | null>(null);

  const [villagesCovered, setVillagesCovered] = useState<string[]>([]);
  const [customVillage, setCustomVillage] = useState('');
  const [city, setCity] = useState('Addis Ababa');
  const [hourlyRateMin, setHourlyRateMin] = useState(150);
  const [hourlyRateMax, setHourlyRateMax] = useState(400);

  const [placesMenuOpen, setPlacesMenuOpen] = useState(false);
  const placesDropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!subjectMenuOpen && !placesMenuOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (
        subjectMenuOpen &&
        subjectDropdownRef.current &&
        !subjectDropdownRef.current.contains(event.target as Node)
      ) {
        setSubjectMenuOpen(false);
      }
      if (
        placesMenuOpen &&
        placesDropdownRef.current &&
        !placesDropdownRef.current.contains(event.target as Node)
      ) {
        setPlacesMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSubjectMenuOpen(false);
        setPlacesMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [subjectMenuOpen, placesMenuOpen]);

  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState(user?.email || '');
  const [exactAddress, setExactAddress] = useState('');
  const [nationalIdNumber, setNationalIdNumber] = useState('');
  const [nationalIdUpload, setNationalIdUpload] = useState<ProcessedUpload | null>(null);
  const [cvUpload, setCvUpload] = useState<ProcessedUpload | null>(null);
  const [profilePhoto, setProfilePhoto] = useState<ProfilePhotoUpload | null>(null);
  const [weeklyAvailability, setWeeklyAvailability] = useState<string[]>([
    'Mon_afternoon',
    'Wed_afternoon',
    'Fri_afternoon',
    'Sat_morning',
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  const toggleGrade = (grade: string) => {
    setGradesTaught((prev) => {
      if (prev.includes(grade)) {
        return prev.length > 1 ? prev.filter((g) => g !== grade) : prev;
      }
      return [...prev, grade];
    });
  };

  const toggleSubject = (subj: string) => {
    setSubjects((prev) => {
      if (prev.includes(subj)) {
        return prev.length > 1 ? prev.filter((s) => s !== subj) : prev;
      }
      if (prev.length >= 12) return prev;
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
        if (!next.includes(entry) && next.length < 12) {
          next.push(entry);
        }
      }
      return next;
    });
    setCustomSubject('');
  };

  const toggleVillage = (v: string) => {
    setVillagesCovered((prev) => {
      if (prev.includes(v)) {
        return prev.filter((item) => item !== v);
      }
      if (prev.length >= 12) return prev;
      return [...prev, v];
    });
  };

  const parseVillageEntries = (raw: string): string[] =>
    raw
      .split(',')
      .map((item) => item.trim())
      .filter((item) => item.length > 0);

  const addCustomVillage = () => {
    const entries = parseVillageEntries(customVillage);
    if (entries.length === 0) return;
    setVillagesCovered((prev) => {
      const next = [...prev];
      for (const entry of entries) {
        if (!next.includes(entry) && next.length < 12) {
          next.push(entry);
        }
      }
      return next;
    });
    setCustomVillage('');
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>, target: 'id' | 'cv') => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const processed = await processDocumentUpload(file);
      if (target === 'id') setNationalIdUpload(processed);
      else setCvUpload(processed);
    } catch (err) {
      if (target === 'id') setNationalIdUpload(null);
      else setCvUpload(null);
      e.target.value = '';
      setErrorMsg(err instanceof Error ? err.message : 'Failed to process file.');
    }
  };

  const handleProfilePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const processed = await processProfilePhotoUpload(file);
      setProfilePhoto(processed);
    } catch (err) {
      setProfilePhoto(null);
      e.target.value = '';
      setErrorMsg(err instanceof Error ? err.message : 'Failed to process profile photo.');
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
      setErrorMsg('Please upload your National ID Card to apply.');
      return;
    }
    if (!cvUpload) {
      setErrorMsg('Please upload your CV / Resume to apply.');
      return;
    }
    if (bio.trim().length < 10) {
      setErrorMsg('Please write at least 10 characters about your teaching background.');
      return;
    }
    if (hourlyRateMax < hourlyRateMin) {
      setErrorMsg('Maximum hourly rate must be greater than or equal to minimum rate.');
      return;
    }

    const pendingEntries = parseVillageEntries(customVillage);
    const finalVillages = [...villagesCovered];
    for (const entry of pendingEntries) {
      if (!finalVillages.includes(entry) && finalVillages.length < 12) {
        finalVillages.push(entry);
      }
    }
    if (finalVillages.length === 0) {
      setErrorMsg('Please write at least one village or neighborhood you will tutor in.');
      return;
    }

    const pendingSubjects = parseCommaEntries(customSubject);
    const finalSubjects = [...subjects];
    for (const entry of pendingSubjects) {
      if (!finalSubjects.includes(entry) && finalSubjects.length < 12) {
        finalSubjects.push(entry);
      }
    }
    if (finalSubjects.length === 0) {
      setErrorMsg('Please select at least one subject.');
      return;
    }

    setSubmitting(true);
    const tutorId = generateSafeId('tut');
    let committedChunkIds: string[] = [];

    try {
      committedChunkIds = await commitPrivateFileChunks(db, {
        ownerId: user.uid,
        targetId: tutorId,
        uploads: [
          { kind: 'nationalId', upload: nationalIdUpload },
          { kind: 'cv', upload: cvUpload },
        ],
      });

      const batch = writeBatch(db);
      const tutorRef = doc(db, 'tutors', tutorId);
      const privRef = doc(db, 'privateDocuments', tutorId);

      batch.set(tutorRef, {
        ownerId: user.uid,
        fullName: fullName.trim().slice(0, 100),
        bio: bio.trim().slice(0, 800),
        gradesTaught: gradesTaught.slice(0, 15),
        subjects: finalSubjects.slice(0, 12),
        villagesCovered: finalVillages.slice(0, 12),
        city: (city.trim() || 'Addis Ababa').slice(0, 60),
        hourlyRateMin: Math.max(50, Math.min(10000, Number(hourlyRateMin) || 150)),
        hourlyRateMax: Math.max(Number(hourlyRateMin) || 150, Math.min(20000, Number(hourlyRateMax) || 400)),
        experienceYears: Math.max(0, Math.min(60, Number(experienceYears) || 0)),
        educationSummary: educationSummary.trim().slice(0, 200),
        languagesSpoken: ['Amharic', 'English'],
        hasNationalId: true,
        hasCv: true,
        nationalIdVerified: false,
        cvVerified: false,
        status: 'pending_review',
        profilePhotoDataUrl: profilePhoto?.dataUrl || '',
        weeklyAvailability: weeklyAvailability.slice(0, 21),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(privRef, {
        ownerId: user.uid,
        role: 'tutor',
        targetId: tutorId,
        phone: phone.trim().slice(0, 40),
        email: (email.trim() || user.email || '').slice(0, 120),
        exactAddress: exactAddress.trim().slice(0, 240),
        nationalIdNumber: nationalIdNumber.trim().slice(0, 60),
        nationalIdFileName: nationalIdUpload.fileName,
        nationalIdMimeType: nationalIdUpload.mimeType,
        nationalIdDataUrl: nationalIdUpload.dataUrl,
        cvFileName: cvUpload.fileName,
        cvMimeType: cvUpload.mimeType,
        cvDataUrl: cvUpload.dataUrl,
        studentPhotoDataUrl: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      setSubmittedId(tutorId);
      setBio('');
      setCustomVillage('');
      setCustomSubject('');
      setNationalIdUpload(null);
      setCvUpload(null);
      setProfilePhoto(null);
      onSuccess();
    } catch (err) {
      if (committedChunkIds.length > 0) {
        await cleanupPrivateFileChunks(db, tutorId, committedChunkIds).catch(() => undefined);
      }
      try {
        handleFirestoreError(err, OperationType.WRITE, `tutors/${tutorId}`);
      } catch (wrapped) {
        setErrorMsg(wrapped instanceof Error ? wrapped.message : 'Tutor application failed.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full px-3.5 py-2.5 text-sm bg-[#F8FAFC] focus:bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E]';

  return (
    <section id="tutor-apply" className="py-10 lg:py-14 bg-[#F8FAFC] border-b border-slate-200">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {(onBack || onSwitchRole) && (
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-6 border-b border-slate-200/80">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{t.backToHome}</span>
              </button>
            )}
            {onSwitchRole && (
              <button
                type="button"
                onClick={onSwitchRole}
                className="text-xs sm:text-sm font-semibold text-[#0F766E] hover:text-[#115E59] hover:underline"
              >
                {t.heroPrimaryCta}
              </button>
            )}
          </div>
        )}

        <div className="space-y-2 mb-8">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight text-balance">
            {t.tutorFormTitle}
          </h2>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">{t.tutorFormSubtitle}</p>
        </div>

        {!user && (
          <div className="mb-6 p-4 sm:p-5 bg-white border border-slate-200/90 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-slate-700">{t.signInRequiredBanner}</p>
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-xl hover:bg-[#115E59] transition-colors whitespace-nowrap shrink-0"
            >
              {t.signIn}
            </button>
          </div>
        )}

        {submittedId && (
          <div className="mb-6 p-4 sm:p-5 bg-emerald-50/80 border border-emerald-200 rounded-2xl flex items-start gap-3 text-sm text-emerald-900">
            <CheckCircle2 className="w-5 h-5 text-[#0F766E] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Tutor application, CV, and National ID submitted.</p>
              <p className="text-xs text-emerald-800 mt-1">
                Profile ID: <span className="font-mono-nums">{submittedId}</span>. Once Endalamaw Yemataw verifies your National ID and CV, your profile will appear in the directory.
              </p>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="mb-6 p-4 sm:p-5 bg-red-50 border border-red-200 rounded-2xl flex items-start gap-3 text-sm text-red-900">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <p className="break-words">{errorMsg}</p>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="space-y-8 bg-white border border-slate-200/90 rounded-2xl p-6 sm:p-9 shadow-[0_1px_3px_rgba(15,23,42,0.04)]"
        >
          {/* 01. Tutor Identity & Background */}
          <div className="space-y-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0F766E]">
              <span className="font-mono-nums">01.</span>
              <span className="text-slate-900">Teaching Profile & Qualifications</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t.tutorFullNameLabel} *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g., Abebe Kebede"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t.educationLabel} *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={200}
                  value={educationSummary}
                  onChange={(e) => setEducationSummary(e.target.value)}
                  placeholder="e.g., B.Sc. in Computer Science, Hawassa University"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t.experienceYearsLabel} *
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  max={60}
                  value={experienceYears}
                  onChange={(e) => setExperienceYears(Number(e.target.value))}
                  className={`${inputClass} font-mono-nums`}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {t.tutorBioLabel} *
              </label>
              <textarea
                required
                rows={3}
                minLength={10}
                maxLength={800}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Describe your teaching style, experience with early learners or exam preparation..."
                className={inputClass}
              />
            </div>

            {/* Profile Photo Upload */}
            <div className="p-4 sm:p-5 bg-[#F8FAFC] border border-slate-200/90 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                {profilePhoto ? (
                  <img
                    src={profilePhoto.dataUrl}
                    alt="Profile preview"
                    className="w-16 h-16 rounded-2xl object-cover object-top ring-2 ring-[#0F766E]/30 shrink-0 bg-white"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                    <Camera className="w-6 h-6" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-800">{t.tutorPhotoLabel}</p>
                  <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                    {profilePhoto
                      ? `${profilePhoto.fileName} (${formatFileSize(profilePhoto.originalSizeBytes)})`
                      : t.tutorPhotoHint}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-xl hover:bg-[#115E59] cursor-pointer transition-colors whitespace-nowrap">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{profilePhoto ? 'Change Photo' : 'Upload Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleProfilePhoto}
                    className="hidden"
                  />
                </label>
                {profilePhoto && (
                  <button
                    type="button"
                    onClick={() => setProfilePhoto(null)}
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-100 transition-colors whitespace-nowrap"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>{t.removePhotoBtn}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* 02. Grades, Subjects & Places */}
          <div className="pt-7 border-t border-slate-200/80 space-y-6">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0F766E]">
              <span className="font-mono-nums">02.</span>
              <span className="text-slate-900">Grades, Subjects & Places Covered</span>
            </div>

            {/* Grades Taught (KG 1 to G12) */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <label className="text-xs font-semibold text-slate-700">
                  {t.gradesTaughtLabel} *
                </label>
                <div className="flex flex-wrap items-center gap-2.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setGradesTaught([...GRADE_LEVELS])}
                    className="text-[#0F766E] hover:underline font-medium"
                  >
                    All (KG 1–G12)
                  </button>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <button
                    type="button"
                    onClick={() => setGradesTaught(['KG 1', 'KG 2', 'KG 3'])}
                    className="text-slate-600 hover:text-slate-900 hover:underline"
                  >
                    KG 1–3
                  </button>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <button
                    type="button"
                    onClick={() => setGradesTaught(['Grade 1', 'Grade 2', 'Grade 3', 'Grade 4'])}
                    className="text-slate-600 hover:text-slate-900 hover:underline"
                  >
                    G1–4
                  </button>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <button
                    type="button"
                    onClick={() => setGradesTaught(['Grade 5', 'Grade 6', 'Grade 7', 'Grade 8'])}
                    className="text-slate-600 hover:text-slate-900 hover:underline"
                  >
                    G5–8
                  </button>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <button
                    type="button"
                    onClick={() => setGradesTaught(['Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'])}
                    className="text-slate-600 hover:text-slate-900 hover:underline"
                  >
                    G9–12
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {GRADE_LEVELS.map((grade) => {
                  const selected = gradesTaught.includes(grade);
                  return (
                    <button
                      key={grade}
                      type="button"
                      onClick={() => toggleGrade(grade)}
                      className={`px-3 py-1.5 min-w-[3.25rem] text-center text-xs font-medium rounded-xl border transition-colors ${
                        selected
                          ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-xs'
                          : 'bg-[#F8FAFC] text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-white'
                      }`}
                    >
                      {formatGradeLabel(grade, lang)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Subjects Dropdown & City/Rate */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    {t.subjectsLabel} *
                  </label>
                  <span className="font-mono-nums text-[11px] font-semibold text-[#0F766E]">
                    {subjects.length}/12
                  </span>
                </div>

                <div ref={subjectDropdownRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setSubjectMenuOpen((prev) => !prev)}
                    aria-expanded={subjectMenuOpen}
                    aria-haspopup="listbox"
                    className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm bg-[#F8FAFC] hover:bg-white border border-slate-200 rounded-xl text-left transition-colors focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E]"
                  >
                    <span className="truncate text-slate-800">
                      {subjects.length > 0 ? subjects.join(', ') : 'Select subjects...'}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                        subjectMenuOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {subjectMenuOpen && (
                    <div className="absolute z-20 left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden">
                      <ul
                        className="divide-y divide-slate-100 max-h-56 overflow-y-auto"
                        aria-label={t.subjectsLabel}
                      >
                        {[
                          ...SUBJECT_OPTIONS,
                          ...subjects.filter(
                            (s) => !SUBJECT_OPTIONS.includes(s as (typeof SUBJECT_OPTIONS)[number])
                          ),
                        ].map((subj) => {
                          const selected = subjects.includes(subj);
                          const disabled = !selected && subjects.length >= 12;
                          return (
                            <li key={subj}>
                              <label
                                className={`flex items-center justify-between gap-3 px-3.5 py-2 text-xs sm:text-sm transition-colors ${
                                  disabled
                                    ? 'opacity-50 cursor-not-allowed'
                                    : 'cursor-pointer hover:bg-slate-50'
                                }`}
                              >
                                <span className="flex items-center gap-2.5 text-slate-800 font-medium">
                                  <input
                                    type="checkbox"
                                    checked={selected}
                                    disabled={disabled}
                                    onChange={() => toggleSubject(subj)}
                                    className="w-4 h-4 rounded border-slate-300 text-[#0F766E] focus:ring-[#0F766E]"
                                  />
                                  <span>{subj}</span>
                                </span>
                                {selected && (
                                  <span className="text-[11px] font-semibold text-[#0F766E]">
                                    Selected
                                  </span>
                                )}
                              </label>
                            </li>
                          );
                        })}
                      </ul>

                      <div className="p-2.5 bg-[#F8FAFC] border-t border-slate-200 flex items-center gap-2">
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
                          className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E]"
                        />
                        <button
                          type="button"
                          onClick={addCustomSubject}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSubjectMenuOpen(false)}
                          className="px-2.5 py-1.5 text-xs font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] shrink-0"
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
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#0F766E] bg-emerald-50 border border-emerald-200/80 rounded-lg hover:bg-emerald-100 transition-colors"
                      >
                        <span>{selectedSubj}</span>
                        {subjects.length > 1 && <X className="w-3 h-3" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {t.cityLabel} *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {t.hourlyMinLabel} *
                  </label>
                  <input
                    type="number"
                    required
                    min={50}
                    max={10000}
                    value={hourlyRateMin}
                    onChange={(e) => setHourlyRateMin(Number(e.target.value))}
                    className={`${inputClass} font-mono-nums`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {t.hourlyMaxLabel} *
                  </label>
                  <input
                    type="number"
                    required
                    min={50}
                    max={20000}
                    value={hourlyRateMax}
                    onChange={(e) => setHourlyRateMax(Number(e.target.value))}
                    className={`${inputClass} font-mono-nums`}
                  />
                </div>
              </div>
            </div>

            {/* Villages / Places Covered */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  {t.villagesCoveredLabel} *
                </label>
                <span className="font-mono-nums text-[11px] font-semibold text-[#0F766E]">
                  {villagesCovered.length}/12
                </span>
              </div>

              <div ref={placesDropdownRef} className="relative">
                <button
                  type="button"
                  onClick={() => setPlacesMenuOpen((prev) => !prev)}
                  aria-expanded={placesMenuOpen}
                  aria-haspopup="listbox"
                  className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm bg-[#F8FAFC] hover:bg-white border border-slate-200 rounded-xl text-left transition-colors focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E]"
                >
                  <span className="truncate text-slate-800">
                    {villagesCovered.length > 0
                      ? villagesCovered.join(', ')
                      : 'Select places or write your village...'}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                      placesMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {placesMenuOpen && (
                  <div className="absolute z-20 left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden">
                    <ul
                      className="divide-y divide-slate-100 max-h-56 overflow-y-auto"
                      aria-label={t.villagesCoveredLabel}
                    >
                      {[
                        ...VILLAGE_SUGGESTIONS,
                        ...villagesCovered.filter(
                          (v) => !VILLAGE_SUGGESTIONS.includes(v as (typeof VILLAGE_SUGGESTIONS)[number])
                        ),
                      ].map((placeName) => {
                        const selected = villagesCovered.includes(placeName);
                        const disabled = !selected && villagesCovered.length >= 12;
                        return (
                          <li key={placeName}>
                            <label
                              className={`flex items-center justify-between gap-3 px-3.5 py-2 text-xs sm:text-sm transition-colors ${
                                disabled
                                  ? 'opacity-50 cursor-not-allowed'
                                  : 'cursor-pointer hover:bg-slate-50'
                              }`}
                            >
                              <span className="flex items-center gap-2.5 text-slate-800 font-medium">
                                <input
                                  type="checkbox"
                                  checked={selected}
                                  disabled={disabled}
                                  onChange={() => toggleVillage(placeName)}
                                  className="w-4 h-4 rounded border-slate-300 text-[#0F766E] focus:ring-[#0F766E]"
                                />
                                <span>{placeName}</span>
                              </span>
                              {selected && (
                                <span className="text-[11px] font-semibold text-[#0F766E]">
                                  Selected
                                </span>
                              )}
                            </label>
                          </li>
                        );
                      })}
                    </ul>

                    <div className="p-2.5 bg-[#F8FAFC] border-t border-slate-200 flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        maxLength={80}
                        value={customVillage}
                        onChange={(e) => setCustomVillage(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addCustomVillage();
                          }
                        }}
                        placeholder="Write other place or village..."
                        className="flex-1 min-w-[160px] px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E]"
                      />
                      <button
                        type="button"
                        onClick={addCustomVillage}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPlacesMenuOpen(false)}
                        className="px-2.5 py-1.5 text-xs font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] shrink-0"
                      >
                        Done
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {villagesCovered.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {villagesCovered.map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => toggleVillage(v)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#0F766E] bg-emerald-50 border border-emerald-200/80 rounded-lg hover:bg-emerald-100 transition-colors"
                    >
                      <span>{v}</span>
                      <X className="w-3 h-3" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Weekly Availability Grid */}
            <div className="pt-4 border-t border-slate-100 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-700">
                  {t.availabilityLabel}
                </label>
                <span className="font-mono-nums text-[11px] text-slate-500">
                  {weeklyAvailability.length}/21 slots
                </span>
              </div>
              <div className="p-3 bg-[#F8FAFC] border border-slate-200/80 rounded-xl">
                <TutorAvailabilityGrid
                  t={t}
                  selectedSlots={weeklyAvailability}
                  onChange={setWeeklyAvailability}
                />
              </div>
            </div>
          </div>

          {/* 03. Private Contact, National ID & CV */}
          <div className="pt-7 border-t border-slate-200/80 space-y-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0F766E]">
              <span className="font-mono-nums">03.</span>
              <span className="text-slate-900">Private Contact, Mandatory National ID & CV</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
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
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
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
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t.exactAddressLabel} *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={240}
                  value={exactAddress}
                  onChange={(e) => setExactAddress(e.target.value)}
                  placeholder="Sub-city, Kebele / Woreda"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t.nationalIdUploadLabel} *
                </label>
                <label
                  className={`flex flex-col items-center justify-center p-5 border border-dashed rounded-xl cursor-pointer transition-all ${
                    nationalIdUpload
                      ? 'bg-emerald-50/50 border-[#0F766E]/60'
                      : 'bg-[#F8FAFC] border-slate-300 hover:border-[#0F766E] hover:bg-emerald-50/20'
                  }`}
                >
                  {nationalIdUpload ? (
                    <CheckCircle2 className="w-5 h-5 text-[#0F766E] mb-1.5" />
                  ) : (
                    <Upload className="w-5 h-5 text-slate-400 mb-1.5" />
                  )}
                  <span className="text-xs font-medium text-slate-800 text-center break-all">
                    {nationalIdUpload
                      ? `${nationalIdUpload.fileName} (${formatFileSize(nationalIdUpload.originalSizeBytes)})`
                      : t.nationalIdRequiredHint}
                  </span>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={(e) => handleFile(e, 'id')}
                    className="hidden"
                  />
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t.cvUploadLabel} *
                </label>
                <label
                  className={`flex flex-col items-center justify-center p-5 border border-dashed rounded-xl cursor-pointer transition-all ${
                    cvUpload
                      ? 'bg-emerald-50/50 border-[#0F766E]/60'
                      : 'bg-[#F8FAFC] border-slate-300 hover:border-[#0F766E] hover:bg-emerald-50/20'
                  }`}
                >
                  {cvUpload ? (
                    <CheckCircle2 className="w-5 h-5 text-[#0F766E] mb-1.5" />
                  ) : (
                    <Upload className="w-5 h-5 text-slate-400 mb-1.5" />
                  )}
                  <span className="text-xs font-medium text-slate-800 text-center break-all">
                    {cvUpload
                      ? `${cvUpload.fileName} (${formatFileSize(cvUpload.originalSizeBytes)})`
                      : t.cvRequiredHint}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,image/*"
                    onChange={(e) => handleFile(e, 'cv')}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs text-slate-500 max-w-xl leading-relaxed">{t.noPaymentNote}</p>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-3 text-sm font-semibold text-white bg-[#0F766E] rounded-xl hover:bg-[#115E59] disabled:opacity-60 transition-all shadow-sm hover:-translate-y-[1px] whitespace-nowrap shrink-0"
            >
              {submitting ? t.submitting : t.submitTutorBtn}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
};
