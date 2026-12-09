import React from 'react';
import { Globe, ShieldCheck, ArrowRight } from 'lucide-react';
import { LANGUAGE_LABELS, formatGradeLabel, formatGradeRangeSummary, type TranslationDict } from '../i18n/translations';
import { SAMPLE_BABY_STUDENT_REQUEST, SAMPLE_TUTOR, type Language } from '../types';

interface HeroShowcaseProps {
  lang: Language;
  onChangeLang: (lang: Language) => void;
  t: TranslationDict;
  onGoParentForm: () => void;
  onGoTutorForm: () => void;
  onOpenSampleTutor: () => void;
  onOpenSampleStudent: () => void;
}

export const HeroShowcase: React.FC<HeroShowcaseProps> = ({
  lang,
  onChangeLang,
  t,
  onGoParentForm,
  onGoTutorForm,
  onOpenSampleTutor,
  onOpenSampleStudent,
}) => {
  const languages: Language[] = ['en', 'am', 'om', 'ti'];

  return (
    <section className="bg-gradient-to-b from-white via-[#F8FAFC] to-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-12 lg:pt-10 lg:pb-16">
        {/* 4-Language Switcher Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-8 border-b border-slate-200/80">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Globe className="w-4 h-4 text-[#0F766E]" />
            <span>English</span>
            <span aria-hidden="true">·</span>
            <span>አማርኛ</span>
            <span aria-hidden="true">·</span>
            <span>Afaan Oromoo</span>
            <span aria-hidden="true">·</span>
            <span>ትግርኛ</span>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="app-language-select" className="sr-only">
              Language selector
            </label>
            <select
              id="app-language-select"
              value={lang}
              onChange={(e) => onChangeLang(e.target.value as Language)}
              aria-label="Language selector"
              className="px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E] cursor-pointer"
            >
              {languages.map((code) => (
                <option key={code} value={code}>
                  {LANGUAGE_LABELS[code].native}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 2-Column Hero Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 pt-8 lg:pt-12 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between gap-8">
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#0F766E]">
                <ShieldCheck className="w-4 h-4" />
                <span>{t.brandName}</span>
                <span aria-hidden="true">·</span>
                <span>KG 1 – {formatGradeLabel('Grade 12', lang)}</span>
                <span aria-hidden="true">·</span>
                <span>Jemo · Ayertena · Kara · Garment · Furi</span>
              </div>

              <h1 className="font-display text-[clamp(2.15rem,4vw,3.5rem)] font-bold tracking-tight text-slate-900 leading-[1.1] text-balance">
                {t.heroTitle}
              </h1>

              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
                {t.heroSubtitle}
              </p>

              {/* Two Role Entry Action Buttons */}
              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <button
                  type="button"
                  onClick={onGoParentForm}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 text-sm font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] transition-colors whitespace-nowrap shrink-0 shadow-sm"
                >
                  <span>{t.heroPrimaryCta}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={onGoTutorForm}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 shadow-sm"
                >
                  <span>{t.heroSecondaryCta}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="pt-6 border-t border-slate-200 text-xs sm:text-sm text-slate-600 leading-relaxed">
              {t.heroPolicyNote}
            </div>
          </div>

          {/* Right Column: Live Sample Tutor Profile + Sample Baby Student Profile */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            <div className="text-xs font-semibold text-slate-500">
              {t.featuredShowcaseTitle}
            </div>

            {/* Card 1: Sample Tutor Profile */}
            <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-4 flex flex-col gap-3">
              <div className="flex items-start gap-4">
                <img
                  src={SAMPLE_TUTOR.samplePhotoUrl}
                  alt={`${SAMPLE_TUTOR.fullName} — ${t.sampleTutorLabel}`}
                  referrerPolicy="no-referrer"
                  className="w-20 h-20 rounded-lg object-cover object-top border border-slate-200 shrink-0"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#0F766E]">
                      {t.sampleTutorLabel}
                    </span>
                    <span className="font-mono-nums text-xs font-bold text-slate-900">
                      {SAMPLE_TUTOR.hourlyRateMin}–{SAMPLE_TUTOR.hourlyRateMax} {t.perHour}
                    </span>
                  </div>
                  <h3 className="font-display text-base font-bold text-slate-900 truncate">
                    {SAMPLE_TUTOR.fullName}
                  </h3>
                  <p className="text-xs text-slate-600 truncate">
                    {SAMPLE_TUTOR.educationSummary} · {SAMPLE_TUTOR.experienceYears} yrs exp
                  </p>
                  <p className="text-xs text-slate-600">
                    {formatGradeRangeSummary(SAMPLE_TUTOR.gradesTaught, lang)} ·{' '}
                    {SAMPLE_TUTOR.villagesCovered.join(', ')}
                  </p>
                </div>
              </div>

              <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between gap-3 text-xs">
                <span className="text-[#0F766E] font-medium">
                  {t.verifiedId} · {t.verifiedCv}
                </span>
                <button
                  type="button"
                  onClick={onOpenSampleTutor}
                  className="font-semibold text-slate-900 hover:text-[#0F766E] underline underline-offset-2 whitespace-nowrap shrink-0"
                >
                  {t.viewDetails}
                </button>
              </div>
            </div>

            {/* Card 2: Sample Baby / Early Learner Student Request */}
            <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-4 flex flex-col gap-3">
              <div className="flex items-start gap-4">
                <img
                  src={SAMPLE_BABY_STUDENT_REQUEST.samplePhotoUrl}
                  alt={`${SAMPLE_BABY_STUDENT_REQUEST.studentName} — ${t.sampleStudentLabel}`}
                  referrerPolicy="no-referrer"
                  className="w-20 h-20 rounded-lg object-cover object-center border border-slate-200 shrink-0"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-amber-800">
                      {t.babyStudentTag}
                    </span>
                    <span className="font-mono-nums text-xs font-bold text-slate-900">
                      {SAMPLE_BABY_STUDENT_REQUEST.budgetMin}–{SAMPLE_BABY_STUDENT_REQUEST.budgetMax}{' '}
                      {t.perHour}
                    </span>
                  </div>
                  <h3 className="font-display text-base font-bold text-slate-900 truncate">
                    {SAMPLE_BABY_STUDENT_REQUEST.studentName}
                  </h3>
                  <p className="text-xs text-slate-600 truncate">
                    Parent: {SAMPLE_BABY_STUDENT_REQUEST.parentFirstName} ·{' '}
                    {SAMPLE_BABY_STUDENT_REQUEST.village}, {SAMPLE_BABY_STUDENT_REQUEST.city}
                  </p>
                  <p className="text-xs text-slate-600 line-clamp-1">
                    {SAMPLE_BABY_STUDENT_REQUEST.subjects.join(' · ')}
                  </p>
                </div>
              </div>

              <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between gap-3 text-xs">
                <span className="text-[#0F766E] font-medium">{t.verifiedId}</span>
                <button
                  type="button"
                  onClick={onOpenSampleStudent}
                  className="font-semibold text-slate-900 hover:text-[#0F766E] underline underline-offset-2 whitespace-nowrap shrink-0"
                >
                  {t.viewDetails}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Workflow Strip Below Split */}
        <div className="mt-12 pt-10 border-t border-slate-200">
          <h2 className="font-display text-lg font-bold text-slate-900 mb-6">
            {t.howItWorksTitle}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { title: t.step1Title, desc: t.step1Desc },
              { title: t.step2Title, desc: t.step2Desc },
              { title: t.step3Title, desc: t.step3Desc },
              { title: t.step4Title, desc: t.step4Desc },
            ].map((step) => (
              <div key={step.title} className="space-y-2">
                <h3 className="text-sm font-semibold text-slate-900">{step.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
