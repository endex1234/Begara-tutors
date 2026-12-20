import React from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Code2,
  GraduationCap,
  Home,
  Laptop,
  MapPin,
  MessageSquare,
  Phone,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { ETHIOPIAN_CITIES, SUBJECT_OPTIONS, type Language } from '../types';
import { NationalExamLinks } from './NationalExamLinks';

interface HomeSectionsProps {
  lang: Language;
  onGoParentForm: () => void;
  onGoTutorForm: () => void;
  onGoLearnOnline: () => void;
  onGoMessages: () => void;
  onBrowseCity?: () => void;
}

const SECTION_COPY: Record<
  Language,
  {
    aboutEyebrow: string;
    aboutTitle: string;
    aboutP1: string;
    aboutP2: string;
    aboutPoints: string[];
    servicesEyebrow: string;
    servicesTitle: string;
    servicesSubtitle: string;
    coverageTitle: string;
    coverageSubtitle: string;
    subjectsTitle: string;
    contactEyebrow: string;
    contactTitle: string;
    contactSubtitle: string;
    phoneLabel: string;
    telegramLabel: string;
    addressLabel: string;
    callAction: string;
    telegramAction: string;
    inAppChatAction: string;
    startParentBtn: string;
    startTutorBtn: string;
    openLearnBtn: string;
  }
> = {
  en: {
    aboutEyebrow: 'About Birhan Tutors',
    aboutTitle: 'Trusted education rooted in Jemo, serving families across Ethiopia',
    aboutP1:
      'Birhan Tutors (ብርሃን ቱተርስ) connects parents and students from KG 1 to Grade 12 with thoroughly screened, passionate private tutors for both home-to-home and online one-to-one learning.',
    aboutP2:
      'Founded and coordinated by Endalamaw Yemataw, every tutor submits a Fayda National ID and CV before teaching, giving families confidence, clear weekly progress tracking, and our Free Replacement Guarantee.',
    aboutPoints: [
      'Fayda National ID & CV verification before every match',
      'Home-to-home visits and live online 1-to-1 lessons',
      'Ethiopian & international curriculum (KG 1 to Grade 12)',
      'Support in English, Amharic, Afaan Oromo & Tigrigna',
    ],
    servicesEyebrow: 'Our Services',
    servicesTitle: 'Personalized tutoring built around every learner',
    servicesSubtitle:
      'From early childhood phonics to Grade 12 national exam preparation, choose the format and pace that works best for your child.',
    coverageTitle: 'Serving Addis Ababa & Major Ethiopian Cities',
    coverageSubtitle:
      'Local in-home tutors across Jemo, Bole, Ayat, CMC, Gerji and beyond, plus online 1-to-1 tutoring nationwide.',
    subjectsTitle: 'Core Subjects We Teach',
    contactEyebrow: 'Contact Us',
    contactTitle: 'Talk directly with Birhan Tutors',
    contactSubtitle:
      'Need a verified tutor quickly or want to join our teaching team? Call, message us on Telegram using our phone number, or start an in-app chat.',
    phoneLabel: 'Phone & Direct Line',
    telegramLabel: 'Telegram (Phone)',
    addressLabel: 'Office Address',
    callAction: 'Call 0948039021',
    telegramAction: 'Open Telegram',
    inAppChatAction: 'Message Coordinator',
    startParentBtn: 'Request a Tutor',
    startTutorBtn: 'Apply as a Tutor',
    openLearnBtn: 'Open Online Learning',
  },
  am: {
    aboutEyebrow: 'ስለ ብርሃን ቱተርስ',
    aboutTitle: 'በጀሞ የተመሠረተ፣ በመላው ኢትዮጵያ ለሚገኙ ቤተሰቦች የታመነ ትምህርት',
    aboutP1:
      'ብርሃን ቱተርስ ከKG 1 እስከ 12ኛ ክፍል ያሉ ተማሪዎችንና ወላጆችን በቤት ለቤት እና በኦንላይን 1 ለ 1 ትምህርት ከተረጋገጡ ብቁ መምህራን ጋር ያገናኛል።',
    aboutP2:
      'በእንዳላማው የማታው የሚመራው አገልግሎታችን ሁሉም መምህራን የፋይዳ ብሔራዊ መታወቂያና CV እንዲያቀርቡ ያደርጋል። ሳምንታዊ የትምህርት ሂደት ክትትልና ነፃ የመምህር መቀየሪያ ዋስትና እንሰጣለን።',
    aboutPoints: [
      'ከእያንዳንዱ ግንኙነት በፊት የፋይዳ መታወቂያና CV ማረጋገጫ',
      'የቤት ለቤት እና የኦንላይን 1 ለ 1 ትምህርት',
      'የኢትዮጵያ እና ዓለም አቀፍ ስርዓተ ትምህርት (KG 1–12ኛ)',
      'በእንግሊዝኛ፣ አማርኛ፣ ኦሮምኛ እና ትግርኛ ድጋፍ',
    ],
    servicesEyebrow: 'አገልግሎቶቻችን',
    servicesTitle: 'ለእያንዳንዱ ተማሪ የተዘጋጀ የግል ትምህርት',
    servicesSubtitle:
      'ከህፃናት ፊደልና ንባብ እስከ 12ኛ ክፍል ብሔራዊ ፈተና ዝግጅት ድረስ ለልጅዎ የሚስማማውን የትምህርት ዓይነት ይምረጡ።',
    coverageTitle: 'አዲስ አበባንና ዋና ዋና የኢትዮጵያ ከተሞችን እናገለግላለን',
    coverageSubtitle:
      'በጀሞ፣ ቦሌ፣ አያት፣ ሲኤምሲ፣ ገርጂ እና ሌሎች ከተሞች የቤት ለቤት መምህራን እንዲሁም በመላው ሀገሪቱ የኦንላይን ትምህርት።',
    subjectsTitle: 'የምናስተምራቸው ዋና ትምህርቶች',
    contactEyebrow: 'ያግኙን',
    contactTitle: 'ብርሃን ቱተርስን በቀጥታ ያነጋግሩ',
    contactSubtitle:
      'የተረጋገጠ መምህር በፍጥነት ይፈልጋሉ ወይም መምህር ሆነው መቀላቀል ይፈልጋሉ? ይደውሉ፣ በቴሌግራም ይላኩልን ወይም በመተግበሪያው ውስጥ ይጻፉ።',
    phoneLabel: 'ስልክ ቁጥር',
    telegramLabel: 'ቴሌግራም (በስልክ ቁጥር)',
    addressLabel: 'አድራሻ',
    callAction: '0948039021 ይደውሉ',
    telegramAction: 'ቴሌግራም ይክፈቱ',
    inAppChatAction: 'በቀጥታ ይጻፉ',
    startParentBtn: 'መምህር ይጠይቁ',
    startTutorBtn: 'መምህር ሆነው ያመልክቱ',
    openLearnBtn: 'የኦንላይን ትምህርት',
  },
  om: {
    aboutEyebrow: 'Waa’ee Birhan Tutors',
    aboutTitle: 'Jemo irraa ka’ee maatii Itoophiyaa guutuu tajaajilu',
    aboutP1:
      'Birhan Tutors maatii fi barattoota KG 1 hanga Kutaa 12 barsiisota qulqullina qaban waliin barumsa mana-manaafi toora intarneetii (online 1-to-1) irratti walqunnamsiisa.',
    aboutP2:
      'Endalamaw Yemataw tiin kan qindaa’u yoo ta’u, barsiisonni hundi Fayda ID fi CV mirkaneessanii barsiisuu jalqabu.',
    aboutPoints: [
      'Mirkaneessa Waraqaa Eenyummaa Fayda fi CV',
      'Barumsa mana keessaa fi online 1-to-1',
      'Sirna barumsaa Itoophiyaa (KG 1–G12)',
      'Deeggarsa Afaan Ingilizii, Amaariffa, Afaan Oromoo fi Tigrigna',
    ],
    servicesEyebrow: 'Tajaajila Keenya',
    servicesTitle: 'Barumsa dhuunfaa barataa hundaaf mijate',
    servicesSubtitle:
      'Barumsa daa’imman KG 1–3 irraa hanga qophii qormaata biyyoolessaa Kutaa 12tti filannoo hunda qabna.',
    coverageTitle: 'Finfinnee fi Magaalota Gurguddoo Itoophiyaa',
    coverageSubtitle:
      'Jemo, Bole, Ayat, CMC, Gerji fi magaalota Itoophiyaa 80 ol keessatti tajaajila kennina.',
    subjectsTitle: 'Gosa Barumsaa Ijoo',
    contactEyebrow: 'Nu Qunnamaa',
    contactTitle: 'Birhan Tutors waliin kallattiin dubbadhaa',
    contactSubtitle:
      'Barsiisaa barbaaddu ykn barsiisaa ta’uu barbaaddu? Nuuf bilbilaa ykn Telegram lakkoofsa keenya irratti nu qunnamaa.',
    phoneLabel: 'Lakkoofsa Bilbilaa',
    telegramLabel: 'Telegram (Lakkoofsaan)',
    addressLabel: 'Teessoo',
    callAction: '0948039021 Bilbili',
    telegramAction: 'Telegram Bani',
    inAppChatAction: 'Ergaa Ergi',
    startParentBtn: 'Barsiisaa Gaafadhu',
    startTutorBtn: 'Barsiisaa Ta’ii Galmaa’i',
    openLearnBtn: 'Hubii Barumsaa',
  },
  ti: {
    aboutEyebrow: 'ብዛዕባ ብርሃን ቱተርስ',
    aboutTitle: 'ኣብ ጀሞ ዝተመስረተ፣ ንስድራቤታት ኢትዮጵያ እሙን ትምህርቲ',
    aboutP1:
      'ብርሃን ቱተርስ ወለድን ተምሃሮን ካብ KG 1 ክሳብ 12ይ ክፍሊ ምስ ብቑዓት መምህራን ብናይ ገዛ ንገዛን ኦንላይን 1 ን 1ን ትምህርቲ የራኽብ።',
    aboutP2:
      'ብእንዳላማው የማታው ዝምራሕ ኮይኑ፣ ኩሎም መምህራን ፋይዳ መንነትን CVን ኣረጋጊጾም ይምህሩ።',
    aboutPoints: [
      'ምርግጋጽ ፋይዳ መንነትን CVን',
      'ናይ ገዛ ንገዛን ኦንላይን 1 ን 1ን ትምህርቲ',
      'ስርዓተ ትምህርቲ ኢትዮጵያ (KG 1–G12)',
      'ደገፍ ብእንግሊዝኛ፣ ኣምሓርኛ፣ ኦሮምኛን ትግርኛን',
    ],
    servicesEyebrow: 'ኣገልግሎታትና',
    servicesTitle: 'ንነፍሲ ወከፍ ተምሃራይ ዝተዳለወ ትምህርቲ',
    servicesSubtitle:
      'ካብ ህጻናት KG 1–3 ክሳብ ምድላው ሃገራዊ ፈተና 12ይ ክፍሊ ዝምችእ ትምህርቲ ምረጹ።',
    coverageTitle: 'ኣዲስ ኣበባን ዓበይቲ ከተማታት ኢትዮጵያን',
    coverageSubtitle: 'ኣብ ጀሞ፣ ቦሌ፣ ኣያት፣ ሲኤምሲ፣ ገርጂን ካብ 80 ንላዕሊ ከተማታት ኢትዮጵያን።',
    subjectsTitle: 'ዋና ዓይነታት ትምህርቲ',
    contactEyebrow: 'ርኸቡና',
    contactTitle: 'ምስ ብርሃን ቱተርስ ብቐጥታ ተዛረቡ',
    contactSubtitle:
      'ዝተረጋገጸ መምህር ትደልዩ ወይ ክትምህሩ ትደልዩ? ብስልክና ደውሉ ወይ ብቴሌግራም ርኸቡና።',
    phoneLabel: 'ቁጽሪ ስልኪ',
    telegramLabel: 'ቴሌግራም (ብስልኪ)',
    addressLabel: 'ኣድራሻ',
    callAction: '0948039021 ደውሉ',
    telegramAction: 'ቴሌግራም ክፈቱ',
    inAppChatAction: 'ብቐጥታ ጽሓፉ',
    startParentBtn: 'መምህር ሕተቱ',
    startTutorBtn: 'ከም መምህር ተመዝገቡ',
    openLearnBtn: 'ኦንላይን መጽናዕቲ',
  },
};

const SERVICES = [
  {
    icon: Home,
    title: 'Home-to-Home Tutoring',
    desc: 'ID-verified private tutors come right to your home on your family schedule across Addis Ababa and Ethiopian cities.',
    accent: 'bg-blue-50 dark:bg-blue-950/60 text-[#1D4ED8] dark:text-blue-400',
  },
  {
    icon: Laptop,
    title: 'Online 1-to-1 Tutoring',
    desc: 'Flexible live online lessons with interactive whiteboard support, perfect for students anywhere in Ethiopia.',
    accent: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400',
  },
  {
    icon: GraduationCap,
    title: 'National Exam Prep (G6, G8, G12)',
    desc: 'Targeted revision plans, past-paper practice, and mock exams built for Ethiopian Ministry & EUEE success.',
    accent: 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-400',
  },
  {
    icon: Sparkles,
    title: 'Early Childhood & KG 1–3',
    desc: 'Gentle, patient tutors helping young learners master phonics, reading, counting, Amharic, and English.',
    accent: 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400',
  },
  {
    icon: Code2,
    title: 'Mathematics, Science & ICT',
    desc: 'Strong foundations in Math, Physics, Chemistry, Biology, ICT, and beginner coding from university graduates.',
    accent: 'bg-blue-50 dark:bg-blue-950/60 text-[#1D4ED8] dark:text-blue-400',
  },
  {
    icon: BookOpen,
    title: 'Digital Study Hub & Ask Birhan',
    desc: 'Free revision notes, flashcards, quizzes, study streaks, and instant Q&A via Ask Birhan in 4 languages.',
    accent: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300',
  },
];

export const HomeAboutSection: React.FC<{ lang: Language; onGoParentForm: () => void }> = ({
  lang,
  onGoParentForm,
}) => {
  const c = SECTION_COPY[lang];
  return (
    <section
      id="about"
      className="py-14 lg:py-20 bg-white dark:bg-[#0F172A] border-b border-slate-200 dark:border-slate-800 scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left: Official Birhan Logo Showcase + Highlights */}
          <div className="lg:col-span-5">
            <div className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-[#0F172A] via-[#1E3A8A] to-[#1D4ED8] border border-blue-200/80 dark:border-blue-800/70 shadow-xl p-6 sm:p-8">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-20 -right-20 w-56 h-56 rounded-full bg-sky-300/20 blur-3xl"
              />
              <div className="relative mx-auto max-w-[300px] aspect-square w-full overflow-hidden rounded-2xl bg-white p-4 sm:p-5 shadow-md flex items-center justify-center">
                <img
                  src="/assets/aistudio/image_83504705.png"
                  alt="Birhan Tutors — Education for a Better Future"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="relative mt-6 grid grid-cols-3 gap-3 text-center pt-5 border-t border-white/10">
                <div>
                  <div className="font-mono-nums text-xl sm:text-2xl font-extrabold text-amber-300">
                    KG1–12
                  </div>
                  <div className="text-[11px] text-blue-100/80 mt-0.5">All Grades</div>
                </div>
                <div className="border-x border-white/10">
                  <div className="font-mono-nums text-xl sm:text-2xl font-extrabold text-white">
                    80+
                  </div>
                  <div className="text-[11px] text-blue-100/80 mt-0.5">Ethiopian Cities</div>
                </div>
                <div>
                  <div className="font-mono-nums text-xl sm:text-2xl font-extrabold text-blue-300">
                    4
                  </div>
                  <div className="text-[11px] text-blue-100/80 mt-0.5">Languages</div>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Story, Mission & Trust Checklist */}
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/80 text-xs font-bold text-[#1D4ED8] dark:text-blue-300">
              <Award className="w-3.5 h-3.5" />
              <span>{c.aboutEyebrow}</span>
            </div>

            <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight text-balance">
              {c.aboutTitle}
            </h2>

            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              {c.aboutP1}
            </p>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              {c.aboutP2}
            </p>

            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              {c.aboutPoints.map((pt) => (
                <li
                  key={pt}
                  className="flex items-start gap-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 bg-blue-50/60 dark:bg-slate-800/60 border border-blue-100 dark:border-slate-700/70 rounded-xl px-3.5 py-2.5"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400 shrink-0 mt-0.5" />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>

            <div className="pt-2">
              <button
                type="button"
                onClick={onGoParentForm}
                className="group inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl shadow-sm transition-all hover:-translate-y-0.5"
              >
                <span>{c.startParentBtn}</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export const HomeServicesSection: React.FC<{
  lang: Language;
  onGoParentForm: () => void;
  onGoTutorForm: () => void;
  onGoLearnOnline: () => void;
}> = ({ lang, onGoParentForm, onGoTutorForm, onGoLearnOnline }) => {
  const c = SECTION_COPY[lang];
  return (
    <section
      id="services"
      className="py-14 lg:py-20 bg-[#F8FAFC] dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800 scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-2.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/80 text-xs font-bold text-[#1D4ED8] dark:text-blue-300">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{c.servicesEyebrow}</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight text-balance">
              {c.servicesTitle}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
              {c.servicesSubtitle}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onGoLearnOnline}
              className="px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#1D4ED8] dark:text-blue-300 bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 rounded-xl hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
            >
              {c.openLearnBtn}
            </button>
            <button
              type="button"
              onClick={onGoTutorForm}
              className="px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-slate-900 dark:bg-slate-800 rounded-xl hover:bg-slate-800 dark:hover:bg-slate-700 transition-colors"
            >
              {c.startTutorBtn}
            </button>
          </div>
        </div>

        {/* 6 Modern Service Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {SERVICES.map((svc) => {
            const Icon = svc.icon;
            return (
              <div
                key={svc.title}
                className="group bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 hover:border-blue-300 dark:hover:border-blue-700 hover:shadow-[0_14px_32px_-16px_rgba(29,78,216,0.28)] transition-all duration-200 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3.5">
                  <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${svc.accent}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white group-hover:text-[#1D4ED8] dark:group-hover:text-blue-400 transition-colors">
                    {svc.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {svc.desc}
                  </p>
                  {svc.title.includes('National Exam Prep') && (
                    <NationalExamLinks lang={lang} variant="compact" />
                  )}
                </div>
                <button
                  type="button"
                  onClick={svc.title.includes('Study Hub') ? onGoLearnOnline : onGoParentForm}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1D4ED8] dark:text-blue-400 hover:underline self-start"
                >
                  <span>Learn more</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                </button>
              </div>
            );
          })}
        </div>

        {/* Subjects & Ethiopian Cities Strip */}
        <div
          id="subjects"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-4 scroll-mt-24"
        >
          <div className="lg:col-span-6 bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400" />
              <span>{c.subjectsTitle}</span>
            </h3>
            <div className="flex flex-wrap gap-2">
              {SUBJECT_OPTIONS.map((subj) => (
                <span
                  key={subj}
                  className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-blue-50 dark:bg-blue-950/50 text-[#1D4ED8] dark:text-blue-300 border border-blue-100 dark:border-blue-800/70"
                >
                  {subj}
                </span>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400" />
                <span>{c.coverageTitle}</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {c.coverageSubtitle}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ETHIOPIAN_CITIES.filter((city) => city !== 'Other')
                .slice(0, 30)
                .map((city) => (
                  <span
                    key={city}
                    className="px-2.5 py-1 text-[11px] font-medium rounded-lg bg-[#F8FAFC] dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700"
                  >
                    {city}
                  </span>
                ))}
              {ETHIOPIAN_CITIES.length > 31 && (
                <span className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-blue-50 dark:bg-blue-950/60 text-[#1D4ED8] dark:text-blue-300 border border-blue-200/80 dark:border-blue-800">
                  +{ETHIOPIAN_CITIES.length - 31} more cities & areas
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export const HomeContactSection: React.FC<HomeSectionsProps> = ({
  lang,
  onGoParentForm,
  onGoTutorForm,
  onGoMessages,
}) => {
  const c = SECTION_COPY[lang];
  return (
    <section
      id="contact"
      className="py-14 lg:py-20 bg-gradient-to-br from-[#1E3A8A] via-[#1D4ED8] to-[#2563EB] text-white scroll-mt-20 relative overflow-hidden"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 w-80 h-80 rounded-full bg-white/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-sky-300/15 blur-3xl"
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="max-w-2xl space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-xs font-bold text-blue-50">
            <Users className="w-3.5 h-3.5" />
            <span>{c.contactEyebrow}</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-balance">
            {c.contactTitle}
          </h2>
          <p className="text-sm sm:text-base text-blue-100 leading-relaxed">
            {c.contactSubtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Phone */}
          <div className="group rounded-2xl bg-white/12 hover:bg-white/20 border border-white/20 backdrop-blur-sm p-6 transition-all hover:-translate-y-0.5 flex flex-col gap-3">
            <div className="w-11 h-11 rounded-xl bg-white text-[#1D4ED8] flex items-center justify-center shadow-sm">
              <Phone className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <div className="text-xs font-medium text-blue-100">{c.phoneLabel}</div>
              <a
                href="tel:0948039021"
                className="block font-mono-nums text-xl font-extrabold tracking-tight hover:text-amber-200 transition-colors"
              >
                0948039021
              </a>
              <a
                href="tel:0703144821"
                className="block font-mono-nums text-lg font-extrabold tracking-tight text-blue-100 hover:text-amber-200 transition-colors"
              >
                0703144821
              </a>
            </div>
            <a
              href="tel:0948039021"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-200 mt-auto hover:underline"
            >
              <span>{c.callAction}</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
            </a>
          </div>

          {/* Telegram using phone number */}
          <a
            href="https://t.me/+251948039021"
            target="_blank"
            rel="noopener noreferrer"
            className="group rounded-2xl bg-white/12 hover:bg-white/20 border border-white/20 backdrop-blur-sm p-6 transition-all hover:-translate-y-0.5 flex flex-col gap-3"
          >
            <div className="w-11 h-11 rounded-xl bg-[#229ED9] text-white flex items-center justify-center shadow-sm">
              <Send className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-medium text-blue-100">{c.telegramLabel}</div>
              <div className="font-mono-nums text-xl font-extrabold tracking-tight mt-0.5">
                +251 948 039 021
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-200 mt-auto">
              <span>{c.telegramAction}</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </a>

          {/* Office Address */}
          <div className="rounded-2xl bg-white/12 border border-white/20 backdrop-blur-sm p-6 flex flex-col gap-3">
            <div className="w-11 h-11 rounded-xl bg-amber-300 text-slate-950 flex items-center justify-center shadow-sm">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-medium text-blue-100">{c.addressLabel}</div>
              <div className="font-display text-xl font-extrabold tracking-tight mt-0.5">
                Jemo, Addis Ababa
              </div>
            </div>
            <button
              type="button"
              onClick={onGoMessages}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-200 hover:underline mt-auto self-start"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>{c.inAppChatAction}</span>
            </button>
          </div>
        </div>

        {/* Bottom quick-action strip */}
        <div className="pt-6 border-t border-white/15 flex flex-wrap items-center justify-between gap-4">
          <p className="text-xs sm:text-sm text-blue-100">
            Birhan Tutors · ብርሃን ቱተርስ · Endalamaw Yemataw · Jemo, Addis Ababa
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onGoParentForm}
              className="px-5 py-2.5 text-xs sm:text-sm font-bold text-[#1D4ED8] bg-white hover:bg-blue-50 rounded-xl shadow-sm transition-colors"
            >
              {c.startParentBtn}
            </button>
            <button
              type="button"
              onClick={onGoTutorForm}
              className="px-5 py-2.5 text-xs sm:text-sm font-bold text-white bg-slate-950/50 hover:bg-slate-950/70 border border-white/25 rounded-xl transition-colors"
            >
              {c.startTutorBtn}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
