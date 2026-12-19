import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Clock,
  FileCheck2,
  Languages,
  MapPin,
  RotateCcw,
  Scale,
  Search,
  ShieldCheck,
  Star,
  UserCheck,
  X,
} from 'lucide-react';
import {
  TRANSLATIONS,
  formatGradeLabel,
  formatGradeRangeSummary,
  type TranslationDict,
} from '../i18n/translations';
import {
  GRADE_LEVELS,
  SUBJECT_OPTIONS,
  SAMPLE_BABY_STUDENT_REQUEST,
  SAMPLE_TUTOR,
  type Language,
  type ParentRequest,
  type TutorProfile,
  type TutorReview,
} from '../types';
import { TutorAvailabilityGrid } from './TutorAvailabilityGrid';
import { TutorBadgeModal } from './TutorBadgeModal';
import { TutorCompareModal } from './TutorCompareModal';
import { VillageCoverageMap } from './VillageCoverageMap';

interface DirectorySectionProps {
  t: TranslationDict;
  lang: Language;
  activeTab: 'tutors' | 'parents';
  onChangeTab: (tab: 'tutors' | 'parents') => void;
  tutors: TutorProfile[];
  parentRequests: ParentRequest[];
  reviews?: TutorReview[];
  loading: boolean;
  onProposeWithTutor: (tutor: TutorProfile) => void;
  onRequestTrialWithTutor?: (tutor: TutorProfile) => void;
  onProposeWithParent: (request: ParentRequest) => void;
}

type GradeBand = 'all' | 'kg' | 'g1_4' | 'g5_8' | 'g9_12';
type SortMode = 'recommended' | 'lowest_rate' | 'experience';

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
  reviews = [],
  loading,
  onProposeWithTutor,
  onRequestTrialWithTutor,
  onProposeWithParent,
}) => {
  const [gradeBand, setGradeBand] = useState<GradeBand>('all');
  const [gradeFilter, setGradeFilter] = useState<string>('all');
  const [placeFilter, setPlaceFilter] = useState<string>('all');
  const [villageQuery, setVillageQuery] = useState<string>('');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [maxRateFilter, setMaxRateFilter] = useState<string>('');
  const [sortMode, setSortMode] = useState<SortMode>('recommended');
  const [savedOnly, setSavedOnly] = useState<boolean>(false);
  const [showMap, setShowMap] = useState<boolean>(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [selectedTutor, setSelectedTutor] = useState<TutorProfile | null>(null);
  const [selectedParent, setSelectedParent] = useState<ParentRequest | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [badgeTutor, setBadgeTutor] = useState<TutorProfile | null>(null);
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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedTutor(null);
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
    placeFilter !== 'all' ||
    subjectFilter !== 'all' ||
    villageQuery.trim() !== '' ||
    maxRateFilter.trim() !== '' ||
    savedOnly;

  const resetFilters = () => {
    setGradeBand('all');
    setGradeFilter('all');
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
        placeFilter !== 'all' &&
        !tutor.villagesCovered.some((v) => v.toLowerCase() === placeFilter.toLowerCase())
      ) {
        return false;
      }
      if (subjectFilter !== 'all' && !tutor.subjects.includes(subjectFilter)) return false;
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
    placeFilter,
    subjectFilter,
    villageQuery,
    maxRateFilter,
    sortMode,
  ]);

  const filteredParents = useMemo(() => {
    const matched = allParentRequests.filter((req) => {
      if (savedOnly && !savedIds.includes(req.id)) return false;
      if (gradeBand !== 'all' && !BAND_GRADES[gradeBand].includes(req.gradeLevel)) {
        return false;
      }
      if (gradeFilter !== 'all' && req.gradeLevel !== gradeFilter) return false;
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
    'w-full px-3.5 py-2.5 text-sm bg-[#F8FAFC] hover:bg-white focus:bg-white border border-slate-200 rounded-xl text-slate-800 transition-colors focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E]';

  return (
    <section id="directory" className="py-12 lg:py-16 bg-[#F8FAFC] border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header & Segmented Switch */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-7">
          <div className="space-y-1.5 max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight text-balance">
              {t.directoryTitle}{' '}
              <span className="text-[#0F766E] font-semibold">
                · {TRANSLATIONS[lang === 'en' ? 'am' : 'en'].directoryTitle}
              </span>
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              {t.directorySubtitle} · {TRANSLATIONS[lang === 'en' ? 'am' : 'en'].directorySubtitle}
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl border border-slate-200/90 self-start">
            <button
              type="button"
              onClick={() => onChangeTab('tutors')}
              className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg transition-all whitespace-nowrap shrink-0 ${
                activeTab === 'tutors'
                  ? 'bg-white text-slate-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.tabTutors} · {TRANSLATIONS[lang === 'en' ? 'am' : 'en'].tabTutors}{' '}
              <span className="font-mono-nums text-slate-500 ml-1">({filteredTutors.length})</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeTab('parents')}
              className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg transition-all whitespace-nowrap shrink-0 ${
                activeTab === 'parents'
                  ? 'bg-white text-slate-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.tabParents} · {TRANSLATIONS[lang === 'en' ? 'am' : 'en'].tabParents}{' '}
              <span className="font-mono-nums text-slate-500 ml-1">({filteredParents.length})</span>
            </button>
          </div>
        </div>

        {/* Filter Bar with Quick Grade Band Selector & Shortlist Toggle */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-3.5 sm:p-4 mb-8 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F8FAFC] border border-slate-200/80 rounded-xl">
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
                        ? 'bg-[#0F766E] text-white shadow-xs font-semibold'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-white'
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
                    ? 'bg-[#0F766E] text-white border-[#0F766E]'
                    : 'bg-[#F8FAFC] text-slate-700 border-slate-200 hover:bg-white hover:border-slate-300'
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
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-[#F8FAFC] text-slate-700 border-slate-200 hover:bg-white hover:border-slate-300'
                }`}
              >
                <Bookmark className={`w-3.5 h-3.5 ${savedOnly ? 'fill-current' : ''}`} />
                <span>{t.savedShortlistBtn}</span>
                <span className="font-mono-nums opacity-80">({savedIds.length})</span>
              </button>

              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
                aria-label="Sort directory"
                className="px-3 py-1.5 text-xs font-medium bg-[#F8FAFC] hover:bg-white border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E]"
              >
                <option value="recommended">{t.sortRecommended}</option>
                <option value="lowest_rate">{t.sortLowestRate}</option>
                <option value="experience">{t.sortMostExperience}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={villageQuery}
                onChange={(e) => setVillageQuery(e.target.value)}
                placeholder={t.filterVillagePlaceholder}
                className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-[#F8FAFC] hover:bg-white focus:bg-white border border-slate-200 rounded-xl text-slate-800 placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E]"
              />
            </div>

            <select
              value={placeFilter}
              onChange={(e) => setPlaceFilter(e.target.value)}
              aria-label="Filter by place"
              className={controlClasses}
            >
              <option value="all">All Places</option>
              {availableVillages.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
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
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-500">
              <span>
                <strong className="font-mono-nums text-slate-800">
                  {activeTab === 'tutors' ? filteredTutors.length : filteredParents.length}
                </strong>{' '}
                results
              </span>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 font-semibold text-[#0F766E] hover:text-[#115E59] transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Clear filters</span>
              </button>
            </div>
          )}
        </div>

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
                className="bg-white border border-slate-200/90 rounded-2xl p-6 h-64 animate-pulse"
              />
            ))}
          </div>
        ) : activeTab === 'tutors' ? (
          filteredTutors.length === 0 ? (
            <div className="bg-white border border-slate-200/90 rounded-2xl p-12 text-center space-y-3">
              <p className="text-sm text-slate-600">{t.emptyStateTutors}</p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] hover:underline"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset filters</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {compareIds.length > 0 && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-950">
                    <Scale className="w-4 h-4 text-[#0F766E] shrink-0" />
                    <span>
                      {t.compareTutorsTitle} ({compareIds.length}/3)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCompareIds([])}
                      className="px-3 py-1.5 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50"
                    >
                      {t.compareClearBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCompareModal(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0F766E] rounded-xl hover:bg-[#115E59]"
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
                    className="group bg-white border border-slate-200/90 rounded-2xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:shadow-[0_14px_30px_-14px_rgba(15,23,42,0.12)] hover:border-slate-300 hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3.5">
                      {/* Top Line: Photo + Name + Rate + Bookmark */}
                      <div className="flex items-start justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => setSelectedTutor(tutor)}
                          className="flex items-center gap-3.5 min-w-0 text-left flex-1 focus-visible:outline-2 focus-visible:outline-[#0F766E] rounded-xl"
                        >
                          {(() => {
                            const avatarSrc = tutor.profilePhotoDataUrl || tutor.samplePhotoUrl;
                            return avatarSrc && !brokenImages[tutor.id] ? (
                              <img
                                src={avatarSrc}
                                alt={tutor.fullName}
                                referrerPolicy="no-referrer"
                                onError={() => markBroken(tutor.id)}
                                className="w-16 h-16 rounded-xl object-cover object-top ring-1 ring-slate-200/80 shrink-0"
                              />
                            ) : (
                              <div className="w-16 h-16 rounded-xl bg-slate-100 ring-1 ring-slate-200/80 flex items-center justify-center text-sm font-bold text-slate-700 shrink-0">
                                {tutor.fullName.slice(0, 2).toUpperCase()}
                              </div>
                            );
                          })()}
                          <div className="min-w-0">
                            <h3 className="font-display text-base font-bold text-slate-900 group-hover:text-[#0F766E] transition-colors truncate">
                              {tutor.fullName}
                            </h3>
                            <p className="text-xs text-slate-500 truncate mt-0.5">
                              {tutor.educationSummary}
                            </p>
                            <p className="text-[11px] font-mono-nums text-slate-400 mt-0.5 flex items-center gap-1.5">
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
                                    <span className="text-slate-400 font-normal">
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
                            <div className="font-mono-nums text-sm font-bold text-[#0F766E]">
                              {tutor.hourlyRateMin}–{tutor.hourlyRateMax}
                            </div>
                            <div className="text-[11px] text-slate-500">{t.perHour}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleSave(tutor.id)}
                            aria-label={t.saveItemTooltip}
                            title={t.saveItemTooltip}
                            className={`p-1.5 rounded-lg border transition-colors ${
                              isSaved
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-[#F8FAFC] text-slate-400 border-slate-200 hover:text-slate-700 hover:bg-white'
                            }`}
                          >
                            <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
                          </button>
                        </div>
                      </div>

                      {/* Clean unboxed location & key details */}
                      <div className="text-xs text-slate-600 flex items-center gap-1.5 truncate">
                        <MapPin className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                        <span className="font-medium text-slate-800 shrink-0">{tutor.city}</span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="truncate">{tutor.villagesCovered.join(', ')}</span>
                      </div>

                      <p className="text-sm text-slate-600 leading-relaxed line-clamp-2">
                        {tutor.bio}
                      </p>

                      <div className="pt-3 border-t border-slate-100 space-y-1 text-xs text-slate-600">
                        <div className="truncate">
                          <span className="font-semibold text-slate-900">
                            {formatGradeRangeSummary(tutor.gradesTaught, lang)}
                          </span>
                          <span aria-hidden="true" className="text-slate-300 mx-1.5">·</span>
                          <span>{tutor.subjects.slice(0, 3).join(', ')}</span>
                        </div>
                        <div className="truncate text-slate-500">
                          {tutor.languagesSpoken.join(' · ')}
                        </div>
                      </div>
                    </div>

                    <div className="pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-medium min-w-0">
                        {tutor.nationalIdVerified && tutor.cvVerified ? (
                          <span className="inline-flex items-center gap-1.5 text-[#0F766E] truncate">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{t.verifiedId}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-amber-700 truncate">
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
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-[#F8FAFC] text-slate-600 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          <Scale className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">{t.compareTutorsBtn}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setBadgeTutor(tutor)}
                          title={t.digitalBadgeBtn}
                          className="inline-flex items-center gap-1 px-2 py-2 text-xs font-semibold text-[#0F766E] bg-[#F8FAFC] border border-slate-200 rounded-xl hover:bg-emerald-50 hover:border-emerald-200 transition-colors whitespace-nowrap shrink-0"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">{t.digitalBadgeBtn}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedTutor(tutor)}
                          className="px-2.5 py-2 text-xs font-semibold text-slate-700 bg-[#F8FAFC] border border-slate-200 rounded-xl hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
                        >
                          {t.viewDetails}
                        </button>
                        {onRequestTrialWithTutor && (
                          <button
                            type="button"
                            onClick={() => onRequestTrialWithTutor(tutor)}
                            className="px-2.5 py-2 text-xs font-semibold text-[#0F766E] bg-emerald-50 border border-emerald-200 rounded-xl hover:bg-emerald-100 transition-colors whitespace-nowrap shrink-0"
                          >
                            {t.requestTrialBtn}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onProposeWithTutor(tutor)}
                          className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-xl hover:bg-[#115E59] transition-colors whitespace-nowrap shrink-0"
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
          <div className="bg-white border border-slate-200/90 rounded-2xl p-12 text-center space-y-3">
            <p className="text-sm text-slate-600">{t.emptyStateParents}</p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] hover:underline"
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
                  className="group bg-white border border-slate-200/90 rounded-2xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:shadow-[0_14px_30px_-14px_rgba(15,23,42,0.12)] hover:border-slate-300 hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setSelectedParent(req)}
                        className="flex items-center gap-3.5 min-w-0 text-left flex-1 focus-visible:outline-2 focus-visible:outline-[#0F766E] rounded-xl"
                      >
                        {req.samplePhotoUrl && !brokenImages[req.id] ? (
                          <img
                            src={req.samplePhotoUrl}
                            alt={req.studentName}
                            referrerPolicy="no-referrer"
                            onError={() => markBroken(req.id)}
                            className="w-16 h-16 rounded-xl object-cover ring-1 ring-slate-200/80 shrink-0"
                          />
                        ) : (
                          <div className="w-16 h-16 rounded-xl bg-slate-100 ring-1 ring-slate-200/80 flex items-center justify-center text-xs font-bold text-slate-700 shrink-0">
                            {formatGradeLabel(req.gradeLevel, lang)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <h3 className="font-display text-base font-bold text-slate-900 group-hover:text-[#0F766E] transition-colors truncate">
                            {req.studentName}
                          </h3>
                          <p className="text-xs text-slate-500 truncate mt-0.5">
                            {req.parentFirstName} · {formatGradeLabel(req.gradeLevel, lang)}
                          </p>
                        </div>
                      </button>

                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <div className="text-right">
                          <div className="font-mono-nums text-sm font-bold text-[#0F766E]">
                            {req.budgetMin}–{req.budgetMax}
                          </div>
                          <div className="text-[11px] text-slate-500">{t.perHour}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleSave(req.id)}
                          aria-label={t.saveItemTooltip}
                          title={t.saveItemTooltip}
                          className={`p-1.5 rounded-lg border transition-colors ${
                            isSaved
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-[#F8FAFC] text-slate-400 border-slate-200 hover:text-slate-700 hover:bg-white'
                          }`}
                        >
                          <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
                        </button>
                      </div>
                    </div>

                    <div className="text-xs text-slate-600 flex items-center gap-1.5 truncate">
                      <MapPin className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                      <span className="font-medium text-slate-800 truncate">
                        {req.village}, {req.city}
                      </span>
                      {req.isBabyOrToddler && (
                        <>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="font-medium text-amber-800 shrink-0">
                            {t.babyStudentTag}
                          </span>
                        </>
                      )}
                    </div>

                    <p className="text-sm text-slate-600 leading-relaxed line-clamp-2">{req.notes}</p>

                    <div className="pt-3 border-t border-slate-100 space-y-1 text-xs text-slate-600">
                      <div className="truncate font-medium text-slate-800">
                        {req.subjects.slice(0, 3).join(' · ')}
                      </div>
                      {req.scheduleNote && (
                        <div className="truncate text-slate-500">{req.scheduleNote}</div>
                      )}
                    </div>
                  </div>

                  <div className="pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-medium min-w-0">
                      {req.nationalIdVerified ? (
                        <span className="inline-flex items-center gap-1.5 text-[#0F766E] truncate">
                          <UserCheck className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{t.verifiedId}</span>
                        </span>
                      ) : req.hasNationalId ? (
                        <span className="inline-flex items-center gap-1.5 text-amber-700 truncate">
                          <FileCheck2 className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{t.pendingVerification}</span>
                        </span>
                      ) : (
                        <span className="text-red-700">Missing ID</span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setSelectedParent(req)}
                        className="px-3 py-2 text-xs font-semibold text-slate-700 bg-[#F8FAFC] border border-slate-200 rounded-xl hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
                      >
                        {t.viewDetails}
                      </button>
                      <button
                        type="button"
                        onClick={() => onProposeWithParent(req)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-xl hover:bg-[#115E59] transition-colors whitespace-nowrap shrink-0"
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
            className="bg-white border border-slate-200/90 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-6 animate-view-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-5">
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
                      className="w-20 h-20 rounded-2xl object-cover object-top ring-1 ring-slate-200/80 shrink-0"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-2xl bg-slate-100 ring-1 ring-slate-200/80 flex items-center justify-center text-lg font-bold text-slate-700 shrink-0">
                      {selectedTutor.fullName.slice(0, 2).toUpperCase()}
                    </div>
                  );
                })()}
                <div className="min-w-0">
                  <h3 className="font-display text-xl font-bold text-slate-900 truncate">
                    {selectedTutor.fullName}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                    {selectedTutor.educationSummary}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    <span className="font-mono-nums font-semibold text-[#0F766E]">
                      {selectedTutor.hourlyRateMin}–{selectedTutor.hourlyRateMax} {t.perHour}
                    </span>{' '}
                    · <span className="font-mono-nums">{selectedTutor.experienceYears} yrs</span> ·{' '}
                    {selectedTutor.city}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTutor(null)}
                className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors shrink-0"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <h4 className="text-xs font-semibold text-slate-500 mb-1.5">
                  {t.tutorBioLabel}
                </h4>
                <p className="text-sm text-slate-700 leading-relaxed">{selectedTutor.bio}</p>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-slate-500 mb-2">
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
                            ? 'bg-[#0F766E] text-white border-[#0F766E]'
                            : 'bg-[#F8FAFC] text-slate-400 border-slate-200/80'
                        }`}
                      >
                        {formatGradeLabel(grade, lang)}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 text-xs sm:text-sm">
                <div>
                  <span className="block text-xs font-semibold text-slate-500 mb-1">
                    {t.subjectsLabel}
                  </span>
                  <p className="text-slate-800">{selectedTutor.subjects.join(' · ')}</p>
                </div>
                <div>
                  <span className="block text-xs font-semibold text-slate-500 mb-1">
                    {t.villagesCoveredLabel}
                  </span>
                  <p className="text-slate-800">
                    {selectedTutor.city}: {selectedTutor.villagesCovered.join(', ')}
                  </p>
                </div>
                <div className="sm:col-span-2 flex items-center gap-2 text-xs text-slate-600">
                  <Languages className="w-4 h-4 text-[#0F766E] shrink-0" />
                  <span>{selectedTutor.languagesSpoken.join(' · ')}</span>
                </div>
              </div>

              {/* Weekly Availability Grid */}
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <h4 className="text-xs font-semibold text-slate-500">{t.availabilityLabel}</h4>
                <TutorAvailabilityGrid
                  t={t}
                  selectedSlots={selectedTutor.weeklyAvailability || []}
                  readOnly
                  compact
                />
              </div>

              {/* Verified Parent Reviews */}
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <h4 className="text-xs font-semibold text-slate-500">
                  {t.reviewsTitle}{' '}
                  <span className="font-mono-nums">
                    ({(reviewsByTutor.get(selectedTutor.id) || []).length})
                  </span>
                </h4>
                {(reviewsByTutor.get(selectedTutor.id) || []).length === 0 ? (
                  <p className="text-xs text-slate-500">{t.noReviewsYet}</p>
                ) : (
                  <div className="space-y-2">
                    {(reviewsByTutor.get(selectedTutor.id) || []).map((rev) => (
                      <div
                        key={rev.id}
                        className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200/80 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900">
                            {rev.parentDisplayName}
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-amber-500 font-mono-nums font-bold">
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                            <span>{rev.rating}/5</span>
                          </span>
                        </div>
                        <p className="text-slate-700 leading-relaxed">{rev.comment}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-medium text-[#0F766E] inline-flex items-center gap-1.5">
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
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 bg-[#F8FAFC] border border-slate-200 rounded-xl hover:bg-slate-100 transition-colors"
                >
                  <ShieldCheck className="w-4 h-4 text-[#0F766E]" />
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
                    className="px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#0F766E] bg-emerald-50 border border-emerald-200 rounded-xl hover:bg-emerald-100 transition-colors"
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
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#0F766E] rounded-xl hover:bg-[#115E59] transition-colors"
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
            className="bg-white border border-slate-200/90 rounded-2xl shadow-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-6 animate-view-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-5">
              <div className="flex items-center gap-4 min-w-0">
                {selectedParent.samplePhotoUrl && !brokenImages[selectedParent.id] ? (
                  <img
                    src={selectedParent.samplePhotoUrl}
                    alt={selectedParent.studentName}
                    referrerPolicy="no-referrer"
                    onError={() => markBroken(selectedParent.id)}
                    className="w-20 h-20 rounded-2xl object-cover ring-1 ring-slate-200/80 shrink-0"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-2xl bg-slate-100 ring-1 ring-slate-200/80 flex items-center justify-center text-sm font-bold text-slate-700 shrink-0">
                    {formatGradeLabel(selectedParent.gradeLevel, lang)}
                  </div>
                )}
                <div className="min-w-0">
                  <h3 className="font-display text-xl font-bold text-slate-900 truncate">
                    {selectedParent.studentName}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                    {selectedParent.parentFirstName} · {formatGradeLabel(selectedParent.gradeLevel, lang)}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    <span className="font-mono-nums font-semibold text-[#0F766E]">
                      {selectedParent.budgetMin}–{selectedParent.budgetMax} {t.perHour}
                    </span>{' '}
                    · {selectedParent.village}, {selectedParent.city}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedParent(null)}
                className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors shrink-0"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <h4 className="text-xs font-semibold text-slate-500 mb-1.5">{t.notesLabel}</h4>
                <p className="text-sm text-slate-700 leading-relaxed">{selectedParent.notes}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 text-xs sm:text-sm">
                <div>
                  <span className="block text-xs font-semibold text-slate-500 mb-1">
                    {t.subjectsLabel}
                  </span>
                  <p className="text-slate-800">{selectedParent.subjects.join(' · ')}</p>
                </div>
                <div>
                  <span className="block text-xs font-semibold text-slate-500 mb-1">
                    {t.scheduleLabel}
                  </span>
                  <p className="text-slate-800">{selectedParent.scheduleNote || 'Flexible'}</p>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-medium text-[#0F766E] inline-flex items-center gap-1.5">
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
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#0F766E] rounded-xl hover:bg-[#115E59] transition-colors"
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
    </section>
  );
};
