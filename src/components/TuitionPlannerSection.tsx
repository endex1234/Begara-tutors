import React, { useState } from 'react';
import { ArrowRight, BookOpen, Calculator, ShieldCheck } from 'lucide-react';
import homeTutoringSceneImg from '../assets/images/ethiopian_home_tutoring_scene_1797503864068.jpg';
import { TRANSLATIONS, type TranslationDict } from '../i18n/translations';
import type { Language } from '../types';

interface TuitionPlannerSectionProps {
  t: TranslationDict;
  lang: Language;
  onGoParentForm: () => void;
  onGoTutorForm: () => void;
}

type BandId = 'kg' | 'g1_4' | 'g5_8' | 'g9_12';

const GRADE_BANDS: { id: BandId; label: string; suggestedRate: number }[] = [
  { id: 'kg', label: 'KG 1–3', suggestedRate: 425 },
  { id: 'g1_4', label: 'G1–G4', suggestedRate: 450 },
  { id: 'g5_8', label: 'G5–G8', suggestedRate: 525 },
  { id: 'g9_12', label: 'G9–G12', suggestedRate: 650 },
];

export const TuitionPlannerSection: React.FC<TuitionPlannerSectionProps> = ({
  t,
  lang,
  onGoParentForm,
  onGoTutorForm,
}) => {
  const [selectedBand, setSelectedBand] = useState<BandId>('kg');
  const [tutoringMode, setTutoringMode] = useState<'home' | 'online'>('home');
  const [hourlyRate, setHourlyRate] = useState<number>(425);
  const [daysPerWeek, setDaysPerWeek] = useState<number>(3);
  const [hoursPerSession, setHoursPerSession] = useState<number>(1.5);
  const [childrenCount, setChildrenCount] = useState<number>(1);
  const [examExtraHours, setExamExtraHours] = useState<number>(0);
  const [imgError, setImgError] = useState<boolean>(false);

  const companionLang: Language = lang === 'en' ? 'am' : 'en';
  const tCompanion = TRANSLATIONS[companionLang];

  const handleSelectBand = (band: { id: BandId; suggestedRate: number }) => {
    setSelectedBand(band.id);
    setHourlyRate(band.suggestedRate);
  };

  const siblingMultiplier =
    childrenCount === 1 ? 1 : childrenCount === 2 ? 1.75 : 2.4; // 25% discount on 2nd, 35% on 3rd
  const siblingDiscountPct =
    childrenCount === 1 ? 0 : childrenCount === 2 ? 12 : 20;
  const weeklyHours = daysPerWeek * hoursPerSession;
  const monthlySessions = daysPerWeek * 4;
  const monthlyHours = weeklyHours * 4 + examExtraHours;
  const estimatedMonthlyEtb = Math.round(monthlyHours * hourlyRate * siblingMultiplier);
  const estimatedSemesterEtb = estimatedMonthlyEtb * 4;
  const reference12HourSalaryEtb = Math.round(hourlyRate * 12);
  const parentOneTimeCommissionEtb = tutoringMode === 'home' ? Math.round(reference12HourSalaryEtb * 0.1) : 0;
  const teacherOneTimeCommissionEtb = tutoringMode === 'home' ? Math.round(reference12HourSalaryEtb * 0.1) : 0;
  const suggestedTier =
    hourlyRate < 425
      ? 'Starter / University Tutor'
      : hourlyRate < 625
        ? 'Verified Experienced Tutor'
        : 'Senior Specialist / Exam Coach';

  const handleApplyDraft = () => {
    try {
      const bandLabel = GRADE_BANDS.find((b) => b.id === selectedBand)?.label || 'KG–G12';
      localStorage.setItem(
        'birhan_budget_draft',
        JSON.stringify({
          hourlyMin: Math.max(150, hourlyRate - 50),
          hourlyMax: Math.min(2000, hourlyRate + 50),
          daysPerWeek,
          hoursPerLesson: hoursPerSession,
          childrenCount,
          monthlyTotalEtb: estimatedMonthlyEtb,
          scheduleSummary: `${daysPerWeek} days/week · ${hoursPerSession} hrs/lesson (${childrenCount} ${
            childrenCount === 1 ? 'child' : 'children'
          })`,
          note: `Planned estimate for ${bandLabel}: ~${estimatedMonthlyEtb.toLocaleString()} ETB/month (${suggestedTier}${
            examExtraHours > 0 ? `, +${examExtraHours} exam hrs/mo` : ''
          }).`,
        })
      );
    } catch {
      // Ignore storage errors
    }
    onGoParentForm();
  };

  const trustPillars = [
    {
      num: '01.',
      title: 'National ID & CV Verified · መታወቂያ እና CV የተረጋገጠ',
      desc: 'Fayda / National IDs and tutor CVs are stored privately and verified by Coordinator Endalamaw prior to matching.',
    },
    {
      num: '02.',
      title: 'Coordinator-Only Messaging · ከአስተዳዳሪ ጋር ብቻ',
      desc: 'Parents and tutors communicate safely through the coordinator console — phone numbers and home addresses stay protected.',
    },
    {
      num: '03.',
      title: 'Clear First-Month-Only Commission · ግልጽ አንድ ጊዜ ብቻ ክፍያ',
      desc: 'Home-to-home matches carry a one-time 10% commission on the 12-hour salary (verified manually via Telebirr). Online tutoring is 0%.',
    },
  ];

  return (
    <section className="py-12 lg:py-16 bg-white dark:bg-[#111827] border-b border-slate-200 dark:border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          {/* Left Column: Authentic Home Tutoring Scene + Editorial Trust Pillars */}
          <div className="lg:col-span-6 flex flex-col justify-between gap-6">
            <div className="relative rounded-2xl overflow-hidden border border-slate-200/90 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 aspect-video">
              {!imgError ? (
                <img
                  src={homeTutoringSceneImg}
                  alt="Ethiopian home tutor mentoring a student at a study desk"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-emerald-950 via-slate-900 to-slate-800 flex flex-col items-center justify-center p-8 text-center text-white gap-3">
                  <BookOpen className="w-10 h-10 text-emerald-300" />
                  <p className="font-display text-base font-semibold">
                    Birhan Tutors · KG 1 – Grade 12 Home Tutoring
                  </p>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-transparent p-5">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>{t.brandName} · {tCompanion.brandName}</span>
                </div>
                <p className="text-sm font-medium text-white mt-1 leading-snug">
                  Safe one-on-one home instruction tailored to your neighborhood and schedule.
                </p>
              </div>
            </div>

            <div className="divide-y divide-slate-200/80 dark:divide-slate-800 border-t border-b border-slate-200/80 dark:border-slate-800/80">
              {trustPillars.map((item) => (
                <div key={item.num} className="py-4 flex items-baseline gap-3">
                  <span className="font-mono-nums text-xs font-bold text-[#1D4ED8] dark:text-blue-400 shrink-0">
                    {item.num}
                  </span>
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{item.title}</h3>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: Interactive Monthly Tuition & Schedule Planner */}
          <div className="lg:col-span-6 bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#1D4ED8] dark:text-blue-400">
                  <Calculator className="w-4 h-4" />
                  <span>
                    {t.plannerBadge} · {tCompanion.plannerBadge}
                  </span>
                </div>
                <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight text-balance">
                  {t.plannerTitle}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {t.plannerSubtitle}
                </p>
              </div>

              {/* Grade Band Segmented Control */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t.plannerGradeBandLabel}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {GRADE_BANDS.map((band) => {
                    const active = selectedBand === band.id;
                    return (
                      <button
                        key={band.id}
                        type="button"
                        onClick={() => handleSelectBand(band)}
                        className={`px-3 py-2.5 text-xs font-semibold rounded-xl border transition-all whitespace-nowrap ${
                          active
                            ? 'bg-[#1D4ED8] text-white border-[#1D4ED8] shadow-xs'
                            : 'bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        {band.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Hourly Rate Slider */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label htmlFor="planner-rate-range" className="font-semibold text-slate-700 dark:text-slate-300">
                    {t.plannerHourlyRateLabel}
                  </label>
                  <span className="font-mono-nums text-sm font-bold text-[#1D4ED8] dark:text-blue-400">
                    {hourlyRate} {t.perHour}
                  </span>
                </div>
                <input
                  id="planner-rate-range"
                  type="range"
                  min={250}
                  max={1200}
                  step={25}
                  value={hourlyRate}
                  onChange={(e) => setHourlyRate(Number(e.target.value))}
                  className="w-full accent-[#1D4ED8] cursor-pointer"
                />
                <div className="flex justify-between text-[11px] font-mono-nums text-slate-400 dark:text-slate-500">
                  <span>250 ETB</span>
                  <span>700 ETB</span>
                  <span>1,200 ETB</span>
                </div>
              </div>

              {/* Days per Week & Session Duration */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t.plannerDaysLabel}
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[2, 3, 4, 5].map((days) => (
                      <button
                        key={days}
                        type="button"
                        onClick={() => setDaysPerWeek(days)}
                        className={`py-2 text-xs font-mono-nums font-semibold rounded-xl border transition-colors ${
                          daysPerWeek === days
                            ? 'bg-slate-900 dark:bg-slate-700 text-white border-slate-900 dark:border-slate-600'
                            : 'bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        {days}d
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t.plannerHoursLabel}
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[1, 1.5, 2].map((hrs) => (
                      <button
                        key={hrs}
                        type="button"
                        onClick={() => setHoursPerSession(hrs)}
                        className={`py-2 text-xs font-mono-nums font-semibold rounded-xl border transition-colors ${
                          hoursPerSession === hrs
                            ? 'bg-slate-900 dark:bg-slate-700 text-white border-slate-900 dark:border-slate-600'
                            : 'bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        {hrs}h
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              {/* Children count (Sibling Discount) & Exam-Season Extra Hours */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Children {siblingDiscountPct > 0 ? `(${siblingDiscountPct}% sibling discount)` : ''}
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[1, 2, 3].map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setChildrenCount(cnt)}
                        className={`py-2 text-xs font-mono-nums font-semibold rounded-xl border transition-colors ${
                          childrenCount === cnt
                            ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                            : 'bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        {cnt} {cnt === 1 ? 'child' : 'kids'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="planner-exam-hrs" className="font-semibold text-slate-700 dark:text-slate-300">
                      Exam-Season Extra Hrs / mo
                    </label>
                    <span className="font-mono-nums font-bold text-[#1D4ED8] dark:text-blue-400">
                      +{examExtraHours}h
                    </span>
                  </div>
                  <input
                    id="planner-exam-hrs"
                    type="range"
                    min={0}
                    max={12}
                    step={2}
                    value={examExtraHours}
                    onChange={(e) => setExamExtraHours(Number(e.target.value))}
                    className="w-full accent-[#1D4ED8] cursor-pointer mt-2"
                  />
                </div>
              </div>
            </div>

            {/* Live Budget Output Strip & Actions */}
            <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {t.plannerWeeklyHours}
                  </span>
                  <span className="font-mono-nums text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5 block">
                    {weeklyHours} hrs
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {t.plannerMonthlySessions}
                  </span>
                  <span className="font-mono-nums text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5 block">
                    {monthlySessions}x
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {t.plannerEstimatedMonthly}
                  </span>
                  <span className="font-mono-nums text-base sm:text-lg font-bold text-[#1D4ED8] dark:text-blue-400 mt-0.5 block">
                    {estimatedMonthlyEtb.toLocaleString()} {t.etb}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Semester (4 mo)
                  </span>
                  <span className="font-mono-nums text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5 block">
                    {estimatedSemesterEtb.toLocaleString()} {t.etb}
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-3.5 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Agency Commission (First Month Only)
                  </span>
                  <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-900">
                    <button
                      type="button"
                      onClick={() => setTutoringMode('home')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition ${
                        tutoringMode === 'home'
                          ? 'bg-[#1D4ED8] text-white'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Home-to-Home
                    </button>
                    <button
                      type="button"
                      onClick={() => setTutoringMode('online')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition ${
                        tutoringMode === 'online'
                          ? 'bg-[#1D4ED8] text-white'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Online (0%)
                    </button>
                  </div>
                </div>
                {tutoringMode === 'home' ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] sm:text-xs">
                    <span className="text-slate-600 dark:text-slate-400">
                      12-hr base: <strong className="font-mono-nums text-slate-900 dark:text-white">{reference12HourSalaryEtb.toLocaleString()} ETB</strong>
                    </span>
                    <span className="text-slate-600 dark:text-slate-400">
                      Parent 10%: <strong className="font-mono-nums text-[#1D4ED8] dark:text-blue-400">{parentOneTimeCommissionEtb.toLocaleString()} ETB</strong>
                    </span>
                    <span className="text-slate-600 dark:text-slate-400">
                      Teacher 10%: <strong className="font-mono-nums text-[#1D4ED8] dark:text-blue-400">{teacherOneTimeCommissionEtb.toLocaleString()} ETB</strong>
                    </span>
                  </div>
                ) : (
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400 pt-1">
                    Online 1-to-1 tutoring is completely exempt from agency commission (0 ETB).
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-500 dark:text-slate-400">Suggested Tier:</span>
                <span className="font-semibold text-[#1D4ED8] dark:text-blue-400">{suggestedTier}</span>
              </div>

              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {tutoringMode === 'home'
                  ? 'Paid manually to our Telebirr account with screenshot verification after tutor assignment. No commission is charged after Month 1.'
                  : t.plannerOfflineNote}
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleApplyDraft}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Use in Parent Request</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onGoTutorForm}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>{t.heroSecondaryCta}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
