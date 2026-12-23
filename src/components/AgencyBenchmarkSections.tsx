import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Compass,
  Globe2,
  GraduationCap,
  Laptop,
  MapPin,
  Minus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import {
  ETHIOPIAN_CITIES,
  SAMPLE_TUTOR,
  SUBJECT_OPTIONS,
  type Language,
  type TutorProfile,
  type TutorReview,
} from '../types';
import { computeTutorFit } from '../utils/tutorMatcher';
import { formatGradeRangeSummary } from '../i18n/translations';

export type DirectoryGradeBand = 'all' | 'kg' | 'g1_4' | 'g5_8' | 'g9_12';
export type DirectoryModeFilter = 'all' | 'home' | 'online' | 'both';

export interface DirectoryFilterPayload {
  subject?: string;
  city?: string;
  gradeBand?: DirectoryGradeBand;
  mode?: DirectoryModeFilter;
  maxRate?: string;
  nonce: number;
}

const BAND_GRADES: Record<Exclude<DirectoryGradeBand, 'all'>, readonly string[]> = {
  kg: ['KG 1', 'KG 2', 'KG 3'],
  g1_4: ['Grade 1', 'Grade 2', 'Grade 3', 'Grade 4'],
  g5_8: ['Grade 5', 'Grade 6', 'Grade 7', 'Grade 8'],
  g9_12: ['Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'],
};

const BAND_REPRESENTATIVE_GRADE: Record<Exclude<DirectoryGradeBand, 'all'>, string> = {
  kg: 'KG 2',
  g1_4: 'Grade 3',
  g5_8: 'Grade 7',
  g9_12: 'Grade 12',
};

const QUICK_SUBJECTS = [
  'Mathematics',
  'English',
  'Physics',
  'Chemistry',
  'Biology',
  'Amharic',
  'Early Childhood & Phonics',
  'ICT & Coding',
  'General Science',
  'Economics',
] as const;

const BUDGET_PRESETS = [
  { value: '', labelEn: 'Any rate', labelAm: 'ማንኛውም ዋጋ' },
  { value: '250', labelEn: 'Up to 250 ETB/hr', labelAm: 'እስከ 250 ብር/ሰ' },
  { value: '400', labelEn: 'Up to 400 ETB/hr', labelAm: 'እስከ 400 ብር/ሰ' },
  { value: '600', labelEn: 'Up to 600 ETB/hr', labelAm: 'እስከ 600 ብር/ሰ' },
  { value: '900', labelEn: 'Up to 900 ETB/hr', labelAm: 'እስከ 900 ብር/ሰ' },
] as const;

interface TutorMatchQuizSectionProps {
  lang: Language;
  tutors: TutorProfile[];
  reviews: TutorReview[];
  onApplyFilter: (filter: Omit<DirectoryFilterPayload, 'nonce'>) => void;
  onRequestTrialWithTutor: (tutor: TutorProfile) => void;
  onProposeWithTutor: (tutor: TutorProfile) => void;
  onGoParentForm: () => void;
}

export const TutorMatchQuizSection: React.FC<TutorMatchQuizSectionProps> = ({
  lang,
  tutors,
  reviews,
  onApplyFilter,
  onRequestTrialWithTutor,
  onProposeWithTutor,
  onGoParentForm,
}) => {
  const isAm = lang === 'am';
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [gradeBand, setGradeBand] = useState<DirectoryGradeBand>('all');
  const [mode, setMode] = useState<DirectoryModeFilter>('all');
  const [subject, setSubject] = useState<string>('');
  const [city, setCity] = useState<string>('all');
  const [area, setArea] = useState<string>('');
  const [maxRate, setMaxRate] = useState<string>('');

  const availableTutors = useMemo(() => {
    const hasSample = tutors.some((item) => item.id === SAMPLE_TUTOR.id);
    return hasSample ? tutors : [SAMPLE_TUTOR, ...tutors];
  }, [tutors]);

  const reviewStats = useMemo(() => {
    const map = new Map<string, { avg: number; count: number }>();
    for (const r of reviews) {
      const curr = map.get(r.tutorProfileId) || { avg: 0, count: 0 };
      const total = curr.avg * curr.count + r.rating;
      const count = curr.count + 1;
      map.set(r.tutorProfileId, { avg: total / count, count });
    }
    return map;
  }, [reviews]);

  const rankedMatches = useMemo(() => {
    const maxBudget = maxRate.trim() ? Number(maxRate) || undefined : undefined;
    const criteria = {
      gradeLevel: gradeBand !== 'all' ? BAND_REPRESENTATIVE_GRADE[gradeBand] : undefined,
      subject: subject || undefined,
      village: area.trim() || undefined,
      maxBudget,
    };

    const filtered = availableTutors.filter((tut) => {
      if (gradeBand !== 'all') {
        const teachesBand = tut.gradesTaught.some((g) => BAND_GRADES[gradeBand].includes(g));
        if (!teachesBand) return false;
      }
      if (mode !== 'all') {
        const tm = tut.tutoringMode || 'home';
        if (mode === 'home' && tm === 'online') return false;
        if (mode === 'online' && tm === 'home') return false;
      }
      if (subject && !tut.subjects.some((s) => s.toLowerCase() === subject.toLowerCase())) {
        return false;
      }
      if (city !== 'all') {
        const needle = city.toLowerCase().split(' ')[0];
        if (!tut.city.toLowerCase().includes(needle)) return false;
      }
      if (area.trim()) {
        const q = area.trim().toLowerCase();
        const areaHit =
          tut.villagesCovered.some((v) => v.toLowerCase().includes(q)) ||
          tut.city.toLowerCase().includes(q);
        if (!areaHit) return false;
      }
      if (maxBudget && tut.hourlyRateMin > maxBudget) {
        return false;
      }
      return true;
    });

    return filtered
      .map((tutor) => {
        const fit = computeTutorFit(tutor, criteria);
        return { tutor, fit };
      })
      .sort((a, b) => b.fit.score - a.fit.score);
  }, [availableTutors, gradeBand, mode, subject, city, area, maxRate]);

  const topThree = rankedMatches.slice(0, 3);
  const hasAnySelection =
    gradeBand !== 'all' || mode !== 'all' || subject !== '' || city !== 'all' || area.trim() !== '' || maxRate !== '';

  const resetQuiz = () => {
    setStep(1);
    setGradeBand('all');
    setMode('all');
    setSubject('');
    setCity('all');
    setArea('');
    setMaxRate('');
  };

  const handleOpenInDirectory = () => {
    onApplyFilter({
      gradeBand: gradeBand !== 'all' ? gradeBand : undefined,
      mode: mode !== 'all' ? mode : undefined,
      subject: subject || undefined,
      city: city !== 'all' ? city : area.trim() || undefined,
      maxRate: maxRate || undefined,
    });
  };

  const gradeOptions: { id: DirectoryGradeBand; title: string; sub: string }[] = [
    { id: 'kg', title: isAm ? 'KG 1–3' : 'KG 1–3', sub: isAm ? 'መሰረታዊ ንባብና ፎኒክስ' : 'Early childhood & phonics' },
    { id: 'g1_4', title: isAm ? 'ክፍል 1–4' : 'Grade 1–4', sub: isAm ? 'መሠረታዊ ሂሳብና ቋንቋ' : 'Foundational core skills' },
    { id: 'g5_8', title: isAm ? 'ክፍል 5–8' : 'Grade 5–8', sub: isAm ? '6ኛ እና 8ኛ ሚኒስትሪ' : 'Grade 6 & 8 Ministry prep' },
    { id: 'g9_12', title: isAm ? 'ክፍል 9–12' : 'Grade 9–12', sub: isAm ? 'ማትሪክ / EUEE እና IGCSE' : 'Matric / EUEE & IGCSE' },
    { id: 'all', title: isAm ? 'ማንኛውም ክፍል' : 'Any Grade', sub: isAm ? 'ሁሉንም መምህራን አሳይ' : 'Show all verified tutors' },
  ];

  const modeOptions: { id: DirectoryModeFilter; label: string; desc: string }[] = [
    { id: 'all', label: isAm ? 'ሁሉም ዓይነት' : 'Home or Online', desc: isAm ? 'ተለዋዋጭ አማራጭ' : 'Show every format' },
    { id: 'home', label: isAm ? 'ቤት ለቤት' : 'Home-to-Home', desc: isAm ? 'መምህር ወደ ቤት ይመጣል' : 'In-person at your home' },
    { id: 'online', label: isAm ? 'ኦንላይን 1-ለ-1' : 'Online 1-to-1', desc: isAm ? 'ከየትኛውም ከተማ' : 'Live video nationwide' },
  ];

  const cityChoices = ETHIOPIAN_CITIES.filter((c) => c !== 'Other').slice(0, 20);

  return (
    <section
      id="quick-match"
      className="py-12 lg:py-16 bg-white dark:bg-[#0F172A] border-b border-slate-200 dark:border-slate-800 scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8] dark:text-blue-400">
              {isAm ? 'ፈጣን አጋጣሚ መፈለጊያ' : 'Quick Match Finder'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 tracking-tight text-balance">
              {isAm
                ? 'በ3 ቀላል እርምጃዎች ለልጅዎ ተስማሚውን መምህር ያግኙ'
                : 'Shortlist verified tutors in three quick steps'}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
              {isAm
                ? 'ምዝገባ ሳያስፈልግ በክፍል፣ በትምህርት ዓይነት፣ በቦታ እና በበጀት መሠረት ከተረጋገጡ መምህራን ጋር ወዲያውኑ ያነፃፅሩ።'
                : 'Filter our live verified tutor directory by grade, learning mode, location, and hourly budget before booking a trial.'}
            </p>
          </div>
          {hasAnySelection && (
            <button
              type="button"
              onClick={resetQuiz}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors self-start md:self-auto whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isAm ? 'እንደገና ጀምር' : 'Reset'}</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Guided 3-step controls */}
          <div className="lg:col-span-6 bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
            {/* Step tabs */}
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-200/70 dark:bg-slate-800/80 rounded-xl">
              {[
                { id: 1 as const, label: isAm ? '1. ክፍል' : '1. Grade' },
                { id: 2 as const, label: isAm ? '2. ትምህርት' : '2. Subject' },
                { id: 3 as const, label: isAm ? '3. ቦታና ዋጋ' : '3. Area & Rate' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStep(item.id)}
                  className={`py-2 px-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 ${
                    step === item.id
                      ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {step === 1 && (
              <div className="space-y-3">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {isAm ? 'የተማሪው የክፍል ደረጃ ምንድነው?' : 'Which grade level is the learner in?'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {gradeOptions.map((opt) => {
                    const active = gradeBand === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setGradeBand(opt.id);
                          setStep(2);
                        }}
                        className={`text-left p-3.5 rounded-xl border transition-colors ${
                          active
                            ? 'bg-blue-50 dark:bg-blue-950/40 border-[#1D4ED8] dark:border-blue-500 text-slate-900 dark:text-white'
                            : 'bg-white dark:bg-[#111827] border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        <div className="text-sm font-bold">{opt.title}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{opt.sub}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {isAm ? 'የትምህርት አሰጣጥ ሁኔታ' : 'Preferred tutoring mode'}
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {modeOptions.map((opt) => {
                      const active = mode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setMode(opt.id)}
                          className={`p-2.5 rounded-xl border text-left transition-colors ${
                            active
                              ? 'bg-blue-50 dark:bg-blue-950/40 border-[#1D4ED8] dark:border-blue-500'
                              : 'bg-white dark:bg-[#111827] border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                          }`}
                        >
                          <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{opt.label}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                            {opt.desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="quiz-subject-select"
                    className="block text-sm font-semibold text-slate-900 dark:text-slate-100"
                  >
                    {isAm ? 'ዋና የትምህርት ዓይነት' : 'Primary subject'}
                  </label>
                  <select
                    id="quiz-subject-select"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
                  >
                    <option value="">{isAm ? 'ሁሉም የትምህርት ዓይነቶች' : 'Any subject'}</option>
                    {SUBJECT_OPTIONS.filter((s) => s !== 'Other').map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {QUICK_SUBJECTS.map((subj) => {
                      const active = subject === subj;
                      return (
                        <button
                          key={subj}
                          type="button"
                          onClick={() => setSubject(active ? '' : subj)}
                          className={`px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors ${
                            active
                              ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                              : 'bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                          }`}
                        >
                          {subj}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  >
                    {isAm ? 'ተመለስ' : 'Back'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>{isAm ? 'ቀጣይ፡ ቦታና ዋጋ' : 'Next: Area & Rate'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="quiz-city-select"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      {isAm ? 'ከተማ' : 'City'}
                    </label>
                    <select
                      id="quiz-city-select"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
                    >
                      <option value="all">{isAm ? 'ሁሉም ከተሞች' : 'All Cities'}</option>
                      {cityChoices.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="quiz-area-input"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      {isAm ? 'ሰፈር / መንደር (አማራጭ)' : 'Neighborhood (optional)'}
                    </label>
                    <input
                      id="quiz-area-input"
                      type="text"
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                      placeholder={isAm ? 'ለምሳሌ፡ ጀሞ፣ ቦሌ፣ አያት' : 'e.g. Jemo, Bole, Ayat'}
                      className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {isAm ? 'ከፍተኛ የሰዓት ዋጋ (ብር)' : 'Maximum hourly budget (ETB)'}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {BUDGET_PRESETS.map((preset) => {
                      const active = maxRate === preset.value;
                      return (
                        <button
                          key={preset.value || 'any'}
                          type="button"
                          onClick={() => setMaxRate(preset.value)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors tabular-nums ${
                            active
                              ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                              : 'bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                          }`}
                        >
                          {isAm ? preset.labelAm : preset.labelEn}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  >
                    {isAm ? 'ተመለስ' : 'Back'}
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenInDirectory}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>
                      {isAm
                        ? `ሁሉንም (${rankedMatches.length}) በዝርዝሩ ውስጥ እይ`
                        : `View all ${rankedMatches.length} in directory`}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Quiet active selection summary */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {isAm ? 'ምርጫዎ፡' : 'Active:'}
              </span>
              <span>
                {gradeBand === 'all' ? (isAm ? 'ሁሉም ክፍሎች' : 'All grades') : gradeBand.toUpperCase().replace('_', '–')}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {mode === 'all'
                  ? isAm ? 'ቤት ወይም ኦንላይን' : 'Home or online'
                  : mode === 'home'
                    ? isAm ? 'ቤት ለቤት' : 'Home-to-home'
                    : isAm ? 'ኦንላይን' : 'Online'}
              </span>
              {subject && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-slate-800 dark:text-slate-200 font-medium">{subject}</span>
                </>
              )}
              {city !== 'all' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{city}</span>
                </>
              )}
              {maxRate && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">≤ {maxRate} ETB/hr</span>
                </>
              )}
            </div>
          </div>

          {/* Right: Live ranked matches from real directory */}
          <div className="lg:col-span-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {isAm ? 'ቀጥታ የተመረጡ መምህራን' : 'Top matching verified tutors'}
              </h3>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                {rankedMatches.length} {isAm ? 'ውጤቶች' : rankedMatches.length === 1 ? 'match' : 'matches'}
              </span>
            </div>

            {topThree.length === 0 ? (
              <div className="bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center space-y-3">
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  {isAm
                    ? 'በዚህ ምርጫ ወዲያውኑ የተዘጋጀ መምህር አልተገኘም።'
                    : 'No listed tutor currently matches every selected filter.'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  {isAm
                    ? 'ፍላጎትዎን በነፃ ይመዝግቡ እና አስተባባሪያችን በአቅራቢያዎ ካሉ የተረጋገጡ መምህራን ጋር ያገናኝዎታል።'
                    : 'Post a free parent request and our coordinator will match you with screened tutors covering your area and schedule.'}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onGoParentForm}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>{isAm ? 'ነፃ ጥያቄ ያስገቡ' : 'Post a free request'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={resetQuiz}
                    className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                  >
                    {isAm ? 'ማጣሪያ አጽዳ' : 'Clear filters'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-2xl bg-white dark:bg-[#111827] overflow-hidden">
                {topThree.map(({ tutor, fit }) => {
                  const stat = reviewStats.get(tutor.id);
                  return (
                    <div key={tutor.id} className="p-4 sm:p-5 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                              {tutor.fullName}
                            </h4>
                            <span className="text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 tabular-nums">
                              {fit.score}% fit
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                            {tutor.city}
                            {tutor.villagesCovered.length > 0 ? ` · ${tutor.villagesCovered.slice(0, 2).join(', ')}` : ''}
                            {' · '}
                            {formatGradeRangeSummary(tutor.gradesTaught, lang)}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                            {tutor.hourlyRateMin}–{tutor.hourlyRateMax}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">ETB/hr</div>
                        </div>
                      </div>

                      <div className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span>{tutor.subjects.slice(0, 3).join(', ')}</span>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                        <span className="tabular-nums">{tutor.experienceYears} yrs exp</span>
                        {stat && (
                          <>
                            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                            <span className="tabular-nums font-medium text-amber-700 dark:text-amber-400">
                              {stat.avg.toFixed(1)}/5 ({stat.count})
                            </span>
                          </>
                        )}
                        {tutor.nationalIdVerified && tutor.cvVerified && (
                          <>
                            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                            <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                              {isAm ? 'መታወቂያና CV ተረጋግጧል' : 'ID & CV verified'}
                            </span>
                          </>
                        )}
                      </div>

                      {fit.reasons.length > 0 && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {isAm ? 'የሚስማማበት፡ ' : 'Matches: '}
                          {fit.reasons.slice(0, 3).join(' · ')}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => onRequestTrialWithTutor(tutor)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0"
                        >
                          <span>{isAm ? 'የሙከራ ክፍለ-ጊዜ ጠይቅ' : 'Request Trial'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onProposeWithTutor(tutor)}
                          className="px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
                        >
                          {isAm ? 'አጋጣሚ ጠይቅ' : 'Propose Match'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {topThree.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 pt-1">
                <span>
                  {isAm
                    ? 'ሁሉም መምህራን ሳይመደቡ በፊት የፋይዳ መታወቂያና CV ይመረመራሉ።'
                    : 'Every match stays coordinator-reviewed with our Free Replacement Guarantee.'}
                </span>
                <button
                  type="button"
                  onClick={handleOpenInDirectory}
                  className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
                >
                  <span>{isAm ? 'ሙሉ ዝርዝሩን ክፈት' : 'Compare in full directory'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

interface CurriculumTracksSectionProps {
  lang: Language;
  onSelectTrackFilter: (filter: Omit<DirectoryFilterPayload, 'nonce'>) => void;
  onGoLearnOnline: () => void;
  onGoParentForm: () => void;
}

export const CurriculumTracksSection: React.FC<CurriculumTracksSectionProps> = ({
  lang,
  onSelectTrackFilter,
  onGoLearnOnline,
  onGoParentForm,
}) => {
  const isAm = lang === 'am';

  const tracks = [
    {
      num: '01',
      title: isAm ? '12ኛ ክፍል ማትሪክ / EUEE ዝግጅት' : 'Grade 12 Matric / EUEE Preparation',
      meta: isAm ? 'ተፈጥሮ እና ማህበራዊ ሳይንስ · ቤት ወይም ኦንላይን' : 'Natural & Social Science · Home or Online',
      desc: isAm
        ? 'ያለፉ ብሔራዊ ፈተናዎች፣ የሰዓት ገደብ ያላቸው ልምምዶች እና ከፍተኛ ውጤት ላይ ያተኮረ የሂሳብ፣ ፊዚክስ፣ ኬሚስትሪ፣ ባዮሎጂ፣ እንግሊዝኛ እና ኢኮኖሚክስ ትምህርት።'
        : 'Focused exam coaching across Mathematics, Physics, Chemistry, Biology, English, and Economics with past-paper walkthroughs and weekly progress tracking.',
      cta: isAm ? 'የማትሪክ መምህራንን እይ' : 'Find Matric tutors',
      icon: GraduationCap,
      featured: true,
      action: () => onSelectTrackFilter({ gradeBand: 'g9_12', subject: 'Mathematics' }),
    },
    {
      num: '02',
      title: isAm ? '6ኛ እና 8ኛ ክፍል ሚኒስትሪ ዝግጅት' : 'Grade 6 & Grade 8 Ministry Exams',
      meta: isAm ? 'ብሔራዊ ፈተና · የግል ክትትል' : 'Regional & national milestones',
      desc: isAm
        ? 'ተማሪዎች ዋና ዋና ፅንሰ-ሀሳቦችን በግልጽ እንዲረዱ እና የመፈተኛ ዘዴዎችን እንዲለማመዱ የተዘጋጀ ድጋፍ።'
        : 'Structured revision plans strengthening core Math, English, and General Science mastery ahead of Ministry exams.',
      cta: isAm ? 'መምህራንን አጣራ' : 'Browse Grade 5–8',
      icon: BookOpen,
      featured: false,
      action: () => onSelectTrackFilter({ gradeBand: 'g5_8' }),
    },
    {
      num: '03',
      title: isAm ? 'ዓለም አቀፍ ሥርዓተ-ትምህርት (IGCSE / IB / SAT)' : 'International: IGCSE, Cambridge, IB & SAT',
      meta: isAm ? 'እንግሊዝኛ ቋንቋ · ኦንላይን ወይም ቤት ለቤት' : 'Addis international schools & diaspora',
      desc: isAm
        ? 'በአዲስ አበባ ላሉ ዓለም አቀፍ ትምህርት ቤቶች ተማሪዎች እና SAT/IELTS ለሚዘጋጁ የግል መምህራን።'
        : 'Bilingual mentors experienced with Cambridge/IGCSE, IB coursework, SAT quantitative/verbal prep, and academic writing.',
      cta: isAm ? 'መምህራንን እይ' : 'Explore English & Math',
      icon: Globe2,
      featured: false,
      action: () => onSelectTrackFilter({ gradeBand: 'g9_12', subject: 'English' }),
    },
    {
      num: '04',
      title: isAm ? 'KG 1–3 መሠረታዊ ትምህርት እና ፎኒክስ' : 'KG 1–3 Early Childhood & Phonics',
      meta: isAm ? 'ታዳጊዎች · ትዕግስተኛ መምህራን' : 'Playful literacy & numeracy foundations',
      desc: isAm
        ? 'የፊደል ንባብ፣ የእጅ ጽሑፍ፣ ፎኒክስ እና የመጀመሪያ ደረጃ ቁጥር ፅንሰ-ሀሳቦችን በተግባር እና በእንክብካቤ።'
        : 'Patient early-years tutors guiding handwriting, reading fluency, phonics, and foundational numeracy at home.',
      cta: isAm ? 'የKG መምህራንን እይ' : 'Find KG tutors',
      icon: Sparkles,
      featured: false,
      action: () => onSelectTrackFilter({ gradeBand: 'kg', subject: 'Early Childhood & Phonics' }),
    },
    {
      num: '05',
      title: isAm ? 'ለዲያስፖራ ተማሪዎች አማርኛ እና እንግሊዝኛ' : 'Diaspora Bilingual Amharic & English',
      meta: isAm ? 'ኦንላይን 1-ለ-1 · ተለዋዋጭ ሰዓት' : 'Online 1-to-1 · Worldwide time zones',
      desc: isAm
        ? 'በውጭ ሀገር ለሚኖሩ ኢትዮጵያውያን ልጆች የአማርኛ ንባብ፣ ጽሑፍ፣ ንግግር እና የባህል ትምህርት።'
        : 'Live online Amharic reading, speaking, and writing lessons scheduled conveniently for Ethiopian families abroad.',
      cta: isAm ? 'የኦንላይን መምህራንን እይ' : 'Browse online tutors',
      icon: Compass,
      featured: false,
      action: () => onSelectTrackFilter({ mode: 'online', subject: 'Amharic' }),
    },
    {
      num: '06',
      title: isAm ? 'ICT፣ ኮዲንግ እና ነፃ የመማሪያ ግብዓቶች' : 'ICT, Coding & Free Study Library',
      meta: isAm ? 'ክፍል 1–12 · ምዝገባ ሳያስፈልግ' : 'Grades 1–12 · Open access without login',
      desc: isAm
        ? 'የኮምፒዩተር እና ኮዲንግ ትምህርት ከመማሪያ መጻሕፍት፣ የYouTube ቻናሎች እና የልምምድ መድረኮች ጋር።'
        : 'Combine practical ICT & Coding sessions with our free, Ethiopia-accessible Grades 1–12 textbook and practice hub.',
      cta: isAm ? 'ነፃ ግብዓቶችን ክፈት' : 'Open free resources',
      icon: Laptop,
      featured: true,
      action: onGoLearnOnline,
    },
  ];

  return (
    <section
      id="curriculum-tracks"
      className="py-12 lg:py-16 bg-white dark:bg-[#0F172A] border-b border-slate-200 dark:border-slate-800 scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8] dark:text-blue-400">
              {isAm ? 'የትምህርት እና የፈተና መስመሮች' : 'Exam & Curriculum Tracks'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 tracking-tight text-balance">
              {isAm
                ? 'ለእያንዳንዱ የፈተና እና የዕድገት ደረጃ የተዘጋጁ ፕሮግራሞች'
                : 'Built around the exams and curricula Ethiopian families care about'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onGoParentForm}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors self-start md:self-auto whitespace-nowrap shrink-0"
          >
            <span>{isAm ? 'ልዩ የጥናት እቅድ ጠይቅ' : 'Request custom study plan'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {tracks.map((track) => {
            const Icon = track.icon;
            return (
              <button
                key={track.num}
                type="button"
                onClick={track.action}
                className={`group text-left p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B1120] hover:bg-white dark:hover:bg-[#111827] hover:border-[#1D4ED8]/50 dark:hover:border-blue-500/60 transition-all flex flex-col justify-between gap-4 ${
                  track.featured ? 'lg:col-span-2' : 'lg:col-span-1'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-nums text-xs font-semibold text-slate-400 dark:text-slate-500">
                      {track.num}
                    </span>
                    <Icon className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 group-hover:text-[#1D4ED8] dark:group-hover:text-blue-400 transition-colors">
                      {track.title}
                    </h3>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {track.meta}
                    </p>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {track.desc}
                  </p>
                </div>

                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] dark:text-blue-400">
                  <span>{track.cta}</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};

interface AgencyComparisonSectionProps {
  lang: Language;
  onGoParentForm: () => void;
  onGoTutorForm: () => void;
  onGoLearnOnline: () => void;
}

type CellValue = { kind: 'yes' | 'partial' | 'no'; text: string };

export const AgencyComparisonSection: React.FC<AgencyComparisonSectionProps> = ({
  lang,
  onGoParentForm,
  onGoTutorForm,
  onGoLearnOnline,
}) => {
  const isAm = lang === 'am';

  const rows: {
    feature: string;
    birhan: CellValue;
    local: CellValue;
    global: CellValue;
  }[] = [
    {
      feature: isAm ? 'የመምህራን ማጣሪያ እና ማረጋገጫ' : 'Tutor identity & skill screening',
      birhan: {
        kind: 'yes',
        text: isAm ? 'ፋይዳ መታወቂያ + CV + AI እንግሊዝኛ ፈተና' : 'Fayda ID + CV + AI English Entrance Exam',
      },
      local: {
        kind: 'partial',
        text: isAm ? 'በብዛት CV ወይም ቃለ መጠይቅ ብቻ' : 'Usually informal CV or phone screen',
      },
      global: {
        kind: 'partial',
        text: isAm ? 'የመታወቂያ ምርመራ ብቻ (ያለ ሀገር ውስጥ ግምገማ)' : 'ID check only, no local syllabus check',
      },
    },
    {
      feature: isAm ? 'የኦንላይን 1-ለ-1 ኮሚሽን' : 'Online 1-to-1 agency commission',
      birhan: {
        kind: 'yes',
        text: isAm ? '0% ኮሚሽን (ቀጥታ ስምምነት)' : '0% commission on agreed hourly rate',
      },
      local: {
        kind: 'partial',
        text: isAm ? 'በአብዛኛው ቋሚ ወርሃዊ ቅናሽ' : 'Often ongoing monthly percentage cut',
      },
      global: {
        kind: 'no',
        text: isAm ? 'ከፍተኛ ኮሚሽን (በዶላር)' : 'Ongoing platform cut billed in USD',
      },
    },
    {
      feature: isAm ? 'የቤት ለቤት የአገልግሎት ክፍያ' : 'Home tutoring fee structure',
      birhan: {
        kind: 'yes',
        text: isAm ? 'የመጀመሪያ ወር አንድ ጊዜ ብቻ' : 'One-time first-month fee only',
      },
      local: {
        kind: 'partial',
        text: isAm ? 'ግልጽ ያልሆነ ወይም ተደጋጋሚ ክፍያ' : 'Often unlisted or recurring fees',
      },
      global: {
        kind: 'no',
        text: isAm ? 'በኢትዮጵያ የቤት ለቤት የለም' : 'No local in-home coverage in Ethiopia',
      },
    },
    {
      feature: isAm ? 'የክፍያ ግልጽነት እና ነፃ ሙከራ' : 'Trial & payment clarity',
      birhan: {
        kind: 'yes',
        text: isAm ? '3 ቀን ነፃ ሙከራ + 50 ብር በቴሌብር (ራስ-ሰር ክፍያ የለም)' : '3-day trial + manual Telebirr 50 ETB (no auto-charge)',
      },
      local: {
        kind: 'partial',
        text: isAm ? 'በእጅ ስምምነት / ደረሰኝ ያለ ስርዓት' : 'Off-platform cash without digital log',
      },
      global: {
        kind: 'no',
        text: isAm ? 'ዓለም አቀፍ ካርድ እና ራስ-ሰር እድሳት' : 'International card & auto-renewing plans',
      },
    },
    {
      feature: isAm ? 'ነፃ የክፍል 1–12 የጥናት ግብዓቶች' : 'Free Grades 1–12 study library',
      birhan: {
        kind: 'yes',
        text: isAm ? 'ያለ ምዝገባ ክፍት (መጻሕፍትና ቻናሎች)' : 'Included free, no login required',
      },
      local: {
        kind: 'no',
        text: isAm ? 'በብዛት አይቀርብም' : 'Rarely included',
      },
      global: {
        kind: 'no',
        text: isAm ? 'ለኢትዮጵያ ሥርዓተ-ትምህርት አይመጥንም' : 'Not mapped to Ethiopian curriculum',
      },
    },
    {
      feature: isAm ? 'ቋንቋዎች እና ሥርዓተ-ትምህርት' : 'Ethiopian languages & curriculum',
      birhan: {
        kind: 'yes',
        text: isAm ? 'አማርኛ፣ እንግሊዝኛ፣ ኦሮምኛ፣ ትግርኛ + IGCSE' : 'Amharic, English, Afaan Oromoo, Tigrigna + IGCSE',
      },
      local: {
        kind: 'yes',
        text: isAm ? 'የሀገር ውስጥ ቋንቋዎች ይኖራሉ' : 'Local languages in select cities',
      },
      global: {
        kind: 'no',
        text: isAm ? 'በብዛት እንግሊዝኛ ብቻ' : 'Mostly English-only marketplace',
      },
    },
    {
      feature: isAm ? 'የትምህርት ውጤት እና ሪፖርት' : 'Academic progress & parent reports',
      birhan: {
        kind: 'yes',
        text: isAm ? 'ውጤት /100፣ አማካይ እና የሂደት ግራፍ' : 'Subject scores /100, averages & progress chart',
      },
      local: {
        kind: 'no',
        text: isAm ? 'መደበኛ የውጤት መከታተያ የለም' : 'No built-in parent dashboard',
      },
      global: {
        kind: 'partial',
        text: isAm ? 'የክፍለ-ጊዜ ማስታወሻዎች ብቻ' : 'Session notes without grade tracking',
      },
    },
    {
      feature: isAm ? 'የመምህር መተካት ዋስትና' : 'Free replacement guarantee',
      birhan: {
        kind: 'yes',
        text: isAm ? 'ካልተመቸዎ በነፃ እንተካለን' : 'Included if a match is not the right fit',
      },
      local: {
        kind: 'partial',
        text: isAm ? 'በኤጀንሲው ውሳኔ ይለያያል' : 'Varies widely by broker',
      },
      global: {
        kind: 'partial',
        text: isAm ? 'በራስዎ መፈለግ ያስፈልጋል' : 'Parent must search and rebook alone',
      },
    },
  ];

  const vettingSteps = [
    {
      num: '01',
      title: isAm ? 'ፋይዳ መታወቂያ ምርመራ' : 'Fayda ID check',
      desc: isAm
        ? 'እያንዳንዱ መምህር በመንግስት መታወቂያ ማንነቱ ይረጋገጣል።'
        : 'Every applicant submits valid identification before listing approval.',
      icon: UserCheck,
    },
    {
      num: '02',
      title: isAm ? 'የትምህርት ማስረጃ እና CV' : 'Credential & CV review',
      desc: isAm
        ? 'የትምህርት ደረጃ፣ ልምድ እና የሚያስተምሩባቸው ትምህርቶች ይገመገማሉ።'
        : 'Degree, teaching experience, and covered subjects are reviewed manually.',
      icon: CheckCircle2,
    },
    {
      num: '03',
      title: isAm ? 'AI የእንግሊዝኛ ፈተና' : 'AI English entrance exam',
      desc: isAm
        ? '30 ጥያቄዎች ያሉት የሰዋስው፣ ንባብ፣ ጽሑፍ እና ማዳመጥ ፈተና።'
        : '30-question grammar, reading, writing, and listening evaluation.',
      icon: ShieldCheck,
    },
    {
      num: '04',
      title: isAm ? 'ክትትል እና ነፃ መተካት' : 'Supervised match & guarantee',
      desc: isAm
        ? 'የመጀመሪያውን ክፍለ-ጊዜ እና ውጤት እንከታተላለን፤ ካልተስማማ በነፃ እንተካለን።'
        : 'Coordinator-verified agreements backed by our free replacement guarantee.',
      icon: MapPin,
    },
  ];

  const renderCell = (cell: CellValue, emphasize?: boolean) => {
    const Icon = cell.kind === 'yes' ? Check : cell.kind === 'partial' ? Minus : X;
    const iconColor =
      cell.kind === 'yes'
        ? 'text-emerald-600 dark:text-emerald-400'
        : cell.kind === 'partial'
          ? 'text-amber-600 dark:text-amber-400'
          : 'text-slate-400 dark:text-slate-500';
    return (
      <div className="flex items-start gap-2">
        <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconColor}`} />
        <span
          className={`text-xs sm:text-sm leading-snug ${
            emphasize
              ? 'font-semibold text-slate-900 dark:text-slate-100'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          {cell.text}
        </span>
      </div>
    );
  };

  return (
    <section
      id="compare-agencies"
      className="py-12 lg:py-16 bg-[#F8FAFC] dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800 scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8] dark:text-blue-400">
              {isAm ? 'ለምን ብርሃን ቱተርስ?' : 'How We Compare'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 tracking-tight text-balance">
              {isAm
                ? 'ከሌሎች የሀገር ውስጥ እና ዓለም አቀፍ መድረኮች ጋር በግልጽ ያነፃፅሩ'
                : 'Built for Ethiopian families without hidden fees or guesswork'}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
              {isAm
                ? 'በሁሉም አምዶች ውስጥ የታዩት የብርሃን ቱተርስ አገልግሎቶች በቀጥታ በዚህ ድረ-ገጽ ላይ ይሰራሉ።'
                : 'Every Birhan Tutors capability below reflects a live feature on this platform today.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={onGoLearnOnline}
              className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              {isAm ? 'ነፃ ግብዓቶችን እይ' : 'Try free resources'}
            </button>
            <button
              type="button"
              onClick={onGoParentForm}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0"
            >
              <span>{isAm ? 'መምህር ጠይቅ' : 'Request a tutor'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Comparison Table */}
        <div className="overflow-x-auto bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl">
          <table className="w-full min-w-[700px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0F172A]">
                <th className="py-3.5 px-5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 w-[26%]">
                  {isAm ? 'አገልግሎት' : 'Capability'}
                </th>
                <th className="py-3.5 px-5 text-xs font-bold uppercase tracking-wider text-[#1D4ED8] dark:text-blue-400 bg-blue-50/60 dark:bg-blue-950/30 w-[28%]">
                  {isAm ? 'ብርሃን ቱተርስ' : 'Birhan Tutors'}
                </th>
                <th className="py-3.5 px-5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 w-[23%]">
                  {isAm ? 'የተለመዱ የሀገር ውስጥ ኤጀንሲዎች' : 'Typical Local Agencies'}
                </th>
                <th className="py-3.5 px-5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 w-[23%]">
                  {isAm ? 'ዓለም አቀፍ ኦንላይን መድረኮች' : 'Global Online Marketplaces'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {rows.map((row) => (
                <tr key={row.feature} className="align-top">
                  <td className="py-4 px-5 text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {row.feature}
                  </td>
                  <td className="py-4 px-5 bg-blue-50/35 dark:bg-blue-950/15">
                    {renderCell(row.birhan, true)}
                  </td>
                  <td className="py-4 px-5">{renderCell(row.local)}</td>
                  <td className="py-4 px-5">{renderCell(row.global)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* 4-Step Vetting & Safety Guarantee Strip */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              {isAm ? 'የ4-እርምጃ የመምህራን ማረጋገጫ ሂደት' : 'Four-step tutor vetting process'}
            </h3>
            <button
              type="button"
              onClick={onGoTutorForm}
              className="text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
            >
              {isAm ? 'መምህር ሆነው ይመዝገቡ →' : 'Apply as a verified tutor →'}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {vettingSteps.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.num}
                  className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono-nums text-xs font-semibold text-[#1D4ED8] dark:text-blue-400">
                      {step.num}
                    </span>
                    <Icon className="w-4 h-4 text-slate-400 dark:text-slate-500" />
                  </div>
                  <h4 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                    {step.title}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {step.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
