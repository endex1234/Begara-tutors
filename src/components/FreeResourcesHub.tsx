import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  Globe,
  MessageSquare,
  PlayCircle,
  Search,
  Send,
  Share2,
  Star,
  Video,
  ClipboardCheck,
  FileText,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  collection,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  doc,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';
import type {
  AgencySettings,
  FreeEducationalResource,
  FreeResourceCategory,
  Language,
  LearnerFeedbackCategory,
} from '../types';
import {
  DEFAULT_FREE_RESOURCES,
  NATIONWIDE_GRADES,
  NATIONWIDE_SUBJECTS,
  RESOURCE_CATEGORY_META,
  buildSocialShareUrls,
  isSafeExternalHttpsUrl,
  resolveAgencyTelegramHandle,
  resolveAgencyTelegramUrl,
} from '../utils/platformConfig';
import { generateSafeId } from '../utils/fileUpload';
import { sendTelegramAlert } from '../utils/telegramAlert';
import { TelegramIcon } from './TelegramIcon';

interface FreeResourcesHubProps {
  user: User | null;
  lang: Language;
  agencySettings?: Partial<AgencySettings> | null;
  onRequestSignIn: () => void;
  defaultTab?: 'resources' | 'feedback';
}

const FEEDBACK_CATEGORIES: Array<{ value: LearnerFeedbackCategory; label: string }> = [
  { value: 'suggestion', label: 'Suggestion' },
  { value: 'experience', label: 'Learning Experience' },
  { value: 'rating', label: 'Tutoring Service Rating' },
  { value: 'technical_issue', label: 'Technical Issue' },
  { value: 'complaint', label: 'Complaint' },
  { value: 'improvement', label: 'Recommended Improvement' },
];

const CATEGORY_ICON: Record<FreeResourceCategory, React.FC<{ className?: string }>> = {
  textbook: BookOpen,
  website: Globe,
  youtube_channel: PlayCircle,
  practice_exercise: FileText,
  exam_platform: ClipboardCheck,
  video: Video,
};

export const FreeResourcesHub: React.FC<FreeResourcesHubProps> = ({
  user,
  lang,
  agencySettings,
  onRequestSignIn,
  defaultTab = 'resources',
}) => {
  const isAm = lang === 'am';
  const [subTab, setSubTab] = useState<'resources' | 'feedback'>(defaultTab);
  const [remoteResources, setRemoteResources] = useState<FreeEducationalResource[]>([]);
  const [loadingRemote, setLoadingRemote] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [gradeFilter, setGradeFilter] = useState('All Grades');
  const [subjectFilter, setSubjectFilter] = useState('All Subjects');
  const [categoryFilter, setCategoryFilter] = useState<'all' | FreeResourceCategory>('all');
  const [ethiopiaOnly, setEthiopiaOnly] = useState(false);
  const [copiedTg, setCopiedTg] = useState(false);

  // Feedback form state
  const [fbCategory, setFbCategory] = useState<LearnerFeedbackCategory>('suggestion');
  const [fbGrade, setFbGrade] = useState('Grade 10');
  const [fbRating, setFbRating] = useState(5);
  const [fbMessage, setFbMessage] = useState('');
  const [fbSubmitting, setFbSubmitting] = useState(false);
  const [fbSuccess, setFbSuccess] = useState('');
  const [fbError, setFbError] = useState('');

  const telegramUrl = resolveAgencyTelegramUrl(agencySettings);
  const telegramHandle = resolveAgencyTelegramHandle(agencySettings);
  const tgShare = useMemo(
    () => buildSocialShareUrls(telegramUrl, 'Join the official Birhan Tutors Telegram channel for free Grades 1–12 Ethiopian study resources and updates.'),
    [telegramUrl]
  );

  useEffect(() => {
    let active = true;
    setLoadingRemote(true);
    getDocs(
      query(collection(db, 'freeResources'), where('active', '==', true), limit(100))
    )
      .then((snap) => {
        if (!active) return;
        const rows = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<FreeEducationalResource, 'id'>) }))
          .filter((r) => isSafeExternalHttpsUrl(r.url));
        setRemoteResources(rows);
      })
      .catch(() => {
        // Fallback smoothly to built-in Ethiopia-accessible links if offline or unseeded
        if (active) setRemoteResources([]);
      })
      .finally(() => {
        if (active) setLoadingRemote(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const mergedResources = useMemo(() => {
    const seenUrls = new Set<string>();
    const combined: FreeEducationalResource[] = [];
    // Admin-added live resources take priority over built-in defaults
    const ordered = [...remoteResources, ...DEFAULT_FREE_RESOURCES].sort(
      (a, b) => (a.orderIndex ?? 100) - (b.orderIndex ?? 100)
    );
    for (const item of ordered) {
      if (!item.active || !isSafeExternalHttpsUrl(item.url)) continue;
      const key = item.url.trim().toLowerCase().replace(/\/+$/, '');
      if (seenUrls.has(key)) continue;
      seenUrls.add(key);
      combined.push(item);
    }
    return combined;
  }, [remoteResources]);

  const filteredResources = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return mergedResources.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (ethiopiaOnly && !item.ethiopiaFocused) return false;
      if (
        gradeFilter !== 'All Grades' &&
        !item.gradeLevels.includes('All Grades') &&
        !item.gradeLevels.includes(gradeFilter)
      ) {
        return false;
      }
      if (
        subjectFilter !== 'All Subjects' &&
        item.subject !== 'All Subjects' &&
        item.subject.toLowerCase() !== subjectFilter.toLowerCase()
      ) {
        return false;
      }
      if (q) {
        const haystack = `${item.title} ${item.description} ${item.subject} ${item.topic} ${item.gradeLevels.join(' ')}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [mergedResources, searchQuery, gradeFilter, subjectFilter, categoryFilter, ethiopiaOnly]);

  const handleCopyTelegram = async () => {
    try {
      await navigator.clipboard.writeText(telegramUrl);
      setCopiedTg(true);
      setTimeout(() => setCopiedTg(false), 2000);
    } catch {
      setCopiedTg(false);
    }
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    setFbError('');
    setFbSuccess('');
    if (!user) {
      onRequestSignIn();
      return;
    }
    const cleanMsg = fbMessage.trim();
    if (cleanMsg.length < 5) {
      setFbError(isAm ? 'እባክዎ ቢያንስ 5 ፊደላት ያለው አስተያየት ይጻፉ።' : 'Please write at least 5 characters in your message.');
      return;
    }
    setFbSubmitting(true);
    try {
      const fbId = generateSafeId('fb');
      await setDoc(doc(db, 'learnerFeedback', fbId), {
        ownerId: user.uid,
        userName: (user.displayName || user.email?.split('@')[0] || 'Learner').slice(0, 100),
        userEmail: (user.email || '').slice(0, 120),
        gradeLevel: fbGrade.slice(0, 30),
        category: fbCategory,
        rating: Math.min(5, Math.max(1, Math.round(fbRating))),
        message: cleanMsg.slice(0, 1500),
        status: 'new',
        adminNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      sendTelegramAlert(user, 'learner_feedback', {
        category: fbCategory,
        gradeLevel: fbGrade,
        rating: fbRating,
      }).catch(() => {});
      setFbMessage('');
      setFbSuccess(
        isAm
          ? 'አስተያየትዎ ተልኳል እና ለአስተዳዳሪው ማሳወቂያ ደርሷል። እናመሰግናለን!'
          : 'Your feedback was submitted and the admin has been notified. Thank you!'
      );
    } catch {
      setFbError(
        isAm
          ? 'አስተያየቱን መላክ አልተቻለም። እባክዎ ኢሜልዎ የተረጋገጠ መሆኑን ያረጋግጡና እንደገና ይሞክሩ።'
          : 'Could not submit feedback right now. Please try again.'
      );
    } finally {
      setFbSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('resources')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'resources'
                ? 'bg-emerald-700 text-white dark:bg-emerald-600'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            {isAm ? 'ነፃ ትምህርታዊ ግብዓቶች (1–12)' : 'Free Resources & Channels (Grades 1–12)'}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('feedback')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'feedback'
                ? 'bg-emerald-700 text-white dark:bg-emerald-600'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            {isAm ? 'የተማሪ አስተያየት' : 'Learner Feedback'}
          </button>
        </div>
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
          {mergedResources.length} {isAm ? 'ነፃ ግብዓቶች · መመዝገብ አያስፈልግም' : 'free links · no login required'}
        </span>
      </div>

      {subTab === 'resources' && (
        <div className="space-y-5">
          {/* Filters */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={isAm ? 'ርዕስ፣ መጽሐፍ ወይም ቻናል ይፈልጉ...' : 'Search textbooks, channels, topics...'}
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <select
                value={gradeFilter}
                onChange={(e) => setGradeFilter(e.target.value)}
                aria-label="Filter by grade"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                <option value="All Grades">{isAm ? 'ሁሉም ክፍሎች (1–12)' : 'All Grades (1–12)'}</option>
                {NATIONWIDE_GRADES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>

              <select
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                aria-label="Filter by subject"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                <option value="All Subjects">{isAm ? 'ሁሉም ትምህርቶች' : 'All Subjects'}</option>
                {NATIONWIDE_SUBJECTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>

              <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={ethiopiaOnly}
                  onChange={(e) => setEthiopiaOnly(e.target.checked)}
                  className="accent-emerald-700 rounded"
                />
                <span>{isAm ? 'ኢትዮጵያ-ተኮር ብቻ' : 'Ethiopia-focused only'}</span>
              </label>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  categoryFilter === 'all'
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {isAm ? 'ሁሉም' : 'All Categories'}
              </button>
              {(Object.keys(RESOURCE_CATEGORY_META) as FreeResourceCategory[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    categoryFilter === cat
                      ? 'bg-emerald-700 text-white dark:bg-emerald-600'
                      : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {RESOURCE_CATEGORY_META[cat].label}
                </button>
              ))}
            </div>
          </div>

          {/* Resource Grid */}
          {loadingRemote && filteredResources.length === 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3].map((k) => (
                <div key={k} className="h-36 rounded-xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
              ))}
            </div>
          ) : filteredResources.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-8 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {isAm ? 'ምንም ግብዓት አልተገኘም። ማጣሪያውን ይቀይሩ።' : 'No free resources match your current filters.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setGradeFilter('All Grades');
                  setSubjectFilter('All Subjects');
                  setCategoryFilter('all');
                  setEthiopiaOnly(false);
                }}
                className="mt-3 text-sm font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                {isAm ? 'ማጣሪያዎችን አጽዳ' : 'Reset all filters'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredResources.map((item) => {
                const Icon = CATEGORY_ICON[item.category] || Globe;
                const catMeta = RESOURCE_CATEGORY_META[item.category];
                return (
                  <article
                    key={item.id}
                    className="group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 flex flex-col justify-between gap-4 hover:border-emerald-400 dark:hover:border-emerald-600 transition-colors"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4" />
                        </div>
                        <span className="text-xs text-slate-500 dark:text-slate-400 text-right leading-snug">
                          {catMeta?.label}
                          {item.ethiopiaFocused ? ' · Ethiopia' : ''}
                        </span>
                      </div>
                      <h3 className="text-base font-semibold text-slate-900 dark:text-white leading-snug">
                        {item.title}
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                        {item.description}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {item.subject} · {item.gradeLevels.slice(0, 3).join(', ')}
                        {item.gradeLevels.length > 3 ? ` +${item.gradeLevels.length - 3}` : ''}
                      </p>
                    </div>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-between gap-2 px-3.5 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/80 hover:bg-emerald-700 hover:text-white dark:hover:bg-emerald-600 text-sm font-semibold text-slate-800 dark:text-slate-100 transition-colors"
                    >
                      <span>{isAm ? 'ነፃ ግብዓቱን ክፈት' : 'Open free resource'}</span>
                      <ExternalLink className="w-4 h-4 shrink-0" />
                    </a>
                  </article>
                );
              })}
            </div>
          )}

          {/* Official Telegram Community Banner */}
          <div className="rounded-xl border border-sky-200 dark:border-sky-900/60 bg-sky-50/70 dark:bg-sky-950/30 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-lg bg-sky-600 text-white flex items-center justify-center shrink-0">
                <TelegramIcon className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  {isAm ? 'የብርሃን ቱተርስ ኦፊሴላዊ ቴሌግራም ገጽ' : `Official Birhan Tutors Telegram (${telegramHandle})`}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                  {isAm
                    ? 'ዕለታዊ ነፃ የመማሪያ ማስታወሻዎች፣ የብሔራዊ ፈተና ዝግጅት እና የማህበረሰብ ዝመናዎችን ያግኙ።'
                    : 'Get daily Grades 1–12 study guides, national exam reminders, free resource drops, and tutor updates.'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold transition-colors whitespace-nowrap"
              >
                <TelegramIcon className="w-4 h-4" />
                {isAm ? 'ቴሌግራምን ይቀላቀሉ' : 'Join Telegram'}
              </a>
              <button
                type="button"
                onClick={handleCopyTelegram}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-sky-300 dark:border-sky-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-sm font-medium hover:bg-sky-100/60 dark:hover:bg-slate-800 transition-colors"
              >
                {copiedTg ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                {copiedTg ? (isAm ? 'ተቀድቷል' : 'Copied') : (isAm ? 'ሊንክ ቅዳ' : 'Copy')}
              </button>
              <a
                href={tgShare.telegram}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-sky-300 dark:border-sky-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-sm font-medium hover:bg-sky-100/60 dark:hover:bg-slate-800 transition-colors"
              >
                <Share2 className="w-4 h-4" />
                {isAm ? 'አጋራ' : 'Share'}
              </a>
            </div>
          </div>
        </div>
      )}

      {subTab === 'feedback' && (
        <div className="max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-5">
          <div>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
              {isAm ? 'የተማሪ አስተያየት እና የቴክኒክ ድጋፍ' : 'Share Learner Feedback'}
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              {isAm
                ? 'አስተያየትዎን፣ የቴክኒክ ችግርን፣ የትምህርት ተሞክሮን ወይም የማሻሻያ ሀሳብዎን ለአስተዳዳሪው በቀጥታ ይላኩ።'
                : 'Submit suggestions, report technical issues, rate our online tutoring service, share complaints, or recommend improvements.'}
            </p>
          </div>

          {!user && (
            <div className="rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/30 p-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-amber-900 dark:text-amber-200">
                {isAm
                  ? 'አስተያየት ለመላክ እባክዎ በGoogle ይግቡ።'
                  : 'Please sign in with Google to submit feedback directly to our team.'}
              </p>
              <button
                type="button"
                onClick={onRequestSignIn}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold transition-colors"
              >
                {isAm ? 'በGoogle ይግቡ' : 'Sign In with Google'}
              </button>
            </div>
          )}

          <form onSubmit={handleSubmitFeedback} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  {isAm ? 'የአስተያየት ምድብ' : 'Feedback Category'}
                </label>
                <select
                  value={fbCategory}
                  onChange={(e) => setFbCategory(e.target.value as LearnerFeedbackCategory)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                >
                  {FEEDBACK_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  {isAm ? 'የክፍል ደረጃ' : 'Grade Level'}
                </label>
                <select
                  value={fbGrade}
                  onChange={(e) => setFbGrade(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                >
                  {NATIONWIDE_GRADES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {isAm ? 'የአገልግሎት ደረጃ (1–5)' : 'Rate Online Tutoring Service (1–5)'}
              </label>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setFbRating(star)}
                    aria-label={`Rate ${star} stars`}
                    className={`p-1.5 rounded-lg transition-colors ${
                      star <= fbRating
                        ? 'text-amber-500 bg-amber-50 dark:bg-amber-950/40'
                        : 'text-slate-300 dark:text-slate-600 hover:text-amber-400'
                    }`}
                  >
                    <Star className="w-5 h-5 fill-current" />
                  </button>
                ))}
                <span className="ml-2 text-sm font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                  {fbRating}/5
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {isAm ? 'መልዕክትዎ' : 'Your Feedback Message'}
              </label>
              <textarea
                rows={4}
                maxLength={1500}
                value={fbMessage}
                onChange={(e) => setFbMessage(e.target.value)}
                placeholder={
                  isAm
                    ? 'ስለ ትምህርት ግብዓቶች፣ የቴክኒክ ችግሮች ወይም ማሻሻያዎች ዝርዝር ይጻፉ...'
                    : 'Tell us what is working well, any technical issue you noticed, or how we can improve...'
                }
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            {fbError && (
              <p className="text-sm text-rose-600 dark:text-rose-400 font-medium">{fbError}</p>
            )}
            {fbSuccess && (
              <p className="text-sm text-emerald-700 dark:text-emerald-400 font-medium">{fbSuccess}</p>
            )}

            <button
              type="submit"
              disabled={fbSubmitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold transition-colors"
            >
              <Send className="w-4 h-4" />
              {fbSubmitting
                ? (isAm ? 'በመላክ ላይ...' : 'Submitting...')
                : (isAm ? 'አስተያየት ላክ' : 'Submit Feedback')}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
