import type {
  AcademicSubjectScore,
  AgencySettings,
  FreeEducationalResource,
  FreeResourceCategory,
  OnlineSubscription,
  ParentRequest,
  TutorProfile,
} from '../types';
import { DEFAULT_AGENCY_SETTINGS } from './commission';

export const DEFAULT_TELEGRAM_URL = 'https://t.me/+bNNKquN1nSVjZWM0';
export const DEFAULT_TELEGRAM_MESSAGE_URL = 'https://t.me/+251948039021';
export const DEFAULT_TELEGRAM_HANDLE = 'Birhan Tutors Group';
export const DEFAULT_SUBSCRIPTION_AMOUNT_ETB = 50;
export const DEFAULT_SUBSCRIPTION_DURATION_DAYS = 30;
export const DEFAULT_FREE_TRIAL_DAYS = 3;

export const RESOURCE_CATEGORY_META: Record<
  FreeResourceCategory,
  { label: string; short: string; colorClass: string }
> = {
  textbook: {
    label: 'Free Textbooks',
    short: 'Textbook',
    colorClass: 'text-emerald-700 dark:text-emerald-300',
  },
  website: {
    label: 'Educational Websites',
    short: 'Website',
    colorClass: 'text-blue-700 dark:text-blue-300',
  },
  youtube_channel: {
    label: 'YouTube Learning Channels',
    short: 'YouTube Channel',
    colorClass: 'text-red-700 dark:text-red-300',
  },
  practice_exercise: {
    label: 'Practice Exercises',
    short: 'Practice',
    colorClass: 'text-indigo-700 dark:text-indigo-300',
  },
  exam_platform: {
    label: 'Online Exam Platforms',
    short: 'Exam Prep',
    colorClass: 'text-amber-700 dark:text-amber-300',
  },
  video: {
    label: 'Educational Videos',
    short: 'Video',
    colorClass: 'text-sky-700 dark:text-sky-300',
  },
};

export const NATIONWIDE_GRADES = [
  'All Grades',
  'Grade 1',
  'Grade 2',
  'Grade 3',
  'Grade 4',
  'Grade 5',
  'Grade 6',
  'Grade 7',
  'Grade 8',
  'Grade 9',
  'Grade 10',
  'Grade 11',
  'Grade 12',
] as const;

export const NATIONWIDE_SUBJECTS = [
  'All Subjects',
  'Mathematics',
  'English',
  'Physics',
  'Chemistry',
  'Biology',
  'Amharic',
  'Afaan Oromoo',
  'ICT',
  'Civics & Ethical Education',
  'History',
  'Geography',
  'Economics',
  'Environmental Science',
  'General Science',
] as const;

/**
 * Curated Ethiopia-accessible free educational links (zero file storage cost).
 * Admins can add, edit, disable, or delete additional live links in Firestore `freeResources`.
 */
export const DEFAULT_FREE_RESOURCES: FreeEducationalResource[] = [
  {
    id: 'builtin_moe_study',
    ownerId: 'system',
    title: 'Ministry of Education Study Portal',
    description: 'Official Ethiopian Grade 1–12 digital learning platform with curriculum lessons and guides.',
    url: 'https://study.moe.gov.et',
    gradeLevels: ['All Grades'],
    subject: 'All Subjects',
    topic: 'National Curriculum',
    category: 'website',
    language: 'en',
    ethiopiaFocused: true,
    active: true,
    orderIndex: 1,
  },
  {
    id: 'builtin_kehulum_books',
    ownerId: 'system',
    title: 'Kehulum Free Ethiopian Textbooks',
    description: 'Downloadable Grade 1–12 new and old curriculum student textbooks and teacher guides.',
    url: 'https://kehulum.com',
    gradeLevels: ['All Grades'],
    subject: 'All Subjects',
    topic: 'Textbooks & Guides',
    category: 'textbook',
    language: 'en',
    ethiopiaFocused: true,
    active: true,
    orderIndex: 2,
  },
  {
    id: 'builtin_ethiopiatemari',
    ownerId: 'system',
    title: 'EthiopiaTemari Digital Library',
    description: 'Free MoE student textbooks and past exam sheets organized by grade and subject.',
    url: 'https://ethiopiatemari.com',
    gradeLevels: ['All Grades'],
    subject: 'All Subjects',
    topic: 'Textbooks & Papers',
    category: 'textbook',
    language: 'en',
    ethiopiaFocused: true,
    active: true,
    orderIndex: 3,
  },
  {
    id: 'builtin_ethiobookreview',
    ownerId: 'system',
    title: 'Ethio Book Review — New Curriculum',
    description: 'Categorized new Ethiopian curriculum student textbooks from Grade 1 to Grade 12.',
    url: 'https://ethiobookreview.com',
    gradeLevels: ['All Grades'],
    subject: 'All Subjects',
    topic: 'New Curriculum PDFs',
    category: 'textbook',
    language: 'en',
    ethiopiaFocused: true,
    active: true,
    orderIndex: 4,
  },
  {
    id: 'builtin_temari_et',
    ownerId: 'system',
    title: 'Temari.et National Exam Prep',
    description: 'Free Grade 6, Grade 8, and Grade 12 national exam past papers and mock tests.',
    url: 'https://temari.et',
    gradeLevels: ['Grade 6', 'Grade 8', 'Grade 12'],
    subject: 'All Subjects',
    topic: 'National Exams',
    category: 'exam_platform',
    language: 'en',
    ethiopiaFocused: true,
    active: true,
    orderIndex: 5,
  },
  {
    id: 'builtin_ethioexam',
    ownerId: 'system',
    title: 'Ethio National Exam Hub',
    description: 'Entrance exam past papers, worked answers, and timed online practice exams.',
    url: 'https://ethioexam.et',
    gradeLevels: ['Grade 6', 'Grade 8', 'Grade 11', 'Grade 12'],
    subject: 'All Subjects',
    topic: 'Entrance Exams',
    category: 'exam_platform',
    language: 'en',
    ethiopiaFocused: true,
    active: true,
    orderIndex: 6,
  },
  {
    id: 'builtin_fikerlearn',
    ownerId: 'system',
    title: 'FikerLearn Question Bank',
    description: 'Structured question banks, concise notes, and practice quizzes for Ethiopian grades 6–12.',
    url: 'https://fikerlearn.com',
    gradeLevels: ['Grade 6', 'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'],
    subject: 'Mathematics',
    topic: 'Practice Questions',
    category: 'practice_exercise',
    language: 'en',
    ethiopiaFocused: true,
    active: true,
    orderIndex: 7,
  },
  {
    id: 'builtin_khan_academy',
    ownerId: 'system',
    title: 'Khan Academy (Free Worldwide)',
    description: 'Step-by-step video lessons and interactive exercises in Math, Physics, Chemistry, Biology, and English.',
    url: 'https://www.khanacademy.org',
    gradeLevels: ['All Grades'],
    subject: 'Mathematics',
    topic: 'Interactive Mastery',
    category: 'website',
    language: 'en',
    ethiopiaFocused: false,
    active: true,
    orderIndex: 8,
  },
  {
    id: 'builtin_phet_sims',
    ownerId: 'system',
    title: 'PhET Interactive Science Simulations',
    description: 'Free mobile-friendly Physics, Chemistry, Biology, and Math interactive labs.',
    url: 'https://phet.colorado.edu',
    gradeLevels: ['Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'],
    subject: 'Physics',
    topic: 'Virtual Labs',
    category: 'practice_exercise',
    language: 'en',
    ethiopiaFocused: false,
    active: true,
    orderIndex: 9,
  },
  {
    id: 'builtin_yt_organic_chem',
    ownerId: 'system',
    title: 'The Organic Chemistry Tutor (YouTube)',
    description: 'Clear problem-solving video tutorials for Algebra, Calculus, Physics, and Chemistry.',
    url: 'https://www.youtube.com/@TheOrganicChemistryTutor',
    gradeLevels: ['Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'],
    subject: 'Chemistry',
    topic: 'Problem Solving',
    category: 'youtube_channel',
    language: 'en',
    ethiopiaFocused: false,
    active: true,
    orderIndex: 10,
  },
  {
    id: 'builtin_yt_amoeba_sisters',
    ownerId: 'system',
    title: 'Amoeba Sisters — Biology (YouTube)',
    description: 'Visual animated Biology lessons covering cells, genetics, ecology, and human systems.',
    url: 'https://www.youtube.com/@AmoebaSisters',
    gradeLevels: ['Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'],
    subject: 'Biology',
    topic: 'Cell Biology & Genetics',
    category: 'youtube_channel',
    language: 'en',
    ethiopiaFocused: false,
    active: true,
    orderIndex: 11,
  },
  {
    id: 'builtin_yt_bbc_english',
    ownerId: 'system',
    title: 'BBC Learning English (YouTube)',
    description: 'Daily grammar, pronunciation, vocabulary, and listening videos for all grade levels.',
    url: 'https://www.youtube.com/@bbclearningenglish',
    gradeLevels: ['All Grades'],
    subject: 'English',
    topic: 'Grammar & Listening',
    category: 'youtube_channel',
    language: 'en',
    ethiopiaFocused: false,
    active: true,
    orderIndex: 12,
  },
  {
    id: 'builtin_yt_ethio_edu',
    ownerId: 'system',
    title: 'Ethiopian Education Video Search (MoE)',
    description: 'Direct YouTube collection of Ethiopian curriculum explanations in Amharic and English.',
    url: 'https://www.youtube.com/results?search_query=ethiopian+curriculum+grade+1+to+12+lessons',
    gradeLevels: ['All Grades'],
    subject: 'Amharic',
    topic: 'Local Curriculum Videos',
    category: 'video',
    language: 'am',
    ethiopiaFocused: true,
    active: true,
    orderIndex: 13,
  },
  {
    id: 'builtin_openstax',
    ownerId: 'system',
    title: 'OpenStax Free Science & Math Books',
    description: 'Peer-reviewed free Physics, Biology, Chemistry, and Economics textbooks for senior grades.',
    url: 'https://openstax.org/subjects',
    gradeLevels: ['Grade 10', 'Grade 11', 'Grade 12'],
    subject: 'Physics',
    topic: 'Reference Textbooks',
    category: 'textbook',
    language: 'en',
    ethiopiaFocused: false,
    active: true,
    orderIndex: 14,
  },
];

export function resolveAgencyTelegramUrl(settings?: Partial<AgencySettings> | null): string {
  const candidate = (settings?.officialTelegramUrl || '').trim();
  if (
    candidate &&
    candidate !== DEFAULT_TELEGRAM_MESSAGE_URL &&
    /^https:\/\/(t\.me|telegram\.me)\/[a-zA-Z0-9_+/-]+$/.test(candidate)
  ) {
    return candidate;
  }
  return DEFAULT_TELEGRAM_URL;
}

export function resolveAgencyTelegramHandle(settings?: Partial<AgencySettings> | null): string {
  return (settings?.officialTelegramHandle || '').trim() || DEFAULT_TELEGRAM_HANDLE;
}

export function resolveSubscriptionConfig(settings?: Partial<AgencySettings> | null) {
  const s = { ...DEFAULT_AGENCY_SETTINGS, ...(settings || {}) };
  return {
    amountEtb: Math.max(1, Math.round(Number(s.subscriptionAmountEtb) || DEFAULT_SUBSCRIPTION_AMOUNT_ETB)),
    durationDays: Math.max(1, Math.round(Number(s.subscriptionDurationDays) || DEFAULT_SUBSCRIPTION_DURATION_DAYS)),
    freeTrialDays: Math.max(1, Math.round(Number(s.freeTrialDays) || DEFAULT_FREE_TRIAL_DAYS)),
    instructions:
      (s.subscriptionInstructions || '').trim() ||
      '1. Open Telebirr on your phone. 2. Send the subscription fee to the official Birhan Tutors Telebirr account above. 3. Take a screenshot of the receipt. 4. Upload the receipt screenshot below with the transaction reference number, amount paid, and date for manual administrator verification.',
  };
}

export function isSafeExternalHttpsUrl(raw: string): boolean {
  try {
    const u = new URL(raw.trim());
    return u.protocol === 'https:' && u.hostname.includes('.');
  } catch {
    return false;
  }
}

// ===== ACADEMIC PERFORMANCE HELPERS =====
export function computeAcademicSummary(subjects: AcademicSubjectScore[]) {
  if (!subjects || subjects.length === 0) {
    return {
      totalScore: 0,
      averageScore: 0,
      letterGrade: '—',
      strengths: [] as AcademicSubjectScore[],
      needsImprovement: [] as AcademicSubjectScore[],
    };
  }
  const clean = subjects.map((s) => ({
    ...s,
    score: Math.max(0, Math.min(100, Math.round(Number(s.score) || 0))),
  }));
  const totalScore = clean.reduce((sum, s) => sum + s.score, 0);
  const averageScore = Math.round((totalScore / clean.length) * 10) / 10;
  const letterGrade = getLetterGrade(averageScore);
  const sorted = [...clean].sort((a, b) => b.score - a.score);
  const strengths = sorted.filter((s) => s.score >= 80).slice(0, 3);
  const needsImprovement = [...clean]
    .sort((a, b) => a.score - b.score)
    .filter((s) => s.score < 70)
    .slice(0, 3);
  return { totalScore, averageScore, letterGrade, strengths, needsImprovement };
}

export function getLetterGrade(score: number): string {
  if (score >= 90) return 'A+';
  if (score >= 85) return 'A';
  if (score >= 80) return 'A-';
  if (score >= 75) return 'B+';
  if (score >= 70) return 'B';
  if (score >= 60) return 'C';
  if (score >= 50) return 'D';
  return 'F';
}

// ===== REFERRAL HELPERS =====
export function generateReferralCode(uid: string): string {
  const clean = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const suffix = clean.slice(0, 4) + clean.slice(-4);
  return `BT${suffix.padEnd(6, 'X')}`;
}

export function buildReferralLink(code: string): string {
  if (typeof window === 'undefined') return `https://birhantutors.com/?ref=${encodeURIComponent(code)}`;
  return `${window.location.origin}/?ref=${encodeURIComponent(code)}`;
}

export function buildSocialShareUrls(shareUrl: string, text: string) {
  const u = encodeURIComponent(shareUrl);
  const t = encodeURIComponent(text);
  return {
    telegram: `https://t.me/share/url?url=${u}&text=${t}`,
    whatsapp: `https://wa.me/?text=${t}%20${u}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${u}`,
  };
}

// ===== SUBSCRIPTION & TRIAL TIME HELPERS =====
export function getSubscriptionTimeState(sub: OnlineSubscription | null, nowMs = Date.now()) {
  if (!sub) {
    return {
      hasSubscriptionDoc: false,
      isTrialActive: false,
      isPaidActive: false,
      isExpired: false,
      isExpiringSoon: false,
      remainingDays: 0,
      remainingHours: 0,
      accessGranted: false,
    };
  }
  const trialEndMs = sub.trialEndsAtIso ? new Date(sub.trialEndsAtIso).getTime() : 0;
  const subEndMs = sub.subscriptionExpiryIso ? new Date(sub.subscriptionExpiryIso).getTime() : 0;

  const isPaidActive = sub.status === 'active' && subEndMs > nowMs;
  const isTrialActive =
    (sub.status === 'trial_active' || sub.status === 'pending_verification' || sub.status === 'info_requested') &&
    trialEndMs > nowMs;

  const activeEndMs = isPaidActive ? subEndMs : isTrialActive ? trialEndMs : 0;
  const diffMs = Math.max(0, activeEndMs - nowMs);
  const remainingHours = Math.ceil(diffMs / 3_600_000);
  const remainingDays = Math.ceil(diffMs / 86_400_000);
  const isExpiringSoon = activeEndMs > 0 && diffMs <= 24 * 3_600_000 * (isPaidActive ? 3 : 1);

  return {
    hasSubscriptionDoc: true,
    isTrialActive,
    isPaidActive,
    isExpired: !isPaidActive && !isTrialActive,
    isExpiringSoon,
    remainingDays,
    remainingHours,
    accessGranted: isPaidActive || isTrialActive,
  };
}

// ===== SMART TUTOR-PARENT MATCHING ENGINE =====
export interface SmartMatchSuggestion {
  key: string;
  tutor: TutorProfile;
  parent: ParentRequest;
  score: number;
  reasons: string[];
}

function norm(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
}

export function computeSmartMatchesForParent(
  parent: ParentRequest,
  tutors: TutorProfile[]
): SmartMatchSuggestion[] {
  const out: SmartMatchSuggestion[] = [];
  const pCity = norm(parent.city || '');
  const pVillage = norm(parent.village || '');
  const pSubjects = (parent.subjects || []).map(norm).filter(Boolean);
  const pGrade = norm(parent.gradeLevel || '');
  const pMethod = parent.tutoringMethod || 'home';

  for (const tutor of tutors) {
    if (tutor.status === 'rejected' || tutor.id.startsWith('sample_') || tutor.ownerId === parent.ownerId) {
      continue;
    }
    let score = 0;
    const reasons: string[] = [];

    const tCity = norm(tutor.city || '');
    const tVillages = (tutor.villagesCovered || []).map(norm);
    const tSubjects = (tutor.subjects || []).map(norm);
    const tGrades = (tutor.gradesTaught || []).map(norm);
    const tMode = tutor.tutoringMode || 'both';

    if (pCity && tCity && (pCity === tCity || pCity.includes(tCity) || tCity.includes(pCity))) {
      score += 20;
      reasons.push(`Same city (${tutor.city})`);
    }
    if (pVillage && tVillages.some((v) => v && (v.includes(pVillage) || pVillage.includes(v)))) {
      score += 25;
      reasons.push(`Covers ${parent.village}`);
    }
    const sharedSubjects = pSubjects.filter((s) => tSubjects.some((ts) => ts.includes(s) || s.includes(ts)));
    if (sharedSubjects.length > 0) {
      score += Math.min(30, sharedSubjects.length * 15);
      reasons.push(`${sharedSubjects.length} matching subject${sharedSubjects.length > 1 ? 's' : ''}`);
    }
    if (pGrade && tGrades.some((g) => g === pGrade || g.includes(pGrade))) {
      score += 15;
      reasons.push(`Teaches ${parent.gradeLevel}`);
    }
    if (tMode === 'both' || tMode === pMethod) {
      score += 10;
      reasons.push(pMethod === 'online' ? 'Offers Online tutoring' : 'Offers Home-to-Home');
    }
    const rateOk =
      parent.budgetMax <= 0 ||
      tutor.hourlyRateMin <= parent.budgetMax * 1.15;
    if (rateOk && tutor.hourlyRateMin > 0) {
      score += 10;
      reasons.push(`Fits budget (${tutor.hourlyRateMin}–${tutor.hourlyRateMax} ETB/hr)`);
    }
    if (score >= 35) {
      out.push({
        key: `${parent.id}_${tutor.id}`,
        tutor,
        parent,
        score: Math.min(100, score),
        reasons,
      });
    }
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 6);
}

export function computeSmartMatchesForTutor(
  tutor: TutorProfile,
  parents: ParentRequest[]
): SmartMatchSuggestion[] {
  const out: SmartMatchSuggestion[] = [];
  for (const parent of parents) {
    if (parent.status !== 'open' || parent.id.startsWith('sample_') || parent.ownerId === tutor.ownerId) {
      continue;
    }
    const hits = computeSmartMatchesForParent(parent, [tutor]);
    if (hits.length > 0) out.push(hits[0]);
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 6);
}
