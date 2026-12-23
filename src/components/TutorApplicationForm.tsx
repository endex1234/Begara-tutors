import React, { useEffect, useRef, useState } from 'react';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { AlertCircle, ArrowLeft, Camera, CheckCircle2, ChevronDown, Plus, Upload, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { formatGradeLabel, type TranslationDict } from '../i18n/translations';
import {
  ETHIOPIAN_CITIES,
  GRADE_LEVELS,
  QUALIFICATION_OPTIONS,
  SUBJECT_OPTIONS,
  VILLAGE_SUGGESTIONS,
  type Language,
  type ParentRequest,
  type TutoringMode,
} from '../types';
import {
  cleanupPrivateFileChunks,
  commitPrivateFileChunks,
  formatFileSize,
  generateSafeId,
  processDocumentUpload,
  processHandwritingSampleUpload,
  processProfilePhotoUpload,
  type ProcessedUpload,
  type ProfilePhotoUpload,
} from '../utils/fileUpload';
import { sendTelegramAlert } from '../utils/telegramAlert';
import { matchNewTutorAgainstParents } from '../utils/locationMatch';
import { isSafeHttpsUrl } from '../utils/tutorMatcher';
import { TutorAvailabilityGrid } from './TutorAvailabilityGrid';
import { TeacherEntranceExam } from './TeacherEntranceExam';

interface TutorApplicationFormProps {
  t: TranslationDict;
  lang: Language;
  user: User | null;
  existingParents?: ParentRequest[];
  onSignIn: () => void;
  onSuccess: () => void;
  onBack?: () => void;
  onSwitchRole?: () => void;
}

export const TutorApplicationForm: React.FC<TutorApplicationFormProps> = ({
  t,
  lang,
  user,
  existingParents = [],
  onSignIn,
  onSuccess,
  onBack,
  onSwitchRole,
}) => {
  const [fullName, setFullName] = useState(user?.displayName || '');
  const [qualification, setQualification] = useState<string>(QUALIFICATION_OPTIONS[0]);
  const [university, setUniversity] = useState('');
  const [educationSummary, setEducationSummary] = useState('');
  const [tutoringMode, setTutoringMode] = useState<TutoringMode>('both');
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
  const [customCity, setCustomCity] = useState('');
  const [hourlyRateMin, setHourlyRateMin] = useState(150);
  const [hourlyRateMax, setHourlyRateMax] = useState(400);
  const [showEntranceExam, setShowEntranceExam] = useState(false);
  const [submittedMeta, setSubmittedMeta] = useState<{
    tutorId: string;
    teacherName: string;
    subject: string;
    location: string;
  } | null>(null);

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
  const [demoVideoUrl, setDemoVideoUrl] = useState('');
  const [handwritingSample, setHandwritingSample] = useState<ProfilePhotoUpload | null>(null);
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
    const resolvedCity = city === 'Other' ? customCity.trim() : city.trim();
    if (!resolvedCity) {
      setErrorMsg('Please write your city or town name.');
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
        city: resolvedCity.slice(0, 60),
        hourlyRateMin: Math.max(50, Math.min(10000, Number(hourlyRateMin) || 150)),
        hourlyRateMax: Math.max(Number(hourlyRateMin) || 150, Math.min(20000, Number(hourlyRateMax) || 400)),
        experienceYears: Math.max(0, Math.min(60, Number(experienceYears) || 0)),
        educationSummary: (
          educationSummary.trim() ||
          [qualification, university.trim()].filter(Boolean).join(', ')
        ).slice(0, 200),
        qualification: qualification.slice(0, 100),
        university: university.trim().slice(0, 140),
        tutoringMode,
        languagesSpoken: ['Amharic', 'English'],
        hasNationalId: true,
        hasCv: true,
        nationalIdVerified: false,
        cvVerified: false,
        status: 'pending_review',
        profilePhotoDataUrl: profilePhoto?.dataUrl || '',
        weeklyAvailability: weeklyAvailability.slice(0, 21),
        ...(demoVideoUrl.trim() && isSafeHttpsUrl(demoVideoUrl.trim())
          ? { demoVideoUrl: demoVideoUrl.trim().slice(0, 300) }
          : {}),
        ...(handwritingSample?.dataUrl
          ? { handwritingSampleDataUrl: handwritingSample.dataUrl }
          : {}),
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
      const resolvedCityAlert = city === 'Other' ? customCity.trim() || 'Other' : city;
      void sendTelegramAlert(user, 'tutor_application', {
        subjects: subjects.slice(0, 6).join(', '),
        city: resolvedCityAlert,
        tutoringMode,
        experienceYears,
        gradesCount: gradesTaught.length,
      });
      const villageHit = matchNewTutorAgainstParents(
        {
          ownerId: user.uid,
          city: resolvedCityAlert,
          villagesCovered: finalVillages,
          subjects: finalSubjects,
        },
        existingParents
      );
      if (villageHit.count > 0) {
        void sendTelegramAlert(user, 'same_location_match', {
          trigger: 'New Tutor Application',
          city: resolvedCityAlert,
          village: villageHit.matchedLocation,
          matchCount: villageHit.count,
          sharedSubjects: villageHit.sharedSubjects.join(', '),
          gradeLevel: villageHit.sampleGrade,
        });
      }
      setSubmittedId(tutorId);
      setSubmittedMeta({
        tutorId,
        teacherName: fullName.trim() || user.displayName || 'Teacher Applicant',
        subject: finalSubjects.slice(0, 4).join(', ') || 'General',
        location: `${resolvedCityAlert}${finalVillages.length ? ` — ${finalVillages[0]}` : ''}`,
      });
      setBio('');
      setCustomVillage('');
      setCustomSubject('');
      setNationalIdUpload(null);
      setCvUpload(null);
      setProfilePhoto(null);
      setDemoVideoUrl('');
      setHandwritingSample(null);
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
    'w-full px-3.5 py-2.5 text-sm bg-[#F8FAFC] dark:bg-[#0B1120] focus:bg-white dark:focus:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]';

  return (
    <section id="tutor-apply" className="py-10 lg:py-14 bg-[#F8FAFC] dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800">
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
                {t.heroPrimaryCta}
              </button>
            )}
          </div>
        )}

        <div className="space-y-2 mb-8">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 tracking-tight text-balance">
            {t.tutorFormTitle}
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">{t.tutorFormSubtitle}</p>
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
          <div className="mb-6 space-y-4">
            <div className="p-4 sm:p-5 bg-blue-50/80 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800/80 rounded-2xl flex flex-wrap items-start justify-between gap-4 text-sm text-blue-900 dark:text-blue-200">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-[#1D4ED8] dark:text-blue-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Step 1 Complete: Tutor application, CV, and National ID submitted.</p>
                  <p className="text-xs text-blue-800 dark:text-blue-300 mt-1">
                    Profile ID: <span className="font-mono-nums font-semibold">{submittedId}</span>. Next, complete your <strong>English Proficiency Entrance Examination</strong> (30 questions, 100 marks) so the administrator can review your full application.
                  </p>
                </div>
              </div>
              {user && !showEntranceExam && (
                <button
                  type="button"
                  onClick={() => setShowEntranceExam(true)}
                  className="px-4 py-2.5 text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl shadow-sm transition-colors whitespace-nowrap"
                >
                  Step 2: Start Entrance Exam
                </button>
              )}
            </div>
            {user && showEntranceExam && submittedMeta && (
              <TeacherEntranceExam
                user={user}
                tutorId={submittedMeta.tutorId}
                teacherName={submittedMeta.teacherName}
                subject={submittedMeta.subject}
                location={submittedMeta.location}
                onClose={() => setShowEntranceExam(false)}
              />
            )}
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
          {/* 01. Tutor Identity & Background */}
          <div className="space-y-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1D4ED8] dark:text-blue-400">
              <span className="font-mono-nums">01.</span>
              <span className="text-slate-900 dark:text-slate-100">Teaching Profile & Qualifications</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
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
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Educational Qualification *
                </label>
                <select
                  value={qualification}
                  onChange={(e) => setQualification(e.target.value)}
                  className={inputClass}
                >
                  {QUALIFICATION_OPTIONS.map((q) => (
                    <option key={q} value={q}>
                      {q}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  University or College *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={140}
                  value={university}
                  onChange={(e) => setUniversity(e.target.value)}
                  placeholder="e.g., Addis Ababa University, Hawassa University"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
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
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Teaching Mode Availability *
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(
                  [
                    { id: 'home', label: 'Home-to-Home', desc: 'Visit student at home' },
                    { id: 'online', label: 'Online 1-to-1', desc: 'Live video / online lessons' },
                    { id: 'both', label: 'Both Home & Online', desc: 'Flexible for families' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTutoringMode(opt.id)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      tutoringMode === opt.id
                        ? 'bg-blue-50 dark:bg-blue-950/50 border-[#1D4ED8] dark:border-blue-500 ring-1 ring-[#1D4ED8]/20'
                        : 'bg-[#F8FAFC] dark:bg-[#0B1120] border-slate-200 dark:border-slate-800 hover:border-blue-300'
                    }`}
                  >
                    <div
                      className={`text-xs font-bold ${
                        tutoringMode === opt.id
                          ? 'text-[#1D4ED8] dark:text-blue-300'
                          : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {opt.desc}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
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
            <div className="p-4 sm:p-5 bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200/90 dark:border-slate-800 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                {profilePhoto ? (
                  <img
                    src={profilePhoto.dataUrl}
                    alt="Profile preview"
                    className="w-16 h-16 rounded-2xl object-cover object-top ring-2 ring-[#1D4ED8]/30 shrink-0 bg-white dark:bg-[#111827]"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-400 dark:text-slate-500 shrink-0">
                    <Camera className="w-6 h-6" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">{t.tutorPhotoLabel}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                    {profilePhoto
                      ? `${profilePhoto.fileName} (${formatFileSize(profilePhoto.originalSizeBytes)})`
                      : t.tutorPhotoHint}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] cursor-pointer transition-colors whitespace-nowrap">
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
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>{t.removePhotoBtn}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* 02. Grades, Subjects & Places */}
          <div className="pt-7 border-t border-slate-200/80 dark:border-slate-800/80 space-y-6">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1D4ED8] dark:text-blue-400">
              <span className="font-mono-nums">02.</span>
              <span className="text-slate-900 dark:text-slate-100">Grades, Subjects & Places Covered</span>
            </div>

            {/* Grades Taught (KG 1 to G12) */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t.gradesTaughtLabel} *
                </label>
                <div className="flex flex-wrap items-center gap-2.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setGradesTaught([...GRADE_LEVELS])}
                    className="text-[#1D4ED8] dark:text-blue-400 hover:underline font-medium"
                  >
                    All (KG 1–G12)
                  </button>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <button
                    type="button"
                    onClick={() => setGradesTaught(['KG 1', 'KG 2', 'KG 3'])}
                    className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:underline"
                  >
                    KG 1–3
                  </button>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <button
                    type="button"
                    onClick={() => setGradesTaught(['Grade 1', 'Grade 2', 'Grade 3', 'Grade 4'])}
                    className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:underline"
                  >
                    G1–4
                  </button>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <button
                    type="button"
                    onClick={() => setGradesTaught(['Grade 5', 'Grade 6', 'Grade 7', 'Grade 8'])}
                    className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:underline"
                  >
                    G5–8
                  </button>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <button
                    type="button"
                    onClick={() => setGradesTaught(['Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'])}
                    className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:underline"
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
                          ? 'bg-[#1D4ED8] text-white border-[#1D4ED8] shadow-xs'
                          : 'bg-[#F8FAFC] dark:bg-[#0B1120] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-white dark:hover:bg-slate-800'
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
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t.subjectsLabel} *
                  </label>
                  <span className="font-mono-nums text-[11px] font-semibold text-[#1D4ED8] dark:text-blue-400">
                    {subjects.length}/12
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
                          const disabled = !selected && subjects.length >= 12;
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

              <div className="grid grid-cols-3 gap-3">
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
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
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
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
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
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t.villagesCoveredLabel} *
                </label>
                <span className="font-mono-nums text-[11px] font-semibold text-[#1D4ED8] dark:text-blue-400">
                  {villagesCovered.length}/12
                </span>
              </div>

              <div ref={placesDropdownRef} className="relative">
                <button
                  type="button"
                  onClick={() => setPlacesMenuOpen((prev) => !prev)}
                  aria-expanded={placesMenuOpen}
                  aria-haspopup="listbox"
                  className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm bg-[#F8FAFC] dark:bg-[#0B1120] hover:bg-white dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl text-left transition-colors focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
                >
                  <span className="truncate text-slate-800 dark:text-slate-200">
                    {villagesCovered.length > 0
                      ? villagesCovered.join(', ')
                      : 'Select places or write your village...'}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0 transition-transform ${
                      placesMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {placesMenuOpen && (
                  <div className="absolute z-20 left-0 right-0 mt-1.5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden">
                    <ul
                      className="divide-y divide-slate-100 dark:divide-slate-800/80 max-h-56 overflow-y-auto"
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
                                  : 'cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/80'
                              }`}
                            >
                              <span className="flex items-center gap-2.5 text-slate-800 dark:text-slate-200 font-medium">
                                <input
                                  type="checkbox"
                                  checked={selected}
                                  disabled={disabled}
                                  onChange={() => toggleVillage(placeName)}
                                  className="w-4 h-4 rounded border-slate-300 dark:border-slate-700 text-[#1D4ED8] dark:text-blue-400 focus:ring-[#1D4ED8]"
                                />
                                <span>{placeName}</span>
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

                    <div className="p-2.5 bg-[#F8FAFC] dark:bg-[#0B1120] border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2">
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
                        className="flex-1 min-w-[160px] px-2.5 py-1.5 text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
                      />
                      <button
                        type="button"
                        onClick={addCustomVillage}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPlacesMenuOpen(false)}
                        className="px-2.5 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] shrink-0"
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
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#1D4ED8] dark:text-blue-400 bg-blue-50 dark:bg-blue-950/45 border border-blue-200/80 dark:border-blue-800/80 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors"
                    >
                      <span>{v}</span>
                      <X className="w-3 h-3" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Weekly Availability Grid */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t.availabilityLabel}
                </label>
                <span className="font-mono-nums text-[11px] text-slate-500 dark:text-slate-400">
                  {weeklyAvailability.length}/21 slots
                </span>
              </div>
              <div className="p-3 bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800/80 rounded-xl">
                <TutorAvailabilityGrid
                  t={t}
                  selectedSlots={weeklyAvailability}
                  onChange={setWeeklyAvailability}
                />
              </div>
            </div>

            {/* Optional Demo Clip & Handwriting Sample */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  30–60s Demo Lesson Clip URL (optional)
                </label>
                <input
                  type="url"
                  maxLength={300}
                  value={demoVideoUrl}
                  onChange={(e) => setDemoVideoUrl(e.target.value)}
                  placeholder="https://youtube.com/watch?v=... or Google Drive link"
                  className={inputClass}
                />
                {demoVideoUrl.trim() && !isSafeHttpsUrl(demoVideoUrl.trim()) && (
                  <p className="mt-1 text-[11px] text-rose-600 dark:text-rose-400">
                    Please enter a valid https:// link.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Handwriting / Sample Worksheet Photo (optional)
                </label>
                <label className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs bg-[#F8FAFC] dark:bg-[#0B1120] border border-dashed border-slate-300 dark:border-slate-700 rounded-xl cursor-pointer hover:border-[#1D4ED8] dark:hover:border-blue-500">
                  <span className="truncate text-slate-700 dark:text-slate-300">
                    {handwritingSample
                      ? `Attached: ${handwritingSample.fileName}`
                      : 'Upload neat notes or worksheet photo'}
                  </span>
                  <Upload className="w-4 h-4 text-slate-400 shrink-0" />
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
                        setHandwritingSample(processed);
                        setErrorMsg(null);
                      } catch (err) {
                        setErrorMsg(
                          err instanceof Error ? err.message : 'Could not load handwriting sample.'
                        );
                      }
                    }}
                  />
                </label>
              </div>
            </div>
          </div>

          {/* 03. Private Contact, National ID & CV */}
          <div className="pt-7 border-t border-slate-200/80 dark:border-slate-800/80 space-y-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1D4ED8] dark:text-blue-400">
              <span className="font-mono-nums">03.</span>
              <span className="text-slate-900 dark:text-slate-100">Private Contact, Mandatory National ID & CV</span>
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
                  placeholder="Sub-city, Kebele / Woreda"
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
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
                    onChange={(e) => handleFile(e, 'id')}
                    className="hidden"
                  />
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  {t.cvUploadLabel} *
                </label>
                <label
                  className={`flex flex-col items-center justify-center p-5 border border-dashed rounded-xl cursor-pointer transition-all ${
                    cvUpload
                      ? 'bg-blue-50/50 dark:bg-blue-950/35 border-[#1D4ED8]/60'
                      : 'bg-[#F8FAFC] dark:bg-[#0B1120] border-slate-300 dark:border-slate-700 hover:border-[#1D4ED8] dark:hover:border-blue-500 hover:bg-blue-50/20 dark:hover:bg-blue-950/30'
                  }`}
                >
                  {cvUpload ? (
                    <CheckCircle2 className="w-5 h-5 text-[#1D4ED8] dark:text-blue-400 mb-1.5" />
                  ) : (
                    <Upload className="w-5 h-5 text-slate-400 dark:text-slate-500 mb-1.5" />
                  )}
                  <span className="text-xs font-medium text-slate-800 dark:text-slate-200 text-center break-all">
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

          <div className="pt-6 border-t border-slate-200/80 dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xl leading-relaxed">{t.noPaymentNote}</p>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-3 text-sm font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] disabled:opacity-60 transition-all shadow-sm hover:-translate-y-[1px] whitespace-nowrap shrink-0"
            >
              {submitting ? t.submitting : t.submitTutorBtn}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
};
