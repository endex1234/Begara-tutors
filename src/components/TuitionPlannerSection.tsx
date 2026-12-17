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
  const [hourlyRate, setHourlyRate] = useState<number>(425);
  const [daysPerWeek, setDaysPerWeek] = useState<number>(3);
  const [hoursPerSession, setHoursPerSession] = useState<number>(1.5);
  const [imgError, setImgError] = useState<boolean>(false);

  const companionLang: Language = lang === 'en' ? 'am' : 'en';
  const tCompanion = TRANSLATIONS[companionLang];

  const handleSelectBand = (band: { id: BandId; suggestedRate: number }) => {
    setSelectedBand(band.id);
    setHourlyRate(band.suggestedRate);
  };

  const weeklyHours = daysPerWeek * hoursPerSession;
  const monthlySessions = daysPerWeek * 4;
  const monthlyHours = weeklyHours * 4;
  const estimatedMonthlyEtb = Math.round(monthlyHours * hourlyRate);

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
      title: 'Transparent Offline Settlement · ግልጽ ከሲስተም ውጭ ክፍያ',
      desc: 'Agree on your exact hourly rate upfront. No online card fees or hidden platform deductions.',
    },
  ];

  return (
    <section className="py-12 lg:py-16 bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          {/* Left Column: Authentic Home Tutoring Scene + Editorial Trust Pillars */}
          <div className="lg:col-span-6 flex flex-col justify-between gap-6">
            <div className="relative rounded-2xl overflow-hidden border border-slate-200/90 bg-slate-100 aspect-video">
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

            <div className="divide-y divide-slate-200/80 border-t border-b border-slate-200/80">
              {trustPillars.map((item) => (
                <div key={item.num} className="py-4 flex items-baseline gap-3">
                  <span className="font-mono-nums text-xs font-bold text-[#0F766E] shrink-0">
                    {item.num}
                  </span>
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: Interactive Monthly Tuition & Schedule Planner */}
          <div className="lg:col-span-6 bg-[#F8FAFC] border border-slate-200/90 rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F766E]">
                  <Calculator className="w-4 h-4" />
                  <span>
                    {t.plannerBadge} · {tCompanion.plannerBadge}
                  </span>
                </div>
                <h2 className="font-display text-2xl font-bold text-slate-900 tracking-tight text-balance">
                  {t.plannerTitle}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {t.plannerSubtitle}
                </p>
              </div>

              {/* Grade Band Segmented Control */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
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
                            ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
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
                  <label htmlFor="planner-rate-range" className="font-semibold text-slate-700">
                    {t.plannerHourlyRateLabel}
                  </label>
                  <span className="font-mono-nums text-sm font-bold text-[#0F766E]">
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
                  className="w-full accent-[#0F766E] cursor-pointer"
                />
                <div className="flex justify-between text-[11px] font-mono-nums text-slate-400">
                  <span>250 ETB</span>
                  <span>700 ETB</span>
                  <span>1,200 ETB</span>
                </div>
              </div>

              {/* Days per Week & Session Duration */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-700">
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
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        {days}d
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-700">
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
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        {hrs}h
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Live Budget Output Strip & Actions */}
            <div className="pt-5 border-t border-slate-200 space-y-5">
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <span className="block text-[11px] font-medium text-slate-500">
                    {t.plannerWeeklyHours}
                  </span>
                  <span className="font-mono-nums text-lg font-bold text-slate-900 mt-0.5 block">
                    {weeklyHours} hrs
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] font-medium text-slate-500">
                    {t.plannerMonthlySessions}
                  </span>
                  <span className="font-mono-nums text-lg font-bold text-slate-900 mt-0.5 block">
                    {monthlySessions}x
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] font-medium text-slate-500">
                    {t.plannerEstimatedMonthly}
                  </span>
                  <span className="font-mono-nums text-lg sm:text-xl font-bold text-[#0F766E] mt-0.5 block">
                    {estimatedMonthlyEtb.toLocaleString()} {t.etb}
                  </span>
                </div>
              </div>

              <p className="text-xs text-slate-500 leading-relaxed">{t.plannerOfflineNote}</p>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onGoParentForm}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#0F766E] rounded-xl hover:bg-[#115E59] transition-colors whitespace-nowrap shrink-0"
                >
                  <span>{t.heroPrimaryCta}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onGoTutorForm}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-800 bg-white border border-slate-200 rounded-xl hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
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
