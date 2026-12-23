import React, { useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Code2,
  GraduationCap,
  Home,
  Laptop,
  MapPin,
  MessageSquare,
  Phone,
  Quote,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  X,
} from 'lucide-react';
import { ETHIOPIAN_CITIES, SUBJECT_OPTIONS, type AgencySettings, type Language, type TutorReview } from '../types';
import { NationalExamLinks } from './NationalExamLinks';
import { TelegramIcon } from './TelegramIcon';
import {
  buildSocialShareUrls,
  resolveAgencyTelegramHandle,
  resolveAgencyTelegramUrl,
} from '../utils/platformConfig';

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
    title: 'Online Learning Broker & Evaluations',
    desc: 'Direct access to ChatGPT, Gemini, YouTube, Khan Academy, CK-12, BBC & Wayground with short topic evaluations and progress tracking.',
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

const DATALIST_COPY: Record<
  Language,
  {
    subjectLabel: string;
    subjectPlaceholder: string;
    subjectOtherLabel: string;
    subjectOtherPlaceholder: string;
    subjectAction: string;
    subjectCount: (n: number) => string;
    cityLabel: string;
    cityPlaceholder: string;
    cityOtherLabel: string;
    cityOtherPlaceholder: string;
    cityAction: string;
    cityCount: (n: number) => string;
    otherOption: string;
    popular: string;
    clear: string;
    requestCustom: string;
  }
> = {
  en: {
    subjectLabel: 'Search or pick a subject',
    subjectPlaceholder: 'Type or choose a subject...',
    subjectOtherLabel: 'Other subject (please specify)',
    subjectOtherPlaceholder: 'e.g. Coding, French, Music, IELTS...',
    subjectAction: 'Find Tutors',
    subjectCount: (n) => `${n} subjects + Other`,
    cityLabel: 'Search or pick a city / area',
    cityPlaceholder: 'Type or choose a city or sub-city...',
    cityOtherLabel: 'Other city / village (please specify)',
    cityOtherPlaceholder: 'e.g. Town, sub-city, or village name...',
    cityAction: 'Find Local Tutors',
    cityCount: (n) => `${n} cities & areas + Other`,
    otherOption: 'Other',
    popular: 'Quick picks:',
    clear: 'Clear',
    requestCustom: 'Request a Tutor',
  },
  am: {
    subjectLabel: 'የትምህርት ዓይነት ይፈልጉ ወይም ይምረጡ',
    subjectPlaceholder: 'የትምህርት ዓይነት ይጻፉ ወይም ይምረጡ...',
    subjectOtherLabel: 'ሌላ የትምህርት ዓይነት (ይግለጹ)',
    subjectOtherPlaceholder: 'ለምሳሌ፡ ኮዲንግ፣ ፈረንሳይኛ፣ ሙዚቃ...',
    subjectAction: 'መምህራንን ይፈልጉ',
    subjectCount: (n) => `${n} የትምህርት ዓይነቶች + ሌላ`,
    cityLabel: 'ከተማ ወይም አካባቢ ይፈልጉ ወይም ይምረጡ',
    cityPlaceholder: 'ከተማ ወይም ክፍለ ከተማ ይጻፉ ወይም ይምረጡ...',
    cityOtherLabel: 'ሌላ ከተማ / ሰፈር (ይግለጹ)',
    cityOtherPlaceholder: 'ለምሳሌ፡ የከተማ፣ ክፍለ ከተማ ወይም ሰፈር ስም...',
    cityAction: 'የአካባቢ መምህራንን ይፈልጉ',
    cityCount: (n) => `${n} ከተሞችና አካባቢዎች + ሌላ`,
    otherOption: 'Other (ሌላ)',
    popular: 'ፈጣን ምርጫዎች:',
    clear: 'አጽዳ',
    requestCustom: 'መምህር ይጠይቁ',
  },
  om: {
    subjectLabel: 'Gosa barnootaa barbaadi ykn filadhu',
    subjectPlaceholder: 'Gosa barnootaa barreessi ykn filadhu...',
    subjectOtherLabel: 'Gosa barnootaa biraa (ibsi)',
    subjectOtherPlaceholder: 'fkn. Coding, Firaansaayii, Muuziqaa...',
    subjectAction: 'Barsiisota Barbaadi',
    subjectCount: (n) => `Gosa barnootaa ${n} + Biraa`,
    cityLabel: 'Magaalaa ykn naannoo barbaadi ykn filadhu',
    cityPlaceholder: 'Magaalaa barreessi ykn filadhu...',
    cityOtherLabel: 'Magaalaa / naannoo biraa (ibsi)',
    cityOtherPlaceholder: 'fkn. Maqaa magaalaa ykn naannoo...',
    cityAction: 'Barsiisota Naannoo Barbaadi',
    cityCount: (n) => `Magaalota ${n} + Biraa`,
    otherOption: 'Other (Biraa)',
    popular: 'Filannoo saffisaa:',
    clear: 'Haqi',
    requestCustom: 'Barsiisaa Gaafadhu',
  },
  ti: {
    subjectLabel: 'ዓይነት ትምህርቲ ድለ ወይ ምረጽ',
    subjectPlaceholder: 'ዓይነት ትምህርቲ ጽሓፍ ወይ ምረጽ...',
    subjectOtherLabel: 'ካልእ ዓይነት ትምህርቲ (ግለጽ)',
    subjectOtherPlaceholder: 'ንኣብነት፡ ኮዲንግ፣ ፈረንሳይኛ፣ ሙዚቃ...',
    subjectAction: 'መምህራን ድለ',
    subjectCount: (n) => `${n} ዓይነታት ትምህርቲ + ካልእ`,
    cityLabel: 'ከተማ ወይ ከባቢ ድለ ወይ ምረጽ',
    cityPlaceholder: 'ከተማ ወይ ከባቢ ጽሓፍ ወይ ምረጽ...',
    cityOtherLabel: 'ካልእ ከተማ / ከባቢ (ግለጽ)',
    cityOtherPlaceholder: 'ንኣብነት፡ ስም ከተማ ወይ ከባቢ...',
    cityAction: 'ናይ ከባቢ መምህራን ድለ',
    cityCount: (n) => `${n} ከተማታት + ካልእ`,
    otherOption: 'Other (ካልእ)',
    popular: 'ቅልጡፍ ምርጫታት:',
    clear: 'ኣጽሪ',
    requestCustom: 'መምህር ሕተት',
  },
};

const QUICK_SUBJECTS = ['Mathematics', 'Physics', 'Chemistry', 'English', 'Biology', 'Amharic'];
const QUICK_CITIES = ['Addis Ababa', 'Sheger City', 'Adama (Nazret)', 'Bahir Dar', 'Hawassa', 'Mekelle'];

function isOtherValue(val: string): boolean {
  const normalized = val.trim().toLowerCase();
  return normalized === 'other' || normalized.startsWith('other (') || normalized === 'ሌላ' || normalized === 'biraa' || normalized === 'ካልእ';
}

export const HomeServicesSection: React.FC<{
  lang: Language;
  onGoParentForm: () => void;
  onGoTutorForm: () => void;
  onGoLearnOnline: () => void;
  onSelectSubject?: (subject: string) => void;
  onSelectCity?: (city: string) => void;
}> = ({ lang, onGoParentForm, onGoTutorForm, onGoLearnOnline, onSelectSubject, onSelectCity }) => {
  const c = SECTION_COPY[lang];
  const d = DATALIST_COPY[lang];

  const [subjectInput, setSubjectInput] = useState('');
  const [otherSubjectText, setOtherSubjectText] = useState('');
  const [cityInput, setCityInput] = useState('');
  const [otherCityText, setOtherCityText] = useState('');

  const showOtherSubject = isOtherValue(subjectInput);
  const showOtherCity = isOtherValue(cityInput);

  const cityListWithoutOther = ETHIOPIAN_CITIES.filter((city) => city !== 'Other');
  const subjectListWithoutOther = SUBJECT_OPTIONS.filter((subj) => subj !== 'Other');

  const handleApplySubject = (valueOverride?: string) => {
    const raw = (valueOverride ?? subjectInput).trim();
    const resolved = isOtherValue(raw) ? otherSubjectText.trim() : raw;
    if (onSelectSubject && resolved) {
      onSelectSubject(resolved);
      return;
    }
    const el = document.getElementById('directory');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const handleApplyCity = (valueOverride?: string) => {
    const raw = (valueOverride ?? cityInput).trim();
    const resolved = isOtherValue(raw) ? otherCityText.trim() : raw;
    if (onSelectCity && resolved) {
      onSelectCity(resolved);
      return;
    }
    const el = document.getElementById('directory');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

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

        {/* Subjects & Ethiopian Cities Datalist Strip */}
        <div
          id="subjects"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-4 scroll-mt-24"
        >
          {/* Left: Core Subjects We Teach */}
          <div className="lg:col-span-6 bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400 shrink-0" />
                  <span>{c.subjectsTitle}</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {d.subjectCount(subjectListWithoutOther.length)}
                </p>
              </div>
              {subjectInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSubjectInput('');
                    setOtherSubjectText('');
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{d.clear}</span>
                </button>
              )}
            </div>

            <div className="space-y-3">
              <label htmlFor="home-subjects-input" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {d.subjectLabel}
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="home-subjects-input"
                    type="text"
                    list="home-subjects-datalist"
                    value={subjectInput}
                    onChange={(e) => setSubjectInput(e.target.value)}
                    placeholder={d.subjectPlaceholder}
                    className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl bg-[#F8FAFC] dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]"
                  />
                  <datalist id="home-subjects-datalist">
                    {subjectListWithoutOther.map((subj) => (
                      <option key={subj} value={subj} />
                    ))}
                    <option value="Other" />
                  </datalist>
                </div>
                <button
                  type="button"
                  onClick={() => handleApplySubject()}
                  className="px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-blue-600 dark:hover:bg-blue-500 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {d.subjectAction}
                </button>
              </div>

              {showOtherSubject && (
                <div className="space-y-2 p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/60">
                  <label htmlFor="home-subjects-other" className="block text-xs font-semibold text-[#1D4ED8] dark:text-blue-300">
                    {d.subjectOtherLabel}
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      id="home-subjects-other"
                      type="text"
                      value={otherSubjectText}
                      onChange={(e) => setOtherSubjectText(e.target.value)}
                      placeholder={d.subjectOtherPlaceholder}
                      className="flex-1 px-3 py-2 text-sm rounded-lg bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]"
                    />
                    <button
                      type="button"
                      onClick={onGoParentForm}
                      className="px-3 py-2 text-xs font-semibold text-[#1D4ED8] dark:text-blue-300 bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-700 hover:bg-blue-50 dark:hover:bg-blue-950/60 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {d.requestCustom}
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mr-1">
                  {d.popular}
                </span>
                {QUICK_SUBJECTS.filter((s) => (subjectListWithoutOther as readonly string[]).includes(s)).map((subj) => (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => {
                      setSubjectInput(subj);
                      handleApplySubject(subj);
                    }}
                    className="px-2.5 py-1 text-[11px] font-medium rounded-lg bg-[#F8FAFC] hover:bg-blue-50 hover:text-[#1D4ED8] hover:border-blue-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                  >
                    {subj}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setSubjectInput('Other')}
                  className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-colors cursor-pointer ${
                    showOtherSubject
                      ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                      : 'bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 text-[#1D4ED8] dark:text-blue-300 border-blue-200 dark:border-blue-800'
                  }`}
                >
                  {d.otherOption}
                </button>
              </div>
            </div>
          </div>

          {/* Right: Serving Addis Ababa & Major Ethiopian Cities */}
          <div className="lg:col-span-6 bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400 shrink-0" />
                  <span>{c.coverageTitle}</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {c.coverageSubtitle} · {d.cityCount(cityListWithoutOther.length)}
                </p>
              </div>
              {cityInput && (
                <button
                  type="button"
                  onClick={() => {
                    setCityInput('');
                    setOtherCityText('');
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{d.clear}</span>
                </button>
              )}
            </div>

            <div className="space-y-3">
              <label htmlFor="home-cities-input" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {d.cityLabel}
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="home-cities-input"
                    type="text"
                    list="home-cities-datalist"
                    value={cityInput}
                    onChange={(e) => setCityInput(e.target.value)}
                    placeholder={d.cityPlaceholder}
                    className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl bg-[#F8FAFC] dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]"
                  />
                  <datalist id="home-cities-datalist">
                    {cityListWithoutOther.map((city) => (
                      <option key={city} value={city} />
                    ))}
                    <option value="Other" />
                  </datalist>
                </div>
                <button
                  type="button"
                  onClick={() => handleApplyCity()}
                  className="px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-blue-600 dark:hover:bg-blue-500 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {d.cityAction}
                </button>
              </div>

              {showOtherCity && (
                <div className="space-y-2 p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/60">
                  <label htmlFor="home-cities-other" className="block text-xs font-semibold text-[#1D4ED8] dark:text-blue-300">
                    {d.cityOtherLabel}
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      id="home-cities-other"
                      type="text"
                      value={otherCityText}
                      onChange={(e) => setOtherCityText(e.target.value)}
                      placeholder={d.cityOtherPlaceholder}
                      className="flex-1 px-3 py-2 text-sm rounded-lg bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]"
                    />
                    <button
                      type="button"
                      onClick={onGoParentForm}
                      className="px-3 py-2 text-xs font-semibold text-[#1D4ED8] dark:text-blue-300 bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-700 hover:bg-blue-50 dark:hover:bg-blue-950/60 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {d.requestCustom}
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mr-1">
                  {d.popular}
                </span>
                {QUICK_CITIES.filter((city) => (cityListWithoutOther as readonly string[]).includes(city)).map((city) => (
                  <button
                    key={city}
                    type="button"
                    onClick={() => {
                      setCityInput(city);
                      handleApplyCity(city);
                    }}
                    className="px-2.5 py-1 text-[11px] font-medium rounded-lg bg-[#F8FAFC] hover:bg-blue-50 hover:text-[#1D4ED8] hover:border-blue-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                  >
                    {city}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setCityInput('Other')}
                  className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-colors cursor-pointer ${
                    showOtherCity
                      ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                      : 'bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 text-[#1D4ED8] dark:text-blue-300 border-blue-200 dark:border-blue-800'
                  }`}
                >
                  {d.otherOption}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

const FAQ_ITEMS: Array<{ q: Record<Language, string>; a: Record<Language, string> }> = [
  {
    q: {
      en: 'How does the agency commission work?',
      am: 'የኤጀንሲው ኮሚሽን እንዴት ይሰላል?',
      om: 'Koomishiniin eejansichaa akkamiin shallagama?',
      ti: 'ኮሚሽን እቲ ኤጀንሲ ከመይ ይስላዕ?',
    },
    a: {
      en: 'For home-to-home tutoring only, both the parent and the assigned teacher pay a one-time 10% commission on the agreed 12-hour salary for the first month only. Example: at 200 ETB/hr (12 hrs = 2,400 ETB), each pays 240 ETB once. No commission is charged after Month 1.',
      am: 'ለቤት ለቤት ትምህርት ብቻ ወላጁም መምህሩም በመጀመሪያው ወር በተስማሙበት የ12 ሰዓት ደመወዝ ላይ 10% አንድ ጊዜ ብቻ ይከፍላሉ። ለምሳሌ በ200 ብር/ሰዓት (12 ሰዓት = 2,400 ብር) እያንዳንዳቸው 240 ብር ብቻ ይከፍላሉ።',
      om: 'Barumsa mana-manaaf qofa, maatiifi barsiisaan ji’a jalqabaa irratti mindaa sa’aatii 12 irratti %10 al tokko qofa kaffalu. Ji’a 2ffaa irraa kaasee koomishiniin hin jiru.',
      ti: 'ንናይ ገዛ ንገዛ ትምህርቲ ጥራይ ወላድን መምህርን ኣብ ቀዳማይ ወርሒ ኣብ ደሞዝ 12 ሰዓት 10% ሓደ ግዜ ጥራይ ይኸፍሉ።',
    },
  },
  {
    q: {
      en: 'Is online tutoring charged any commission?',
      am: 'የኦንላይን ትምህርት ኮሚሽን አለው?',
      om: 'Barumsi online koomishiniii qabaa?',
      ti: 'ኦንላይን ትምህርቲ ኮሚሽን ኣለዎ ድዩ?',
    },
    a: {
      en: 'No. Online 1-to-1 tutoring is completely exempt from the home tutoring commission (0%).',
      am: 'አይደለም። የኦንላይን 1 ለ 1 ትምህርት ከኮሚሽን ሙሉ በሙሉ ነፃ ነው (0%)።',
      om: 'Lakki. Barumsi online 1-to-1 koomishinii irraa guutummaatti bilisa (0%).',
      ti: 'ኣይኮነን። ኦንላይን 1 ን 1 ትምህርቲ ካብ ኮሚሽን ሙሉእ ብሙሉእ ነጻ እዩ (0%)።',
    },
  },
  {
    q: {
      en: 'How do I pay through Telebirr?',
      am: 'ክፍያ በቴሌብር እንዴት እከፍላለሁ?',
      om: 'Telebirr dhaan akkamiin kaffala?',
      ti: 'ብቴሌብር ከመይ እኸፍል?',
    },
    a: {
      en: 'After an administrator assigns a home tutor, you will see our exact Telebirr account details, copy button, and required amount. Transfer manually, upload your receipt screenshot with transaction ID, and our admin verifies it manually.',
      am: 'አስተዳዳሪ መምህር ከመደበ በኋላ የቴሌብር ቁጥሩንና ትክክለኛውን መጠን ያያሉ። ክፍያውን ካስተላለፉ በኋላ ደረሰኙን (screenshot) ይጫኑ፤ አስተዳዳሪዎቻችን በእጅ አረጋግጠው ያፀድቁታል።',
      om: 'Bulchaan barsiisaa erga ramadee booda lakkoofsa Telebirr fi hamma kaffaltii agartu. Kaffaltii ergitee suuraa nagahee olkaa’i.',
      ti: 'ኣመሓዳሪ መምህር ምስ መደበ ቁጽሪ ቴሌብርን መጠን ክፍሊትን ክትርእዩ ኢኹም። ስክሪንሾት ቅብሊት ጽዓኑ።',
    },
  },
  {
    q: {
      en: 'What if the assigned tutor is not the right match?',
      am: 'የተመደበው መምህር ካልተስማማን ምን ይሆናል?',
      om: 'Barsiisaan ramadame yoo nuuf hin mijanne maaltu ta’a?',
      ti: 'ዝተመደበ መምህር እንተዘይተሰማሚዑ እንታይ ይኸውን?',
    },
    a: {
      en: 'You are covered by our Free Replacement Guarantee. Contact our coordinator or submit a replacement request in your dashboard and we will assign a vetted alternative at no extra fee.',
      am: 'ነፃ የመምህር መቀየሪያ ዋስትና አለን። በዳሽቦርድዎ ላይ ጥያቄ ያቅርቡ ወይም አስተባባሪያችንን ያነጋግሩ፤ ያለ ተጨማሪ ክፍያ ሌላ የተረጋገጠ መምህር እንመድባለን።',
      om: 'Wabii jijjiirraa barsiisaa bilisaa qabna. Kaffaltii dabalataa malee barsiisaa biraa ramadna.',
      ti: 'ነጻ ውሕስና ምቕያር መምህር ኣለና። ብዘይ ተወሳኺ ክፍሊት ካልእ ዝተረጋገጸ መምህር ንምድብ።',
    },
  },
  {
    q: {
      en: 'How are tutors verified for family safety?',
      am: 'መምህራን ለቤተሰብ ደህንነት እንዴት ይረጋገጣሉ?',
      om: 'Barsiisonni nageenya maatiif akkamiin mirkanaa’u?',
      ti: 'መምህራን ንደሕንነት ስድራቤት ከመይ ይረጋገጹ?',
    },
    a: {
      en: 'Every tutor submits a Fayda / National ID and CV before being approved. Private documents and contact numbers remain hidden from the public directory and are reviewed directly by our admin team.',
      am: 'ሁሉም መምህራን ከመፅደቃቸው በፊት የፋይዳ ብሔራዊ መታወቂያ እና CV ያቀርባሉ። የግል ሰነዶችና ስልክ ቁጥሮች ከሕዝብ ዝርዝር ተደብቀው በአስተዳዳሪዎች ብቻ ይታያሉ።',
      om: 'Barsiisonni hundi Fayda ID fi CV mirkaneessu. Odeeffannoon dhuunfaa dhokataadha.',
      ti: 'ኩሎም መምህራን ፋይዳ መንነትን CVን የቕርቡ። ግላዊ ሰነዳት ብኣመሓደርቲ ጥራይ ይረኣዩ።',
    },
  },
];

export const HomeFaqSection: React.FC<{ lang: Language }> = ({ lang }) => {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const title =
    lang === 'am'
      ? 'ተደጋጋሚ ጥያቄዎች'
      : lang === 'om'
        ? 'Gaaffiiwwan Yeroo Baay’ee Gaafataman'
        : lang === 'ti'
          ? 'ብተደጋጋሚ ዝሕተቱ ሕቶታት'
          : 'Frequently Asked Questions';

  return (
    <section
      id="faq"
      className="py-14 lg:py-16 bg-[#F8FAFC] dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800 scroll-mt-20"
    >
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="text-center space-y-2">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#1D4ED8] dark:text-blue-400">
            FAQ
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {title}
          </h2>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div key={idx}>
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="w-full px-5 sm:px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                >
                  <span className="text-sm sm:text-[15px] font-semibold text-slate-900 dark:text-white">
                    {item.q[lang] || item.q.en}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                      isOpen ? 'rotate-180 text-[#1D4ED8]' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 sm:px-6 pb-5 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.a[lang] || item.a.en}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

interface HomeTestimonialsSectionProps {
  lang: Language;
  reviews: TutorReview[];
  onGoParentForm: () => void;
  onBrowseTutors?: () => void;
}

const TESTIMONIAL_COPY: Record<
  Language,
  {
    eyebrow: string;
    title: string;
    subtitle: string;
    verifiedParent: string;
    reviewCount: (n: number) => string;
    emptyTitle: string;
    emptyBody: string;
    requestCta: string;
    browseCta: string;
  }
> = {
  en: {
    eyebrow: 'Parent Feedback',
    title: 'Verified Reviews from Matched Families',
    subtitle:
      'Every review shown here is submitted directly by a signed-in parent after working with a Birhan Tutors match.',
    verifiedParent: 'Verified Parent',
    reviewCount: (n) => `${n} verified ${n === 1 ? 'review' : 'reviews'}`,
    emptyTitle: 'Parent reviews appear here automatically',
    emptyBody:
      'We only display real feedback submitted by verified families after their tutoring match begins — no fabricated quotes or stock testimonials.',
    requestCta: 'Request a Tutor',
    browseCta: 'Browse Tutors',
  },
  am: {
    eyebrow: 'የወላጆች አስተያየት',
    title: 'ከተመደቡ ቤተሰቦች የተረጋገጡ ግምገማዎች',
    subtitle:
      'እዚህ የሚታዩት ሁሉም አስተያየቶች ከብርሃን ቱተርስ መምህር ጋር ከሰሩ ወላጆች በቀጥታ የተላኩ ናቸው።',
    verifiedParent: 'የተረጋገጠ ወላጅ',
    reviewCount: (n) => `${n} የተረጋገጡ አስተያየቶች`,
    emptyTitle: 'የወላጆች አስተያየት እዚህ በቀጥታ ይታያል',
    emptyBody:
      'የምናሳየው በተረጋገጡ ወላጆች የተላከ እውነተኛ አስተያየት ብቻ ነው — የውሸት ወይም የተፈጠሩ አስተያየቶች አንጠቀምም።',
    requestCta: 'መምህር ይጠይቁ',
    browseCta: 'መምህራንን ይመልከቱ',
  },
  om: {
    eyebrow: 'Yaada Maatiiwwanii',
    title: 'Madaallii Mirkanaa’e Maatiiwwan irraa',
    subtitle:
      'Yaadni asitti mul’atu hundi maatiiwwan barsiisaa Birhan Tutors waliin hojjetaniin kallattiin ergama.',
    verifiedParent: 'Maatii Mirkanaa’e',
    reviewCount: (n) => `Madaallii mirkanaa’e ${n}`,
    emptyTitle: 'Yaadni maatiiwwanii asitti ofumaan mul’ata',
    emptyBody:
      'Yaada dhugaa maatiiwwan mirkanaa’an irraa argame qofa agarsiisna — yaada sobaa hin fayyadamnu.',
    requestCta: 'Barsiisaa Gaafadhu',
    browseCta: 'Barsiisota Ilaali',
  },
  ti: {
    eyebrow: 'ርእይቶ ወለዲ',
    title: 'ዝተረጋገጹ ገምጋማት ካብ ስድራቤታት',
    subtitle:
      'ኣብዚ ዝረኣዩ ኩሎም ርእይቶታት ብቐጥታ ካብ ምስ መምህራን ብርሃን ቱተርስ ዝሰርሑ ወለዲ ዝተላእኩ እዮም።',
    verifiedParent: 'ዝተረጋገጸ ወላዲ',
    reviewCount: (n) => `${n} ዝተረጋገጹ ገምጋማት`,
    emptyTitle: 'ርእይቶ ወለዲ ኣብዚ ብቐጥታ ይረአ',
    emptyBody:
      'ሓቀኛ ርእይቶ ካብ ዝተረጋገጹ ወለዲ ጥራይ ኢና ነርኢ — ናይ ሓሶት ርእይቶ ኣይንጥቀምን።',
    requestCta: 'መምህር ሕተት',
    browseCta: 'መምህራን ርአ',
  },
};

function toReviewDateMs(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'object') {
    const maybe = value as { toMillis?: () => number; seconds?: number };
    if (typeof maybe.toMillis === 'function') return maybe.toMillis();
    if (typeof maybe.seconds === 'number') return maybe.seconds * 1000;
  }
  return 0;
}

export const HomeTestimonialsSection: React.FC<HomeTestimonialsSectionProps> = ({
  lang,
  reviews,
  onGoParentForm,
  onBrowseTutors,
}) => {
  const c = TESTIMONIAL_COPY[lang];
  const validReviews = reviews
    .filter((r) => typeof r.rating === 'number' && r.rating >= 1 && r.comment?.trim())
    .slice()
    .sort((a, b) => toReviewDateMs(b.createdAt) - toReviewDateMs(a.createdAt));

  const avgRating =
    validReviews.length > 0
      ? validReviews.reduce((sum, r) => sum + Math.min(5, Math.max(1, r.rating)), 0) /
        validReviews.length
      : 0;
  const visibleReviews = validReviews.slice(0, 6);

  return (
    <section
      id="testimonials"
      className="py-14 lg:py-16 bg-white dark:bg-[#0F172A] border-b border-slate-200 dark:border-slate-800 scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#1D4ED8] dark:text-blue-400">
              {c.eyebrow}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              {c.title}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              {c.subtitle}
            </p>
          </div>

          {validReviews.length > 0 && (
            <div className="inline-flex items-center gap-3 px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 self-start md:self-auto">
              <div className="flex items-center gap-0.5 text-amber-500">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star
                    key={n}
                    className={`w-4 h-4 ${n <= Math.round(avgRating) ? 'fill-amber-400 text-amber-400' : 'text-slate-300 dark:text-slate-600'}`}
                  />
                ))}
              </div>
              <div className="leading-tight">
                <span className="font-mono-nums text-sm font-extrabold text-slate-900 dark:text-white">
                  {avgRating.toFixed(1)}/5
                </span>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  {c.reviewCount(validReviews.length)}
                </span>
              </div>
            </div>
          )}
        </div>

        {visibleReviews.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {visibleReviews.map((rev) => {
              const clamped = Math.min(5, Math.max(1, Math.round(rev.rating)));
              const createdMs = toReviewDateMs(rev.createdAt);
              const dateLabel = createdMs
                ? new Date(createdMs).toLocaleDateString(undefined, {
                    year: 'numeric',
                    month: 'short',
                  })
                : '';
              return (
                <article
                  key={rev.id}
                  className="flex flex-col justify-between gap-4 p-5 rounded-2xl bg-[#F8FAFC] dark:bg-[#111827] border border-slate-200 dark:border-slate-800"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-0.5 text-amber-500" aria-label={`${clamped} out of 5 stars`}>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            className={`w-3.5 h-3.5 ${n <= clamped ? 'fill-amber-400 text-amber-400' : 'text-slate-300 dark:text-slate-600'}`}
                          />
                        ))}
                      </div>
                      <Quote className="w-4 h-4 text-slate-300 dark:text-slate-600 shrink-0" aria-hidden="true" />
                    </div>
                    <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                      “{rev.comment.trim()}”
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 dark:text-white truncate">
                        {rev.parentDisplayName || c.verifiedParent}
                      </div>
                      <div className="inline-flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                        <CheckCircle2 className="w-3 h-3 shrink-0" />
                        <span>{c.verifiedParent}</span>
                      </div>
                    </div>
                    {dateLabel && (
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-nums shrink-0">
                        {dateLabel}
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#111827] px-6 py-10 text-center max-w-2xl mx-auto space-y-4">
            <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200/70 dark:border-blue-800/70 text-[#1D4ED8] dark:text-blue-400 flex items-center justify-center mx-auto">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {c.emptyTitle}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {c.emptyBody}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={onGoParentForm}
                className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-blue-600 dark:hover:bg-blue-500 rounded-xl transition-colors cursor-pointer"
              >
                {c.requestCta}
              </button>
              {onBrowseTutors && (
                <button
                  type="button"
                  onClick={onBrowseTutors}
                  className="px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-colors cursor-pointer"
                >
                  {c.browseCta}
                </button>
              )}
            </div>
          </div>
        )}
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

export const HomeTelegramSection: React.FC<{
  lang: Language;
  agencySettings?: Partial<AgencySettings> | null;
}> = ({ lang, agencySettings }) => {
  const isAm = lang === 'am';
  const [copied, setCopied] = useState(false);
  const telegramUrl = resolveAgencyTelegramUrl(agencySettings);
  const telegramHandle = resolveAgencyTelegramHandle(agencySettings);
  const shareUrls = buildSocialShareUrls(
    telegramUrl,
    'Join the official Birhan Tutors Telegram channel for free Grades 1–12 Ethiopian study resources, exam tips, and tutoring updates!'
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(telegramUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section
      id="official-telegram"
      className="py-12 bg-sky-50/70 dark:bg-sky-950/20 border-t border-sky-100 dark:border-sky-900/40"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-sky-200 dark:border-sky-900/60 bg-white dark:bg-[#111827] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4 max-w-2xl">
            <div className="w-12 h-12 rounded-2xl bg-[#229ED9] text-white flex items-center justify-center shrink-0">
              <TelegramIcon className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                {isAm ? 'የብርሃን ቱተርስ ኦፊሴላዊ ቴሌግራም ገጽ' : 'Official Birhan Tutors Telegram Page'}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {isAm
                  ? 'ከ1ኛ እስከ 12ኛ ክፍል ነፃ የጥናት ግብዓቶችን፣ የብሔራዊ ፈተና ማስታወሻዎችን እና የአዳዲስ ቱተሮች ዝመናዎችን በቴሌግራም ያግኙ።'
                  : `Follow ${telegramHandle} for free Grades 1–12 textbooks, national exam preparation guides, new verified tutor announcements, and daily learning tips across Ethiopia.`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <a
              href={telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#229ED9] hover:bg-[#1b86b8] text-white text-sm font-semibold transition-colors whitespace-nowrap"
            >
              <TelegramIcon className="w-4 h-4" />
              <span>{isAm ? 'ቴሌግራምን ይቀላቀሉ' : 'Join Official Telegram'}</span>
            </a>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <span>{copied ? (isAm ? 'ተቀድቷል!' : 'Copied!') : (isAm ? 'ሊንክ ቅዳ' : 'Copy Link')}</span>
            </button>
            <a
              href={shareUrls.telegram}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-200 text-sm font-medium hover:bg-sky-100 dark:hover:bg-sky-900/50 transition-colors"
            >
              <span>{isAm ? 'አጋራ' : 'Share'}</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};
