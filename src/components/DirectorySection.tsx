import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FileCheck2,
  MapPin,
  RotateCcw,
  Search,
  UserCheck,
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
} from '../types';

interface DirectorySectionProps {
  t: TranslationDict;
  lang: Language;
  activeTab: 'tutors' | 'parents';
  onChangeTab: (tab: 'tutors' | 'parents') => void;
  tutors: TutorProfile[];
  parentRequests: ParentRequest[];
  loading: boolean;
  onProposeWithTutor: (tutor: TutorProfile) => void;
  onProposeWithParent: (request: ParentRequest) => void;
}

export const DirectorySection: React.FC<DirectorySectionProps> = ({
  t,
  lang,
  activeTab,
  onChangeTab,
  tutors,
  parentRequests,
  loading,
  onProposeWithTutor,
  onProposeWithParent,
}) => {
  const [gradeFilter, setGradeFilter] = useState<string>('all');
  const [placeFilter, setPlaceFilter] = useState<string>('all');
  const [villageQuery, setVillageQuery] = useState<string>('');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [maxRateFilter, setMaxRateFilter] = useState<string>('');
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const markBroken = (id: string) => {
    setBrokenImages((prev) => ({ ...prev, [id]: true }));
  };

  const hasActiveFilters =
    gradeFilter !== 'all' ||
    placeFilter !== 'all' ||
    subjectFilter !== 'all' ||
    villageQuery.trim() !== '' ||
    maxRateFilter.trim() !== '';

  const resetFilters = () => {
    setGradeFilter('all');
    setPlaceFilter('all');
    setSubjectFilter('all');
    setVillageQuery('');
    setMaxRateFilter('');
  };

  const allTutors = useMemo(() => {
    const hasSample = tutors.some((item) => item.id === SAMPLE_TUTOR.id);
    return hasSample ? tutors : [SAMPLE_TUTOR, ...tutors];
  }, [tutors]);

  const allParentRequests = useMemo(() => {
    const hasSample = parentRequests.some((item) => item.id === SAMPLE_BABY_STUDENT_REQUEST.id);
    return hasSample ? parentRequests : [SAMPLE_BABY_STUDENT_REQUEST, ...parentRequests];
  }, [parentRequests]);

  const filteredTutors = useMemo(() => {
    return allTutors.filter((tutor) => {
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
          tutor.fullName.toLowerCase().includes(q);
        if (!matchVillage) return false;
      }
      if (maxRateFilter.trim()) {
        const maxVal = Number(maxRateFilter);
        if (!Number.isNaN(maxVal) && maxVal > 0 && tutor.hourlyRateMin > maxVal) return false;
      }
      return true;
    });
  }, [allTutors, gradeFilter, placeFilter, subjectFilter, villageQuery, maxRateFilter]);

  const filteredParents = useMemo(() => {
    return allParentRequests.filter((req) => {
      if (gradeFilter !== 'all' && req.gradeLevel !== gradeFilter) return false;
      if (
        placeFilter !== 'all' &&
        req.village.toLowerCase() !== placeFilter.toLowerCase()
      ) {
        return false;
      }
      if (subjectFilter !== 'all' && !req.subjects.includes(subjectFilter)) return false;
      if (villageQuery.trim()) {
        const q = villageQuery.trim().toLowerCase();
        const matchVillage =
          req.village.toLowerCase().includes(q) ||
          req.city.toLowerCase().includes(q) ||
          req.studentName.toLowerCase().includes(q);
        if (!matchVillage) return false;
      }
      if (maxRateFilter.trim()) {
        const maxVal = Number(maxRateFilter);
        if (!Number.isNaN(maxVal) && maxVal > 0 && req.budgetMin > maxVal) return false;
      }
      return true;
    });
  }, [allParentRequests, gradeFilter, placeFilter, subjectFilter, villageQuery, maxRateFilter]);

  const availableVillages = useMemo(() => {
    const set = new Set<string>();
    allTutors.forEach((tut) => tut.villagesCovered.forEach((v) => set.add(v)));
    allParentRequests.forEach((req) => {
      if (req.village) set.add(req.village);
    });
    return Array.from(set).slice(0, 12);
  }, [allTutors, allParentRequests]);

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

        {/* Filter Bar */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-3.5 sm:p-4 mb-8 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-3">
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
              onChange={(e) => setGradeFilter(e.target.value)}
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
            <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-xs text-slate-500">
              <span>
                <strong className="font-mono-nums text-slate-800">
                  {activeTab === 'tutors' ? filteredTutors.length : filteredParents.length}
                </strong>{' '}
                matches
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
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredTutors.map((tutor) => (
                <article
                  key={tutor.id}
                  className="group bg-white border border-slate-200/90 rounded-2xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:shadow-[0_14px_30px_-14px_rgba(15,23,42,0.12)] hover:border-slate-300 hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3.5">
                    {/* Top Line: Photo + Name + Rate */}
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-3.5 min-w-0">
                        {tutor.samplePhotoUrl && !brokenImages[tutor.id] ? (
                          <img
                            src={tutor.samplePhotoUrl}
                            alt={tutor.fullName}
                            referrerPolicy="no-referrer"
                            onError={() => markBroken(tutor.id)}
                            className="w-16 h-16 rounded-xl object-cover object-top ring-1 ring-slate-200/80 shrink-0"
                          />
                        ) : (
                          <div className="w-16 h-16 rounded-xl bg-slate-100 ring-1 ring-slate-200/80 flex items-center justify-center text-sm font-bold text-slate-700 shrink-0">
                            {tutor.fullName.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <h3 className="font-display text-base font-bold text-slate-900 truncate">
                            {tutor.fullName}
                          </h3>
                          <p className="text-xs text-slate-500 truncate mt-0.5">
                            {tutor.educationSummary}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="font-mono-nums text-sm font-bold text-[#0F766E]">
                          {tutor.hourlyRateMin}–{tutor.hourlyRateMax}
                        </div>
                        <div className="text-[11px] text-slate-500">{t.perHour}</div>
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

                  <div className="pt-3.5 border-t border-slate-100 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs font-medium">
                      {tutor.nationalIdVerified && tutor.cvVerified ? (
                        <span className="inline-flex items-center gap-1.5 text-[#0F766E]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{t.verifiedId} · CV</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-amber-700">
                          <Clock className="w-3.5 h-3.5" />
                          <span>{t.pendingVerification}</span>
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onProposeWithTutor(tutor)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-xl hover:bg-[#115E59] transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>{t.proposeMatch}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              ))}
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
            {filteredParents.map((req) => (
              <article
                key={req.id}
                className="group bg-white border border-slate-200/90 rounded-2xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:shadow-[0_14px_30px_-14px_rgba(15,23,42,0.12)] hover:border-slate-300 hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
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
                        <h3 className="font-display text-base font-bold text-slate-900 truncate">
                          {req.studentName}
                        </h3>
                        <p className="text-xs text-slate-500 truncate mt-0.5">
                          {req.parentFirstName} · {formatGradeLabel(req.gradeLevel, lang)}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-mono-nums text-sm font-bold text-[#0F766E]">
                        {req.budgetMin}–{req.budgetMax}
                      </div>
                      <div className="text-[11px] text-slate-500">{t.perHour}</div>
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
                        <span className="font-medium text-amber-800 shrink-0">{t.babyStudentTag}</span>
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

                <div className="pt-3.5 border-t border-slate-100 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 text-xs font-medium">
                    {req.nationalIdVerified ? (
                      <span className="inline-flex items-center gap-1.5 text-[#0F766E]">
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>{t.verifiedId}</span>
                      </span>
                    ) : req.hasNationalId ? (
                      <span className="inline-flex items-center gap-1.5 text-amber-700">
                        <FileCheck2 className="w-3.5 h-3.5" />
                        <span>{t.pendingVerification}</span>
                      </span>
                    ) : (
                      <span className="text-red-700">Missing ID</span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onProposeWithParent(req)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-xl hover:bg-[#115E59] transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>{t.proposeMatch}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
