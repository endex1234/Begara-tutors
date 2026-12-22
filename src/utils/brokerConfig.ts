import type {
  ExternalPlatform,
  ExternalPlatformCategory,
  Language,
  PerformanceBand,
} from '../types';
import { DEFAULT_MANAGED_GRADES, DEFAULT_MANAGED_SUBJECTS } from './learningConfig';

export const BROKER_DEFAULTS = {
  retentionDays: 90,
  freeDailyAssessments: 3,
  premiumDailyAssessments: 25,
  premiumPriceEtb: 250,
  tutorRecommendBelowScore: 65,
} as const;

export const PLATFORM_CATEGORY_LABELS: Record<
  ExternalPlatformCategory,
  Record<Language, string>
> = {
  ai: {
    en: 'AI Learning',
    am: 'AI ትምህርት',
    om: 'Barnoota AI',
    ti: 'AI ትምህርቲ',
  },
  video: {
    en: 'Video Learning',
    am: 'ቪዲዮ ትምህርት',
    om: 'Barnoota Viidiyoo',
    ti: 'ቪድዮ ትምህርቲ',
  },
  learning: {
    en: 'Learning & Assessment',
    am: 'ትምህርት እና ፈተና',
    om: 'Barnoota fi Qormaata',
    ti: 'ትምህርትን ፈተናን',
  },
};

export interface PlatformBrandMeta {
  code: string;
  bgClass: string;
  textClass: string;
  accentBorder: string;
}

export const PLATFORM_BRAND_META: Record<string, PlatformBrandMeta> = {
  chatgpt: {
    code: 'GPT',
    bgClass: 'bg-emerald-900 dark:bg-emerald-800',
    textClass: 'text-emerald-50',
    accentBorder: 'border-emerald-200 dark:border-emerald-800/70',
  },
  gemini: {
    code: 'GM',
    bgClass: 'bg-[#1D4ED8] dark:bg-blue-700',
    textClass: 'text-white',
    accentBorder: 'border-blue-200 dark:border-blue-800/70',
  },
  youtube: {
    code: 'YT',
    bgClass: 'bg-red-600 dark:bg-red-700',
    textClass: 'text-white',
    accentBorder: 'border-red-200 dark:border-red-900/70',
  },
  khan: {
    code: 'KA',
    bgClass: 'bg-teal-800 dark:bg-teal-700',
    textClass: 'text-teal-50',
    accentBorder: 'border-teal-200 dark:border-teal-800/70',
  },
  ck12: {
    code: 'CK',
    bgClass: 'bg-indigo-800 dark:bg-indigo-700',
    textClass: 'text-indigo-50',
    accentBorder: 'border-indigo-200 dark:border-indigo-800/70',
  },
  bbc: {
    code: 'BBC',
    bgClass: 'bg-slate-900 dark:bg-slate-100',
    textClass: 'text-white dark:text-slate-900',
    accentBorder: 'border-slate-300 dark:border-slate-700',
  },
  wayground: {
    code: 'WG',
    bgClass: 'bg-amber-600 dark:bg-amber-500',
    textClass: 'text-white dark:text-slate-950',
    accentBorder: 'border-amber-200 dark:border-amber-800/70',
  },
  default: {
    code: 'ED',
    bgClass: 'bg-slate-800 dark:bg-slate-700',
    textClass: 'text-white',
    accentBorder: 'border-slate-200 dark:border-slate-700',
  },
};

export function getPlatformBrand(logoKey?: string, name?: string): PlatformBrandMeta {
  const key = (logoKey || '').trim().toLowerCase();
  if (key && PLATFORM_BRAND_META[key]) return PLATFORM_BRAND_META[key];
  const lower = (name || '').toLowerCase();
  if (lower.includes('chatgpt') || lower.includes('openai')) return PLATFORM_BRAND_META.chatgpt;
  if (lower.includes('gemini')) return PLATFORM_BRAND_META.gemini;
  if (lower.includes('youtube')) return PLATFORM_BRAND_META.youtube;
  if (lower.includes('khan')) return PLATFORM_BRAND_META.khan;
  if (lower.includes('ck-12') || lower.includes('ck12')) return PLATFORM_BRAND_META.ck12;
  if (lower.includes('bbc')) return PLATFORM_BRAND_META.bbc;
  if (lower.includes('wayground') || lower.includes('quizizz')) return PLATFORM_BRAND_META.wayground;
  const initials = (name || 'ED')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');
  return {
    ...PLATFORM_BRAND_META.default,
    code: initials || 'ED',
  };
}

export const DEFAULT_EXTERNAL_PLATFORMS: ExternalPlatform[] = [
  {
    id: 'platform_chatgpt',
    ownerId: 'system_seed',
    name: 'ChatGPT',
    url: 'https://chatgpt.com/',
    lessonUrl: '',
    description:
      'Interactive AI tutor for step-by-step explanations, homework hints, practice problems, and language drafting.',
    category: 'ai',
    subjects: ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'English', 'ICT & Coding', 'Economics'],
    grades: DEFAULT_MANAGED_GRADES.slice(3),
    tier: 'free',
    logoKey: 'chatgpt',
    approved: true,
    recommended: true,
    disabled: false,
    orderIndex: 1,
  },
  {
    id: 'platform_gemini',
    ownerId: 'system_seed',
    name: 'Google Gemini',
    url: 'https://gemini.google.com/',
    lessonUrl: '',
    description:
      'Multilingual AI assistant ideal for summarizing chapters, solving STEM concepts, and practicing in Amharic, Afaan Oromo, Tigrigna, or English.',
    category: 'ai',
    subjects: DEFAULT_MANAGED_SUBJECTS.slice(0, 12),
    grades: DEFAULT_MANAGED_GRADES.slice(2),
    tier: 'free',
    logoKey: 'gemini',
    approved: true,
    recommended: true,
    disabled: false,
    orderIndex: 2,
  },
  {
    id: 'platform_youtube',
    ownerId: 'system_seed',
    name: 'YouTube',
    url: 'https://www.youtube.com/',
    lessonUrl: '',
    description:
      'Educational video walkthroughs, visual science experiments, Ethiopian exam revision playlists, and phonics songs.',
    category: 'video',
    subjects: DEFAULT_MANAGED_SUBJECTS,
    grades: DEFAULT_MANAGED_GRADES,
    tier: 'free',
    logoKey: 'youtube',
    approved: true,
    recommended: true,
    disabled: false,
    orderIndex: 3,
  },
  {
    id: 'platform_khan',
    ownerId: 'system_seed',
    name: 'Khan Academy',
    url: 'https://www.khanacademy.org/',
    lessonUrl: '',
    description:
      'Free mastery-based lessons and worked exercises covering early math through Grade 12 Calculus, Physics, Biology, and SAT prep.',
    category: 'learning',
    subjects: ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'Economics', 'History', 'Aptitude & SAT'],
    grades: DEFAULT_MANAGED_GRADES,
    tier: 'free',
    logoKey: 'khan',
    approved: true,
    recommended: true,
    disabled: false,
    orderIndex: 4,
  },
  {
    id: 'platform_ck12',
    ownerId: 'system_seed',
    name: 'CK-12',
    url: 'https://www.ck12.org/',
    lessonUrl: '',
    description:
      'Interactive FlexBooks, science simulations, and adaptive practice drills built for elementary, middle, and high school learners.',
    category: 'learning',
    subjects: ['Mathematics', 'General Science', 'Physics', 'Chemistry', 'Biology', 'Social Studies'],
    grades: DEFAULT_MANAGED_GRADES.slice(3),
    tier: 'free',
    logoKey: 'ck12',
    approved: true,
    recommended: false,
    disabled: false,
    orderIndex: 5,
  },
  {
    id: 'platform_bbc_english',
    ownerId: 'system_seed',
    name: 'BBC Learning English',
    url: 'https://www.bbc.co.uk/learningenglish',
    lessonUrl: '',
    description:
      'Trusted grammar, pronunciation, vocabulary, and listening lessons for building confident academic and everyday English.',
    category: 'learning',
    subjects: ['English', 'Aptitude & SAT'],
    grades: DEFAULT_MANAGED_GRADES.slice(3),
    tier: 'free',
    logoKey: 'bbc',
    approved: true,
    recommended: false,
    disabled: false,
    orderIndex: 6,
  },
  {
    id: 'platform_wayground',
    ownerId: 'system_seed',
    name: 'Wayground (Quizizz)',
    url: 'https://wayground.com/',
    lessonUrl: '',
    description:
      'Gamified quizzes, flashcards, and fast topic revision drills to test memory before exams and classroom assessments.',
    category: 'learning',
    subjects: DEFAULT_MANAGED_SUBJECTS.slice(0, 12),
    grades: DEFAULT_MANAGED_GRADES,
    tier: 'free',
    logoKey: 'wayground',
    approved: true,
    recommended: false,
    disabled: false,
    orderIndex: 7,
  },
];

export const SUBJECT_TOPIC_SUGGESTIONS: Record<string, string[]> = {
  Mathematics: ['Fractions & Decimals', 'Linear Equations', 'Quadratic Equations', 'Geometry & Angles', 'Trigonometry', 'Probability'],
  Physics: ['Motion & Kinematics', 'Newton’s Laws', 'Work & Energy', 'Electricity & Circuits', 'Optics & Waves'],
  Chemistry: ['Atomic Structure', 'Periodic Table', 'Chemical Bonding', 'Stoichiometry', 'Acids & Bases'],
  Biology: ['Cell Structure', 'Photosynthesis', 'Human Digestive System', 'Genetics & DNA', 'Ecology'],
  English: ['Verb Tenses', 'Reading Comprehension', 'Active & Passive Voice', 'Academic Vocabulary', 'Essay Structure'],
  Amharic: ['ፊደል እና ቃላት', 'ሰዋስው', 'ንባብ እና ትርጉም', 'ድርሰት አጻጻፍ'],
  'Afaan Oromo': ['Qubee fi Jecha', 'Seerluga', 'Dubbisuu fi Hubachuu', 'Barreessuu'],
  Tigrigna: ['ፊደላትን ቃላትን', 'ሰዋስው', 'ንባብን ኣረዳድኣን'],
  'General Science': ['States of Matter', 'Plants & Animals', 'Solar System', 'Energy Forms'],
  'ICT & Coding': ['Computer Basics', 'Algorithms & Logic', 'HTML & Web Basics', 'Python Fundamentals'],
  Economics: ['Supply & Demand', 'Market Structures', 'Inflation & Money', 'GDP & Growth'],
  Geography: ['Ethiopian Highlands', 'Climate Zones', 'Maps & Scale', 'Population Studies'],
  History: ['Ancient Ethiopia', 'Axumite Kingdom', 'World War II', 'African Independence'],
  'Aptitude & SAT': ['Number Series', 'Verbal Analogies', 'Data Interpretation', 'Logical Reasoning'],
};

export function getTopicSuggestions(subject: string): string[] {
  return (
    SUBJECT_TOPIC_SUGGESTIONS[subject] || [
      'Core Concepts',
      'Key Vocabulary',
      'Worked Examples',
      'Exam Review',
    ]
  );
}

export function isValidBrokerHttpsUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && parsed.hostname.includes('.');
  } catch {
    return false;
  }
}

export function getPerformanceBand(scorePct: number): Exclude<PerformanceBand, 'none'> {
  if (scorePct >= 90) return 'Excellent';
  if (scorePct >= 75) return 'Very Good';
  if (scorePct >= 60) return 'Good';
  return 'Needs More Practice';
}

export function getPerformanceBandStyles(band: PerformanceBand): string {
  switch (band) {
    case 'Excellent':
      return 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800';
    case 'Very Good':
      return 'text-[#1D4ED8] dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800';
    case 'Good':
      return 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800';
    case 'Needs More Practice':
      return 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800';
    default:
      return 'text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700';
  }
}

export function getPerformanceBandLabel(band: PerformanceBand, lang: Language): string {
  if (band === 'none') return '—';
  const labels: Record<Exclude<PerformanceBand, 'none'>, Record<Language, string>> = {
    Excellent: { en: 'Excellent', am: 'እጅግ በጣም ጥሩ', om: 'Baayʼee Gaarii', ti: 'ኣዝዩ ጽቡቕ' },
    'Very Good': { en: 'Very Good', am: 'በጣም ጥሩ', om: 'Baayʼee Gaarii', ti: 'ብጣዕሚ ጽቡቕ' },
    Good: { en: 'Good', am: 'ጥሩ', om: 'Gaarii', ti: 'ጽቡቕ' },
    'Needs More Practice': {
      en: 'Needs More Practice',
      am: 'ተጨማሪ ልምምድ ያስፈልጋል',
      om: 'Shaakala Dabalataa Barbaachisa',
      ti: 'ተወሳኺ ልምምድ የድሊ',
    },
  };
  return labels[band][lang] || band;
}

export function buildUnderstandingSummary(
  band: Exclude<PerformanceBand, 'none'>,
  topic: string,
  weakAreas: string[],
  lang: Language
): string {
  const focus = weakAreas.length > 0 ? weakAreas.slice(0, 2).join(', ') : topic;
  if (lang === 'am') {
    if (band === 'Excellent') return `በ"${topic}" ላይ ጠንካራ ግንዛቤ አሳይተዋል። ወደ ቀጣዩ ርዕስ መሸጋገር ይችላሉ።`;
    if (band === 'Very Good') return `በ"${topic}" ላይ ጥሩ ግንዛቤ አለዎት። "${focus}" ላይ ትንሽ ክለሳ ያድርጉ።`;
    if (band === 'Good') return `መሰረታዊ ጽንሰ-ሀሳቦችን ተረድተዋል። "${focus}" ላይ ተጨማሪ ምሳሌዎችን ይለማመዱ።`;
    return `በ"${focus}" ላይ ተጨማሪ ልምምድ ወይም የግል መምህር እገዛ ይመከራል።`;
  }
  if (lang === 'om') {
    if (band === 'Excellent') return `Mata duree "${topic}" sirriitti hubatteetta. Gara boqonnaa itti aanuutti darbi.`;
    if (band === 'Very Good') return `Hubannoo gaarii qabda. "${focus}" irratti irra deebiʼii shaakali.`;
    if (band === 'Good') return `Buʼuura hubatteetta. "${focus}" irratti fakkeenyota dabalataa hojjedhu.`;
    return `"${focus}" irratti shaakala dabalataa ykn gargaarsa barsiisaa dhuunfaa fudhadhu.`;
  }
  if (lang === 'ti') {
    if (band === 'Excellent') return `ኣብ "${topic}" ጽቡቕ ኣረዳድኣ ኣርኢኻ ኣለኻ። ናብ ቀጻሊ ርእሲ ክትሓልፍ ትኽእል ኢኻ።`;
    if (band === 'Very Good') return `ጽቡቕ ኣረዳድኣ ኣለካ። ኣብ "${focus}" ቁሩብ ምክልላስ ግበር።`;
    if (band === 'Good') return `መሰረታዊ ሓሳብ ተረዲእካ ኣለኻ። ኣብ "${focus}" ተወሳኺ ልምምድ ግበር።`;
    return `ኣብ "${focus}" ተወሳኺ ልምምድ ወይ ሓገዝ ብሕታዊ መምህር ይምከር።`;
  }
  if (band === 'Excellent') {
    return `Strong mastery of ${topic}. Ready to advance to the next lesson.`;
  }
  if (band === 'Very Good') {
    return weakAreas.length > 0
      ? `Solid grasp of ${topic}. Review ${focus} briefly to reach full mastery.`
      : `Solid grasp of ${topic} across all checked concepts.`;
  }
  if (band === 'Good') {
    return `Understands core ideas in ${topic}. Practice ${focus} with worked examples.`;
  }
  return `Needs stronger foundation in ${focus}. Revisit the lesson or book a private tutor.`;
}

export interface ActiveBrokerSessionLocal {
  sessionId: string;
  ownerId: string;
  platformId: string;
  platformName: string;
  platformUrl: string;
  gradeLevel: string;
  subject: string;
  topic: string;
  language: Language;
  startedAtMs: number;
  startedAtIso: string;
  returnedAtMs?: number;
  estimatedMinutes: number;
}

const ACTIVE_SESSION_STORAGE_KEY = 'birhan_active_broker_session_v1';

export function saveActiveBrokerSessionLocal(session: ActiveBrokerSessionLocal): void {
  try {
    localStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function loadActiveBrokerSessionLocal(uid?: string): ActiveBrokerSessionLocal | null {
  try {
    const raw = localStorage.getItem(ACTIVE_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveBrokerSessionLocal;
    if (!parsed || !parsed.sessionId || !parsed.startedAtMs) return null;
    if (uid && parsed.ownerId && parsed.ownerId !== uid) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearActiveBrokerSessionLocal(): void {
  try {
    localStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function computeEstimatedMinutes(startedAtMs: number, endMs: number = Date.now()): number {
  const diffMin = Math.round((endMs - startedAtMs) / 60000);
  return Math.max(1, Math.min(240, diffMin));
}

export interface BrokerAssessmentQuestion {
  id: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  skillTag: string;
  source: 'reusable_bank' | 'ai_generated';
}
