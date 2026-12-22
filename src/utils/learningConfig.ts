import type { AiProviderId, Language, LearningSettings } from '../types';

export const DEFAULT_MANAGED_GRADES: string[] = [
  'KG 1',
  'KG 2',
  'KG 3',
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
];

export const DEFAULT_MANAGED_SUBJECTS: string[] = [
  'Mathematics',
  'Physics',
  'Chemistry',
  'Biology',
  'English',
  'Amharic',
  'Afaan Oromo',
  'Tigrigna',
  'General Science',
  'Social Studies',
  'Geography',
  'History',
  'Civics & Ethical Education',
  'Economics',
  'ICT & Coding',
  'Aptitude & SAT',
];

export const GEMINI_MODEL_OPTIONS: Array<{ id: string; label: string }> = [
  { id: 'gemini-helium', label: 'Gemini Helium (Fast & Balanced — Default)' },
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash Lite (Lowest Latency)' },
];

export const OPENAI_MODEL_OPTIONS: Array<{ id: string; label: string }> = [
  { id: 'gpt-4o-mini', label: 'GPT-4o mini (Fast & Cost-Effective — Default)' },
  { id: 'gpt-4o', label: 'GPT-4o (Flagship Multimodal)' },
  { id: 'gpt-4.1-mini', label: 'GPT-4.1 mini (Strong Reasoning)' },
  { id: 'gpt-4.1-nano', label: 'GPT-4.1 nano (Ultra Fast)' },
];

export const DEFAULT_LEARNING_SETTINGS: LearningSettings = {
  id: 'config',
  enabledProviders: ['gemini', 'openai'],
  defaultProvider: 'gemini',
  geminiModel: 'gemini-helium',
  openAiModel: 'gpt-4o-mini',
  dailyAiLimitPerStudent: 40,
  managedGrades: DEFAULT_MANAGED_GRADES,
  managedSubjects: DEFAULT_MANAGED_SUBJECTS,
  retentionDays: 90,
  freeDailyAssessments: 3,
  premiumDailyAssessments: 25,
  premiumPriceEtb: 250,
  tutorRecommendBelowScore: 65,
  updatedByUid: '',
  updatedByEmail: '',
};

export const LEARNING_LANGUAGE_LABELS: Record<Language, { label: string; native: string }> = {
  en: { label: 'English', native: 'English' },
  am: { label: 'Amharic', native: 'አማርኛ' },
  om: { label: 'Afaan Oromo', native: 'Afaan Oromoo' },
  ti: { label: 'Tigrigna', native: 'ትግርኛ' },
};

export interface ServerProviderAvailability {
  gemini: boolean;
  openai: boolean;
  youtube: boolean;
  defaultGeminiModel: string;
  defaultOpenAiModel: string;
}

export function extractYouTubeVideoId(raw: string): string | null {
  const trimmed = raw.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
    const v = parsed.searchParams.get('v');
    if (v && /^[a-zA-Z0-9_-]{6,20}$/.test(v)) return v;
    const match = parsed.pathname.match(/^\/(?:embed|shorts|live)\/([a-zA-Z0-9_-]{6,20})/);
    if (match) return match[1];
  }
  if (host === 'youtu.be') {
    const id = parsed.pathname.replace(/^\//, '').split('/')[0];
    if (/^[a-zA-Z0-9_-]{6,20}$/.test(id)) return id;
  }
  return null;
}

export function getSafeYouTubeEmbedUrl(youtubeId: string): string {
  const clean = youtubeId.trim();
  if (!/^[a-zA-Z0-9_-]{6,20}$/.test(clean)) return '';
  return `https://www.youtube-nocookie.com/embed/${clean}?rel=0`;
}

export function getYouTubeThumbnailUrl(youtubeId: string, stored?: string): string {
  if (stored && /^https:\/\/(i\.ytimg\.com|img\.youtube\.com|i\d*\.ytimg\.com)\//i.test(stored)) {
    return stored;
  }
  const clean = youtubeId.trim();
  if (/^[a-zA-Z0-9_-]{6,20}$/.test(clean)) {
    return `https://i.ytimg.com/vi/${clean}/hqdefault.jpg`;
  }
  return '';
}

export function getTodayDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getProviderLabel(id: AiProviderId): string {
  return id === 'openai' ? 'ChatGPT (OpenAI)' : 'Google Gemini';
}

export function normalizeLearningSettings(
  raw?: Partial<LearningSettings> | null
): LearningSettings {
  if (!raw) return DEFAULT_LEARNING_SETTINGS;
  const enabled = Array.isArray(raw.enabledProviders)
    ? raw.enabledProviders.filter((p): p is AiProviderId => p === 'gemini' || p === 'openai')
    : DEFAULT_LEARNING_SETTINGS.enabledProviders;
  const safeEnabled: AiProviderId[] = enabled.length > 0 ? Array.from(new Set(enabled)) : ['gemini'];
  const defaultProvider: AiProviderId =
    raw.defaultProvider && safeEnabled.includes(raw.defaultProvider)
      ? raw.defaultProvider
      : safeEnabled[0];
  return {
    id: 'config',
    enabledProviders: safeEnabled,
    defaultProvider,
    geminiModel: (raw.geminiModel || DEFAULT_LEARNING_SETTINGS.geminiModel).trim().slice(0, 64),
    openAiModel: (raw.openAiModel || DEFAULT_LEARNING_SETTINGS.openAiModel).trim().slice(0, 64),
    dailyAiLimitPerStudent: Math.max(
      1,
      Math.min(200, Math.round(Number(raw.dailyAiLimitPerStudent) || 40))
    ),
    managedGrades:
      Array.isArray(raw.managedGrades) && raw.managedGrades.length > 0
        ? raw.managedGrades.slice(0, 20)
        : DEFAULT_MANAGED_GRADES,
    managedSubjects:
      Array.isArray(raw.managedSubjects) && raw.managedSubjects.length > 0
        ? raw.managedSubjects.slice(0, 40)
        : DEFAULT_MANAGED_SUBJECTS,
    retentionDays: Math.max(7, Math.min(365, Math.round(Number(raw.retentionDays) || 90))),
    freeDailyAssessments: Math.max(
      1,
      Math.min(20, Math.round(Number(raw.freeDailyAssessments) || 3))
    ),
    premiumDailyAssessments: Math.max(
      5,
      Math.min(100, Math.round(Number(raw.premiumDailyAssessments) || 25))
    ),
    premiumPriceEtb: Math.max(0, Math.min(10000, Math.round(Number(raw.premiumPriceEtb) || 250))),
    tutorRecommendBelowScore: Math.max(
      20,
      Math.min(90, Math.round(Number(raw.tutorRecommendBelowScore) || 65))
    ),
    updatedByUid: raw.updatedByUid || '',
    updatedByEmail: raw.updatedByEmail || '',
    updatedAt: raw.updatedAt,
  };
}
