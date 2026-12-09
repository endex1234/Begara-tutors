import React, { useState } from 'react';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { ArrowLeft, CheckCircle2, Upload, AlertCircle } from 'lucide-react';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { formatGradeLabel, type TranslationDict } from '../i18n/translations';
import {
  GRADE_LEVELS,
  SUBJECT_OPTIONS,
  VILLAGE_SUGGESTIONS,
  type GradeLevel,
  type Language,
} from '../types';
import { generateSafeId, processDocumentUpload, type ProcessedUpload } from '../utils/fileUpload';

interface ParentApplicationFormProps {
  t: TranslationDict;
  lang: Language;
  user: User | null;
  onSignIn: () => void;
  onSuccess: () => void;
  onBack?: () => void;
  onSwitchRole?: () => void;
}

export const ParentApplicationForm: React.FC<ParentApplicationFormProps> = ({
  t,
  lang,
  user,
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
  const [village, setVillage] = useState('');
  const [placeChoice, setPlaceChoice] = useState('');
  const [city, setCity] = useState('Addis Ababa');
  const [budgetMin, setBudgetMin] = useState(150);
  const [budgetMax, setBudgetMax] = useState(350);
  const [scheduleNote, setScheduleNote] = useState('');
  const [notes, setNotes] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState(user?.email || '');
  const [exactAddress, setExactAddress] = useState('');
  const [nationalIdNumber, setNationalIdNumber] = useState('');
  const [nationalIdUpload, setNationalIdUpload] = useState<ProcessedUpload | null>(null);
  const [studentPhotoUpload, setStudentPhotoUpload] = useState<ProcessedUpload | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  const toggleSubject = (subj: string) => {
    setSubjects((prev) => {
      if (prev.includes(subj)) {
        return prev.length > 1 ? prev.filter((s) => s !== subj) : prev;
      }
      if (prev.length >= 8) return prev;
      return [...prev, subj];
    });
  };

  const handleFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'id' | 'student'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const processed = await processDocumentUpload(file);
      if (target === 'id') setNationalIdUpload(processed);
      else setStudentPhotoUpload(processed);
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

    setSubmitting(true);
    const reqId = generateSafeId('req');

    try {
      const batch = writeBatch(db);
      const reqRef = doc(db, 'parents', reqId);
      const privRef = doc(db, 'privateDocuments', reqId);

      batch.set(reqRef, {
        ownerId: user.uid,
        parentFirstName: (parentFirstName.trim() || user.displayName || 'Parent').slice(0, 80),
        studentName: studentName.trim().slice(0, 80),
        isBabyOrToddler,
        gradeLevel,
        subjects: subjects.slice(0, 8),
        village: village.trim().slice(0, 100),
        city: (city.trim() || 'Addis Ababa').slice(0, 60),
        budgetMin: Math.max(50, Math.min(10000, Number(budgetMin) || 150)),
        budgetMax: Math.max(Number(budgetMin) || 150, Math.min(20000, Number(budgetMax) || 350)),
        scheduleNote: scheduleNote.trim().slice(0, 240),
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
        studentPhotoDataUrl: studentPhotoUpload?.dataUrl || '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      setSubmittedId(reqId);
      setStudentName('');
      setVillage('');
      setPlaceChoice('');
      setNotes('');
      setNationalIdUpload(null);
      setStudentPhotoUpload(null);
      onSuccess();
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, `parents/${reqId}`);
      } catch (wrapped) {
        setErrorMsg(wrapped instanceof Error ? wrapped.message : 'Submission failed.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="parent-apply" className="py-10 lg:py-14 bg-white border-b border-slate-200">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {(onBack || onSwitchRole) && (
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-6 border-b border-slate-200">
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
                className="text-xs sm:text-sm font-semibold text-[#0F766E] hover:underline"
              >
                {t.heroSecondaryCta}
              </button>
            )}
          </div>
        )}

        <div className="space-y-2 mb-8">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            {t.parentFormTitle}
          </h2>
          <p className="text-sm sm:text-base text-slate-600">{t.parentFormSubtitle}</p>
        </div>

        {!user && (
          <div className="mb-6 p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-slate-700">{t.signInRequiredBanner}</p>
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] whitespace-nowrap shrink-0"
            >
              {t.signIn}
            </button>
          </div>
        )}

        {submittedId && (
          <div className="mb-6 p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-3 text-sm text-emerald-900">
            <CheckCircle2 className="w-5 h-5 text-[#0F766E] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Application submitted for coordinator National ID review.</p>
              <p className="text-xs text-emerald-800 mt-1">
                Reference ID: <span className="font-mono-nums">{submittedId}</span>. Endalamaw Yemataw will review your National ID before opening your request for matches.
              </p>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3 text-sm text-red-900">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <p className="break-words">{errorMsg}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-8 bg-[#F8FAFC] border border-slate-200 rounded-xl p-6 sm:p-8">
          {/* Student & Grade */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {t.parentFirstNameLabel} *
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={parentFirstName}
                onChange={(e) => setParentFirstName(e.target.value)}
                placeholder="e.g., Tigist Alemu"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {t.studentNameLabel} *
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="e.g., Dawit (Age 4) or Meron"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {t.gradeLevelLabel} *
              </label>
              <select
                value={gradeLevel}
                onChange={(e) => setGradeLevel(e.target.value as GradeLevel)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
              >
                {GRADE_LEVELS.map((g) => (
                  <option key={g} value={g}>
                    {formatGradeLabel(g, lang)}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2.5 text-sm text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isBabyOrToddler}
                  onChange={(e) => {
                    setIsBabyOrToddler(e.target.checked);
                    if (e.target.checked) setGradeLevel('KG 1');
                  }}
                  className="w-4 h-4 rounded border-slate-300 text-[#0F766E] focus:ring-[#0F766E]"
                />
                <span>{t.isBabyLabel}</span>
              </label>
            </div>
          </div>

          {/* Subjects */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              {t.subjectsLabel} * (max 8)
            </label>
            <div className="flex flex-wrap gap-2">
              {SUBJECT_OPTIONS.map((subj) => {
                const selected = subjects.includes(subj);
                return (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => toggleSubject(subj)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                      selected
                        ? 'bg-[#0F766E] text-white border-[#0F766E]'
                        : 'bg-white text-slate-700 border-slate-300 hover:border-slate-400'
                    }`}
                  >
                    {subj}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Village & Budget */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="sm:col-span-2 space-y-2.5">
              <label className="block text-xs font-semibold text-slate-700">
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
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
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
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
                />
              )}
            </div>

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
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t.hourlyMinLabel}
                </label>
                <input
                  type="number"
                  required
                  min={50}
                  max={10000}
                  value={budgetMin}
                  onChange={(e) => setBudgetMin(Number(e.target.value))}
                  className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg font-mono-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t.hourlyMaxLabel}
                </label>
                <input
                  type="number"
                  required
                  min={50}
                  max={20000}
                  value={budgetMax}
                  onChange={(e) => setBudgetMax(Number(e.target.value))}
                  className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg font-mono-nums"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {t.scheduleLabel}
              </label>
              <input
                type="text"
                maxLength={240}
                value={scheduleNote}
                onChange={(e) => setScheduleNote(e.target.value)}
                placeholder="e.g., Mon, Wed, Fri · 4:00 PM – 5:30 PM"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {t.notesLabel}
              </label>
              <input
                type="text"
                maxLength={600}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Reading readiness, homework help, gentle approach..."
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          {/* Private Contact & Mandatory National ID */}
          <div className="pt-6 border-t border-slate-200 space-y-5">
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
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg font-mono-nums"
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
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg"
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
                  placeholder="Sub-city, Woreda, landmark near home"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg"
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
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg font-mono-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t.nationalIdUploadLabel} *
                </label>
                <label className="flex flex-col items-center justify-center p-4 bg-white border border-dashed border-slate-300 rounded-lg cursor-pointer hover:border-[#0F766E] transition-colors">
                  <Upload className="w-5 h-5 text-slate-500 mb-1.5" />
                  <span className="text-xs font-medium text-slate-800 text-center">
                    {nationalIdUpload ? nationalIdUpload.fileName : t.nationalIdRequiredHint}
                  </span>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={(e) => handleFileChange(e, 'id')}
                    className="hidden"
                  />
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t.studentPhotoLabel}
                </label>
                <label className="flex flex-col items-center justify-center p-4 bg-white border border-dashed border-slate-300 rounded-lg cursor-pointer hover:border-[#0F766E] transition-colors">
                  <Upload className="w-5 h-5 text-slate-500 mb-1.5" />
                  <span className="text-xs font-medium text-slate-800 text-center">
                    {studentPhotoUpload ? studentPhotoUpload.fileName : 'JPG / PNG (optional)'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFileChange(e, 'student')}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs text-slate-600 max-w-xl">{t.noPaymentNote}</p>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-3 text-sm font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              {submitting ? t.submitting : t.submitParentBtn}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
};
