import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Bookmark,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileCheck2,
  FileImage,
  Languages,
  MapPin,
  RotateCcw,
  Scale,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  UserCheck,
  Video,
  X,
} from 'lucide-react';
import {
  TRANSLATIONS,
  formatGradeLabel,
  formatGradeRangeSummary,
  type TranslationDict,
} from '../i18n/translations';
import {
  ETHIOPIAN_CITIES,
  GRADE_LEVELS,
  SUBJECT_OPTIONS,
  SAMPLE_BABY_STUDENT_REQUEST,
  SAMPLE_TUTOR,
  type Language,
  type MatchAgreement,
  type ParentRequest,
  type SessionLog,
  type TutorProfile,
  type TutorReview,
} from '../types';
import { formatEthiopianDate } from '../utils/ethiopianDate';
import {
  BADGE_META,
  buildTutorLeaderboard,
  computeTutorFit,
  extractCriteriaFromRequest,
  isSafeHttpsUrl,
  type MatchCriteria,
} from '../utils/tutorMatcher';
import { SafetyGuaranteeModal } from './SafetyGuaranteeModal';
import { TutorAvailabilityGrid } from './TutorAvailabilityGrid';
import { TutorBadgeModal } from './TutorBadgeModal';
import { TutorCompareModal } from './TutorCompareModal';
import { TutorLeaderboardPanel } from './TutorLeaderboardPanel';
import { VillageCoverageMap } from './VillageCoverageMap';

interface DirectorySectionProps {
  t: TranslationDict;
  lang: Language;
  activeTab: 'tutors' | 'parents';
  onChangeTab: (tab: 'tutors' | 'parents') => void;
  tutors: TutorProfile[];
  parentRequests: ParentRequest[];
  myParentRequests?: ParentRequest[];
  sessionLogs?: SessionLog[];
  matches?: MatchAgreement[];
  reviews?: TutorReview[];
  loading: boolean;
  onProposeWithTutor: (tutor: TutorProfile) => void;
  onRequestTrialWithTutor?: (tutor: TutorProfile) => void;
  onProposeWithParent: (request: ParentRequest) => void;
  onOpenSafetyChat?: (prefillMessage: string) => void;
  externalFilter?: {
    subject?: string;
    city?: string;
    gradeBand?: 'all' | 'kg' | 'g1_4' | 'g5_8' | 'g9_12';
    mode?: 'all' | 'home' | 'online' | 'both';
    maxRate?: string;
    nonce: number;
  } | null;
}

type GradeBand = 'all' | 'kg' | 'g1_4' | 'g5_8' | 'g9_12';
type SortMode = 'recommended' | 'best_match' | 'lowest_rate' | 'experience';

const BAND_GRADES: Record<Exclude<GradeBand, 'all'>, readonly string[]> = {
  kg: ['KG 1', 'KG 2', 'KG 3'],
  g1_4: ['Grade 1', 'Grade 2', 'Grade 3', 'Grade 4'],
  g5_8: ['Grade 5', 'Grade 6', 'Grade 7', 'Grade 8'],
  g9_12: ['Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'],
};

const SAVED_STORAGE_KEY = 'birhan_saved_ids';

export const DirectorySection: React.FC<DirectorySectionProps> = ({
  t,
  lang,
  activeTab,
  onChangeTab,
  tutors,
  parentRequests,
  myParentRequests = [],
  sessionLogs = [],
  matches = [],
  reviews = [],
  loading,
  onProposeWithTutor,
  onRequestTrialWithTutor,
  onProposeWithParent,
  onOpenSafetyChat,
  externalFilter,
}) => {
  const [gradeBand, setGradeBand] = useState<GradeBand>('all');
  const [gradeFilter, setGradeFilter] = useState<string>('all');
  const [cityFilter, setCityFilter] = useState<string>('all');
  const [modeFilter, setModeFilter] = useState<'all' | 'home' | 'online' | 'both'>('all');
  const [placeFilter, setPlaceFilter] = useState<string>('all');
  const [villageQuery, setVillageQuery] = useState<string>('');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [maxRateFilter, setMaxRateFilter] = useState<string>('');
  const [sortMode, setSortMode] = useState<SortMode>('recommended');

  useEffect(() => {
    if (!externalFilter) return;
    setSavedOnly(false);
    setPlaceFilter('all');
    setGradeFilter('all');
    setGradeBand(externalFilter.gradeBand ?? 'all');
    setModeFilter(externalFilter.mode ?? 'all');
    setMaxRateFilter(typeof externalFilter.maxRate === 'string' ? externalFilter.maxRate : '');
    setVillageQuery('');

    if (externalFilter.subject) {
      const exactSubj = SUBJECT_OPTIONS.find(
        (s) => s.toLowerCase() === externalFilter.subject!.trim().toLowerCase()
      );
      if (exactSubj) {
        setSubjectFilter(exactSubj);
      } else {
        setSubjectFilter('all');
        setVillageQuery(externalFilter.subject.trim());
      }
    } else {
      setSubjectFilter('all');
    }

    if (externalFilter.city) {
      const exactCity = ETHIOPIAN_CITIES.find(
        (c) => c.toLowerCase() === externalFilter.city!.trim().toLowerCase()
      );
      if (exactCity && exactCity !== 'Other') {
        setCityFilter(exactCity);
      } else {
        setCityFilter('all');
        setVillageQuery(externalFilter.city.trim());
      }
    } else {
      setCityFilter('all');
    }

    setSortMode('best_match');
  }, [externalFilter]);
  const [savedOnly, setSavedOnly] = useState<boolean>(false);
  const [showMap, setShowMap] = useState<boolean>(false);
  const [showLeaderboard, setShowLeaderboard] = useState<boolean>(false);
  const [showSafetyModal, setShowSafetyModal] = useState<boolean>(false);
  const [selectedMatchRequestId, setSelectedMatchRequestId] = useState<string>('');
  const [matchLangFilter, setMatchLangFilter] = useState<string>('');
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [selectedTutor, setSelectedTutor] = useState<TutorProfile | null>(null);
  const [selectedParent, setSelectedParent] = useState<ParentRequest | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [badgeTutor, setBadgeTutor] = useState<TutorProfile | null>(null);
  const [copiedTutorId, setCopiedTutorId] = useState<string | null>(null);
  const [deepLinkChecked, setDeepLinkChecked] = useState(false);
  const [savedIds, setSavedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(savedIds));
    } catch {
      // Ignore storage errors
    }
  }, [savedIds]);

  const closeTutorModal = () => {
    setSelectedTutor(null);
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('tutor')) {
        url.searchParams.delete('tutor');
        window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
      }
    } catch {
      // Ignore URL manipulation errors
    }
  };

  const getTutorShareUrl = (tutorId: string) => {
    try {
      return `${window.location.origin}/?tutor=${encodeURIComponent(tutorId)}`;
    } catch {
      return `/?tutor=${encodeURIComponent(tutorId)}`;
    }
  };

  const getTutorTelegramShareUrl = (tutor: TutorProfile) => {
    const shareUrl = getTutorShareUrl(tutor.id);
    const subjects = tutor.subjects.slice(0, 3).join(', ');
    const grades = formatGradeRangeSummary(tutor.gradesTaught, lang);
    const text =
      lang === 'am'
        ? `${tutor.fullName} — በብርሃን ቱተርስ የተረጋገጠ መምህር (${grades} · ${subjects} · ${tutor.city})። ዋጋ፡ ${tutor.hourlyRateMin}–${tutor.hourlyRateMax} ብር/ሰዓት። ይደውሉ፡ 0948039021 / 0703144821`
        : `${tutor.fullName} — Verified Tutor at Birhan Tutors (${grades} · ${subjects} · ${tutor.city}). Rate: ${tutor.hourlyRateMin}–${tutor.hourlyRateMax} ETB/hr. Contact: 0948039021 / 0703144821`;
    return `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(text)}`;
  };

  const handleCopyTutorLink = async (tutorId: string) => {
    const url = getTutorShareUrl(tutorId);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedTutorId(tutorId);
      window.setTimeout(() => setCopiedTutorId((curr) => (curr === tutorId ? null : curr)), 2000);
    } catch {
      // Ignore clipboard failures on restricted contexts
    }
  };

  // Auto-open shared tutor profile link (?tutor=<id>) once directory loads
  useEffect(() => {
    if (deepLinkChecked || loading) return;
    try {
      const targetId = new URLSearchParams(window.location.search).get('tutor');
      if (!targetId) {
        setDeepLinkChecked(true);
        return;
      }
      const candidates = tutors.some((item) => item.id === SAMPLE_TUTOR.id)
        ? tutors
        : [SAMPLE_TUTOR, ...tutors];
      const found = candidates.find((item) => item.id === targetId);
      if (found) {
        setSelectedTutor(found);
        setDeepLinkChecked(true);
      } else if (tutors.length > 0) {
        setDeepLinkChecked(true);
      }
    } catch {
      setDeepLinkChecked(true);
    }
  }, [deepLinkChecked, loading, tutors]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeTutorModal();
        setSelectedParent(null);
        setShowCompareModal(false);
        setBadgeTutor(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 3) return prev;
      return [...prev, id];
    });
  };

  const toggleSave = (id: string) => {
    setSavedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const markBroken = (id: string) => {
    setBrokenImages((prev) => ({ ...prev, [id]: true }));
  };

  const hasActiveFilters =
    gradeBand !== 'all' ||
    gradeFilter !== 'all' ||
    cityFilter !== 'all' ||
    modeFilter !== 'all' ||
    placeFilter !== 'all' ||
    subjectFilter !== 'all' ||
    villageQuery.trim() !== '' ||
    maxRateFilter.trim() !== '' ||
    savedOnly;

  const resetFilters = () => {
    setGradeBand('all');
    setGradeFilter('all');
    setCityFilter('all');
    setModeFilter('all');
    setPlaceFilter('all');
    setSubjectFilter('all');
    setVillageQuery('');
    setMaxRateFilter('');
    setSortMode('recommended');
    setSavedOnly(false);
  };

  const allTutors = useMemo(() => {
    const hasSample = tutors.some((item) => item.id === SAMPLE_TUTOR.id);
    return hasSample ? tutors : [SAMPLE_TUTOR, ...tutors];
  }, [tutors]);

  const allParentRequests = useMemo(() => {
    const hasSample = parentRequests.some((item) => item.id === SAMPLE_BABY_STUDENT_REQUEST.id);
    return hasSample ? parentRequests : [SAMPLE_BABY_STUDENT_REQUEST, ...parentRequests];
  }, [parentRequests]);

  const reviewsByTutor = useMemo(() => {
    const map = new Map<string, TutorReview[]>();
    reviews.forEach((rev) => {
      const list = map.get(rev.tutorProfileId) || [];
      list.push(rev);
      map.set(rev.tutorProfileId, list);
    });
    return map;
  }, [reviews]);

  const leaderboardEntries = useMemo(
    () =>
      buildTutorLeaderboard({
        tutors: allTutors,
        reviews,
        sessionLogs,
        matches,
      }),
    [allTutors, reviews, sessionLogs, matches]
  );

  const leaderboardById = useMemo(() => {
    const map = new Map(leaderboardEntries.map((entry) => [entry.tutor.id, entry]));
    return map;
  }, [leaderboardEntries]);

  const activeMatchCriteria: MatchCriteria = useMemo(() => {
    if (selectedMatchRequestId) {
      const req = myParentRequests.find((r) => r.id === selectedMatchRequestId);
      if (req) return extractCriteriaFromRequest(req);
    }
    return {
      village: placeFilter !== 'all' ? placeFilter : villageQuery.trim() || undefined,
      gradeLevel: gradeFilter !== 'all' ? gradeFilter : undefined,
      subject: subjectFilter !== 'all' ? subjectFilter : undefined,
      maxBudget: maxRateFilter.trim() ? Number(maxRateFilter) || undefined : undefined,
      language: matchLangFilter || undefined,
    };
  }, [
    selectedMatchRequestId,
    myParentRequests,
    placeFilter,
    villageQuery,
    gradeFilter,
    subjectFilter,
    maxRateFilter,
    matchLangFilter,
  ]);

  const fitByTutorId = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computeTutorFit>>();
    for (const tut of allTutors) {
      map.set(tut.id, computeTutorFit(tut, activeMatchCriteria));
    }
    return map;
  }, [allTutors, activeMatchCriteria]);

  const filteredTutors = useMemo(() => {
    const matched = allTutors.filter((tutor) => {
      if (savedOnly && !savedIds.includes(tutor.id)) return false;
      if (
        gradeBand !== 'all' &&
        !tutor.gradesTaught.some((g) => BAND_GRADES[gradeBand].includes(g))
      ) {
        return false;
      }
      if (gradeFilter !== 'all' && !tutor.gradesTaught.includes(gradeFilter)) return false;
      if (
        cityFilter !== 'all' &&
        !tutor.city.toLowerCase().includes(cityFilter.toLowerCase().split(' ')[0])
      ) {
        return false;
      }
      if (modeFilter !== 'all') {
        const tm = tutor.tutoringMode || 'home';
        if (modeFilter === 'both' && tm !== 'both') return false;
        if (modeFilter === 'home' && tm === 'online') return false;
        if (modeFilter === 'online' && tm === 'home') return false;
      }
      if (
        placeFilter !== 'all' &&
        !tutor.villagesCovered.some((v) => v.toLowerCase() === placeFilter.toLowerCase())
      ) {
        return false;
      }
      if (subjectFilter !== 'all' && !tutor.subjects.includes(subjectFilter)) return false;
      if (matchLangFilter && !tutor.languagesSpoken.some((l) => l.toLowerCase().includes(matchLangFilter.toLowerCase()))) {
        return false;
      }
      if (villageQuery.trim()) {
        const q = villageQuery.trim().toLowerCase();
        const matchVillage =
          tutor.villagesCovered.some((v) => v.toLowerCase().includes(q)) ||
          tutor.languagesSpoken.some((l) => l.toLowerCase().includes(q)) ||
          tutor.city.toLowerCase().includes(q) ||
          tutor.fullName.toLowerCase().includes(q) ||
          tutor.subjects.some((s) => s.toLowerCase().includes(q));
        if (!matchVillage) return false;
      }
      if (maxRateFilter.trim()) {
        const maxVal = Number(maxRateFilter);
        if (!Number.isNaN(maxVal) && maxVal > 0 && tutor.hourlyRateMin > maxVal) return false;
      }
      return true;
    });

    if (sortMode === 'best_match') {
      return [...matched].sort(
        (a, b) => (fitByTutorId.get(b.id)?.score || 0) - (fitByTutorId.get(a.id)?.score || 0)
      );
    }
    if (sortMode === 'lowest_rate') {
      return [...matched].sort((a, b) => a.hourlyRateMin - b.hourlyRateMin);
    }
    if (sortMode === 'experience') {
      return [...matched].sort((a, b) => b.experienceYears - a.experienceYears);
    }
    return matched;
  }, [
    allTutors,
    savedOnly,
    savedIds,
    gradeBand,
    gradeFilter,
    cityFilter,
    modeFilter,
    placeFilter,
    subjectFilter,
    matchLangFilter,
    villageQuery,
    maxRateFilter,
    sortMode,
    fitByTutorId,
  ]);

  const filteredParents = useMemo(() => {
    const matched = allParentRequests.filter((req) => {
      if (savedOnly && !savedIds.includes(req.id)) return false;
      if (gradeBand !== 'all' && !BAND_GRADES[gradeBand].includes(req.gradeLevel)) {
        return false;
      }
      if (gradeFilter !== 'all' && req.gradeLevel !== gradeFilter) return false;
      if (
        cityFilter !== 'all' &&
        !req.city.toLowerCase().includes(cityFilter.toLowerCase().split(' ')[0])
      ) {
        return false;
      }
      if (placeFilter !== 'all' && req.village.toLowerCase() !== placeFilter.toLowerCase()) {
        return false;
      }
      if (subjectFilter !== 'all' && !req.subjects.includes(subjectFilter)) return false;
      if (villageQuery.trim()) {
        const q = villageQuery.trim().toLowerCase();
        const matchVillage =
          req.village.toLowerCase().includes(q) ||
          req.city.toLowerCase().includes(q) ||
          req.studentName.toLowerCase().includes(q) ||
          req.subjects.some((s) => s.toLowerCase().includes(q));
        if (!matchVillage) return false;
      }
      if (maxRateFilter.trim()) {
        const maxVal = Number(maxRateFilter);
        if (!Number.isNaN(maxVal) && maxVal > 0 && req.budgetMin > maxVal) return false;
      }
      return true;
    });

    if (sortMode === 'lowest_rate') {
      return [...matched].sort((a, b) => a.budgetMin - b.budgetMin);
    }
    if (sortMode === 'experience') {
      return [...matched].sort((a, b) => b.budgetMax - a.budgetMax);
    }
    return matched;
  }, [
    allParentRequests,
    savedOnly,
    savedIds,
    gradeBand,
    gradeFilter,
    cityFilter,
    placeFilter,
    subjectFilter,
    villageQuery,
    maxRateFilter,
    sortMode,
  ]);

  const availableVillages = useMemo(() => {
    const set = new Set<string>();
    allTutors.forEach((tut) => tut.villagesCovered.forEach((v) => set.add(v)));
    allParentRequests.forEach((req) => {
      if (req.village) set.add(req.village);
    });
    return Array.from(set).slice(0, 14);
  }, [allTutors, allParentRequests]);

  const bandOptions: { id: GradeBand; label: string }[] = [
    { id: 'all', label: t.bandAll },
    { id: 'kg', label: 'KG 1–3' },
    { id: 'g1_4', label: 'G1–G4' },
    { id: 'g5_8', label: 'G5–G8' },
    { id: 'g9_12', label: 'G9–G12' },
  ];

  const controlClasses =
    'w-full px-3.5 py-2.5 text-sm bg-[#F8FAFC] dark:bg-[#0B1120] hover:bg-white dark:hover:bg-slate-800 focus:bg-white dark:focus:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-800 dark:text-slate-200 transition-colors focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]';

  return (
    <section id="directory" className="py-12 lg:py-16 bg-[#F8FAFC] dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header & Segmented Switch */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-7">
          <div className="space-y-1.5 max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 tracking-tight text-balance">
              {t.directoryTitle}{' '}
              <span className="text-[#1D4ED8] dark:text-blue-400 font-semibold">
                · {TRANSLATIONS[lang === 'en' ? 'am' : 'en'].directoryTitle}
              </span>
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
              {t.directorySubtitle} · {TRANSLATIONS[lang === 'en' ? 'am' : 'en'].directorySubtitle}
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800/80 rounded-xl border border-slate-200/90 dark:border-slate-800 self-start">
            <button
              type="button"
              onClick={() => onChangeTab('tutors')}
              className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg transition-all whitespace-nowrap shrink-0 ${
                activeTab === 'tutors'
                  ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 shadow-xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.tabTutors} · {TRANSLATIONS[lang === 'en' ? 'am' : 'en'].tabTutors}{' '}
              <span className="font-mono-nums text-slate-500 dark:text-slate-400 ml-1">({filteredTutors.length})</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeTab('parents')}
              className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg transition-all whitespace-nowrap shrink-0 ${
                activeTab === 'parents'
                  ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 shadow-xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.tabParents} · {TRANSLATIONS[lang === 'en' ? 'am' : 'en'].tabParents}{' '}
              <span className="font-mono-nums text-slate-500 dark:text-slate-400 ml-1">({filteredParents.length})</span>
            </button>
          </div>
        </div>

        {/* Filter Bar with Quick Grade Band Selector & Shortlist Toggle */}
        <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4 mb-8 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800/80">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800/80 rounded-xl">
              {bandOptions.map((band) => {
                const active = gradeBand === band.id;
                return (
                  <button
                    key={band.id}
                    type="button"
                    onClick={() => {
                      setGradeBand(band.id);
                      if (band.id !== 'all') setGradeFilter('all');
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#1D4ED8] text-white shadow-xs font-semibold'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-slate-800'
                    }`}
                  >
                    {band.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowMap((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                  showMap
                    ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                    : 'bg-[#F8FAFC] dark:bg-[#0B1120] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-white dark:hover:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>{t.villageMapToggle}</span>
              </button>

              <button
                type="button"
                onClick={() => setSavedOnly((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                  savedOnly
                    ? 'bg-slate-900 dark:bg-slate-700 text-white border-slate-900 dark:border-slate-600'
                    : 'bg-[#F8FAFC] dark:bg-[#0B1120] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-white dark:hover:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <Bookmark className={`w-3.5 h-3.5 ${savedOnly ? 'fill-current' : ''}`} />
                <span>{t.savedShortlistBtn}</span>
                <span className="font-mono-nums opacity-80">({savedIds.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setShowLeaderboard((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                  showLeaderboard
                    ? 'bg-amber-600 text-white border-amber-600'
                    : 'bg-[#F8FAFC] dark:bg-[#0B1120] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-white dark:hover:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <Award className="w-3.5 h-3.5" />
                <span>Leaderboard</span>
              </button>

              <button
                type="button"
                onClick={() => setShowSafetyModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/35 text-[#1D4ED8] dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-950/60 transition-colors whitespace-nowrap shrink-0"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Free Replacement Guarantee</span>
              </button>

              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
                aria-label="Sort directory"
                className="px-3 py-1.5 text-xs font-medium bg-[#F8FAFC] dark:bg-[#0B1120] hover:bg-white dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
              >
                <option value="recommended">{t.sortRecommended}</option>
                <option value="best_match">Best Match (Fit Score)</option>
                <option value="lowest_rate">{t.sortLowestRate}</option>
                <option value="experience">{t.sortMostExperience}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-7 gap-3">
            <div className="relative xl:col-span-2">
              <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={villageQuery}
                onChange={(e) => setVillageQuery(e.target.value)}
                placeholder={t.filterVillagePlaceholder}
                className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-[#F8FAFC] dark:bg-[#0B1120] hover:bg-white dark:hover:bg-slate-800 focus:bg-white dark:focus:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-800 dark:text-slate-200 placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
              />
            </div>

            <select
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              aria-label="Filter by Ethiopian city"
              className={controlClasses}
            >
              <option value="all">All Cities</option>
              {ETHIOPIAN_CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={placeFilter}
              onChange={(e) => setPlaceFilter(e.target.value)}
              aria-label="Filter by place"
              className={controlClasses}
            >
              <option value="all">All Areas</option>
              {availableVillages.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>

            <select
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value as 'all' | 'home' | 'online' | 'both')}
              aria-label="Filter by tutoring mode"
              className={controlClasses}
            >
              <option value="all">All Modes</option>
              <option value="home">Home-to-Home</option>
              <option value="online">Online 1-to-1</option>
              <option value="both">Home &amp; Online</option>
            </select>

            <select
              value={gradeFilter}
              onChange={(e) => {
                setGradeFilter(e.target.value);
                if (e.target.value !== 'all') setGradeBand('all');
              }}
              aria-label={t.filterAllGrades}
              className={controlClasses}
            >
              <option value="all">{t.filterAllGrades}</option>
              {GRADE_LEVELS.map((grade) => (
                <option key={grade} value={grade}>
                  {formatGradeLabel(grade, lang)}
                </option>
              ))}
            </select>

            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              aria-label={t.filterSubjectAll}
              className={controlClasses}
            >
              <option value="all">{t.filterSubjectAll}</option>
              {SUBJECT_OPTIONS.map((subj) => (
                <option key={subj} value={subj}>
                  {subj}
                </option>
              ))}
            </select>

            <input
              type="number"
              min={50}
              step={50}
              value={maxRateFilter}
              onChange={(e) => setMaxRateFilter(e.target.value)}
              placeholder={t.filterMaxRate}
              className={`${controlClasses} font-mono-nums placeholder:font-sans placeholder:text-slate-400`}
            />
          </div>

          {hasActiveFilters && (
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs text-slate-500 dark:text-slate-400">
              <span>
                <strong className="font-mono-nums text-slate-800 dark:text-slate-200">
                  {activeTab === 'tutors' ? filteredTutors.length : filteredParents.length}
                </strong>{' '}
                results
              </span>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 font-semibold text-[#1D4ED8] dark:text-blue-400 hover:text-[#1E40AF] dark:hover:text-blue-300 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Clear filters</span>
              </button>
            </div>
          )}
        </div>

        {activeTab === 'tutors' && myParentRequests.length > 0 && (
          <div className="mb-6 rounded-xl border border-blue-200 dark:border-blue-800/80 bg-blue-50/50 dark:bg-blue-950/25 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-blue-900 dark:text-blue-200">
              <Sparkles className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400 shrink-0" />
              <span className="font-semibold">Auto-Matchmaker:</span>
              <span>Rank tutors against your posted parent request</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedMatchRequestId}
                onChange={(e) => {
                  setSelectedMatchRequestId(e.target.value);
                  if (e.target.value) setSortMode('best_match');
                }}
                className="px-3 py-1.5 text-xs rounded-lg border border-blue-300 dark:border-blue-700 bg-white dark:bg-[#111827] text-slate-800 dark:text-slate-100"
              >
                <option value="">Choose request...</option>
                {myParentRequests.map((req) => (
                  <option key={req.id} value={req.id}>
                    {req.studentName} · {req.gradeLevel} · {req.village}
                  </option>
                ))}
              </select>
              <select
                value={matchLangFilter}
                onChange={(e) => setMatchLangFilter(e.target.value)}
                aria-label="Language filter"
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200"
              >
                <option value="">Any Language</option>
                <option value="Amharic">Amharic</option>
                <option value="English">English</option>
                <option value="Afaan Oromoo">Afaan Oromoo</option>
                <option value="Tigrigna">Tigrigna</option>
              </select>
            </div>
          </div>
        )}

        {showLeaderboard && activeTab === 'tutors' && (
          <div className="mb-8">
            <TutorLeaderboardPanel
              entries={leaderboardEntries}
              onSelectTutor={(tut) => setSelectedTutor(tut)}
            />
          </div>
        )}

        {showMap && (
          <div className="mb-8">
            <VillageCoverageMap
              t={t}
              tutors={allTutors}
              parents={allParentRequests}
              activeVillageFilter={villageQuery}
              onSelectVillage={(zone) => {
                if (!zone) {
                  setVillageQuery('');
                  setPlaceFilter('all');
                } else {
                  setPlaceFilter('all');
                  setVillageQuery(zone);
                }
              }}
              onClose={() => setShowMap(false)}
            />
          </div>
        )}

        {/* Listings */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 h-64 animate-pulse"
              />
            ))}
          </div>
        ) : activeTab === 'tutors' ? (
          filteredTutors.length === 0 ? (
            <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-12 text-center space-y-3">
              <p className="text-sm text-slate-600 dark:text-slate-400">{t.emptyStateTutors}</p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset filters</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {compareIds.length > 0 && (
                <div className="bg-blue-50 dark:bg-blue-950/45 border border-blue-200 dark:border-blue-800/80 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-blue-950 dark:text-blue-100">
                    <Scale className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400 shrink-0" />
                    <span>
                      {t.compareTutorsTitle} ({compareIds.length}/3)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCompareIds([])}
                      className="px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/80"
                    >
                      {t.compareClearBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCompareModal(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF]"
                    >
                      <Scale className="w-3.5 h-3.5" />
                      <span>{t.compareTutorsBtn}</span>
                    </button>
                  </div>
                </div>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredTutors.map((tutor) => {
                const isSaved = savedIds.includes(tutor.id);
                const isCompared = compareIds.includes(tutor.id);
                return (
                  <article
                    key={tutor.id}
                    className="group bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:shadow-[0_14px_30px_-14px_rgba(15,23,42,0.12)] hover:border-slate-300 dark:hover:border-slate-700 hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3.5">
                      {/* Top Line: Photo + Name + Rate + Bookmark */}
                      <div className="flex items-start justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => setSelectedTutor(tutor)}
                          className="flex items-center gap-3.5 min-w-0 text-left flex-1 focus-visible:outline-2 focus-visible:outline-[#1D4ED8] rounded-xl"
                        >
                          {(() => {
                            const avatarSrc = tutor.profilePhotoDataUrl || tutor.samplePhotoUrl;
                            return avatarSrc && !brokenImages[tutor.id] ? (
                              <img
                                src={avatarSrc}
                                alt={tutor.fullName}
                                referrerPolicy="no-referrer"
                                onError={() => markBroken(tutor.id)}
                                className="w-16 h-16 rounded-xl object-cover object-top ring-1 ring-slate-200/80 dark:ring-slate-700/80 shrink-0"
                              />
                            ) : (
                              <div className="w-16 h-16 rounded-xl bg-slate-100 dark:bg-slate-800 ring-1 ring-slate-200/80 dark:ring-slate-700/80 flex items-center justify-center text-sm font-bold text-slate-700 dark:text-slate-300 shrink-0">
                                {tutor.fullName.slice(0, 2).toUpperCase()}
                              </div>
                            );
                          })()}
                          <div className="min-w-0">
                            <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 group-hover:text-[#1D4ED8] dark:group-hover:text-blue-400 transition-colors truncate">
                              {tutor.fullName}
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                              {tutor.educationSummary}
                            </p>
                            <p className="text-[11px] font-mono-nums text-slate-400 dark:text-slate-500 mt-0.5 flex items-center gap-1.5">
                              <span>{tutor.experienceYears} yrs exp</span>
                              {(() => {
                                const tutorRevs = reviewsByTutor.get(tutor.id) || [];
                                if (tutorRevs.length === 0) return null;
                                const avg =
                                  tutorRevs.reduce((s, r) => s + r.rating, 0) / tutorRevs.length;
                                return (
                                  <span className="inline-flex items-center gap-0.5 text-amber-600 font-semibold">
                                    <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                                    <span>{avg.toFixed(1)}</span>
                                    <span className="text-slate-400 dark:text-slate-500 font-normal">
                                      ({tutorRevs.length})
                                    </span>
                                  </span>
                                );
                              })()}
                            </p>
                          </div>
                        </button>

                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                          <div className="text-right">
                            <div className="font-mono-nums text-sm font-bold text-[#1D4ED8] dark:text-blue-400">
                              {tutor.hourlyRateMin}–{tutor.hourlyRateMax}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">{t.perHour}</div>
                          </div>
                          <div className="flex items-center gap-1">
                            <a
                              href={getTutorTelegramShareUrl(tutor)}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={lang === 'am' ? 'በቴሌግራም ያጋሩ' : 'Share to Telegram'}
                              aria-label={lang === 'am' ? 'በቴሌግራም ያጋሩ' : 'Share to Telegram'}
                              className="p-1.5 rounded-lg text-[#229ED9] hover:bg-sky-50 dark:hover:bg-sky-950/50 transition-colors"
                            >
                              <Send className="w-3.5 h-3.5" />
                            </a>
                            <button
                            type="button"
                            onClick={() => toggleSave(tutor.id)}
                            aria-label={t.saveItemTooltip}
                            title={t.saveItemTooltip}
                            className={`p-1.5 rounded-lg border transition-colors ${
                              isSaved
                                ? 'bg-slate-900 dark:bg-slate-700 text-white border-slate-900 dark:border-slate-600'
                                : 'bg-[#F8FAFC] dark:bg-[#0B1120] text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-800 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-white dark:hover:bg-slate-800'
                            }`}
                          >
                              <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Clean unboxed location & key details */}
                      <div className="text-xs text-slate-600 dark:text-slate-400 flex items-center gap-1.5 truncate">
                        <MapPin className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-blue-400 shrink-0" />
                        <span className="font-medium text-slate-800 dark:text-slate-200 shrink-0">{tutor.city}</span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="truncate">{tutor.villagesCovered.join(', ')}</span>
                      </div>

                      <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                        {tutor.bio}
                      </p>

                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-1 text-xs text-slate-600 dark:text-slate-400">
                        <div className="truncate">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {formatGradeRangeSummary(tutor.gradesTaught, lang)}
                          </span>
                          <span aria-hidden="true" className="text-slate-300 mx-1.5">·</span>
                          <span>{tutor.subjects.slice(0, 3).join(', ')}</span>
                        </div>
                        <div className="truncate text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
                          <span>{tutor.languagesSpoken.join(' · ')}</span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="font-semibold text-[#1D4ED8] dark:text-blue-400">
                            {tutor.tutoringMode === 'online'
                              ? 'Online 1-to-1'
                              : tutor.tutoringMode === 'both'
                                ? 'Home & Online'
                                : 'Home-to-Home'}
                          </span>
                        </div>
                      </div>

                      {(() => {
                        const lb = leaderboardById.get(tutor.id);
                        const topBadges = lb?.badges.slice(0, 2) ?? [];
                        const hasDemo = isSafeHttpsUrl(tutor.demoVideoUrl);
                        const hasSample = Boolean(tutor.handwritingSampleDataUrl);
                        if (topBadges.length === 0 && !hasDemo && !hasSample) return null;
                        return (
                          <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[10px]">
                            {topBadges.map((b) => (
                              <span
                                key={b}
                                className={`inline-flex items-center rounded border px-1.5 py-0.5 font-semibold ${BADGE_META[b].className}`}
                              >
                                {BADGE_META[b].short}
                              </span>
                            ))}
                            {hasDemo && (
                              <span className="inline-flex items-center gap-0.5 rounded border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 px-1.5 py-0.5 font-semibold text-indigo-700 dark:text-indigo-300">
                                <Video className="h-2.5 w-2.5" />
                                Demo
                              </span>
                            )}
                            {hasSample && (
                              <span className="inline-flex items-center gap-0.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-1.5 py-0.5 font-semibold text-slate-600 dark:text-slate-300">
                                <FileImage className="h-2.5 w-2.5" />
                                Notes
                              </span>
                            )}
                          </div>
                        );
                      })()}
                    </div>

                    <div className="pt-3.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-medium min-w-0">
                        {tutor.nationalIdVerified && tutor.cvVerified ? (
                          <span className="inline-flex items-center gap-1.5 text-[#1D4ED8] dark:text-blue-400 truncate">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{t.verifiedId}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400 truncate">
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{t.pendingVerification}</span>
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleCompare(tutor.id)}
                          disabled={!isCompared && compareIds.length >= 3}
                          title={t.compareTutorsBtn}
                          className={`inline-flex items-center gap-1 px-2 py-2 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 disabled:opacity-45 ${
                            isCompared
                              ? 'bg-slate-900 dark:bg-slate-700 text-white border-slate-900 dark:border-slate-600'
                              : 'bg-[#F8FAFC] dark:bg-[#0B1120] text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          <Scale className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">{t.compareTutorsBtn}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setBadgeTutor(tutor)}
                          title={t.digitalBadgeBtn}
                          className="inline-flex items-center gap-1 px-2 py-2 text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-xl hover:bg-blue-50 dark:hover:bg-blue-950/60 hover:border-blue-200 dark:hover:border-blue-700 transition-colors whitespace-nowrap shrink-0"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">{t.digitalBadgeBtn}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedTutor(tutor)}
                          className="px-2.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                        >
                          {t.viewDetails}
                        </button>
                        {onRequestTrialWithTutor && (
                          <button
                            type="button"
                            onClick={() => onRequestTrialWithTutor(tutor)}
                            className="px-2.5 py-2 text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 bg-blue-50 dark:bg-blue-950/45 border border-blue-200 dark:border-blue-800/80 rounded-xl hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors whitespace-nowrap shrink-0"
                          >
                            {t.requestTrialBtn}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onProposeWithTutor(tutor)}
                          className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0"
                        >
                          <span>{t.proposeMatch}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
              </div>
            </div>
          )
        ) : filteredParents.length === 0 ? (
          <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-12 text-center space-y-3">
            <p className="text-sm text-slate-600 dark:text-slate-400">{t.emptyStateParents}</p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset filters</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredParents.map((req) => {
              const isSaved = savedIds.includes(req.id);
              return (
                <article
                  key={req.id}
                  className="group bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:shadow-[0_14px_30px_-14px_rgba(15,23,42,0.12)] hover:border-slate-300 dark:hover:border-slate-700 hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setSelectedParent(req)}
                        className="flex items-center gap-3.5 min-w-0 text-left flex-1 focus-visible:outline-2 focus-visible:outline-[#1D4ED8] rounded-xl"
                      >
                        {req.samplePhotoUrl && !brokenImages[req.id] ? (
                          <img
                            src={req.samplePhotoUrl}
                            alt={req.studentName}
                            referrerPolicy="no-referrer"
                            onError={() => markBroken(req.id)}
                            className="w-16 h-16 rounded-xl object-cover ring-1 ring-slate-200/80 dark:ring-slate-700/80 shrink-0"
                          />
                        ) : (
                          <div className="w-16 h-16 rounded-xl bg-slate-100 dark:bg-slate-800 ring-1 ring-slate-200/80 dark:ring-slate-700/80 flex items-center justify-center text-xs font-bold text-slate-700 dark:text-slate-300 shrink-0">
                            {formatGradeLabel(req.gradeLevel, lang)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 group-hover:text-[#1D4ED8] dark:group-hover:text-blue-400 transition-colors truncate">
                            {req.studentName}
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {req.parentFirstName} · {formatGradeLabel(req.gradeLevel, lang)}
                          </p>
                        </div>
                      </button>

                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <div className="text-right">
                          <div className="font-mono-nums text-sm font-bold text-[#1D4ED8] dark:text-blue-400">
                            {req.budgetMin}–{req.budgetMax}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">{t.perHour}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleSave(req.id)}
                          aria-label={t.saveItemTooltip}
                          title={t.saveItemTooltip}
                          className={`p-1.5 rounded-lg border transition-colors ${
                            isSaved
                              ? 'bg-slate-900 dark:bg-slate-700 text-white border-slate-900 dark:border-slate-600'
                              : 'bg-[#F8FAFC] dark:bg-[#0B1120] text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-800 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-white dark:hover:bg-slate-800'
                          }`}
                        >
                          <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
                        </button>
                      </div>
                    </div>

                    <div className="text-xs text-slate-600 dark:text-slate-400 flex items-center gap-1.5 truncate">
                      <MapPin className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-blue-400 shrink-0" />
                      <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                        {req.village}, {req.city}
                      </span>
                      {req.isBabyOrToddler && (
                        <>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="font-medium text-amber-800 dark:text-amber-300 shrink-0">
                            {t.babyStudentTag}
                          </span>
                        </>
                      )}
                    </div>

                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">{req.notes}</p>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-1 text-xs text-slate-600 dark:text-slate-400">
                      <div className="truncate font-medium text-slate-800 dark:text-slate-200">
                        {req.subjects.slice(0, 3).join(' · ')}
                      </div>
                      {req.scheduleNote && (
                        <div className="truncate text-slate-500 dark:text-slate-400">{req.scheduleNote}</div>
                      )}
                    </div>
                  </div>

                  <div className="pt-3.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-medium min-w-0">
                      {req.nationalIdVerified ? (
                        <span className="inline-flex items-center gap-1.5 text-[#1D4ED8] dark:text-blue-400 truncate">
                          <UserCheck className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{t.verifiedId}</span>
                        </span>
                      ) : req.hasNationalId ? (
                        <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400 truncate">
                          <FileCheck2 className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{t.pendingVerification}</span>
                        </span>
                      ) : (
                        <span className="text-red-700 dark:text-red-400">Missing ID</span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setSelectedParent(req)}
                        className="px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                      >
                        {t.viewDetails}
                      </button>
                      <button
                        type="button"
                        onClick={() => onProposeWithParent(req)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0"
                      >
                        <span>{t.proposeMatch}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Tutor Full Profile Quick-View Modal */}
      {selectedTutor && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedTutor(null)}
        >
          <div
            className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-6 animate-view-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800/80 pb-5">
              <div className="flex items-center gap-4 min-w-0">
                {(() => {
                  const avatarSrc =
                    selectedTutor.profilePhotoDataUrl || selectedTutor.samplePhotoUrl;
                  return avatarSrc && !brokenImages[selectedTutor.id] ? (
                    <img
                      src={avatarSrc}
                      alt={selectedTutor.fullName}
                      referrerPolicy="no-referrer"
                      onError={() => markBroken(selectedTutor.id)}
                      className="w-20 h-20 rounded-2xl object-cover object-top ring-1 ring-slate-200/80 dark:ring-slate-700/80 shrink-0"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-2xl bg-slate-100 dark:bg-slate-800 ring-1 ring-slate-200/80 dark:ring-slate-700/80 flex items-center justify-center text-lg font-bold text-slate-700 dark:text-slate-300 shrink-0">
                      {selectedTutor.fullName.slice(0, 2).toUpperCase()}
                    </div>
                  );
                })()}
                <div className="min-w-0">
                  <h3 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100 truncate">
                    {selectedTutor.fullName}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                    {selectedTutor.educationSummary}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    <span className="font-mono-nums font-semibold text-[#1D4ED8] dark:text-blue-400">
                      {selectedTutor.hourlyRateMin}–{selectedTutor.hourlyRateMax} {t.perHour}
                    </span>{' '}
                    · <span className="font-mono-nums">{selectedTutor.experienceYears} yrs</span> ·{' '}
                    {selectedTutor.city}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeTutorModal}
                className="p-2 text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors shrink-0"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* One-tap Share Profile Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-sky-50 via-blue-50/70 to-amber-50/50 dark:from-sky-950/40 dark:via-blue-950/40 dark:to-amber-950/25 border border-blue-200/80 dark:border-blue-900/70">
              <span className="text-xs font-bold text-[#1E3A8A] dark:text-blue-200">
                {lang === 'am' ? 'ይህን መምህር ለሌሎች ያጋሩ' : 'Share this verified tutor profile'}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopyTutorLink(selectedTutor.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#111827] border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  {copiedTutorId === selectedTutor.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{lang === 'am' ? 'ተቀድቷል!' : 'Link Copied!'}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-blue-400" />
                      <span>{lang === 'am' ? 'ሊንክ ቅዳ' : 'Copy Link'}</span>
                    </>
                  )}
                </button>
                <a
                  href={getTutorTelegramShareUrl(selectedTutor)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#229ED9] hover:bg-[#1C88BD] text-white text-xs font-bold shadow-xs transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{lang === 'am' ? 'በቴሌግራም ያጋሩ' : 'Share to Telegram'}</span>
                </a>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                  {t.tutorBioLabel}
                </h4>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{selectedTutor.bio}</p>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                  {t.gradesTaughtLabel}
                </h4>
                <div className="grid grid-cols-5 sm:grid-cols-8 gap-1.5">
                  {GRADE_LEVELS.map((grade) => {
                    const active = selectedTutor.gradesTaught.includes(grade);
                    return (
                      <div
                        key={grade}
                        className={`px-2 py-1.5 text-[11px] text-center rounded-lg border font-medium ${
                          active
                            ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                            : 'bg-[#F8FAFC] dark:bg-[#0B1120] text-slate-400 dark:text-slate-500 border-slate-200/80 dark:border-slate-800/80'
                        }`}
                      >
                        {formatGradeLabel(grade, lang)}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs sm:text-sm">
                <div>
                  <span className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                    {t.subjectsLabel}
                  </span>
                  <p className="text-slate-800 dark:text-slate-200">{selectedTutor.subjects.join(' · ')}</p>
                </div>
                <div>
                  <span className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                    {t.villagesCoveredLabel}
                  </span>
                  <p className="text-slate-800 dark:text-slate-200">
                    {selectedTutor.city}: {selectedTutor.villagesCovered.join(', ')}
                  </p>
                </div>
                <div className="sm:col-span-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600 dark:text-slate-400">
                  <span className="inline-flex items-center gap-2">
                    <Languages className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400 shrink-0" />
                    <span>{selectedTutor.languagesSpoken.join(' · ')}</span>
                  </span>
                  <span className="font-semibold text-[#1D4ED8] dark:text-blue-400">
                    {selectedTutor.tutoringMode === 'online'
                      ? 'Online 1-to-1'
                      : selectedTutor.tutoringMode === 'both'
                        ? 'Home & Online'
                        : 'Home-to-Home'}
                  </span>
                  {selectedTutor.university && (
                    <span className="text-slate-700 dark:text-slate-300 font-medium">
                      {selectedTutor.qualification ? `${selectedTutor.qualification} · ` : ''}
                      {selectedTutor.university}
                    </span>
                  )}
                  {(() => {
                    const ts = selectedTutor.createdAt as { toDate?: () => Date } | undefined;
                    const dt = ts?.toDate?.();
                    if (!dt) return null;
                    const iso = dt.toISOString().slice(0, 10);
                    const eth = formatEthiopianDate(iso, lang);
                    return (
                      <span className="text-[11px] font-mono-nums text-slate-500 dark:text-slate-400">
                        Joined: {iso}
                        {eth ? ` (${eth})` : ''}
                      </span>
                    );
                  })()}
                </div>
              </div>

              {/* Weekly Availability Grid */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-2">
                <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t.availabilityLabel}</h4>
                <TutorAvailabilityGrid
                  t={t}
                  selectedSlots={selectedTutor.weeklyAvailability || []}
                  readOnly
                  compact
                />
              </div>

              {/* Verified Demo Lesson Clip & Handwriting Sample */}
              {(isSafeHttpsUrl(selectedTutor.demoVideoUrl) || selectedTutor.handwritingSampleDataUrl) && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-3">
                  <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Demo Lesson &amp; Teaching Sample
                  </h4>
                  <div className="flex flex-wrap items-center gap-2">
                    {isSafeHttpsUrl(selectedTutor.demoVideoUrl) && (
                      <a
                        href={selectedTutor.demoVideoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 px-3 py-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-950/70"
                      >
                        <Video className="h-3.5 w-3.5" />
                        Watch 30–60s Demo Clip
                      </a>
                    )}
                  </div>
                  {selectedTutor.handwritingSampleDataUrl && (
                    <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700 bg-white">
                      <img
                        src={selectedTutor.handwritingSampleDataUrl}
                        alt={`${selectedTutor.fullName} handwriting sample`}
                        className="w-full max-h-64 object-contain"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Verified Parent Reviews */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-2">
                <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {t.reviewsTitle}{' '}
                  <span className="font-mono-nums">
                    ({(reviewsByTutor.get(selectedTutor.id) || []).length})
                  </span>
                </h4>
                {(reviewsByTutor.get(selectedTutor.id) || []).length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t.noReviewsYet}</p>
                ) : (
                  <div className="space-y-2">
                    {(reviewsByTutor.get(selectedTutor.id) || []).map((rev) => (
                      <div
                        key={rev.id}
                        className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800/80 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {rev.parentDisplayName}
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-amber-500 font-mono-nums font-bold">
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                            <span>{rev.rating}/5</span>
                          </span>
                        </div>
                        <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{rev.comment}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-medium text-[#1D4ED8] dark:text-blue-400 inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {selectedTutor.nationalIdVerified && selectedTutor.cvVerified
                    ? `${t.verifiedId} · ${t.verifiedCv}`
                    : t.pendingVerification}
                </span>
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedTutor;
                    setSelectedTutor(null);
                    setBadgeTutor(target);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <ShieldCheck className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400" />
                  <span>{t.digitalBadgeBtn}</span>
                </button>
                {onRequestTrialWithTutor && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = selectedTutor;
                      setSelectedTutor(null);
                      onRequestTrialWithTutor(target);
                    }}
                    className="px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#1D4ED8] dark:text-blue-400 bg-blue-50 dark:bg-blue-950/45 border border-blue-200 dark:border-blue-800/80 rounded-xl hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors"
                  >
                    {t.requestTrialBtn}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedTutor;
                    setSelectedTutor(null);
                    onProposeWithTutor(target);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] transition-colors"
                >
                  <span>{t.proposeMatch}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Parent Request Full Profile Quick-View Modal */}
      {selectedParent && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedParent(null)}
        >
          <div
            className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-6 animate-view-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800/80 pb-5">
              <div className="flex items-center gap-4 min-w-0">
                {selectedParent.samplePhotoUrl && !brokenImages[selectedParent.id] ? (
                  <img
                    src={selectedParent.samplePhotoUrl}
                    alt={selectedParent.studentName}
                    referrerPolicy="no-referrer"
                    onError={() => markBroken(selectedParent.id)}
                    className="w-20 h-20 rounded-2xl object-cover ring-1 ring-slate-200/80 dark:ring-slate-700/80 shrink-0"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-2xl bg-slate-100 dark:bg-slate-800 ring-1 ring-slate-200/80 dark:ring-slate-700/80 flex items-center justify-center text-sm font-bold text-slate-700 dark:text-slate-300 shrink-0">
                    {formatGradeLabel(selectedParent.gradeLevel, lang)}
                  </div>
                )}
                <div className="min-w-0">
                  <h3 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100 truncate">
                    {selectedParent.studentName}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                    {selectedParent.parentFirstName} · {formatGradeLabel(selectedParent.gradeLevel, lang)}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    <span className="font-mono-nums font-semibold text-[#1D4ED8] dark:text-blue-400">
                      {selectedParent.budgetMin}–{selectedParent.budgetMax} {t.perHour}
                    </span>{' '}
                    · {selectedParent.village}, {selectedParent.city}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedParent(null)}
                className="p-2 text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors shrink-0"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">{t.notesLabel}</h4>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{selectedParent.notes}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs sm:text-sm">
                <div>
                  <span className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                    {t.subjectsLabel}
                  </span>
                  <p className="text-slate-800 dark:text-slate-200">{selectedParent.subjects.join(' · ')}</p>
                </div>
                <div>
                  <span className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                    {t.scheduleLabel}
                  </span>
                  <p className="text-slate-800 dark:text-slate-200">{selectedParent.scheduleNote || 'Flexible'}</p>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-medium text-[#1D4ED8] dark:text-blue-400 inline-flex items-center gap-1.5">
                <UserCheck className="w-4 h-4" />
                <span>
                  {selectedParent.nationalIdVerified ? t.verifiedId : t.pendingVerification}
                </span>
              </span>
              <button
                type="button"
                onClick={() => {
                  const target = selectedParent;
                  setSelectedParent(null);
                  onProposeWithParent(target);
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] transition-colors"
              >
                <span>{t.proposeMatch}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {showCompareModal && (
        <TutorCompareModal
          t={t}
          lang={lang}
          tutors={compareIds
            .map((id) =>
              [...tutors, ...(tutors.length === 0 ? [SAMPLE_TUTOR] : [])].find(
                (tut) => tut.id === id
              )
            )
            .filter((x): x is TutorProfile => Boolean(x))}
          reviews={reviews}
          onRemove={(id) =>
            setCompareIds((prev) => {
              const next = prev.filter((item) => item !== id);
              if (next.length === 0) setShowCompareModal(false);
              return next;
            })
          }
          onPropose={(tutor) => onProposeWithTutor(tutor)}
          onClose={() => setShowCompareModal(false)}
        />
      )}

      {badgeTutor && (
        <TutorBadgeModal
          t={t}
          lang={lang}
          tutor={badgeTutor}
          onClose={() => setBadgeTutor(null)}
        />
      )}

      {showSafetyModal && (
        <SafetyGuaranteeModal
          lang={lang}
          onClose={() => setShowSafetyModal(false)}
          onRequestReplacement={(prefill) => {
            setShowSafetyModal(false);
            if (onOpenSafetyChat) onOpenSafetyChat(prefill);
          }}
        />
      )}
    </section>
  );
};
