import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Link2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { Language, OnlineLesson } from '../types';
import { isSpeechSupported, speakText, stopSpeaking } from '../utils/speech';

interface VideoLessonPlayerProps {
  lesson: OnlineLesson;
  lang: Language;
  courseTitle: string;
  isCompleted: boolean;
  onToggleComplete: () => void;
  onPrevLesson?: () => void;
  onNextLesson?: () => void;
}

function parseVideoEmbed(rawUrl: string): { kind: 'youtube' | 'vimeo' | 'direct' | 'none'; src: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) return { kind: 'none', src: '' };
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { kind: 'none', src: '' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { kind: 'none', src: '' };
  }
  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
  if (host === 'youtube.com' || host === 'm.youtube.com') {
    const v = parsed.searchParams.get('v');
    if (v && /^[a-zA-Z0-9_-]{6,20}$/.test(v)) {
      return { kind: 'youtube', src: `https://www.youtube.com/embed/${v}?rel=0` };
    }
    const embedMatch = parsed.pathname.match(/^\/embed\/([a-zA-Z0-9_-]{6,20})/);
    if (embedMatch) {
      return { kind: 'youtube', src: `https://www.youtube.com/embed/${embedMatch[1]}?rel=0` };
    }
  }
  if (host === 'youtu.be') {
    const id = parsed.pathname.replace('/', '');
    if (/^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
      return { kind: 'youtube', src: `https://www.youtube.com/embed/${id}?rel=0` };
    }
  }
  if (host === 'vimeo.com') {
    const match = parsed.pathname.match(/\/(\d{6,14})/);
    if (match) {
      return { kind: 'vimeo', src: `https://player.vimeo.com/video/${match[1]}` };
    }
  }
  if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(parsed.pathname + parsed.search)) {
    return { kind: 'direct', src: trimmed };
  }
  return { kind: 'none', src: '' };
}

export const VideoLessonPlayer: React.FC<VideoLessonPlayerProps> = ({
  lesson,
  lang,
  courseTitle,
  isCompleted,
  onToggleComplete,
  onPrevLesson,
  onNextLesson,
}) => {
  const isAm = lang === 'am';
  const [slideIdx, setSlideIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [speed, setSpeed] = useState<0.75 | 1 | 1.25>(1);
  const [speaking, setSpeaking] = useState(false);
  const [customUrl, setCustomUrl] = useState('');
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [playerMode, setPlayerMode] = useState<'interactive' | 'video'>(
    lesson.videoUrl ? 'video' : 'interactive'
  );
  const timerRef = useRef<number | null>(null);

  const activeVideoUrl = customUrl.trim() || lesson.videoUrl || '';
  const embed = useMemo(() => parseVideoEmbed(activeVideoUrl), [activeVideoUrl]);

  useEffect(() => {
    setSlideIdx(0);
    setPlaying(false);
    setProgress(0);
    setCustomUrl('');
    setPlayerMode(lesson.videoUrl ? 'video' : 'interactive');
    stopSpeaking();
    setSpeaking(false);
  }, [lesson.id, lesson.videoUrl]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    if (!playing || playerMode !== 'interactive') {
      if (timerRef.current) window.clearInterval(timerRef.current);
      return;
    }
    const tickMs = 100;
    const slideDurationMs = 7000 / speed;
    const step = (tickMs / slideDurationMs) * 100;

    timerRef.current = window.setInterval(() => {
      setProgress((prev) => {
        const next = prev + step;
        if (next >= 100) {
          setSlideIdx((curr) => {
            if (curr < lesson.slides.length - 1) {
              return curr + 1;
            }
            setPlaying(false);
            return curr;
          });
          return 0;
        }
        return next;
      });
    }, tickMs);

    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [playing, playerMode, speed, lesson.slides.length]);

  const currentSlide = lesson.slides[slideIdx] || lesson.slides[0];
  const overallProgress =
    lesson.slides.length > 0
      ? Math.round(((slideIdx + progress / 100) / lesson.slides.length) * 100)
      : 0;

  const handleToggleSpeech = () => {
    if (!currentSlide) return;
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    const text = isAm
      ? `${currentSlide.headingAm}. ${currentSlide.bodyAm}`
      : `${currentSlide.headingEn}. ${currentSlide.bodyEn}`;
    speakText(text, isAm ? 'am' : 'en', () => setSpeaking(false));
    setSpeaking(true);
  };

  return (
    <div className="rounded-2xl overflow-hidden bg-[#0F172A] border border-slate-700/80 shadow-xl text-white">
      {/* Top Bar */}
      <div className="px-4 py-3 bg-[#0B1224] border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
            {courseTitle}
          </div>
          <h3 className="font-display text-sm sm:text-base font-bold text-white truncate">
            {isAm ? lesson.titleAm : lesson.titleEn}
          </h3>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setPlayerMode('interactive')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
              playerMode === 'interactive'
                ? 'bg-amber-400 text-[#0F172A]'
                : 'bg-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            {isAm ? 'ስላይድ ትምህርት' : 'Interactive Player'}
          </button>
          <button
            type="button"
            onClick={() => {
              setPlayerMode('video');
              setPlaying(false);
              if (!activeVideoUrl) setShowUrlInput(true);
            }}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
              playerMode === 'video'
                ? 'bg-amber-400 text-[#0F172A]'
                : 'bg-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            {isAm ? 'ቪዲዮ አጫዋች' : 'Video Embed'}
          </button>
        </div>
      </div>

      {/* Main Screen */}
      {playerMode === 'video' ? (
        <div className="bg-black">
          {embed.kind === 'youtube' || embed.kind === 'vimeo' ? (
            <div className="aspect-video w-full">
              <iframe
                src={embed.src}
                title={isAm ? lesson.titleAm : lesson.titleEn}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          ) : embed.kind === 'direct' ? (
            <div className="aspect-video w-full flex items-center justify-center bg-black">
              <video src={embed.src} controls className="w-full h-full object-contain">
                Your browser does not support video playback.
              </video>
            </div>
          ) : (
            <div className="aspect-video w-full bg-gradient-to-br from-[#0F172A] via-[#1E3A8A] to-[#0F172A] p-6 sm:p-10 flex flex-col items-center justify-center text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-amber-400/15 border border-amber-400/40 flex items-center justify-center text-amber-300">
                <Link2 className="w-7 h-7" />
              </div>
              <div className="max-w-md space-y-1.5">
                <h4 className="font-display text-lg font-bold text-white">
                  {isAm
                    ? 'የYouTube፣ Vimeo ወይም MP4 ቪዲዮ ሊንክ ያስገቡ'
                    : 'Play Any YouTube, Vimeo, or MP4 Lesson Video'}
                </h4>
                <p className="text-xs sm:text-sm text-blue-100/80">
                  {isAm
                    ? 'የመምህርዎን የቪዲዮ ሊንክ ከታች ይለጥፉ ወይም አብሮ የተሰራውን ስላይድ ትምህርት ይጠቀሙ።'
                    : 'Paste a lesson link shared by your tutor below, or switch back to the Interactive Player to study with guided slides and narration.'}
                </p>
              </div>
              <div className="w-full max-w-lg flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=... or .mp4"
                  className="flex-1 px-3.5 py-2 text-xs sm:text-sm rounded-xl bg-white/10 border border-white/25 text-white placeholder:text-blue-200/60 focus:outline-none focus:border-amber-400"
                />
                <button
                  type="button"
                  onClick={() => setPlayerMode('interactive')}
                  className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F172A] text-xs font-bold shrink-0"
                >
                  {isAm ? 'ስላይድ ክፈት' : 'Use Slide Player'}
                </button>
              </div>
            </div>
          )}

          {showUrlInput && embed.kind !== 'none' && (
            <div className="px-4 py-2.5 bg-[#0B1224] border-t border-slate-800 flex flex-wrap items-center gap-2">
              <input
                type="url"
                value={customUrl}
                onChange={(e) => setCustomUrl(e.target.value)}
                placeholder="Paste YouTube, Vimeo, or MP4 URL..."
                className="flex-1 min-w-[200px] px-3 py-1.5 text-xs rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-amber-400"
              />
            </div>
          )}
        </div>
      ) : (
        <div className="relative aspect-video w-full bg-gradient-to-br from-[#0F172A] via-[#1E3A8A] to-[#0B1936] p-6 sm:p-10 flex flex-col justify-between overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -right-16 w-64 h-64 rounded-full bg-amber-400/12 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-16 -left-16 w-64 h-64 rounded-full bg-blue-400/15 blur-3xl"
          />

          <div className="relative flex items-center justify-between text-xs text-blue-200/90">
            <span className="font-semibold px-2.5 py-1 rounded-full bg-white/10 border border-white/15">
              {isAm ? `ክፍል ${slideIdx + 1} ከ ${lesson.slides.length}` : `Chapter ${slideIdx + 1} of ${lesson.slides.length}`}
            </span>
            <span className="font-mono-nums text-amber-300 font-semibold">
              {lesson.durationMin} min
            </span>
          </div>

          {currentSlide && (
            <div className="relative my-auto py-4 max-w-3xl space-y-3 sm:space-y-4">
              <h4 className="font-display text-xl sm:text-2xl lg:text-3xl font-extrabold text-white leading-tight">
                {isAm ? currentSlide.headingAm : currentSlide.headingEn}
              </h4>
              <p className="text-sm sm:text-base lg:text-lg text-blue-100 leading-relaxed">
                {isAm ? currentSlide.bodyAm : currentSlide.bodyEn}
              </p>
              {currentSlide.formula && (
                <div className="inline-block mt-2 px-4 py-2.5 rounded-xl bg-amber-400/15 border border-amber-400/45 font-mono-nums text-sm sm:text-lg font-bold text-amber-300 shadow-inner">
                  {currentSlide.formula}
                </div>
              )}
            </div>
          )}

          {/* Slide dot strip */}
          <div className="relative flex items-center gap-1.5">
            {lesson.slides.map((s, idx) => (
              <button
                key={s.headingEn}
                type="button"
                aria-label={`Slide ${idx + 1}`}
                onClick={() => {
                  setSlideIdx(idx);
                  setProgress(0);
                }}
                className={`h-1.5 rounded-full transition-all ${
                  idx === slideIdx
                    ? 'flex-[2] bg-amber-400'
                    : idx < slideIdx
                      ? 'flex-1 bg-blue-300/70'
                      : 'flex-1 bg-white/20 hover:bg-white/40'
                }`}
              />
            ))}
          </div>
        </div>
      )}

      {/* Control Bar */}
      <div className="px-4 py-3 bg-[#0B1224] border-t border-slate-800 space-y-2.5">
        {playerMode === 'interactive' && (
          <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-500 to-amber-300 transition-all duration-100"
              style={{ width: `${overallProgress}%` }}
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {playerMode === 'interactive' && (
              <>
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F172A] text-xs font-extrabold transition-colors"
                >
                  {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  <span>{playing ? (isAm ? 'አቁም' : 'Pause') : (isAm ? 'አጫውት' : 'Play')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSlideIdx(0);
                    setProgress(0);
                    setPlaying(false);
                  }}
                  aria-label="Restart lesson"
                  className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSpeed((s) => (s === 1 ? 1.25 : s === 1.25 ? 0.75 : 1))
                  }
                  className="px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 font-mono-nums text-xs font-semibold text-amber-300"
                >
                  {speed}x
                </button>
              </>
            )}

            {isSpeechSupported() && (
              <button
                type="button"
                onClick={handleToggleSpeech}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition-colors"
              >
                {speaking ? <VolumeX className="w-4 h-4 text-amber-400" /> : <Volume2 className="w-4 h-4" />}
                <span className="hidden sm:inline">{speaking ? (isAm ? 'ድምጽ አቁም' : 'Stop Audio') : (isAm ? 'በድምጽ ስማ' : 'Listen')}</span>
              </button>
            )}

            {playerMode === 'video' && (
              <button
                type="button"
                onClick={() => setShowUrlInput((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
              >
                <Link2 className="w-4 h-4" />
                <span>{isAm ? 'ሊንክ ቀይር' : 'Change Link'}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {onPrevLesson && (
              <button
                type="button"
                onClick={onPrevLesson}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
              >
                <ChevronLeft className="w-4 h-4" />
                <span className="hidden sm:inline">{isAm ? 'ቀዳሚ' : 'Prev'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onToggleComplete}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                isCompleted
                  ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-300'
                  : 'bg-[#1D4ED8] hover:bg-blue-600 text-white'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {isCompleted
                  ? isAm
                    ? 'ተጠናቋል'
                    : 'Completed'
                  : isAm
                    ? 'ተጠናቋል በል'
                    : 'Mark Complete'}
              </span>
            </button>
            {onNextLesson && (
              <button
                type="button"
                onClick={onNextLesson}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
              >
                <span className="hidden sm:inline">{isAm ? 'ቀጣይ' : 'Next'}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
