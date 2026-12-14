import React, { useEffect, useRef, useState } from 'react';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { AlertCircle, ArrowLeft, CheckCircle2, ChevronDown, Plus, Upload, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { formatGradeLabel, type TranslationDict } from '../i18n/translations';
import {
  GRADE_LEVELS,
  SUBJECT_OPTIONS,
  VILLAGE_SUGGESTIONS,
  type Language,
} from '../types';
import { generateSafeId, processDocumentUpload, type ProcessedUpload } from '../utils/fileUpload';

interface TutorApplicationFormProps {
  t: TranslationDict;
  lang: Language;
  user: User | null;
  onSignIn: () => void;
  onSuccess: () => void;
  onBack?: () => void;
  onSwitchRole?: () => void;
}

const TUTORING_LANGUAGES = [
  'Amharic',
  'English',
  'Afaan Oromoo',
  'Tigrigna',
  'Somali',
  'Sidama',
  'Wolaytta',
  'Guragigna',
  'Hadiya',
  'Afar',
  'Gamo',
  'Kafa',
  'Silte',
  'Agew',
  'Arabic',
  'French',
];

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
  const [villagesCovered, setVillagesCovered] = useState<string[]>([]);
  const [customVillage, setCustomVillage] = useState('');
  const [city, setCity] = useState('Addis Ababa');
  const [hourlyRateMin, setHourlyRateMin] = useState(150);
  const [hourlyRateMax, setHourlyRateMax] = useState(400);
  const [languagesSpoken, setLanguagesSpoken] = useState<string[]>(['Amharic', 'English']);
  const [customLanguage, setCustomLanguage] = useState('');
  const [languageMenuOpen, setLanguageMenuOpen] = useState(false);
  const languageDropdownRef = useRef<HTMLDivElement | null>(null);

  const [placesMenuOpen, setPlacesMenuOpen] = useState(false);
  const placesDropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!languageMenuOpen && !placesMenuOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (
        languageMenuOpen &&
        languageDropdownRef.current &&
        !languageDropdownRef.current.contains(event.target as Node)
      ) {
        setLanguageMenuOpen(false);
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
        setLanguageMenuOpen(false);
        setPlacesMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [languageMenuOpen, placesMenuOpen]);

  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState(user?.email || '');
  const [exactAddress, setExactAddress] = useState('');
  const [nationalIdNumber, setNationalIdNumber] = useState('');
  const [nationalIdUpload, setNationalIdUpload] = useState<ProcessedUpload | null>(null);
  const [cvUpload, setCvUpload] = useState<ProcessedUpload | null>(null);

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

  const toggleLanguage = (languageName: string) => {
    setLanguagesSpoken((prev) => {
      if (prev.includes(languageName)) {
        return prev.length > 1 ? prev.filter((l) => l !== languageName) : prev;
      }
      if (prev.length >= 6) return prev;
      return [...prev, languageName];
    });
  };

  const parseCommaEntries = (raw: string): string[] =>
    raw
      .split(',')
      .map((item) => item.trim())
      .filter((item) => item.length > 0);

  const addCustomLanguage = () => {
    const entries = parseCommaEntries(customLanguage);
    if (entries.length === 0) return;
    setLanguagesSpoken((prev) => {
      const next = [...prev];
      for (const entry of entries) {
        if (!next.includes(entry) && next.length < 6) {
          next.push(entry);
        }
      }
      return next;
    });
    setCustomLanguage('');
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

    const pendingLangs = parseCommaEntries(customLanguage);
    const finalLanguages = [...languagesSpoken];
    for (const entry of pendingLangs) {
      if (!finalLanguages.includes(entry) && finalLanguages.length < 6) {
        finalLanguages.push(entry);
      }
    }
    if (finalLanguages.length === 0) {
      setErrorMsg('Please select or write at least one language you can speak.');
      return;
    }

    setSubmitting(true);
    const tutorId = generateSafeId('tut');

    try {
      const batch = writeBatch(db);
      const tutorRef = doc(db, 'tutors', tutorId);
      const privRef = doc(db, 'privateDocuments', tutorId);

      batch.set(tutorRef, {
        ownerId: user.uid,
        fullName: fullName.trim().slice(0, 100),
        bio: bio.trim().slice(0, 800),
        gradesTaught: gradesTaught.slice(0, 15),
        subjects: subjects.slice(0, 12),
        villagesCovered: finalVillages.slice(0, 12),
        city: (city.trim() || 'Addis Ababa').slice(0, 60),
        hourlyRateMin: Math.max(50, Math.min(10000, Number(hourlyRateMin) || 150)),
        hourlyRateMax: Math.max(Number(hourlyRateMin) || 150, Math.min(20000, Number(hourlyRateMax) || 400)),
        experienceYears: Math.max(0, Math.min(60, Number(experienceYears) || 0)),
        educationSummary: educationSummary.trim().slice(0, 200),
        languagesSpoken: finalLanguages.slice(0, 6),
        hasNationalId: true,
        hasCv: true,
        nationalIdVerified: false,
        cvVerified: false,
        status: 'pending_review',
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
      setCustomLanguage('');
      setNationalIdUpload(null);
      setCvUpload(null);
      onSuccess();
    } catch (err) {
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
          </div>

          {/* 02. Grades, Subjects, Languages & Places */}
          <div className="pt-7 border-t border-slate-200/80 space-y-6">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0F766E]">
              <span className="font-mono-nums">02.</span>
              <span className="text-slate-900">Grades, Subjects, Languages & Places Covered</span>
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

            {/* Subjects & Languages */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  {t.subjectsLabel} *
                </label>
                <div className="flex flex-wrap gap-2">
                  {SUBJECT_OPTIONS.map((subj) => {
                    const selected = subjects.includes(subj);
                    return (
                      <button
                        key={subj}
                        type="button"
                        onClick={() => toggleSubject(subj)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-xl border transition-colors ${
                          selected
                            ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                            : 'bg-[#F8FAFC] text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-white'
                        }`}
                      >
                        {subj}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    {t.languagesSpokenLabel} *
                  </label>
                  <span className="font-mono-nums text-[11px] font-semibold text-[#0F766E]">
                    {languagesSpoken.length}/6
                  </span>
                </div>

                <div ref={languageDropdownRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setLanguageMenuOpen((prev) => !prev)}
                    aria-expanded={languageMenuOpen}
                    aria-haspopup="listbox"
                    className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm bg-[#F8FAFC] hover:bg-white border border-slate-200 rounded-xl text-left transition-colors focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E]"
                  >
                    <span className="truncate text-slate-800">
                      {languagesSpoken.length > 0
                        ? languagesSpoken.join(', ')
                        : 'Select languages you can speak...'}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                        languageMenuOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {languageMenuOpen && (
                    <div className="absolute z-20 left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden">
                      <ul
                        className="divide-y divide-slate-100 max-h-52 overflow-y-auto"
                        aria-label={t.languagesSpokenLabel}
                      >
                        {[
                          ...TUTORING_LANGUAGES,
                          ...languagesSpoken.filter((l) => !TUTORING_LANGUAGES.includes(l)),
                        ].map((lName) => {
                          const selected = languagesSpoken.includes(lName);
                          const disabled = !selected && languagesSpoken.length >= 6;
                          return (
                            <li key={lName}>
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
                                    onChange={() => toggleLanguage(lName)}
                                    className="w-4 h-4 rounded border-slate-300 text-[#0F766E] focus:ring-[#0F766E]"
                                  />
                                  <span>{lName}</span>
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
                          value={customLanguage}
                          onChange={(e) => setCustomLanguage(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              addCustomLanguage();
                            }
                          }}
                          placeholder="Write other language..."
                          className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E]"
                        />
                        <button
                          type="button"
                          onClick={addCustomLanguage}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setLanguageMenuOpen(false)}
                          className="px-2.5 py-1.5 text-xs font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] shrink-0"
                        >
                          Done
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {languagesSpoken.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2.5 mb-5">
                    {languagesSpoken.map((selectedLang) => (
                      <button
                        key={selectedLang}
                        type="button"
                        onClick={() => toggleLanguage(selectedLang)}
                        title={languagesSpoken.length > 1 ? 'Click to remove' : ''}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#0F766E] bg-emerald-50 border border-emerald-200/80 rounded-lg hover:bg-emerald-100 transition-colors"
                      >
                        <span>{selectedLang}</span>
                        {languagesSpoken.length > 1 && <X className="w-3 h-3" />}
                      </button>
                    ))}
                  </div>
                )}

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
                    {nationalIdUpload ? nationalIdUpload.fileName : t.nationalIdRequiredHint}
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
                    {cvUpload ? cvUpload.fileName : t.cvRequiredHint}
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
