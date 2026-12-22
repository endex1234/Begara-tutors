import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Play,
  Search,
  Sparkles,
  Tv,
  Video,
} from 'lucide-react';
import type { Language, LearningSettings, VideoLesson } from '../types';
import {
  getSafeYouTubeEmbedUrl,
  getYouTubeThumbnailUrl,
  LEARNING_LANGUAGE_LABELS,
  normalizeLearningSettings,
} from '../utils/learningConfig';

interface YouTubeVideoLibraryProps {
  videos: VideoLesson[];
  loading: boolean;
  completedVideoIds: string[];
  learningSettings?: LearningSettings | null;
  lang: Language;
  defaultGrade?: string;
  onToggleComplete: (video: VideoLesson) => void;
  onSelectVideo?: (video: VideoLesson) => void;
  onAskAiAboutVideo: (video: VideoLesson) => void;
  isAdmin?: boolean;
  onOpenAdmin?: () => void;
}

export const YouTubeVideoLibrary: React.FC<YouTubeVideoLibraryProps> = ({
  videos,
  loading,
  completedVideoIds,
  learningSettings = null,
  lang,
  defaultGrade = 'ALL',
  onToggleComplete,
  onSelectVideo,
  onAskAiAboutVideo,
  isAdmin = false,
  onOpenAdmin,
}) => {
  const settings = useMemo(
    () => normalizeLearningSettings(learningSettings),
    [learningSettings]
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [gradeFilter, setGradeFilter] = useState<string>(defaultGrade || 'ALL');
  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');
  const [topicFilter, setTopicFilter] = useState<string>('ALL');
  const [langFilter, setLangFilter] = useState<'ALL' | Language>('ALL');
  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);

  const availableSubjects = useMemo(() => {
    const set = new Set<string>(settings.managedSubjects);
    videos.forEach((v) => set.add(v.subject));
    return Array.from(set);
  }, [settings.managedSubjects, videos]);

  const availableTopics = useMemo(() => {
    const filtered = videos.filter(
      (v) =>
        (gradeFilter === 'ALL' || v.gradeLevel === gradeFilter) &&
        (subjectFilter === 'ALL' || v.subject === subjectFilter)
    );
    return Array.from(new Set(filtered.map((v) => v.topic).filter(Boolean))).slice(0, 20);
  }, [videos, gradeFilter, subjectFilter]);

  const filteredVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return videos
      .filter((v) => {
        if (gradeFilter !== 'ALL' && v.gradeLevel !== gradeFilter) return false;
        if (subjectFilter !== 'ALL' && v.subject !== subjectFilter) return false;
        if (topicFilter !== 'ALL' && v.topic !== topicFilter) return false;
        if (langFilter !== 'ALL' && v.language !== langFilter) return false;
        if (q) {
          const hay = `${v.title} ${v.description} ${v.topic} ${v.subject} ${v.gradeLevel} ${v.channelName || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (a.orderIndex || 0) - (b.orderIndex || 0) || a.title.localeCompare(b.title));
  }, [videos, searchQuery, gradeFilter, subjectFilter, topicFilter, langFilter]);

  const activeIdx = useMemo(() => {
    if (filteredVideos.length === 0) return -1;
    if (activeVideoId) {
      const idx = filteredVideos.findIndex((v) => v.id === activeVideoId);
      if (idx >= 0) return idx;
    }
    return 0;
  }, [filteredVideos, activeVideoId]);

  const activeVideo = activeIdx >= 0 ? filteredVideos[activeIdx] : null;
  const activeEmbedUrl = activeVideo ? getSafeYouTubeEmbedUrl(activeVideo.youtubeId) : '';
  const completedSet = useMemo(() => new Set(completedVideoIds), [completedVideoIds]);

  const handlePlay = (video: VideoLesson) => {
    setActiveVideoId(video.id);
    onSelectVideo?.(video);
  };

  const completedInList = filteredVideos.filter((v) => completedSet.has(v.id)).length;

  return (
    <div className="space-y-6">
      {/* Filters Bar */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-extrabold text-[#0F172A] dark:text-white flex items-center gap-2">
              <Tv className="w-5 h-5 text-red-600" />
              <span>{lang === 'am' ? 'የተመረጡ የYouTube ቪዲዮ ትምህርቶች' : 'Educational YouTube Video Lessons'}</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {videos.length} approved video(s) · {completedInList} completed in current filter
            </p>
          </div>
          {isAdmin && onOpenAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F172A] text-amber-300 text-xs font-extrabold hover:bg-[#1E3A8A]"
            >
              <Video className="w-3.5 h-3.5" />
              <span>Manage Videos</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="relative md:col-span-5">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search approved videos by title, topic, or channel..."
              className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            />
          </div>
          <select
            value={gradeFilter}
            onChange={(e) => {
              setGradeFilter(e.target.value);
              setTopicFilter('ALL');
            }}
            className="md:col-span-2 px-3 py-2.5 text-xs sm:text-sm font-semibold rounded-xl bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
          >
            <option value="ALL">All Grades</option>
            {settings.managedGrades.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
          <select
            value={subjectFilter}
            onChange={(e) => {
              setSubjectFilter(e.target.value);
              setTopicFilter('ALL');
            }}
            className="md:col-span-3 px-3 py-2.5 text-xs sm:text-sm font-semibold rounded-xl bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
          >
            <option value="ALL">All Subjects</option>
            {availableSubjects.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            value={langFilter}
            onChange={(e) => setLangFilter(e.target.value as 'ALL' | Language)}
            className="md:col-span-2 px-3 py-2.5 text-xs sm:text-sm font-semibold rounded-xl bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
          >
            <option value="ALL">All Languages</option>
            {(['en', 'am', 'om', 'ti'] as Language[]).map((code) => (
              <option key={code} value={code}>
                {LEARNING_LANGUAGE_LABELS[code].native}
              </option>
            ))}
          </select>
        </div>

        {availableTopics.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setTopicFilter('ALL')}
              className={`px-3 py-1 rounded-lg text-xs font-bold border ${
                topicFilter === 'ALL'
                  ? 'bg-[#0F172A] text-amber-300 border-[#0F172A] dark:bg-amber-400 dark:text-[#0F172A]'
                  : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              All Topics
            </button>
            {availableTopics.map((topic) => (
              <button
                key={topic}
                type="button"
                onClick={() => setTopicFilter(topic)}
                className={`px-3 py-1 rounded-lg text-xs font-bold border ${
                  topicFilter === topic
                    ? 'bg-[#0F172A] text-amber-300 border-[#0F172A] dark:bg-amber-400 dark:text-[#0F172A]'
                    : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#1E3A8A]'
                }`}
              >
                {topic}
              </button>
            ))}
          </div>
        )}
      </div>

      {loading ? (
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-sm text-slate-500">
          Loading approved video lessons...
        </div>
      ) : filteredVideos.length === 0 ? (
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center space-y-2">
          <Tv className="w-8 h-8 mx-auto text-slate-400" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
            No approved YouTube video lessons match this filter yet.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {isAdmin
              ? 'Open Manage Videos to add and approve educational YouTube links organized by grade, subject, and topic.'
              : 'Administrators are adding new curriculum-aligned video lessons regularly. Try resetting filters or ask the AI Tutor!'}
          </p>
          {(gradeFilter !== 'ALL' || subjectFilter !== 'ALL' || topicFilter !== 'ALL' || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setGradeFilter('ALL');
                setSubjectFilter('ALL');
                setTopicFilter('ALL');
                setLangFilter('ALL');
                setSearchQuery('');
              }}
              className="mt-2 px-4 py-1.5 rounded-xl bg-amber-400 text-[#0F172A] text-xs font-extrabold"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Featured Embed Player */}
          {activeVideo && activeEmbedUrl && (
            <div className="rounded-2xl overflow-hidden bg-[#0F172A] border border-slate-700 shadow-lg text-white">
              <div className="aspect-video w-full bg-black">
                <iframe
                  src={activeEmbedUrl}
                  title={activeVideo.title}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
              <div className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                    <span className="font-semibold text-amber-300">
                      {activeVideo.gradeLevel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{activeVideo.subject}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeVideo.topic}</span>
                    <span aria-hidden="true">·</span>
                    <span>{LEARNING_LANGUAGE_LABELS[activeVideo.language].native}</span>
                    {activeVideo.durationLabel && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-mono-nums text-white">
                          <Clock className="w-3 h-3" />
                          {activeVideo.durationLabel}
                        </span>
                      </>
                    )}
                  </div>
                  <h3 className="font-display text-lg font-bold leading-snug">
                    {activeVideo.title}
                  </h3>
                  {activeVideo.channelName && (
                    <p className="text-xs text-blue-200">Channel: {activeVideo.channelName}</p>
                  )}
                  {activeVideo.description && (
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-3xl">
                      {activeVideo.description}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={activeIdx <= 0}
                    onClick={() => handlePlay(filteredVideos[activeIdx - 1])}
                    className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40"
                    title="Previous video"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleComplete(activeVideo)}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold transition-colors ${
                      completedSet.has(activeVideo.id)
                        ? 'bg-emerald-500/20 border border-emerald-400 text-emerald-300'
                        : 'bg-[#1D4ED8] hover:bg-blue-600 text-white'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{completedSet.has(activeVideo.id) ? 'Lesson Completed' : 'Mark Complete'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onAskAiAboutVideo(activeVideo)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F172A] text-xs font-extrabold"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Ask AI Tutor</span>
                  </button>
                  <button
                    type="button"
                    disabled={activeIdx >= filteredVideos.length - 1}
                    onClick={() => handlePlay(filteredVideos[activeIdx + 1])}
                    className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40"
                    title="Next video"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Video Card Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredVideos.map((video) => {
              const isPlaying = activeVideo?.id === video.id;
              const isDone = completedSet.has(video.id);
              const thumb = getYouTubeThumbnailUrl(video.youtubeId, video.thumbnailUrl);
              return (
                <article
                  key={video.id}
                  className={`rounded-2xl overflow-hidden bg-white dark:bg-[#111827] border transition-all flex flex-col ${
                    isPlaying
                      ? 'border-amber-400 ring-2 ring-amber-400/30 shadow-md'
                      : 'border-slate-200 dark:border-slate-800 hover:border-[#1E3A8A]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handlePlay(video)}
                    className="relative aspect-video w-full bg-slate-900 overflow-hidden group text-left"
                  >
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={video.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-400">
                        <Tv className="w-10 h-10" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-slate-950/35 group-hover:bg-slate-950/20 flex items-center justify-center transition-colors">
                      <span className="w-12 h-12 rounded-full bg-white text-[#0F172A] flex items-center justify-center shadow-lg">
                        <Play className="w-5 h-5 fill-current ml-0.5" />
                      </span>
                    </div>
                    {video.durationLabel && (
                      <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/80 text-white font-mono-nums text-[11px] font-semibold">
                        {video.durationLabel}
                      </span>
                    )}
                    {isDone && (
                      <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-700 text-white text-[11px] font-semibold">
                        <CheckCircle2 className="w-3 h-3" />
                        Completed
                      </span>
                    )}
                  </button>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-[#1D4ED8] dark:text-amber-300">
                          {video.gradeLevel}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{video.subject}</span>
                        <span aria-hidden="true">·</span>
                        <span>{LEARNING_LANGUAGE_LABELS[video.language].native}</span>
                      </div>
                      <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white line-clamp-2">
                        {video.title}
                      </h4>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {video.topic}
                        {video.channelName ? ` · ${video.channelName}` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => onToggleComplete(video)}
                        className={`flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border ${
                          isDone
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                            : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isDone ? 'Completed' : 'Mark Done'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onAskAiAboutVideo(video)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-100 dark:bg-amber-950/50 text-amber-900 dark:text-amber-300 text-[11px] font-bold"
                        title="Ask AI Tutor about this video"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>AI Help</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
