import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Globe,
  MessageSquare,
  Phone,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  LANGUAGE_LABELS,
  TRANSLATIONS,
  formatGradeLabel,
  formatGradeRangeSummary,
  type TranslationDict,
} from '../i18n/translations';
import { SAMPLE_BABY_STUDENT_REQUEST, SAMPLE_TUTOR, type Language } from '../types';
import heroWhiteboardImg from '../assets/images/teacher_whiteboard_seamless_1797857305676.jpg';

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

const JUMP_LABELS: Record<
  Language,
  { home: string; about: string; services: string; tutors: string; contact: string }
> = {
  en: { home: 'Home', about: 'About', services: 'Services', tutors: 'Tutors', contact: 'Contact Us' },
  am: { home: 'መነሻ', about: 'ስለ እኛ', services: 'አገልግሎቶች', tutors: 'መምህራን', contact: 'ያግኙን' },
  om: { home: 'Fuula Duraa', about: 'Waa’ee Keenya', services: 'Tajaajila', tutors: 'Barsiisota', contact: 'Nu Qunnamaa' },
  ti: { home: 'መበገሲ', about: 'ብዛዕባና', services: 'ኣገልግሎታት', tutors: 'መምህራን', contact: 'ርኸቡና' },
};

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
  const [heroImgError, setHeroImgError] = useState(false);
  const [studentImgError, setStudentImgError] = useState(false);

  const companionLang: Language = lang === 'en' ? 'am' : 'en';
  const tCompanion = TRANSLATIONS[companionLang];
  const j = JUMP_LABELS[lang];

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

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
    <section
      id="home"
      className="relative bg-gradient-to-b from-blue-50/70 via-white to-white dark:from-[#0B1120] dark:via-[#0B1120] dark:to-[#0F172A] border-b border-slate-200 dark:border-slate-800 overflow-hidden"
    >
      {/* Subtle architectural grid + soft royal-blue light wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-editorial-grid [mask-image:linear-gradient(to_bottom,white_35%,transparent_100%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 right-[-8%] w-[560px] h-[560px] rounded-full bg-[#1D4ED8]/[0.08] dark:bg-blue-500/[0.12] blur-3xl"
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-12 lg:pt-6 lg:pb-16">
        {/* Homepage Anchor Strip: Home · About · Services · Tutors · Contact Us */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-blue-100/90 dark:border-slate-800">
          <nav
            aria-label="Homepage sections"
            className="flex flex-wrap items-center gap-1 sm:gap-2 text-xs font-semibold"
          >
            {[
              { id: 'home', label: j.home },
              { id: 'about', label: j.about },
              { id: 'services', label: j.services },
              { id: 'directory', label: j.tutors },
              { id: 'contact', label: j.contact },
            ].map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => scrollTo(link.id)}
                className={`px-3 py-1.5 rounded-lg transition-colors ${
                  link.id === 'home'
                    ? 'bg-[#1D4ED8] text-white shadow-xs'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-blue-100/70 dark:hover:bg-slate-800 hover:text-[#1D4ED8] dark:hover:text-blue-400'
                }`}
              >
                {link.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <a
              href="tel:0948039021"
              className="hidden md:inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline font-mono-nums"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>0948039021</span>
            </a>

            <div className="flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <label htmlFor="app-language-select" className="sr-only">
                Language selector
              </label>
              <select
                id="app-language-select"
                value={lang}
                onChange={(e) => onChangeLang(e.target.value as Language)}
                aria-label="Language selector"
                className="px-2.5 py-1 text-xs font-medium text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-blue-200 dark:border-slate-700 rounded-lg shadow-xs focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/25 focus:border-[#1D4ED8]"
              >
                {languages.map((code) => (
                  <option key={code} value={code}>
                    {LANGUAGE_LABELS[code].native}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Modern 2-Column Hero Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 pt-8 lg:pt-11 items-center">
          {/* Left Column: Strong Value Proposition + Bilingual CTAs + Trust Bar */}
          <div className="lg:col-span-6 flex flex-col gap-6">
            <div className="inline-flex items-center gap-2 self-start px-3.5 py-1.5 rounded-full bg-white dark:bg-blue-950/60 border border-blue-200/90 dark:border-blue-800 shadow-xs text-xs font-bold text-[#1D4ED8] dark:text-blue-300">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>
                {t.brandName} · ብርሃን ቱተርስ · KG 1 – {formatGradeLabel('Grade 12', lang)}
              </span>
            </div>

            <div className="space-y-3">
              <h1 className="font-display text-[clamp(2.15rem,4.2vw,3.45rem)] font-extrabold tracking-tight text-slate-900 dark:text-slate-50 leading-[1.08] text-balance">
                {t.heroTitle}
              </h1>
              <p className="font-display text-lg sm:text-xl font-semibold text-[#1D4ED8] dark:text-blue-400 leading-snug text-balance">
                {tCompanion.heroTitle}
              </p>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                {t.heroSubtitle}
              </p>
            </div>

            {/* Action CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onGoParentForm}
                className="group inline-flex items-center gap-3 px-5 py-3 text-sm font-semibold text-white bg-[#1D4ED8] dark:bg-blue-600 rounded-xl hover:bg-[#1E40AF] dark:hover:bg-blue-500 transition-all duration-200 shadow-md shadow-blue-700/20 hover:-translate-y-0.5 whitespace-nowrap shrink-0"
              >
                <span className="flex flex-col items-start text-left leading-tight">
                  <span>{t.heroPrimaryCta}</span>
                  <span className="text-[11px] font-medium text-blue-100 mt-0.5">
                    {tCompanion.heroPrimaryCta}
                  </span>
                </span>
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </button>

              <button
                type="button"
                onClick={onGoTutorForm}
                className="group inline-flex items-center gap-3 px-5 py-3 text-sm font-semibold text-white bg-slate-900 dark:bg-slate-800 dark:border dark:border-slate-700 rounded-xl hover:bg-slate-800 dark:hover:bg-slate-700 transition-all duration-200 shadow-sm hover:-translate-y-0.5 whitespace-nowrap shrink-0"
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
                className="inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold text-[#1D4ED8] dark:text-blue-300 bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-700 rounded-xl hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-all shadow-xs"
              >
                <MessageSquare className="w-4 h-4 shrink-0" />
                <span>MESSAGE ME</span>
              </button>
            </div>

            {/* Clean Trust Guarantees */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-200/80 dark:border-slate-800">
              {[
                { val: 'KG1–G12', label: 'Home & Online' },
                { val: 'Fayda ID', label: '& CV Checked' },
                { val: '25+ Cities', label: 'Across Ethiopia' },
                { val: 'Jemo, AA', label: '0948039021' },
              ].map((stat) => (
                <div key={stat.val}>
                  <div className="font-display text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                    {stat.val}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: Featured Teaching Whiteboard Scene (Teacher + 3 Students) */}
          <div className="lg:col-span-6 space-y-4">
            <div className="relative rounded-3xl overflow-hidden bg-white dark:bg-[#111827] border-2 border-white dark:border-slate-800 shadow-[0_24px_60px_-20px_rgba(29,78,216,0.28)] ring-1 ring-blue-200/70 dark:ring-blue-900/60">
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-blue-100 dark:bg-slate-800">
                {!heroImgError ? (
                  <img
                    src={heroWhiteboardImg}
                    alt="Birhan Tutors teacher explaining algebra and geometry at a whiteboard while three students in blue uniforms write notes in their notebooks"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgError(true)}
                    className="w-full h-full object-cover object-center"
                  />
                ) : (
                  <img
                    src="/assets/aistudio/image_ef19fdb2.jpg"
                    alt={SAMPLE_TUTOR.fullName}
                    className="w-full h-full object-cover object-top"
                  />
                )}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-slate-950/75 via-slate-950/30 to-transparent"
                />
                <div className="absolute bottom-3.5 inset-x-4 flex flex-wrap items-end justify-between gap-2 text-white">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-blue-200">
                      <CheckCircle2 className="w-3.5 h-3.5 text-amber-300" />
                      <span>Verified Teacher · Live Whiteboard Coaching</span>
                    </div>
                    <div className="font-display text-base sm:text-lg font-bold leading-tight mt-0.5">
                      {SAMPLE_TUTOR.fullName} · {SAMPLE_TUTOR.university}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenSampleTutor}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white text-[#1D4ED8] text-xs font-bold shadow-sm hover:bg-blue-50 transition-colors"
                  >
                    <span>View Profile</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Compact Bottom Info Bar */}
              <div className="px-5 py-3.5 bg-white dark:bg-[#111827] flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300 font-medium">
                  <Sparkles className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400 shrink-0" />
                  <span>
                    {formatGradeRangeSummary(SAMPLE_TUTOR.gradesTaught, lang)} ·{' '}
                    {SAMPLE_TUTOR.hourlyRateMin}–{SAMPLE_TUTOR.hourlyRateMax} {t.perHour}
                  </span>
                </div>
                <span className="font-semibold text-[#1D4ED8] dark:text-blue-400">
                  Home &amp; Online 1-to-1
                </span>
              </div>
            </div>

            {/* Compact Early Learner Sample Request Strip */}
            <div className="group bg-white dark:bg-[#111827] border border-blue-100 dark:border-slate-800 rounded-2xl p-4 shadow-xs hover:border-blue-300 dark:hover:border-blue-700 transition-all flex items-center gap-3.5">
              {SAMPLE_BABY_STUDENT_REQUEST.samplePhotoUrl && !studentImgError ? (
                <img
                  src={SAMPLE_BABY_STUDENT_REQUEST.samplePhotoUrl}
                  alt={SAMPLE_BABY_STUDENT_REQUEST.studentName}
                  referrerPolicy="no-referrer"
                  onError={() => setStudentImgError(true)}
                  className="w-12 h-12 rounded-xl object-cover ring-1 ring-slate-200 dark:ring-slate-700 shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-950/50 flex items-center justify-center text-xs font-bold text-amber-800 dark:text-amber-300 shrink-0">
                  KG 1
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-400 truncate">
                  {t.babyStudentTag} · {SAMPLE_BABY_STUDENT_REQUEST.village}
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                  {SAMPLE_BABY_STUDENT_REQUEST.studentName} ·{' '}
                  <span className="font-mono-nums text-[#1D4ED8] dark:text-blue-400">
                    {SAMPLE_BABY_STUDENT_REQUEST.budgetMin}–{SAMPLE_BABY_STUDENT_REQUEST.budgetMax} {t.perHour}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenSampleStudent}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-[#1D4ED8] dark:text-blue-300 text-xs font-semibold hover:bg-blue-100 transition-colors shrink-0"
              >
                <span>{t.viewDetails}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Editorial Workflow Strip */}
        <div className="mt-12 pt-8 border-t border-blue-100/90 dark:border-slate-800">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-0 lg:divide-x lg:divide-blue-100/90 dark:lg:divide-slate-800">
            {steps.map((step, idx) => (
              <div
                key={step.num}
                className={`space-y-1.5 ${
                  idx === 0 ? 'lg:pr-7' : idx === 3 ? 'lg:pl-7' : 'lg:px-7'
                }`}
              >
                <div className="flex items-baseline gap-2">
                  <span className="font-mono-nums text-xs font-bold text-[#1D4ED8] dark:text-blue-400 shrink-0">
                    {step.num}
                  </span>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {step.title}
                  </h3>
                </div>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
