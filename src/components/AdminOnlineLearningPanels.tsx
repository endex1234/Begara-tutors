import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  Activity,
  AlertCircle,
  BarChart3,
  Bot,
  CheckCircle2,
  Cpu,
  Eye,
  EyeOff,
  FileText,
  Layers,
  Loader2,
  Pencil,
  PlayCircle,
  Plus,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Trash2,
  Users,
  Video,
  Wand2,
  X,
  Youtube,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  AiProviderId,
  AiUsageLog,
  CourseEnrollment,
  GradeLevel,
  Language,
  LearningSettings,
  StudentProfile,
  StudentVideoProgress,
  StudyMaterial,
  VideoLesson,
} from '../types';
import { generateSafeId } from '../utils/fileUpload';
import {
  DEFAULT_MANAGED_GRADES,
  DEFAULT_MANAGED_SUBJECTS,
  extractYouTubeVideoId,
  GEMINI_MODEL_OPTIONS,
  getProviderLabel,
  getYouTubeThumbnailUrl,
  LEARNING_LANGUAGE_LABELS,
  OPENAI_MODEL_OPTIONS,
  type ServerProviderAvailability,
} from '../utils/learningConfig';

const inputCls =
  'w-full px-3 py-2 text-xs sm:text-sm bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]';

const VALID_MATERIAL_GRADES: GradeLevel[] = [
  'KG 1', 'KG 2', 'KG 3',
  'Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5', 'Grade 6',
  'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12',
];

const LANGUAGES: Language[] = ['en', 'am', 'om', 'ti'];

interface BannerState {
  type: 'ok' | 'err';
  text: string;
}

const InlineBanner: React.FC<{ banner: BannerState | null; onClose: () => void }> = ({
  banner,
  onClose,
}) => {
  if (!banner) return null;
  return (
    <div
      className={`p-3.5 rounded-xl border text-xs sm:text-sm flex items-start gap-2.5 ${
        banner.type === 'ok'
          ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
          : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-red-900 dark:text-red-200'
      }`}
    >
      {banner.type === 'ok' ? (
        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
      ) : (
        <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
      )}
      <span className="flex-1">{banner.text}</span>
      <button
        type="button"
        onClick={onClose}
        className="opacity-60 hover:opacity-100"
        aria-label="Dismiss message"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};

export async function saveLearningSettingsDoc(
  user: User,
  next: LearningSettings
): Promise<void> {
  const safeEmail = (user.email || 'admin@birhantutors.local').slice(0, 120);
  const safeGrades = next.managedGrades
    .map((g) => g.trim().slice(0, 24))
    .filter(Boolean)
    .slice(0, 20);
  const safeSubjects = next.managedSubjects
    .map((s) => s.trim().slice(0, 60))
    .filter(Boolean)
    .slice(0, 40);
  const safeProviders: AiProviderId[] = Array.from(
    new Set(next.enabledProviders.filter((p): p is AiProviderId => p === 'gemini' || p === 'openai'))
  );
  if (safeProviders.length === 0) safeProviders.push('gemini');
  const safeDefault: AiProviderId = safeProviders.includes(next.defaultProvider)
    ? next.defaultProvider
    : safeProviders[0];

  await setDoc(doc(db, 'learningSettings', 'config'), {
    enabledProviders: safeProviders,
    defaultProvider: safeDefault,
    geminiModel: next.geminiModel.trim().slice(0, 64) || 'gemini-helium',
    openAiModel: next.openAiModel.trim().slice(0, 64) || 'gpt-4o-mini',
    dailyAiLimitPerStudent: Math.max(1, Math.min(200, Math.round(next.dailyAiLimitPerStudent || 40))),
    managedGrades: safeGrades.length > 0 ? safeGrades : DEFAULT_MANAGED_GRADES,
    managedSubjects: safeSubjects.length > 0 ? safeSubjects : DEFAULT_MANAGED_SUBJECTS,
    retentionDays: Math.max(7, Math.min(365, Math.round(Number(next.retentionDays) || 90))),
    freeDailyAssessments: Math.max(
      1,
      Math.min(20, Math.round(Number(next.freeDailyAssessments) || 3))
    ),
    premiumDailyAssessments: Math.max(
      5,
      Math.min(100, Math.round(Number(next.premiumDailyAssessments) || 25))
    ),
    premiumPriceEtb: Math.max(0, Math.min(10000, Math.round(Number(next.premiumPriceEtb) || 250))),
    tutorRecommendBelowScore: Math.max(
      20,
      Math.min(90, Math.round(Number(next.tutorRecommendBelowScore) || 65))
    ),
    updatedByUid: user.uid,
    updatedByEmail: safeEmail,
    updatedAt: serverTimestamp(),
  });
}

/* ============================================================================
 * 1. VIDEO LESSONS MANAGER (YouTube CRUD + Auto-fill + API Search)
 * ============================================================================ */

interface YouTubeSearchResult {
  youtubeId: string;
  youtubeUrl: string;
  title: string;
  description: string;
  channelName: string;
  thumbnailUrl: string;
}

export const AdminVideoLessonsPanel: React.FC<{
  user: User | null;
  isAdmin: boolean;
  settings: LearningSettings;
  serverProviders: ServerProviderAvailability | null;
  onChanged?: () => void;
}> = ({ user, isAdmin, settings, serverProviders, onChanged }) => {
  const [videos, setVideos] = useState<VideoLesson[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fetchingMeta, setFetchingMeta] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [banner, setBanner] = useState<BannerState | null>(null);

  const [filterText, setFilterText] = useState('');
  const [filterGrade, setFilterGrade] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'APPROVED' | 'HIDDEN'>('ALL');

  const [showEditor, setShowEditor] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [gradeLevel, setGradeLevel] = useState(settings.managedGrades[0] || 'Grade 9');
  const [subject, setSubject] = useState(settings.managedSubjects[0] || 'Mathematics');
  const [topic, setTopic] = useState('');
  const [language, setLanguage] = useState<Language>('en');
  const [durationLabel, setDurationLabel] = useState('');
  const [channelName, setChannelName] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [approved, setApproved] = useState(true);
  const [orderIndex, setOrderIndex] = useState(0);

  // YouTube search state
  const [showYtSearch, setShowYtSearch] = useState(false);
  const [ytQuery, setYtQuery] = useState('');
  const [ytSearching, setYtSearching] = useState(false);
  const [ytResults, setYtResults] = useState<YouTubeSearchResult[]>([]);

  const loadVideos = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const snap = await getDocs(query(collection(db, 'videoLessons'), limit(150)));
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<VideoLesson, 'id'>) }))
        .sort(
          (a, b) =>
            (a.orderIndex ?? 0) - (b.orderIndex ?? 0) ||
            a.gradeLevel.localeCompare(b.gradeLevel) ||
            a.title.localeCompare(b.title)
        );
      setVideos(list);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'videoLessons');
      setBanner({ type: 'err', text: 'Could not load video lessons.' });
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadVideos();
  }, [loadVideos]);

  const resetForm = () => {
    setEditingId(null);
    setYoutubeUrl('');
    setTitle('');
    setDescription('');
    setGradeLevel(settings.managedGrades.includes('Grade 9') ? 'Grade 9' : settings.managedGrades[0] || 'Grade 9');
    setSubject(settings.managedSubjects[0] || 'Mathematics');
    setTopic('');
    setLanguage('en');
    setDurationLabel('');
    setChannelName('');
    setThumbnailUrl('');
    setApproved(true);
    setOrderIndex(videos.length);
  };

  const openCreate = () => {
    resetForm();
    setBanner(null);
    setShowEditor(true);
  };

  const openEdit = (v: VideoLesson) => {
    setEditingId(v.id);
    setYoutubeUrl(v.youtubeUrl);
    setTitle(v.title);
    setDescription(v.description || '');
    setGradeLevel(v.gradeLevel);
    setSubject(v.subject);
    setTopic(v.topic);
    setLanguage(v.language);
    setDurationLabel(v.durationLabel || '');
    setChannelName(v.channelName || '');
    setThumbnailUrl(v.thumbnailUrl || '');
    setApproved(v.approved);
    setOrderIndex(v.orderIndex ?? 0);
    setBanner(null);
    setShowEditor(true);
  };

  const previewYoutubeId = extractYouTubeVideoId(youtubeUrl);
  const previewThumb = previewYoutubeId ? getYouTubeThumbnailUrl(previewYoutubeId, thumbnailUrl) : '';

  const handleFetchMeta = async () => {
    if (!user) return;
    if (!extractYouTubeVideoId(youtubeUrl)) {
      setBanner({ type: 'err', text: 'Enter a valid YouTube URL or 11-character video ID first.' });
      return;
    }
    setFetchingMeta(true);
    setBanner(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/learning/youtube-meta', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ url: youtubeUrl.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: 'err', text: data.error || 'Could not fetch video details.' });
        return;
      }
      if (data.title && !title.trim()) setTitle(String(data.title).slice(0, 160));
      if (data.description && !description.trim()) setDescription(String(data.description).slice(0, 600));
      if (data.channelName) setChannelName(String(data.channelName).slice(0, 120));
      if (data.durationLabel) setDurationLabel(String(data.durationLabel).slice(0, 30));
      if (data.thumbnailUrl) setThumbnailUrl(String(data.thumbnailUrl).slice(0, 300));
      if (data.youtubeId) setYoutubeUrl(`https://www.youtube.com/watch?v=${data.youtubeId}`);
      setBanner({
        type: 'ok',
        text: `Auto-filled metadata from YouTube${data.source === 'oembed' ? ' (public oEmbed)' : ' Data API'}.`,
      });
    } catch {
      setBanner({ type: 'err', text: 'Network error reaching /api/learning/youtube-meta.' });
    } finally {
      setFetchingMeta(false);
    }
  };

  const handleYouTubeSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !ytQuery.trim()) return;
    setYtSearching(true);
    setBanner(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/learning/youtube-search', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ query: ytQuery.trim(), maxResults: 8 }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: 'err', text: data.error || 'YouTube search failed.' });
        return;
      }
      setYtResults(Array.isArray(data.items) ? data.items : []);
    } catch {
      setBanner({ type: 'err', text: 'Network error reaching /api/learning/youtube-search.' });
    } finally {
      setYtSearching(false);
    }
  };

  const handlePickYtResult = (item: YouTubeSearchResult) => {
    resetForm();
    setYoutubeUrl(item.youtubeUrl || `https://www.youtube.com/watch?v=${item.youtubeId}`);
    setTitle((item.title || '').slice(0, 160));
    setDescription((item.description || '').slice(0, 600));
    setChannelName((item.channelName || '').slice(0, 120));
    setThumbnailUrl((item.thumbnailUrl || '').slice(0, 300));
    setShowYtSearch(false);
    setShowEditor(true);
    setBanner({ type: 'ok', text: 'Selected YouTube video. Choose grade, subject, and topic, then save.' });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isAdmin) return;
    const ytId = extractYouTubeVideoId(youtubeUrl);
    if (!ytId) {
      setBanner({ type: 'err', text: 'Please provide a valid YouTube URL or video ID.' });
      return;
    }
    const cleanTitle = title.trim().slice(0, 160);
    const cleanTopic = topic.trim().slice(0, 100);
    if (cleanTitle.length < 2 || cleanTopic.length < 2) {
      setBanner({ type: 'err', text: 'Title and Topic are required (at least 2 characters each).' });
      return;
    }
    setSaving(true);
    setBanner(null);
    const normalizedUrl = `https://www.youtube.com/watch?v=${ytId}`;
    const safeThumb = thumbnailUrl.trim().slice(0, 300);
    const targetId = editingId || generateSafeId('vid');
    try {
      const existing = editingId ? videos.find((v) => v.id === editingId) : undefined;
      const payload = {
        ownerId: existing?.ownerId || user.uid,
        title: cleanTitle,
        description: description.trim().slice(0, 600),
        gradeLevel: gradeLevel.trim().slice(0, 24),
        subject: subject.trim().slice(0, 60),
        topic: cleanTopic,
        language,
        youtubeUrl: normalizedUrl,
        youtubeId: ytId,
        durationLabel: durationLabel.trim().slice(0, 30),
        channelName: channelName.trim().slice(0, 120),
        thumbnailUrl: safeThumb.startsWith('https://') ? safeThumb : getYouTubeThumbnailUrl(ytId),
        approved,
        orderIndex: Math.max(0, Math.min(10000, Math.round(Number(orderIndex) || 0))),
        updatedAt: serverTimestamp(),
      };
      if (editingId) {
        await updateDoc(doc(db, 'videoLessons', editingId), payload);
        setBanner({ type: 'ok', text: 'Video lesson updated.' });
      } else {
        await setDoc(doc(db, 'videoLessons', targetId), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        setBanner({ type: 'ok', text: 'Video lesson added.' });
      }
      setShowEditor(false);
      resetForm();
      await loadVideos();
      onChanged?.();
    } catch (err) {
      handleFirestoreError(err, editingId ? OperationType.UPDATE : OperationType.CREATE, `videoLessons/${targetId}`);
      setBanner({ type: 'err', text: 'Could not save video lesson. Check field values and permissions.' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleApproved = async (v: VideoLesson) => {
    setBusyId(v.id);
    setBanner(null);
    try {
      await updateDoc(doc(db, 'videoLessons', v.id), {
        approved: !v.approved,
        updatedAt: serverTimestamp(),
      });
      await loadVideos();
      onChanged?.();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `videoLessons/${v.id}`);
      setBanner({ type: 'err', text: 'Could not update approval status.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    setBanner(null);
    try {
      await deleteDoc(doc(db, 'videoLessons', id));
      setConfirmDeleteId(null);
      setBanner({ type: 'ok', text: 'Video lesson deleted.' });
      await loadVideos();
      onChanged?.();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `videoLessons/${id}`);
      setBanner({ type: 'err', text: 'Could not delete video lesson.' });
    } finally {
      setBusyId(null);
    }
  };

  const filtered = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return videos.filter((v) => {
      if (filterGrade !== 'ALL' && v.gradeLevel !== filterGrade) return false;
      if (filterStatus === 'APPROVED' && !v.approved) return false;
      if (filterStatus === 'HIDDEN' && v.approved) return false;
      if (!q) return true;
      return (
        v.title.toLowerCase().includes(q) ||
        v.subject.toLowerCase().includes(q) ||
        v.topic.toLowerCase().includes(q) ||
        (v.channelName || '').toLowerCase().includes(q)
      );
    });
  }, [videos, filterText, filterGrade, filterStatus]);

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h4 className="font-display text-base font-extrabold text-[#0F172A] dark:text-white flex items-center gap-2">
            <Youtube className="w-5 h-5 text-red-600" />
            <span>YouTube Video Lessons ({videos.length})</span>
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Add, approve, edit, and organize embedded YouTube lessons by grade, subject, topic, and language.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowYtSearch((p) => !p)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1120] text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Search YouTube</span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-700 text-white text-xs font-bold shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Add Video</span>
          </button>
        </div>
      </div>

      <InlineBanner banner={banner} onClose={() => setBanner(null)} />

      {showYtSearch && (
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h5 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Search YouTube Data API v3
              </h5>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {serverProviders?.youtube
                  ? 'YouTube API key detected on server. Search directly and import educational videos.'
                  : 'YOUTUBE_API_KEY is not configured on the server yet. You can still paste any YouTube URL below and use Auto-Fill (public oEmbed).'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowYtSearch(false)}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close YouTube search"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <form onSubmit={handleYouTubeSearch} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={ytQuery}
              onChange={(e) => setYtQuery(e.target.value)}
              placeholder="e.g., Grade 12 Ethiopian Physics vectors tutorial"
              className={inputCls}
            />
            <button
              type="submit"
              disabled={ytSearching || !ytQuery.trim()}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold disabled:opacity-50 shrink-0"
            >
              {ytSearching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
              <span>Search</span>
            </button>
          </form>
          {ytResults.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
              {ytResults.map((item) => (
                <div
                  key={item.youtubeId}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1120] overflow-hidden flex flex-col"
                >
                  {item.thumbnailUrl && (
                    <img
                      src={item.thumbnailUrl}
                      alt={item.title}
                      className="w-full h-28 object-cover"
                    />
                  )}
                  <div className="p-3 flex flex-col gap-2 flex-1">
                    <p className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">{item.channelName}</p>
                    <button
                      type="button"
                      onClick={() => handlePickYtResult(item)}
                      className="mt-auto w-full py-1.5 rounded-lg bg-[#1D4ED8] hover:bg-blue-700 text-white text-[11px] font-bold"
                    >
                      Use Video
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {showEditor && (
        <form
          onSubmit={handleSave}
          className="bg-white dark:bg-[#111827] border-2 border-[#1D4ED8]/30 dark:border-blue-800/70 rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
            <h5 className="font-display text-sm sm:text-base font-extrabold text-[#0F172A] dark:text-white">
              {editingId ? 'Edit Video Lesson' : 'Add Educational YouTube Video'}
            </h5>
            <button
              type="button"
              onClick={() => {
                setShowEditor(false);
                resetForm();
              }}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close editor"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  YouTube URL or Video ID *
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    required
                    value={youtubeUrl}
                    onChange={(e) => setYoutubeUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className={inputCls}
                  />
                  <button
                    type="button"
                    disabled={fetchingMeta || !previewYoutubeId}
                    onClick={handleFetchMeta}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F172A] text-xs font-extrabold disabled:opacity-50 shrink-0"
                  >
                    {fetchingMeta ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
                    <span>Auto-Fill</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Video Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Quadratic Equations — Factoring & Formula"
                  maxLength={160}
                  className={inputCls}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={600}
                  placeholder="Short summary of what students learn in this video..."
                  className={inputCls}
                />
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1120] p-3 flex flex-col justify-center items-center gap-2 min-h-[150px]">
              {previewThumb ? (
                <>
                  <img
                    src={previewThumb}
                    alt="YouTube thumbnail preview"
                    className="w-full h-32 object-cover rounded-lg"
                  />
                  <span className="text-[11px] font-mono text-slate-500">ID: {previewYoutubeId}</span>
                </>
              ) : (
                <div className="text-center text-slate-400 space-y-1">
                  <PlayCircle className="w-8 h-8 mx-auto opacity-60" />
                  <p className="text-xs">Thumbnail preview appears here</p>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Grade *
              </label>
              <select value={gradeLevel} onChange={(e) => setGradeLevel(e.target.value)} className={inputCls}>
                {settings.managedGrades.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Subject *
              </label>
              <select value={subject} onChange={(e) => setSubject(e.target.value)} className={inputCls}>
                {settings.managedSubjects.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Topic *
              </label>
              <input
                type="text"
                required
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                maxLength={100}
                placeholder="e.g., Algebra, Newton's Laws"
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Language *
              </label>
              <select value={language} onChange={(e) => setLanguage(e.target.value as Language)} className={inputCls}>
                {LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {LEARNING_LANGUAGE_LABELS[l].label} ({LEARNING_LANGUAGE_LABELS[l].native})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Duration (e.g., 12:30)
              </label>
              <input
                type="text"
                value={durationLabel}
                onChange={(e) => setDurationLabel(e.target.value)}
                maxLength={30}
                placeholder="12:30"
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Channel Name
              </label>
              <input
                type="text"
                value={channelName}
                onChange={(e) => setChannelName(e.target.value)}
                maxLength={120}
                placeholder="e.g., Khan Academy"
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Display Order
              </label>
              <input
                type="number"
                min={0}
                max={10000}
                value={orderIndex}
                onChange={(e) => setOrderIndex(Number(e.target.value))}
                className={inputCls}
              />
            </div>
            <label className="inline-flex items-center gap-2 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={approved}
                onChange={(e) => setApproved(e.target.checked)}
                className="accent-[#1D4ED8] w-4 h-4"
              />
              <span>Approved for students</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setShowEditor(false);
                resetForm();
              }}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>{editingId ? 'Save Changes' : 'Save Video Lesson'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Filter bar */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter by title, subject, topic, or channel..."
            className={inputCls}
          />
          <select value={filterGrade} onChange={(e) => setFilterGrade(e.target.value)} className={inputCls}>
            <option value="ALL">All Grades</option>
            {settings.managedGrades.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as 'ALL' | 'APPROVED' | 'HIDDEN')}
            className={inputCls}
          >
            <option value="ALL">All Statuses</option>
            <option value="APPROVED">Approved (Live)</option>
            <option value="HIDDEN">Hidden / Draft</option>
          </select>
        </div>

        {loading ? (
          <div className="py-10 text-center text-xs text-slate-500">Loading video lessons…</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-2">
            <Video className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              No video lessons match your filter
            </p>
            <p className="text-xs text-slate-500">
              Click <strong>Add Video</strong> or <strong>Search YouTube</strong> above to publish lessons.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((v) => {
              const thumb = getYouTubeThumbnailUrl(v.youtubeId, v.thumbnailUrl);
              return (
                <div
                  key={v.id}
                  className="p-3.5 rounded-xl bg-slate-50/70 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center gap-4"
                >
                  {thumb && (
                    <img
                      src={thumb}
                      alt={v.title}
                      className="w-full md:w-32 h-20 object-cover rounded-lg shrink-0"
                    />
                  )}
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                      <span className="px-2 py-0.5 rounded-full bg-blue-100 text-[#1E3A8A] dark:bg-blue-950/70 dark:text-blue-300">
                        {v.gradeLevel}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300">
                        {v.subject}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {LEARNING_LANGUAGE_LABELS[v.language]?.label || v.language}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full ${
                          v.approved
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {v.approved ? 'Approved' : 'Hidden'}
                      </span>
                    </div>
                    <h5 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {v.title}
                    </h5>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      Topic: {v.topic}
                      {v.durationLabel ? ` · ${v.durationLabel}` : ''}
                      {v.channelName ? ` · ${v.channelName}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busyId === v.id}
                      onClick={() => handleToggleApproved(v)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
                    >
                      {v.approved ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5 text-emerald-600" />}
                      <span>{v.approved ? 'Hide' : 'Approve'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(v)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-50 dark:bg-blue-950/60 text-[#1D4ED8] dark:text-blue-300 border border-blue-200 dark:border-blue-800 hover:bg-blue-100"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    {confirmDeleteId === v.id ? (
                      <>
                        <button
                          type="button"
                          disabled={busyId === v.id}
                          onClick={() => handleDelete(v.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold hover:bg-red-700"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-xs font-semibold"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(v.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 hover:bg-red-100"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. LESSON NOTES MANAGER (reuses existing `studyMaterials` collection)
 * ============================================================================ */

export const AdminLessonNotesPanel: React.FC<{
  user: User | null;
  isAdmin: boolean;
  settings: LearningSettings;
}> = ({ user, isAdmin, settings }) => {
  const [notes, setNotes] = useState<StudyMaterial[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [banner, setBanner] = useState<BannerState | null>(null);

  const [showEditor, setShowEditor] = useState(false);
  const [editing, setEditing] = useState<StudyMaterial | null>(null);
  const [title, setTitle] = useState('');
  const [gradeLevel, setGradeLevel] = useState<GradeLevel>('Grade 9');
  const [subject, setSubject] = useState(settings.managedSubjects[0] || 'Mathematics');
  const [chapterLabel, setChapterLabel] = useState('Chapter 1');
  const [language, setLanguage] = useState<Language>('en');
  const [summaryNotes, setSummaryNotes] = useState('');
  const [published, setPublished] = useState(true);

  const loadNotes = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const snap = await getDocs(query(collection(db, 'studyMaterials'), limit(120)));
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<StudyMaterial, 'id'>) }))
        .sort((a, b) => a.gradeLevel.localeCompare(b.gradeLevel) || a.title.localeCompare(b.title));
      setNotes(list);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'studyMaterials');
      setBanner({ type: 'err', text: 'Could not load lesson notes.' });
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  const resetForm = () => {
    setEditing(null);
    setTitle('');
    setGradeLevel('Grade 9');
    setSubject(settings.managedSubjects[0] || 'Mathematics');
    setChapterLabel('Chapter 1');
    setLanguage('en');
    setSummaryNotes('');
    setPublished(true);
  };

  const openEdit = (m: StudyMaterial) => {
    setEditing(m);
    setTitle(m.title);
    setGradeLevel(VALID_MATERIAL_GRADES.includes(m.gradeLevel) ? m.gradeLevel : 'Grade 9');
    setSubject(m.subject);
    setChapterLabel(m.chapterLabel);
    setLanguage(LANGUAGES.includes(m.language) ? m.language : 'en');
    setSummaryNotes(m.summaryNotes || '');
    setPublished(m.published);
    setBanner(null);
    setShowEditor(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isAdmin) return;
    const cleanTitle = title.trim().slice(0, 160);
    const cleanSummary = summaryNotes.trim().slice(0, 8000);
    const hasFile = editing ? editing.hasFile : false;
    if (cleanTitle.length < 2) {
      setBanner({ type: 'err', text: 'Title must be at least 2 characters.' });
      return;
    }
    if (!hasFile && cleanSummary.length < 10) {
      setBanner({ type: 'err', text: 'Summary notes must be at least 10 characters.' });
      return;
    }
    setSaving(true);
    setBanner(null);
    const id = editing?.id || generateSafeId('mat');
    try {
      const payload = {
        ownerId: editing?.ownerId || user.uid,
        title: cleanTitle,
        gradeLevel,
        subject: subject.trim().slice(0, 80) || 'Mathematics',
        chapterLabel: chapterLabel.trim().slice(0, 80) || 'Unit 1',
        language,
        summaryNotes: cleanSummary,
        fileName: editing?.fileName || '',
        mimeType: editing?.mimeType || '',
        fileDataUrl: editing?.fileDataUrl || '',
        hasFile,
        published,
        updatedAt: serverTimestamp(),
      };
      if (editing) {
        await updateDoc(doc(db, 'studyMaterials', id), payload);
        setBanner({ type: 'ok', text: 'Lesson note updated.' });
      } else {
        await setDoc(doc(db, 'studyMaterials', id), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        setBanner({ type: 'ok', text: 'Lesson note published.' });
      }
      setShowEditor(false);
      resetForm();
      await loadNotes();
    } catch (err) {
      handleFirestoreError(err, editing ? OperationType.UPDATE : OperationType.CREATE, `studyMaterials/${id}`);
      setBanner({ type: 'err', text: 'Could not save lesson note.' });
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (m: StudyMaterial) => {
    setBusyId(m.id);
    try {
      await updateDoc(doc(db, 'studyMaterials', m.id), {
        published: !m.published,
        updatedAt: serverTimestamp(),
      });
      await loadNotes();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `studyMaterials/${m.id}`);
      setBanner({ type: 'err', text: 'Could not update publish status.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await deleteDoc(doc(db, 'studyMaterials', id));
      setConfirmDeleteId(null);
      setBanner({ type: 'ok', text: 'Lesson note deleted.' });
      await loadNotes();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `studyMaterials/${id}`);
      setBanner({ type: 'err', text: 'Could not delete lesson note.' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h4 className="font-display text-base font-extrabold text-[#0F172A] dark:text-white flex items-center gap-2">
            <FileText className="w-5 h-5 text-amber-500" />
            <span>Downloadable Lesson Notes ({notes.length})</span>
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Manage study notes and existing uploaded PDF worksheets stored in the Study Library.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            resetForm();
            setShowEditor(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-700 text-white text-xs font-bold shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>New Note</span>
        </button>
      </div>

      <InlineBanner banner={banner} onClose={() => setBanner(null)} />

      {showEditor && (
        <form
          onSubmit={handleSave}
          className="bg-white dark:bg-[#111827] border-2 border-[#1D4ED8]/30 dark:border-blue-800/70 rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
            <h5 className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
              {editing ? 'Edit Lesson Note' : 'Create Lesson Note'}
            </h5>
            <button
              type="button"
              onClick={() => {
                setShowEditor(false);
                resetForm();
              }}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Title *
              </label>
              <input
                type="text"
                required
                maxLength={160}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Grade 10 Chemistry — Acids & Bases Summary"
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Grade *
              </label>
              <select
                value={gradeLevel}
                onChange={(e) => setGradeLevel(e.target.value as GradeLevel)}
                className={inputCls}
              >
                {VALID_MATERIAL_GRADES.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Subject *
              </label>
              <select value={subject} onChange={(e) => setSubject(e.target.value)} className={inputCls}>
                {settings.managedSubjects.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Chapter / Unit *
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={chapterLabel}
                onChange={(e) => setChapterLabel(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Language *
              </label>
              <select value={language} onChange={(e) => setLanguage(e.target.value as Language)} className={inputCls}>
                {LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {LEARNING_LANGUAGE_LABELS[l].label}
                  </option>
                ))}
              </select>
            </div>
            <label className="inline-flex items-center gap-2 px-3 py-2 mt-5 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={published}
                onChange={(e) => setPublished(e.target.checked)}
                className="accent-[#1D4ED8] w-4 h-4"
              />
              <span>Published to students</span>
            </label>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Summary Notes / Key Concepts {editing?.hasFile ? '(optional for PDF record)' : '*'}
            </label>
            <textarea
              rows={6}
              maxLength={8000}
              value={summaryNotes}
              onChange={(e) => setSummaryNotes(e.target.value)}
              placeholder="Write clear bullet points, formulas, definitions, and worked examples..."
              className={inputCls}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowEditor(false);
                resetForm();
              }}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>{editing ? 'Update Note' : 'Publish Note'}</span>
            </button>
          </div>
        </form>
      )}

      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
        {loading ? (
          <div className="py-10 text-center text-xs text-slate-500">Loading lesson notes…</div>
        ) : notes.length === 0 ? (
          <div className="p-8 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-500">
            No study notes yet. Click <strong>New Note</strong> above or upload PDFs from the Online Learning page.
          </div>
        ) : (
          notes.map((m) => (
            <div
              key={m.id}
              className="p-3.5 rounded-xl bg-slate-50/70 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                  <span className="px-2 py-0.5 rounded-full bg-blue-100 text-[#1E3A8A] dark:bg-blue-950/70 dark:text-blue-300">
                    {m.gradeLevel}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300">
                    {m.subject}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {m.chapterLabel}
                  </span>
                  {m.hasFile && (
                    <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300">
                      PDF / File
                    </span>
                  )}
                  <span
                    className={`px-2 py-0.5 rounded-full ${
                      m.published
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    {m.published ? 'Published' : 'Draft'}
                  </span>
                </div>
                <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{m.title}</p>
                {m.fileName && <p className="text-[11px] text-slate-500 truncate">File: {m.fileName}</p>}
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={busyId === m.id}
                  onClick={() => handleTogglePublish(m)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {m.published ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5 text-emerald-600" />}
                  <span>{m.published ? 'Hide' : 'Publish'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(m)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-50 dark:bg-blue-950/60 text-[#1D4ED8] dark:text-blue-300 border border-blue-200 dark:border-blue-800"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
                {confirmDeleteId === m.id ? (
                  <>
                    <button
                      type="button"
                      disabled={busyId === m.id}
                      onClick={() => handleDelete(m.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-xs font-semibold"
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(m.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

/* ============================================================================
 * 3. SUBJECTS & GRADES MANAGER (`learningSettings/config`)
 * ============================================================================ */

export const AdminSubjectsGradesPanel: React.FC<{
  user: User | null;
  settings: LearningSettings;
  onSaved: (next: LearningSettings) => void;
}> = ({ user, settings, onSaved }) => {
  const [grades, setGrades] = useState<string[]>(settings.managedGrades);
  const [subjects, setSubjects] = useState<string[]>(settings.managedSubjects);
  const [newGrade, setNewGrade] = useState('');
  const [newSubject, setNewSubject] = useState('');
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<BannerState | null>(null);

  useEffect(() => {
    setGrades(settings.managedGrades);
    setSubjects(settings.managedSubjects);
  }, [settings.managedGrades, settings.managedSubjects]);

  const addGrade = () => {
    const clean = newGrade.trim().slice(0, 24);
    if (!clean || grades.includes(clean) || grades.length >= 20) return;
    setGrades((prev) => [...prev, clean]);
    setNewGrade('');
  };

  const addSubject = () => {
    const clean = newSubject.trim().slice(0, 60);
    if (!clean || subjects.includes(clean) || subjects.length >= 40) return;
    setSubjects((prev) => [...prev, clean]);
    setNewSubject('');
  };

  const handleSave = async () => {
    if (!user) return;
    if (grades.length === 0 || subjects.length === 0) {
      setBanner({ type: 'err', text: 'Keep at least one grade and one subject.' });
      return;
    }
    setSaving(true);
    setBanner(null);
    const next: LearningSettings = { ...settings, managedGrades: grades, managedSubjects: subjects };
    try {
      await saveLearningSettingsDoc(user, next);
      onSaved(next);
      setBanner({ type: 'ok', text: 'Subjects and grades saved for Online Learning & AI Tutor.' });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'learningSettings/config');
      setBanner({ type: 'err', text: 'Could not save subjects and grades.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h4 className="font-display text-base font-extrabold text-[#0F172A] dark:text-white flex items-center gap-2">
            <Layers className="w-5 h-5 text-[#1D4ED8] dark:text-blue-400" />
            <span>Managed Subjects &amp; Grades</span>
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Powers the dropdown options across the AI Tutor, Video Library, and Lesson Notes.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setGrades(DEFAULT_MANAGED_GRADES);
              setSubjects(DEFAULT_MANAGED_SUBJECTS);
            }}
            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Reset Defaults
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>Save Changes</span>
          </button>
        </div>
      </div>

      <InlineBanner banner={banner} onClose={() => setBanner(null)} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <h5 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Grade Levels ({grades.length}/20)
          </h5>
          <div className="flex gap-2">
            <input
              type="text"
              value={newGrade}
              onChange={(e) => setNewGrade(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addGrade();
                }
              }}
              placeholder="e.g., Grade 12, Remedial"
              className={inputCls}
            />
            <button
              type="button"
              onClick={addGrade}
              disabled={!newGrade.trim() || grades.length >= 20}
              className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-bold disabled:opacity-50 shrink-0"
            >
              Add
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {grades.map((g) => (
              <span
                key={g}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-xs font-semibold text-[#1E3A8A] dark:text-blue-300"
              >
                <span>{g}</span>
                <button
                  type="button"
                  onClick={() => setGrades((prev) => prev.filter((x) => x !== g))}
                  className="hover:text-red-600"
                  aria-label={`Remove ${g}`}
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <h5 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Subjects ({subjects.length}/40)
          </h5>
          <div className="flex gap-2">
            <input
              type="text"
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addSubject();
                }
              }}
              placeholder="e.g., Civics, SAT Math"
              className={inputCls}
            />
            <button
              type="button"
              onClick={addSubject}
              disabled={!newSubject.trim() || subjects.length >= 40}
              className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-bold disabled:opacity-50 shrink-0"
            >
              Add
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {subjects.map((s) => (
              <span
                key={s}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-xs font-semibold text-amber-900 dark:text-amber-300"
              >
                <span>{s}</span>
                <button
                  type="button"
                  onClick={() => setSubjects((prev) => prev.filter((x) => x !== s))}
                  className="hover:text-red-600"
                  aria-label={`Remove ${s}`}
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 4. AI PROVIDERS SETTINGS (NO API key inputs — read-only env status badges)
 * ============================================================================ */

export const AdminAiProvidersPanel: React.FC<{
  user: User | null;
  settings: LearningSettings;
  serverProviders: ServerProviderAvailability | null;
  onRefreshStatus: () => void;
  onSaved: (next: LearningSettings) => void;
}> = ({ user, settings, serverProviders, onRefreshStatus, onSaved }) => {
  const [enabledProviders, setEnabledProviders] = useState<AiProviderId[]>(settings.enabledProviders);
  const [defaultProvider, setDefaultProvider] = useState<AiProviderId>(settings.defaultProvider);
  const [geminiModel, setGeminiModel] = useState(settings.geminiModel);
  const [openAiModel, setOpenAiModel] = useState(settings.openAiModel);
  const [dailyLimit, setDailyLimit] = useState(settings.dailyAiLimitPerStudent);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<BannerState | null>(null);

  useEffect(() => {
    setEnabledProviders(settings.enabledProviders);
    setDefaultProvider(settings.defaultProvider);
    setGeminiModel(settings.geminiModel);
    setOpenAiModel(settings.openAiModel);
    setDailyLimit(settings.dailyAiLimitPerStudent);
  }, [settings]);

  const toggleProvider = (id: AiProviderId) => {
    setEnabledProviders((prev) => {
      if (prev.includes(id)) {
        if (prev.length === 1) return prev;
        const next = prev.filter((p) => p !== id);
        if (defaultProvider === id) setDefaultProvider(next[0]);
        return next;
      }
      return [...prev, id];
    });
  };

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    setBanner(null);
    const safeDefault = enabledProviders.includes(defaultProvider)
      ? defaultProvider
      : enabledProviders[0];
    const next: LearningSettings = {
      ...settings,
      enabledProviders,
      defaultProvider: safeDefault,
      geminiModel,
      openAiModel,
      dailyAiLimitPerStudent: Math.max(1, Math.min(200, Math.round(Number(dailyLimit) || 40))),
    };
    try {
      await saveLearningSettingsDoc(user, next);
      onSaved(next);
      setBanner({ type: 'ok', text: 'AI provider settings saved.' });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'learningSettings/config');
      setBanner({ type: 'err', text: 'Could not save AI provider settings.' });
    } finally {
      setSaving(false);
    }
  };

  const statusCards = [
    {
      name: 'Google Gemini API',
      envVar: 'GEMINI_API_KEY',
      configured: serverProviders?.gemini ?? false,
      detail: 'Powers Gemini AI Tutor explanations, practice quizzes, and multilingual feedback.',
    },
    {
      name: 'OpenAI ChatGPT API',
      envVar: 'OPENAI_API_KEY',
      configured: serverProviders?.openai ?? false,
      detail: 'Powers ChatGPT AI Tutor side-by-side inside the Online Learning section.',
    },
    {
      name: 'YouTube Data API v3',
      envVar: 'YOUTUBE_API_KEY',
      configured: serverProviders?.youtube ?? false,
      detail: 'Enables direct YouTube search & duration lookup. URL Auto-Fill still works via oEmbed without a key.',
    },
  ];

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h4 className="font-display text-base font-extrabold text-[#0F172A] dark:text-white flex items-center gap-2">
            <Cpu className="w-5 h-5 text-emerald-600" />
            <span>AI Providers &amp; Server Environment</span>
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Control which AI tutors students can use, default models, and daily request limits. API keys live strictly on the server.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={onRefreshStatus}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Check Server</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>Save Settings</span>
          </button>
        </div>
      </div>

      <InlineBanner banner={banner} onClose={() => setBanner(null)} />

      {/* Read-only server status cards (no key inputs) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {statusCards.map((c) => (
          <div
            key={c.envVar}
            className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm font-bold text-slate-900 dark:text-white">{c.name}</p>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                  c.configured
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                    : 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300'
                }`}
              >
                {c.configured ? 'Configured' : 'Not Set'}
              </span>
            </div>
            <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
              Env var: {c.envVar}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{c.detail}</p>
          </div>
        ))}
      </div>

      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {(['gemini', 'openai'] as AiProviderId[]).map((pid) => {
            const active = enabledProviders.includes(pid);
            const isDef = defaultProvider === pid;
            return (
              <div
                key={pid}
                className={`p-4 rounded-xl border space-y-3 ${
                  active
                    ? 'border-[#1D4ED8]/40 bg-blue-50/40 dark:bg-blue-950/20 dark:border-blue-800'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#0B1120]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Bot className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400" />
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {getProviderLabel(pid)}
                    </span>
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={active}
                      onChange={() => toggleProvider(pid)}
                      className="accent-[#1D4ED8] w-4 h-4"
                    />
                    <span>Enabled</span>
                  </label>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-slate-300">
                    <input
                      type="radio"
                      name="defaultAiProvider"
                      disabled={!active}
                      checked={isDef}
                      onChange={() => setDefaultProvider(pid)}
                      className="accent-[#1D4ED8]"
                    />
                    <span>Default student provider</span>
                  </label>
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Gemini Model
            </label>
            <select value={geminiModel} onChange={(e) => setGeminiModel(e.target.value)} className={inputCls}>
              {GEMINI_MODEL_OPTIONS.map((m) => (
                <option key={m.id} value={m.id}>{m.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              OpenAI Model
            </label>
            <select value={openAiModel} onChange={(e) => setOpenAiModel(e.target.value)} className={inputCls}>
              {OPENAI_MODEL_OPTIONS.map((m) => (
                <option key={m.id} value={m.id}>{m.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Daily AI Queries per Student (1–200)
            </label>
            <input
              type="number"
              min={1}
              max={200}
              value={dailyLimit}
              onChange={(e) => setDailyLimit(Number(e.target.value))}
              className={inputCls}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 5. STUDENT PROGRESS & AI USAGE MONITOR
 * ============================================================================ */

export const AdminLearningAnalyticsPanel: React.FC<{ isAdmin: boolean }> = ({ isAdmin }) => {
  const [profiles, setProfiles] = useState<StudentProfile[]>([]);
  const [enrollments, setEnrollments] = useState<CourseEnrollment[]>([]);
  const [videoProgress, setVideoProgress] = useState<StudentVideoProgress[]>([]);
  const [aiLogs, setAiLogs] = useState<AiUsageLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const loadAnalytics = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setErrorText(null);
    try {
      const [pSnap, eSnap, vSnap, aSnap] = await Promise.all([
        getDocs(query(collection(db, 'studentProfiles'), limit(100))),
        getDocs(query(collection(db, 'courseEnrollments'), limit(100))),
        getDocs(query(collection(db, 'studentVideoProgress'), limit(100))),
        getDocs(query(collection(db, 'aiUsageLogs'), orderBy('createdAt', 'desc'), limit(100))),
      ]);
      setProfiles(pSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StudentProfile, 'id'>) })));
      setEnrollments(eSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CourseEnrollment, 'id'>) })));
      setVideoProgress(
        vSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StudentVideoProgress, 'id'>) }))
      );
      setAiLogs(aSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AiUsageLog, 'id'>) })));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'aiUsageLogs');
      setErrorText('Some analytics could not be loaded yet. Ensure Firestore rules are deployed.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const stats = useMemo(() => {
    const totalVideosCompleted = videoProgress.reduce((sum, v) => sum + (v.totalCompleted || 0), 0);
    const quizScores = enrollments.filter((e) => e.quizAttempts > 0).map((e) => e.bestQuizScore);
    const avgQuiz = quizScores.length > 0
      ? Math.round(quizScores.reduce((a, b) => a + b, 0) / quizScores.length)
      : 0;
    const geminiCount = aiLogs.filter((l) => l.provider === 'gemini').length;
    const openAiCount = aiLogs.filter((l) => l.provider === 'openai').length;

    const langCounts: Record<string, number> = {};
    const subjectCounts: Record<string, number> = {};
    for (const l of aiLogs) {
      langCounts[l.language] = (langCounts[l.language] || 0) + 1;
      subjectCounts[l.subject] = (subjectCounts[l.subject] || 0) + 1;
    }
    const topSubjects = Object.entries(subjectCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    return { totalVideosCompleted, avgQuiz, geminiCount, openAiCount, langCounts, topSubjects };
  }, [enrollments, videoProgress, aiLogs]);

  const studentRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const map = new Map<
      string,
      {
        uid: string;
        name: string;
        email: string;
        grade: string;
        courses: number;
        avgProgress: number;
        videos: number;
        aiQueries: number;
      }
    >();
    for (const p of profiles) {
      map.set(p.ownerId, {
        uid: p.ownerId,
        name: p.fullName,
        email: p.email,
        grade: p.gradeLevel,
        courses: 0,
        avgProgress: 0,
        videos: 0,
        aiQueries: 0,
      });
    }
    const progressAcc = new Map<string, { sum: number; count: number }>();
    for (const e of enrollments) {
      if (!map.has(e.ownerId)) {
        map.set(e.ownerId, {
          uid: e.ownerId,
          name: 'Student',
          email: e.ownerId.slice(0, 10) + '…',
          grade: e.gradeLevel,
          courses: 0,
          avgProgress: 0,
          videos: 0,
          aiQueries: 0,
        });
      }
      const row = map.get(e.ownerId)!;
      row.courses += 1;
      const acc = progressAcc.get(e.ownerId) || { sum: 0, count: 0 };
      acc.sum += e.progressPercent || 0;
      acc.count += 1;
      progressAcc.set(e.ownerId, acc);
    }
    for (const [uid, acc] of progressAcc.entries()) {
      const row = map.get(uid);
      if (row) row.avgProgress = Math.round(acc.sum / acc.count);
    }
    for (const v of videoProgress) {
      const row = map.get(v.ownerId);
      if (row) row.videos = v.totalCompleted || 0;
    }
    for (const l of aiLogs) {
      const row = map.get(l.userId);
      if (row) row.aiQueries += 1;
    }
    return Array.from(map.values())
      .filter((r) => !q || r.name.toLowerCase().includes(q) || r.email.toLowerCase().includes(q) || r.grade.toLowerCase().includes(q))
      .sort((a, b) => b.videos + b.courses + b.aiQueries - (a.videos + a.courses + a.aiQueries));
  }, [profiles, enrollments, videoProgress, aiLogs, search]);

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h4 className="font-display text-base font-extrabold text-[#0F172A] dark:text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#1D4ED8] dark:text-blue-400" />
            <span>Student Progress &amp; AI Usage Monitor</span>
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Live snapshot across the latest 100 profiles, enrollments, completed videos, and AI Tutor logs.
          </p>
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={loadAnalytics}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {errorText && <InlineBanner banner={{ type: 'err', text: errorText }} onClose={() => setErrorText(null)} />}

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Students', value: profiles.length, icon: Users },
          { label: 'Enrollments', value: enrollments.length, icon: Activity },
          { label: 'Videos Done', value: stats.totalVideosCompleted, icon: PlayCircle },
          { label: 'Avg Quiz', value: `${stats.avgQuiz}%`, icon: BarChart3 },
          { label: 'AI Queries', value: aiLogs.length, icon: Sparkles },
          { label: 'Gemini / GPT', value: `${stats.geminiCount} / ${stats.openAiCount}`, icon: Bot },
        ].map((k) => {
          const Icon = k.icon;
          return (
            <div
              key={k.label}
              className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-1"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <Icon className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-blue-400" />
                <span>{k.label}</span>
              </div>
              <p className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                {k.value}
              </p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
          <h5 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            AI Queries by Language
          </h5>
          <div className="space-y-2">
            {LANGUAGES.map((l) => {
              const count = stats.langCounts[l] || 0;
              const pct = aiLogs.length > 0 ? Math.round((count / aiLogs.length) * 100) : 0;
              return (
                <div key={l} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <span>{LEARNING_LANGUAGE_LABELS[l].label}</span>
                    <span>{count} ({pct}%)</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full bg-[#1D4ED8] rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
          <h5 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Top Subjects Asked to AI Tutor
          </h5>
          {stats.topSubjects.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">No AI Tutor queries logged yet.</p>
          ) : (
            <div className="space-y-2">
              {stats.topSubjects.map(([subj, count]) => {
                const pct = aiLogs.length > 0 ? Math.round((count / aiLogs.length) * 100) : 0;
                return (
                  <div key={subj} className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                      <span className="truncate">{subj}</span>
                      <span>{count}</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full bg-amber-400 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Student Progress Table */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h5 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Student Progress Overview ({studentRows.length})
          </h5>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student or grade..."
            className="w-full sm:w-64 px-3 py-1.5 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-xl"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-2 pr-3 font-semibold">Student</th>
                <th className="py-2 pr-3 font-semibold">Grade</th>
                <th className="py-2 pr-3 font-semibold">Courses</th>
                <th className="py-2 pr-3 font-semibold">Avg Progress</th>
                <th className="py-2 pr-3 font-semibold">Videos Done</th>
                <th className="py-2 font-semibold">AI Queries</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {studentRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500">
                    No student progress records yet.
                  </td>
                </tr>
              ) : (
                studentRows.map((r) => (
                  <tr key={r.uid} className="text-slate-700 dark:text-slate-300">
                    <td className="py-2.5 pr-3">
                      <p className="font-semibold text-slate-900 dark:text-white">{r.name}</p>
                      <p className="text-[11px] text-slate-500">{r.email}</p>
                    </td>
                    <td className="py-2.5 pr-3">{r.grade}</td>
                    <td className="py-2.5 pr-3">{r.courses}</td>
                    <td className="py-2.5 pr-3">{r.avgProgress}%</td>
                    <td className="py-2.5 pr-3">{r.videos}</td>
                    <td className="py-2.5 font-semibold">{r.aiQueries}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent AI Usage Table */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
        <h5 className="font-display text-sm font-bold text-slate-900 dark:text-white">
          Recent AI Tutor Requests ({aiLogs.length})
        </h5>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-2 pr-3 font-semibold">Date</th>
                <th className="py-2 pr-3 font-semibold">Student</th>
                <th className="py-2 pr-3 font-semibold">Provider</th>
                <th className="py-2 pr-3 font-semibold">Mode</th>
                <th className="py-2 pr-3 font-semibold">Grade / Subject</th>
                <th className="py-2 pr-3 font-semibold">Lang</th>
                <th className="py-2 font-semibold">Latency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {aiLogs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-500">
                    No AI Tutor logs recorded yet.
                  </td>
                </tr>
              ) : (
                aiLogs.slice(0, 40).map((log) => (
                  <tr key={log.id} className="text-slate-700 dark:text-slate-300">
                    <td className="py-2 pr-3 whitespace-nowrap">{log.dateKey}</td>
                    <td className="py-2 pr-3 truncate max-w-[160px]">{log.userEmail || log.userId.slice(0, 8)}</td>
                    <td className="py-2 pr-3 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          log.provider === 'openai'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                        }`}
                      >
                        {log.provider === 'openai' ? 'ChatGPT' : 'Gemini'}
                      </span>
                    </td>
                    <td className="py-2 pr-3 capitalize">{log.mode}</td>
                    <td className="py-2 pr-3 whitespace-nowrap">{log.gradeLevel} · {log.subject}</td>
                    <td className="py-2 pr-3 uppercase">{log.language}</td>
                    <td className="py-2 whitespace-nowrap">{(log.durationMs / 1000).toFixed(1)}s</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
