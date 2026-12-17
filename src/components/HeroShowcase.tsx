import React, { useState } from 'react';
import { ArrowRight, Globe, MessageSquare, ShieldCheck } from 'lucide-react';
import {
  LANGUAGE_LABELS,
  TRANSLATIONS,
  formatGradeLabel,
  formatGradeRangeSummary,
  type TranslationDict,
} from '../i18n/translations';
import { SAMPLE_BABY_STUDENT_REQUEST, SAMPLE_TUTOR, type Language } from '../types';

interface HeroShowcaseProps {
  lang: Language;
  onChangeLang: (lang: Language) => void;
  t: TranslationDict;
  onGoParentForm: () => void;
  onGoTutorForm: () => void;
  onGoMessages: () => void;
  onOpenSampleTutor: () => void;
  onOpenSampleStudent: () => void;
}

export const HeroShowcase: React.FC<HeroShowcaseProps> = ({
  lang,
  onChangeLang,
  t,
  onGoParentForm,
  onGoTutorForm,
  onGoMessages,
  onOpenSampleTutor,
  onOpenSampleStudent,
}) => {
  const languages: Language[] = ['en', 'am', 'om', 'ti'];
  const [tutorImgError, setTutorImgError] = useState(false);
  const [studentImgError, setStudentImgError] = useState(false);

  const companionLang: Language = lang === 'en' ? 'am' : 'en';
  const tCompanion = TRANSLATIONS[companionLang];

  const steps = [
    {
      num: '01.',
      title: `${t.step1Title} · ${tCompanion.step1Title}`,
      desc: t.step1Desc,
    },
    {
      num: '02.',
      title: `${t.step2Title} · ${tCompanion.step2Title}`,
      desc: t.step2Desc,
    },
    {
      num: '03.',
      title: `${t.step3Title} · ${tCompanion.step3Title}`,
      desc: t.step3Desc,
    },
    {
      num: '04.',
      title: `${t.step4Title} · ${tCompanion.step4Title}`,
      desc: t.step4Desc,
    },
  ];

  return (
    <section className="relative bg-white border-b border-slate-200 overflow-hidden">
      {/* Subtle architectural canvas grid + soft emerald light wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-editorial-grid [mask-image:linear-gradient(to_bottom,white_35%,transparent_100%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 right-[-10%] w-[560px] h-[560px] rounded-full bg-[#0F766E]/[0.045] blur-3xl"
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-12 lg:pt-8 lg:pb-14">
        {/* Clean Editorial Utility Bar */}
        <div className="flex items-center justify-between gap-4 pb-5 border-b border-slate-200/80">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
            <ShieldCheck className="w-4 h-4 text-[#0F766E] shrink-0" />
            <span className="font-semibold text-[#0F766E]">
              {t.brandName} · {tCompanion.brandName}
            </span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>KG 1 – {formatGradeLabel('Grade 12', lang)}</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Globe className="w-4 h-4 text-slate-400 shrink-0" />
            <label htmlFor="app-language-select" className="sr-only">
              Language selector
            </label>
            <select
              id="app-language-select"
              value={lang}
              onChange={(e) => onChangeLang(e.target.value as Language)}
              aria-label="Language selector"
              className="px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-800 bg-white border border-slate-200 rounded-xl shadow-xs hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0F766E]/25 focus:border-[#0F766E] transition-colors"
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
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 pt-9 lg:pt-12 items-center">
          <div className="lg:col-span-7 flex flex-col justify-between gap-8">
            <div className="space-y-4">
              <div className="space-y-2.5">
                <h1 className="font-display text-[clamp(2.25rem,4.3vw,3.6rem)] font-bold tracking-tight text-slate-900 leading-[1.08] text-balance">
                  {t.heroTitle}
                </h1>
                <p className="font-display text-lg sm:text-2xl font-semibold text-[#0F766E] leading-snug text-balance">
                  {tCompanion.heroTitle}
                </p>
              </div>

              <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
                {t.heroSubtitle}
              </p>

              {/* Two Bilingual Role Entry Action Buttons */}
              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <button
                  type="button"
                  onClick={onGoParentForm}
                  className="group inline-flex items-center gap-3 px-5 py-3 text-sm font-semibold text-white bg-[#0F766E] rounded-xl hover:bg-[#115E59] transition-all duration-200 shadow-sm hover:-translate-y-0.5 hover:shadow-md whitespace-nowrap shrink-0"
                >
                  <span className="flex flex-col items-start text-left leading-tight">
                    <span>{t.heroPrimaryCta}</span>
                    <span className="text-[11px] font-medium text-emerald-100 mt-0.5">
                      {tCompanion.heroPrimaryCta}
                    </span>
                  </span>
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </button>

                <button
                  type="button"
                  onClick={onGoTutorForm}
                  className="group inline-flex items-center gap-3 px-5 py-3 text-sm font-semibold text-white bg-slate-900 rounded-xl hover:bg-slate-800 transition-all duration-200 shadow-sm hover:-translate-y-0.5 hover:shadow-md whitespace-nowrap shrink-0"
                >
                  <span className="flex flex-col items-start text-left leading-tight">
                    <span>{t.heroSecondaryCta}</span>
                    <span className="text-[11px] font-medium text-slate-300 mt-0.5">
                      {tCompanion.heroSecondaryCta}
                    </span>
                  </span>
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </button>

                <button
                  type="button"
                  onClick={onGoMessages}
                  className="group inline-flex items-center gap-3 px-5 py-3 text-sm font-semibold text-[#0F766E] bg-white border border-[#0F766E]/40 rounded-xl hover:bg-emerald-50 hover:border-[#0F766E] transition-all duration-200 shadow-sm hover:-translate-y-0.5 hover:shadow-md whitespace-nowrap shrink-0"
                >
                  <MessageSquare className="w-4 h-4 text-[#0F766E] shrink-0" />
                  <span className="flex flex-col items-start text-left leading-tight">
                    <span>MESSAGE ME</span>
                    <span className="text-[11px] font-medium text-slate-600 mt-0.5">
                      {lang === 'en' ? tCompanion.navMessages : t.navMessages}
                    </span>
                  </span>
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </button>
              </div>
            </div>

            <div className="pt-5 border-t border-slate-200/80 text-xs sm:text-sm text-slate-500 max-w-xl space-y-1">
              <p>{t.heroPolicyNote}</p>
              <p className="text-slate-400">{tCompanion.heroPolicyNote}</p>
            </div>
          </div>

          {/* Right Column: Live Sample Tutor Profile + Sample Early Learner Profile */}
          <div className="lg:col-span-5 flex flex-col gap-3.5">
            <div className="text-xs font-semibold text-slate-500">
              {t.featuredShowcaseTitle} · {tCompanion.featuredShowcaseTitle}
            </div>

            <div className="flex flex-col gap-4">
              {/* Card 1: Sample Tutor Profile */}
              <div className="group bg-white border border-slate-200/90 rounded-2xl p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] hover:shadow-[0_12px_30px_-12px_rgba(15,23,42,0.12)] hover:border-slate-300 transition-all duration-200 flex flex-col gap-3.5">
                <div className="flex items-center gap-4">
                  {SAMPLE_TUTOR.samplePhotoUrl && !tutorImgError ? (
                    <img
                      src={SAMPLE_TUTOR.samplePhotoUrl}
                      alt={`${SAMPLE_TUTOR.fullName} — ${t.sampleTutorLabel}`}
                      referrerPolicy="no-referrer"
                      onError={() => setTutorImgError(true)}
                      className="w-24 h-24 rounded-2xl object-cover object-top ring-1 ring-slate-200/80 shrink-0"
                    />
                  ) : (
                    <div className="w-24 h-24 rounded-2xl bg-slate-100 ring-1 ring-slate-200/80 flex items-center justify-center text-base font-bold text-slate-700 shrink-0">
                      EY
                    </div>
                  )}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#0F766E] truncate">
                        {t.sampleTutorLabel} · {tCompanion.sampleTutorLabel}
                      </span>
                      <span className="font-mono-nums text-xs sm:text-sm font-bold text-slate-900 shrink-0">
                        {SAMPLE_TUTOR.hourlyRateMin}–{SAMPLE_TUTOR.hourlyRateMax} {t.perHour}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-slate-900 truncate">
                      {SAMPLE_TUTOR.fullName}
                    </h3>
                    <p className="text-xs text-slate-500 truncate">
                      Hawassa University · {SAMPLE_TUTOR.experienceYears} yrs ·{' '}
                      {formatGradeRangeSummary(SAMPLE_TUTOR.gradesTaught, lang)}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3 text-xs">
                  <span className="text-[#0F766E] font-medium">
                    {t.verifiedId} · {t.verifiedCv}
                  </span>
                  <button
                    type="button"
                    onClick={onOpenSampleTutor}
                    className="inline-flex items-center gap-1 font-semibold text-slate-900 hover:text-[#0F766E] transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>
                      {t.viewDetails} / {tCompanion.viewDetails}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </button>
                </div>
              </div>

              {/* Card 2: Sample Early Learner Student Request */}
              <div className="group bg-white border border-slate-200/90 rounded-2xl p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] hover:shadow-[0_12px_30px_-12px_rgba(15,23,42,0.12)] hover:border-slate-300 transition-all duration-200 flex flex-col gap-3.5">
                <div className="flex items-center gap-4">
                  {SAMPLE_BABY_STUDENT_REQUEST.samplePhotoUrl && !studentImgError ? (
                    <img
                      src={SAMPLE_BABY_STUDENT_REQUEST.samplePhotoUrl}
                      alt={`${SAMPLE_BABY_STUDENT_REQUEST.studentName} — ${t.sampleStudentLabel}`}
                      referrerPolicy="no-referrer"
                      onError={() => setStudentImgError(true)}
                      className="w-24 h-24 rounded-2xl object-cover object-center ring-1 ring-slate-200/80 shrink-0"
                    />
                  ) : (
                    <div className="w-24 h-24 rounded-2xl bg-amber-50 ring-1 ring-amber-200/80 flex items-center justify-center text-sm font-bold text-amber-800 shrink-0">
                      KG 1
                    </div>
                  )}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-amber-800 truncate">
                        {t.babyStudentTag} · {tCompanion.babyStudentTag}
                      </span>
                      <span className="font-mono-nums text-xs sm:text-sm font-bold text-slate-900 shrink-0">
                        {SAMPLE_BABY_STUDENT_REQUEST.budgetMin}–{SAMPLE_BABY_STUDENT_REQUEST.budgetMax}{' '}
                        {t.perHour}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-slate-900 truncate">
                      {SAMPLE_BABY_STUDENT_REQUEST.studentName}
                    </h3>
                    <p className="text-xs text-slate-500 truncate">
                      {SAMPLE_BABY_STUDENT_REQUEST.village} ·{' '}
                      {formatGradeLabel(SAMPLE_BABY_STUDENT_REQUEST.gradeLevel, lang)} ·{' '}
                      {SAMPLE_BABY_STUDENT_REQUEST.subjects.slice(0, 2).join(', ')}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3 text-xs">
                  <span className="text-[#0F766E] font-medium">{t.verifiedId}</span>
                  <button
                    type="button"
                    onClick={onOpenSampleStudent}
                    className="inline-flex items-center gap-1 font-semibold text-slate-900 hover:text-[#0F766E] transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>
                      {t.viewDetails} / {tCompanion.viewDetails}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Editorial Workflow Strip */}
        <div className="mt-12 pt-8 border-t border-slate-200/80">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-0 lg:divide-x lg:divide-slate-200/80">
            {steps.map((step, idx) => (
              <div
                key={step.num}
                className={`space-y-1.5 ${
                  idx === 0 ? 'lg:pr-7' : idx === 3 ? 'lg:pl-7' : 'lg:px-7'
                }`}
              >
                <div className="flex items-baseline gap-2">
                  <span className="font-mono-nums text-xs font-semibold text-[#0F766E] shrink-0">
                    {step.num}
                  </span>
                  <h3 className="text-sm font-semibold text-slate-900">{step.title}</h3>
                </div>
                <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
