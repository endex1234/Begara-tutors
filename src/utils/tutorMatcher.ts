import type {
  MatchAgreement,
  ParentRequest,
  SessionLog,
  TutorProfile,
  TutorReview,
} from '../types';

export interface MatchCriteria {
  village?: string;
  gradeLevel?: string;
  subject?: string;
  maxBudget?: number;
  language?: string;
  preferredSlot?: string;
}

export interface TutorFitResult {
  score: number;
  reasons: string[];
  missing: string[];
}

export type TutorBadgeId = 'top_rated' | 'verified_pro' | 'reliable_logger' | 'fast_responder';

export interface TutorLeaderboardEntry {
  tutor: TutorProfile;
  avgRating: number;
  reviewCount: number;
  confirmedSessions: number;
  totalSessions: number;
  confirmRate: number;
  activeMatches: number;
  score: number;
  badges: TutorBadgeId[];
}

const LANG_CODE_TO_NAME: Record<string, string> = {
  en: 'English',
  am: 'Amharic',
  om: 'Afaan Oromoo',
  ti: 'Tigrigna',
};

export function isSafeHttpsUrl(raw?: string): boolean {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 300) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function extractCriteriaFromRequest(req: ParentRequest): MatchCriteria {
  return {
    village: req.village,
    gradeLevel: req.gradeLevel,
    subject: req.subjects[0] || '',
    maxBudget: req.budgetMax,
    language: LANG_CODE_TO_NAME[req.preferredLanguage] || req.preferredLanguage,
  };
}

export function computeTutorFit(tutor: TutorProfile, criteria: MatchCriteria): TutorFitResult {
  let score = 0;
  let maxPossible = 0;
  const reasons: string[] = [];
  const missing: string[] = [];

  const village = criteria.village?.trim().toLowerCase() || '';
  if (village) {
    maxPossible += 26;
    const hit = tutor.villagesCovered.some(
      (v) => v.toLowerCase().includes(village) || village.includes(v.toLowerCase())
    );
    if (hit) {
      score += 26;
      reasons.push(`Covers ${criteria.village}`);
    } else {
      missing.push(`Outside ${criteria.village}`);
    }
  }

  const grade = criteria.gradeLevel?.trim() || '';
  if (grade) {
    maxPossible += 24;
    if (tutor.gradesTaught.includes(grade)) {
      score += 24;
      reasons.push(`Teaches ${grade}`);
    } else {
      missing.push(`Doesn't list ${grade}`);
    }
  }

  const subject = criteria.subject?.trim().toLowerCase() || '';
  if (subject) {
    maxPossible += 22;
    const hit = tutor.subjects.some(
      (s) => s.toLowerCase() === subject || s.toLowerCase().includes(subject)
    );
    if (hit) {
      score += 22;
      reasons.push(criteria.subject!);
    } else {
      missing.push(`Missing ${criteria.subject}`);
    }
  }

  if (typeof criteria.maxBudget === 'number' && criteria.maxBudget > 0) {
    maxPossible += 16;
    if (tutor.hourlyRateMin <= criteria.maxBudget) {
      const fullFit = tutor.hourlyRateMax <= criteria.maxBudget;
      score += fullFit ? 16 : 12;
      reasons.push(fullFit ? 'Within budget' : 'Rate overlaps budget');
    } else {
      missing.push(`Above ${criteria.maxBudget} ETB/hr`);
    }
  }

  const lang = criteria.language?.trim().toLowerCase() || '';
  if (lang) {
    maxPossible += 7;
    const hit = tutor.languagesSpoken.some((l) => l.toLowerCase().includes(lang));
    if (hit) {
      score += 7;
      reasons.push(criteria.language!);
    } else {
      missing.push(`No ${criteria.language} listed`);
    }
  }

  const slot = criteria.preferredSlot?.trim() || '';
  if (slot) {
    maxPossible += 5;
    const hit = (tutor.weeklyAvailability || []).includes(slot);
    if (hit) {
      score += 5;
      reasons.push('Open at chosen time');
    } else {
      missing.push('Different time slot');
    }
  }

  if (maxPossible === 0) {
    let base = 60;
    if (tutor.nationalIdVerified && tutor.cvVerified) base += 20;
    else if (tutor.hasNationalId && tutor.hasCv) base += 12;
    if (tutor.experienceYears >= 3) base += 10;
    if (isSafeHttpsUrl(tutor.demoVideoUrl) || Boolean(tutor.handwritingSampleDataUrl)) base += 5;
    if ((tutor.weeklyAvailability || []).length >= 3) base += 5;
    return {
      score: Math.min(100, base),
      reasons: [
        tutor.nationalIdVerified && tutor.cvVerified ? 'ID & CV verified' : 'Verified docs on file',
        `${tutor.experienceYears} yrs exp`,
      ],
      missing: [],
    };
  }

  const trustBonus =
    (tutor.nationalIdVerified && tutor.cvVerified ? 4 : tutor.hasNationalId ? 2 : 0) +
    (tutor.demoVideoUrl && isSafeHttpsUrl(tutor.demoVideoUrl) ? 1 : 0);

  const normalized = Math.round((score / maxPossible) * 95) + trustBonus;
  return {
    score: Math.max(0, Math.min(100, normalized)),
    reasons,
    missing,
  };
}

export function buildTutorLeaderboard(params: {
  tutors: TutorProfile[];
  reviews: TutorReview[];
  sessionLogs: SessionLog[];
  matches: MatchAgreement[];
}): TutorLeaderboardEntry[] {
  const { tutors, reviews, sessionLogs, matches } = params;

  const reviewsByTutor = new Map<string, TutorReview[]>();
  for (const r of reviews) {
    const arr = reviewsByTutor.get(r.tutorProfileId) || [];
    arr.push(r);
    reviewsByTutor.set(r.tutorProfileId, arr);
  }

  const logsByTutorOwner = new Map<string, SessionLog[]>();
  for (const l of sessionLogs) {
    const arr = logsByTutorOwner.get(l.tutorOwnerId) || [];
    arr.push(l);
    logsByTutorOwner.set(l.tutorOwnerId, arr);
  }

  const matchesByTutorProfile = new Map<string, MatchAgreement[]>();
  for (const m of matches) {
    if (m.status === 'approved' || m.status === 'completed') {
      const arr = matchesByTutorProfile.get(m.tutorProfileId) || [];
      arr.push(m);
      matchesByTutorProfile.set(m.tutorProfileId, arr);
    }
  }

  return tutors
    .filter((t) => t.status === 'approved' || t.isSample)
    .map((tutor) => {
      const tutorReviews = reviewsByTutor.get(tutor.id) || [];
      const reviewCount = tutorReviews.length;
      const avgRating =
        reviewCount > 0
          ? Number(
              (
                tutorReviews.reduce((acc, item) => acc + (Number(item.rating) || 0), 0) /
                reviewCount
              ).toFixed(1)
            )
          : 0;

      const tutorLogs = logsByTutorOwner.get(tutor.ownerId) || [];
      const totalSessions = tutorLogs.length;
      const confirmedSessions = tutorLogs.filter((l) => l.parentConfirmed).length;
      const confirmRate =
        totalSessions > 0 ? Math.round((confirmedSessions / totalSessions) * 100) : 0;

      const activeMatches = (matchesByTutorProfile.get(tutor.id) || []).length;

      const badges: TutorBadgeId[] = [];
      if (reviewCount >= 1 && avgRating >= 4.5) badges.push('top_rated');
      if (tutor.nationalIdVerified && tutor.cvVerified) badges.push('verified_pro');
      if (confirmedSessions >= 2 && confirmRate >= 75) badges.push('reliable_logger');
      if ((tutor.weeklyAvailability || []).length >= 5) badges.push('fast_responder');

      const score = Math.round(
        avgRating * 14 +
          Math.min(reviewCount, 10) * 2 +
          Math.min(confirmedSessions, 15) * 2 +
          (tutor.nationalIdVerified && tutor.cvVerified ? 18 : tutor.hasNationalId ? 8 : 0) +
          Math.min(tutor.experienceYears, 10) * 1.5 +
          activeMatches * 3 +
          (isSafeHttpsUrl(tutor.demoVideoUrl) ? 4 : 0) +
          (tutor.handwritingSampleDataUrl ? 4 : 0)
      );

      return {
        tutor,
        avgRating,
        reviewCount,
        confirmedSessions,
        totalSessions,
        confirmRate,
        activeMatches,
        score,
        badges,
      };
    })
    .sort((a, b) => b.score - a.score);
}

export const BADGE_META: Record<
  TutorBadgeId,
  { label: string; short: string; className: string }
> = {
  top_rated: {
    label: 'Top Rated',
    short: 'Top Rated',
    className:
      'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  },
  verified_pro: {
    label: 'Verified Pro',
    short: 'ID+CV',
    className:
      'bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 border-teal-200 dark:border-teal-800',
  },
  reliable_logger: {
    label: 'Reliable Logger',
    short: 'Reliable',
    className:
      'bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-800',
  },
  fast_responder: {
    label: 'Fast Responder',
    short: 'Open Slots',
    className:
      'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  },
};
