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
  startAfter,
  updateDoc,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  Ban,
  BarChart3,
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  Globe,
  HelpCircle,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  BrokerSession,
  ExternalPlatform,
  ExternalPlatformCategory,
  Language,
  LearningAccessTier,
  LearningSettings,
  ReusableQuestion,
} from '../types';
import { generateSafeId } from '../utils/fileUpload';
import { LEARNING_LANGUAGE_LABELS } from '../utils/learningConfig';
import {
  BROKER_DEFAULTS,
  DEFAULT_EXTERNAL_PLATFORMS,
  getPerformanceBandStyles,
  getPlatformBrand,
  isValidBrokerHttpsUrl,
  PLATFORM_CATEGORY_LABELS,
} from '../utils/brokerConfig';
import { saveLearningSettingsDoc } from './AdminOnlineLearningPanels';

const inputCls =
  'w-full px-3 py-2 text-xs sm:text-sm bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]';

const LANGUAGES: Language[] = ['en', 'am', 'om', 'ti'];

interface Banner {
  type: 'ok' | 'err';
  text: string;
}

const StatusBanner: React.FC<{ banner: Banner | null; onClose: () => void }> = ({
  banner,
  onClose,
}) => {
  if (!banner) return null;
  return (
    <div
      className={`p-3 rounded-xl border text-xs sm:text-sm flex items-start gap-2.5 ${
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
      <button type="button" onClick={onClose} className="opacity-60 hover:opacity-100">
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};

/* ============================================================================
 * 1. EXTERNAL PLATFORMS MANAGER (CRUD, Approve, Disable, Recommend, Lesson URL)
 * ============================================================================ */

export const AdminExternalPlatformsPanel: React.FC<{
  user: User | null;
  isAdmin: boolean;
  settings: LearningSettings;
}> = ({ user, isAdmin, settings }) => {
  const [items, setItems] = useState<ExternalPlatform[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [banner, setBanner] = useState<Banner | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [lessonUrl, setLessonUrl] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<ExternalPlatformCategory>('learning');
  const [tier, setTier] = useState<LearningAccessTier>('free');
  const [logoKey, setLogoKey] = useState('');
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>(['Mathematics', 'English']);
  const [selectedGrades, setSelectedGrades] = useState<string[]>(settings.managedGrades);
  const [approved, setApproved] = useState(true);
  const [recommended, setRecommended] = useState(false);
  const [disabled, setDisabled] = useState(false);
  const [orderIndex, setOrderIndex] = useState(10);

  const loadPlatforms = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const snap = await getDocs(query(collection(db, 'externalPlatforms'), limit(60)));
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<ExternalPlatform, 'id'>) }))
        .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
      setItems(list);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'externalPlatforms');
      setBanner({ type: 'err', text: 'Could not load external platforms.' });
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void loadPlatforms();
  }, [loadPlatforms]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setUrl('');
    setLessonUrl('');
    setDescription('');
    setCategory('learning');
    setTier('free');
    setLogoKey('');
    setSelectedSubjects(['Mathematics', 'English']);
    setSelectedGrades(settings.managedGrades);
    setApproved(true);
    setRecommended(false);
    setDisabled(false);
    setOrderIndex(items.length + 1);
  };

  const handleEdit = (p: ExternalPlatform) => {
    setEditingId(p.id);
    setName(p.name);
    setUrl(p.url);
    setLessonUrl(p.lessonUrl || '');
    setDescription(p.description);
    setCategory(p.category);
    setTier(p.tier);
    setLogoKey(p.logoKey || '');
    setSelectedSubjects(p.subjects.slice(0, 20));
    setSelectedGrades(p.grades.slice(0, 20));
    setApproved(p.approved);
    setRecommended(p.recommended);
    setDisabled(p.disabled);
    setOrderIndex(p.orderIndex ?? 10);
  };

  const toggleChip = (list: string[], val: string, setter: (next: string[]) => void) => {
    if (list.includes(val)) {
      setter(list.filter((x) => x !== val));
    } else if (list.length < 20) {
      setter([...list, val]);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isAdmin) return;
    if (name.trim().length < 2) {
      setBanner({ type: 'err', text: 'Enter a platform name (min 2 characters).' });
      return;
    }
    if (!isValidBrokerHttpsUrl(url)) {
      setBanner({ type: 'err', text: 'Platform URL must start with https:// (e.g. https://www.khanacademy.org/).' });
      return;
    }
    if (lessonUrl.trim() && !isValidBrokerHttpsUrl(lessonUrl)) {
      setBanner({ type: 'err', text: 'Optional lesson link must start with https://.' });
      return;
    }
    if (description.trim().length < 4) {
      setBanner({ type: 'err', text: 'Write a short educational description (min 4 characters).' });
      return;
    }

    setSaving(true);
    setBanner(null);
    try {
      const targetId = editingId || generateSafeId('plat');
      const baseFields = {
        name: name.trim().slice(0, 80),
        url: url.trim().slice(0, 300),
        lessonUrl: lessonUrl.trim().slice(0, 300),
        description: description.trim().slice(0, 400),
        category,
        subjects: selectedSubjects.slice(0, 20),
        grades: selectedGrades.slice(0, 20),
        tier,
        logoKey: logoKey.trim().toLowerCase().slice(0, 32),
        approved,
        recommended,
        disabled,
        orderIndex: Math.max(0, Math.min(10000, Number(orderIndex) || 1)),
      };
      if (editingId) {
        await updateDoc(doc(db, 'externalPlatforms', targetId), {
          ...baseFields,
          updatedAt: serverTimestamp(),
        });
        setBanner({ type: 'ok', text: `Updated "${baseFields.name}".` });
      } else {
        await setDoc(doc(db, 'externalPlatforms', targetId), {
          ownerId: user.uid,
          ...baseFields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setBanner({ type: 'ok', text: `Added "${baseFields.name}".` });
      }
      resetForm();
      await loadPlatforms();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'externalPlatforms');
      setBanner({ type: 'err', text: 'Failed to save platform. Check URL format and permissions.' });
    } finally {
      setSaving(false);
    }
  };

  const handleSeedDefaults = async () => {
    if (!user || !isAdmin) return;
    setSeeding(true);
    setBanner(null);
    try {
      const existingIds = new Set(items.map((item) => item.id));
      let addedCount = 0;
      for (const p of DEFAULT_EXTERNAL_PLATFORMS) {
        if (existingIds.has(p.id)) continue;
        await setDoc(doc(db, 'externalPlatforms', p.id), {
          ownerId: user.uid,
          name: p.name.slice(0, 80),
          url: p.url.slice(0, 300),
          lessonUrl: (p.lessonUrl || '').slice(0, 300),
          description: p.description.slice(0, 400),
          category: p.category,
          subjects: p.subjects.slice(0, 20),
          grades: p.grades.slice(0, 20),
          tier: p.tier,
          logoKey: (p.logoKey || '').slice(0, 32),
          approved: true,
          recommended: p.recommended,
          disabled: false,
          orderIndex: p.orderIndex,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        addedCount += 1;
      }
      setBanner({
        type: 'ok',
        text:
          addedCount > 0
            ? `Imported ${addedCount} default platform(s). Existing records were preserved.`
            : 'All 7 default platforms are already in Firestore.',
      });
      await loadPlatforms();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'externalPlatforms');
      setBanner({ type: 'err', text: 'Could not import default platforms.' });
    } finally {
      setSeeding(false);
    }
  };

  const handleToggleFlag = async (
    p: ExternalPlatform,
    field: 'approved' | 'recommended' | 'disabled'
  ) => {
    setBusyId(p.id);
    try {
      await updateDoc(doc(db, 'externalPlatforms', p.id), {
        [field]: !p[field],
        updatedAt: serverTimestamp(),
      });
      await loadPlatforms();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `externalPlatforms/${p.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (p: ExternalPlatform) => {
    setBusyId(p.id);
    try {
      await deleteDoc(doc(db, 'externalPlatforms', p.id));
      if (editingId === p.id) resetForm();
      await loadPlatforms();
      setBanner({ type: 'ok', text: `Removed "${p.name}".` });
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `externalPlatforms/${p.id}`);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#1D4ED8]" />
            <span>External Educational Platforms ({items.length})</span>
          </h4>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage approved links only — students open these platforms in a new tab with zero heavy file storage.
          </p>
        </div>
        <button
          type="button"
          disabled={seeding}
          onClick={handleSeedDefaults}
          className="px-3.5 py-2 rounded-xl border border-[#1D4ED8]/30 text-[#1D4ED8] dark:text-blue-400 text-xs font-semibold flex items-center gap-1.5 hover:bg-blue-50 dark:hover:bg-blue-950/30 cursor-pointer disabled:opacity-50"
        >
          {seeding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
          <span>Import 7 Default Platforms</span>
        </button>
      </div>

      <StatusBanner banner={banner} onClose={() => setBanner(null)} />

      {/* Form */}
      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h5 className="text-sm font-semibold text-slate-900 dark:text-white">
            {editingId ? 'Edit External Platform' : 'Add External Educational Website'}
          </h5>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-xs text-slate-500 hover:underline">
              Cancel edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Platform Name (e.g. Khan Academy)"
            className={inputCls}
            required
          />
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://www.khanacademy.org/"
            className={inputCls}
            required
          />
          <input
            type="url"
            value={lessonUrl}
            onChange={(e) => setLessonUrl(e.target.value)}
            placeholder="Specific lesson link (optional https://)"
            className={inputCls}
          />
          <input
            type="text"
            value={logoKey}
            onChange={(e) => setLogoKey(e.target.value)}
            placeholder="Logo key (chatgpt, gemini, khan...)"
            className={inputCls}
          />
        </div>

        <textarea
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Short description of what students learn on this platform..."
          className={inputCls}
          maxLength={400}
          required
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select value={category} onChange={(e) => setCategory(e.target.value as ExternalPlatformCategory)} className={inputCls}>
            <option value="ai">AI Learning</option>
            <option value="video">Video Learning</option>
            <option value="learning">Learning &amp; Assessment</option>
          </select>
          <select value={tier} onChange={(e) => setTier(e.target.value as LearningAccessTier)} className={inputCls}>
            <option value="free">Free Plan</option>
            <option value="premium">Premium Plan</option>
          </select>
          <input
            type="number"
            min={0}
            max={10000}
            value={orderIndex}
            onChange={(e) => setOrderIndex(Number(e.target.value))}
            placeholder="Sort Order"
            className={inputCls}
          />
        </div>

        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Assigned Subjects ({selectedSubjects.length}/20)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {settings.managedSubjects.slice(0, 20).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => toggleChip(selectedSubjects, s, setSelectedSubjects)}
                className={`px-2.5 py-1 rounded-md border text-[11px] cursor-pointer transition ${
                  selectedSubjects.includes(s)
                    ? 'border-[#1D4ED8] bg-blue-50 text-[#1D4ED8] dark:bg-blue-950/40 dark:text-blue-300 font-medium'
                    : 'border-slate-200 dark:border-slate-700 text-slate-500'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Assigned Grades ({selectedGrades.length}/20)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {settings.managedGrades.slice(0, 20).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => toggleChip(selectedGrades, g, setSelectedGrades)}
                className={`px-2.5 py-1 rounded-md border text-[11px] cursor-pointer transition ${
                  selectedGrades.includes(g)
                    ? 'border-[#1D4ED8] bg-blue-50 text-[#1D4ED8] dark:bg-blue-950/40 dark:text-blue-300 font-medium'
                    : 'border-slate-200 dark:border-slate-700 text-slate-500'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700 dark:text-slate-300">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={approved} onChange={(e) => setApproved(e.target.checked)} />
              <span>Approved</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={recommended} onChange={(e) => setRecommended(e.target.checked)} />
              <span>Recommended</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={disabled} onChange={(e) => setDisabled(e.target.checked)} />
              <span>Disabled</span>
            </label>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>{editingId ? 'Save Changes' : 'Add Platform'}</span>
          </button>
        </div>
      </form>

      {/* Platforms List */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] divide-y divide-slate-100 dark:divide-slate-800">
        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">Loading platforms...</div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 space-y-2">
            <p>No custom records saved in Firestore yet. Students see the 7 built-in defaults until you import or add entries.</p>
          </div>
        ) : (
          items.map((p) => {
            const brand = getPlatformBrand(p.logoKey, p.name);
            return (
              <div key={p.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center text-[11px] font-bold shrink-0 ${brand.bgClass} ${brand.textClass}`}>
                    {brand.code}
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">{p.name}</span>
                      <span className="text-[11px] text-slate-500">
                        {PLATFORM_CATEGORY_LABELS[p.category].en} · {p.tier}
                      </span>
                      {p.disabled && <span className="text-[11px] text-rose-600 font-semibold">Disabled</span>}
                      {!p.approved && <span className="text-[11px] text-amber-600 font-semibold">Pending Approval</span>}
                      {p.recommended && <span className="text-[11px] text-[#1D4ED8] font-semibold">Recommended</span>}
                    </div>
                    <a
                      href={isValidBrokerHttpsUrl(p.url) ? p.url : '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] text-[#1D4ED8] dark:text-blue-400 hover:underline inline-flex items-center gap-1 truncate max-w-md"
                    >
                      <span>{p.lessonUrl || p.url}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={busyId === p.id}
                    onClick={() => handleToggleFlag(p, 'approved')}
                    className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer ${
                      p.approved
                        ? 'border-emerald-200 text-emerald-700 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-300'
                        : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {p.approved ? 'Approved' : 'Approve'}
                  </button>
                  <button
                    type="button"
                    disabled={busyId === p.id}
                    onClick={() => handleToggleFlag(p, 'recommended')}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                    title="Toggle recommended"
                  >
                    <Star className={`w-3.5 h-3.5 ${p.recommended ? 'text-amber-500 fill-amber-500' : ''}`} />
                  </button>
                  <button
                    type="button"
                    disabled={busyId === p.id}
                    onClick={() => handleToggleFlag(p, 'disabled')}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                    title="Disable / Enable"
                  >
                    <Ban className={`w-3.5 h-3.5 ${p.disabled ? 'text-rose-500' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEdit(p)}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                    title="Edit"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={busyId === p.id}
                    onClick={() => handleDelete(p)}
                    className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 cursor-pointer"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. REUSABLE QUESTION BANK (Save API costs & storage by reusing approved MCQs)
 * ============================================================================ */

export const AdminQuestionBankPanel: React.FC<{
  user: User | null;
  isAdmin: boolean;
  settings: LearningSettings;
}> = ({ user, isAdmin, settings }) => {
  const [questions, setQuestions] = useState<ReusableQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [filterSubject, setFilterSubject] = useState('ALL');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [gradeLevel, setGradeLevel] = useState(settings.managedGrades[7] || 'Grade 8');
  const [subject, setSubject] = useState(settings.managedSubjects[0] || 'Mathematics');
  const [topic, setTopic] = useState('');
  const [language, setLanguage] = useState<Language>('en');
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState<[string, string, string, string]>(['', '', '', '']);
  const [correctIndex, setCorrectIndex] = useState(0);
  const [explanation, setExplanation] = useState('');
  const [skillTag, setSkillTag] = useState('');
  const [approved, setApproved] = useState(true);

  const loadQuestions = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const snap = await getDocs(query(collection(db, 'reusableQuestions'), limit(60)));
      setQuestions(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReusableQuestion, 'id'>) }))
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'reusableQuestions');
      setBanner({ type: 'err', text: 'Could not load question bank.' });
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void loadQuestions();
  }, [loadQuestions]);

  const resetForm = () => {
    setEditingId(null);
    setQuestion('');
    setOptions(['', '', '', '']);
    setCorrectIndex(0);
    setExplanation('');
    setSkillTag('');
    setApproved(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isAdmin) return;
    if (topic.trim().length < 2 || question.trim().length < 5) {
      setBanner({ type: 'err', text: 'Enter a topic and question (at least 5 characters).' });
      return;
    }
    if (options.some((o) => o.trim().length === 0)) {
      setBanner({ type: 'err', text: 'Fill in all 4 answer choices.' });
      return;
    }
    setSaving(true);
    setBanner(null);
    try {
      const targetId = editingId || generateSafeId('rq');
      const baseFields = {
        gradeLevel: gradeLevel.slice(0, 24),
        subject: subject.slice(0, 60),
        topic: topic.trim().slice(0, 120),
        language,
        question: question.trim().slice(0, 400),
        options: options.map((o) => o.trim().slice(0, 200)) as [string, string, string, string],
        correctIndex,
        explanation: explanation.trim().slice(0, 400),
        skillTag: skillTag.trim().slice(0, 60) || 'Core Concept',
        approved,
      };
      if (editingId) {
        await updateDoc(doc(db, 'reusableQuestions', targetId), {
          ...baseFields,
          updatedAt: serverTimestamp(),
        });
        setBanner({ type: 'ok', text: 'Question updated.' });
      } else {
        await setDoc(doc(db, 'reusableQuestions', targetId), {
          ownerId: user.uid,
          ...baseFields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setBanner({ type: 'ok', text: 'Reusable question added to the bank.' });
      }
      resetForm();
      await loadQuestions();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'reusableQuestions');
      setBanner({ type: 'err', text: 'Failed to save question.' });
    } finally {
      setSaving(false);
    }
  };

  const visible = useMemo(() => {
    if (filterSubject === 'ALL') return questions;
    return questions.filter((q) => q.subject === filterSubject);
  }, [questions, filterSubject]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-[#1D4ED8]" />
            <span>Reusable Assessment Question Bank ({questions.length})</span>
          </h4>
          <p className="text-xs text-slate-500 mt-0.5">
            Approved questions are served first during student evaluations to reduce AI API calls and ensure consistent grading.
          </p>
        </div>
        <select
          value={filterSubject}
          onChange={(e) => setFilterSubject(e.target.value)}
          className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] text-xs"
        >
          <option value="ALL">All Subjects</option>
          {settings.managedSubjects.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      <StatusBanner banner={banner} onClose={() => setBanner(null)} />

      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <select value={gradeLevel} onChange={(e) => setGradeLevel(e.target.value)} className={inputCls}>
            {settings.managedGrades.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
          <select value={subject} onChange={(e) => setSubject(e.target.value)} className={inputCls}>
            {settings.managedSubjects.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Topic (e.g. Linear Equations)"
            className={inputCls}
            required
          />
          <select value={language} onChange={(e) => setLanguage(e.target.value as Language)} className={inputCls}>
            {LANGUAGES.map((l) => (
              <option key={l} value={l}>
                {LEARNING_LANGUAGE_LABELS[l].label}
              </option>
            ))}
          </select>
        </div>

        <textarea
          rows={2}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Write the multiple-choice question..."
          className={inputCls}
          maxLength={400}
          required
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="radio"
                name="correctOption"
                checked={correctIndex === idx}
                onChange={() => setCorrectIndex(idx)}
                title={`Mark option ${String.fromCharCode(65 + idx)} correct`}
              />
              <input
                type="text"
                value={options[idx]}
                onChange={(e) => {
                  const next: [string, string, string, string] = [...options];
                  next[idx] = e.target.value;
                  setOptions(next);
                }}
                placeholder={`Option ${String.fromCharCode(65 + idx)}`}
                className={inputCls}
                required
              />
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            value={skillTag}
            onChange={(e) => setSkillTag(e.target.value)}
            placeholder="Skill tag (e.g. Solving for x)"
            className={inputCls}
          />
          <input
            type="text"
            value={explanation}
            onChange={(e) => setExplanation(e.target.value)}
            placeholder="Short 1-sentence explanation"
            className={inputCls}
          />
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <input type="checkbox" checked={approved} onChange={(e) => setApproved(e.target.checked)} />
            <span>Approved for student assessments</span>
          </label>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{editingId ? 'Update Question' : 'Save Question'}</span>
          </button>
        </div>
      </form>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] divide-y divide-slate-100 dark:divide-slate-800">
        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">Loading question bank...</div>
        ) : visible.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">No reusable questions saved yet.</div>
        ) : (
          visible.map((q) => (
            <div key={q.id} className="p-4 flex items-start justify-between gap-4">
              <div className="space-y-1 text-xs flex-1">
                <p className="font-semibold text-slate-900 dark:text-white">{q.question}</p>
                <p className="text-slate-500">
                  {q.gradeLevel} · {q.subject} · {q.topic} · {LEARNING_LANGUAGE_LABELS[q.language]?.label || q.language} · Correct: {String.fromCharCode(65 + q.correctIndex)}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await updateDoc(doc(db, 'reusableQuestions', q.id), {
                        approved: !q.approved,
                        updatedAt: serverTimestamp(),
                      });
                      await loadQuestions();
                    } catch (err) {
                      handleFirestoreError(err, OperationType.UPDATE, `reusableQuestions/${q.id}`);
                      setBanner({ type: 'err', text: 'Could not update approval status.' });
                    }
                  }}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer ${
                    q.approved
                      ? 'border-emerald-200 text-emerald-700 bg-emerald-50 dark:bg-emerald-950/30 dark:text-emerald-300'
                      : 'border-slate-200 text-slate-500'
                  }`}
                >
                  {q.approved ? 'Approved' : 'Approve'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(q.id);
                    setGradeLevel(q.gradeLevel);
                    setSubject(q.subject);
                    setTopic(q.topic);
                    setLanguage(q.language);
                    setQuestion(q.question);
                    setOptions(q.options);
                    setCorrectIndex(q.correctIndex);
                    setExplanation(q.explanation);
                    setSkillTag(q.skillTag);
                    setApproved(q.approved);
                  }}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await deleteDoc(doc(db, 'reusableQuestions', q.id));
                      await loadQuestions();
                    } catch (err) {
                      handleFirestoreError(err, OperationType.DELETE, `reusableQuestions/${q.id}`);
                      setBanner({ type: 'err', text: 'Could not delete question.' });
                    }
                  }}
                  className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

/* ============================================================================
 * 3. BROKER SESSIONS, USAGE STATS, RETENTION CLEANUP & PLANS CONFIG
 * ============================================================================ */

export const AdminBrokerSessionsPanel: React.FC<{
  user: User | null;
  isAdmin: boolean;
  settings: LearningSettings;
  onSavedSettings: (next: LearningSettings) => void;
}> = ({ user, isAdmin, settings, onSavedSettings }) => {
  const [sessions, setSessions] = useState<BrokerSession[]>([]);
  const [lastDoc, setLastDoc] = useState<QueryDocumentSnapshot | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [purging, setPurging] = useState(false);
  const [savingCfg, setSavingCfg] = useState(false);
  const [banner, setBanner] = useState<Banner | null>(null);

  const [retentionDays, setRetentionDays] = useState(
    settings.retentionDays ?? BROKER_DEFAULTS.retentionDays
  );
  const [freeDailyAssessments, setFreeDailyAssessments] = useState(
    settings.freeDailyAssessments ?? BROKER_DEFAULTS.freeDailyAssessments
  );
  const [premiumDailyAssessments, setPremiumDailyAssessments] = useState(
    settings.premiumDailyAssessments ?? BROKER_DEFAULTS.premiumDailyAssessments
  );
  const [premiumPriceEtb, setPremiumPriceEtb] = useState(
    settings.premiumPriceEtb ?? BROKER_DEFAULTS.premiumPriceEtb
  );
  const [tutorRecommendBelowScore, setTutorRecommendBelowScore] = useState(
    settings.tutorRecommendBelowScore ?? BROKER_DEFAULTS.tutorRecommendBelowScore
  );

  const PAGE_SIZE = 30;

  const loadSessions = useCallback(
    async (append = false, cursor: QueryDocumentSnapshot | null = null) => {
      if (!isAdmin) return;
      if (append) setLoadingMore(true);
      else setLoading(true);
      try {
        const q = cursor
          ? query(
              collection(db, 'brokerSessions'),
              orderBy('dateKey', 'desc'),
              startAfter(cursor),
              limit(PAGE_SIZE)
            )
          : query(collection(db, 'brokerSessions'), orderBy('dateKey', 'desc'), limit(PAGE_SIZE));
        const snap = await getDocs(q);
        const batch = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<BrokerSession, 'id'>),
        }));
        setLastDoc(snap.docs[snap.docs.length - 1] || null);
        setHasMore(snap.docs.length === PAGE_SIZE);
        setSessions((prev) => (append ? [...prev, ...batch] : batch));
      } catch (err) {
        console.warn('Could not load ordered brokerSessions:', err);
        setBanner({ type: 'err', text: 'Could not load student broker sessions.' });
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [isAdmin]
  );

  useEffect(() => {
    void loadSessions(false, null);
  }, [loadSessions]);

  const handleSavePlans = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingCfg(true);
    setBanner(null);
    try {
      const next: LearningSettings = {
        ...settings,
        retentionDays,
        freeDailyAssessments,
        premiumDailyAssessments,
        premiumPriceEtb,
        tutorRecommendBelowScore,
      };
      await saveLearningSettingsDoc(user, next);
      onSavedSettings(next);
      setBanner({ type: 'ok', text: 'Broker plans, retention period, and tutor threshold saved.' });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'learningSettings/config');
      setBanner({ type: 'err', text: 'Could not save broker configuration.' });
    } finally {
      setSavingCfg(false);
    }
  };

  const handlePurgeExpired = async () => {
    setPurging(true);
    setBanner(null);
    try {
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - retentionDays);
      const cutoffKey = cutoff.toISOString().slice(0, 10);
      const expired = sessions.filter((s) => s.dateKey && s.dateKey < cutoffKey);
      for (const s of expired) {
        await deleteDoc(doc(db, 'brokerSessions', s.id));
      }
      setBanner({
        type: 'ok',
        text:
          expired.length > 0
            ? `Removed ${expired.length} session record(s) older than ${retentionDays} days.`
            : `No loaded sessions are older than ${retentionDays} days (${cutoffKey}).`,
      });
      await loadSessions(false, null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'brokerSessions');
      setBanner({ type: 'err', text: 'Failed to purge expired sessions.' });
    } finally {
      setPurging(false);
    }
  };

  const usageStats = useMemo(() => {
    const byPlatform = new Map<string, { sessions: number; estMin: number; scores: number[] }>();
    for (const s of sessions) {
      const entry = byPlatform.get(s.platformName) || { sessions: 0, estMin: 0, scores: [] };
      entry.sessions += 1;
      entry.estMin += Number(s.estimatedMinutes) || 0;
      if (s.status === 'completed') entry.scores.push(Number(s.assessmentScore) || 0);
      byPlatform.set(s.platformName, entry);
    }
    return Array.from(byPlatform.entries())
      .map(([platform, data]) => ({
        platform,
        sessions: data.sessions,
        estMin: data.estMin,
        avgScore:
          data.scores.length > 0
            ? Math.round(data.scores.reduce((a, b) => a + b, 0) / data.scores.length)
            : null,
      }))
      .sort((a, b) => b.sessions - a.sessions);
  }, [sessions]);

  const maxUsage = Math.max(1, ...usageStats.map((u) => u.sessions));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#1D4ED8]" />
            <span>Broker Sessions, Usage Stats &amp; Plans</span>
          </h4>
          <p className="text-xs text-slate-500 mt-0.5">
            Monitor student evaluations, platform demand, Free/Premium tiers, and storage-saving retention cleanup.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {sessions.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const safeCell = (val: unknown): string => {
                  const raw = String(val ?? '').replace(/\r?\n/g, ' ');
                  const guarded = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
                  return `"${guarded.replace(/"/g, '""')}"`;
                };
                const headers = [
                  'Date',
                  'Student Email',
                  'Platform',
                  'Grade',
                  'Subject',
                  'Topic',
                  'Est. Minutes',
                  'Score (%)',
                  'Correct',
                  'Total Qs',
                  'Band',
                  'Weak Areas',
                  'Status',
                ];
                const rows = sessions.map((s) =>
                  [
                    s.dateKey,
                    s.userEmail || s.ownerId,
                    s.platformName,
                    s.gradeLevel,
                    s.subject,
                    s.topic,
                    s.estimatedMinutes,
                    s.assessmentScore,
                    s.correctCount,
                    s.totalQuestions,
                    s.performanceBand,
                    (s.weakAreas || []).join('; '),
                    s.status,
                  ]
                    .map(safeCell)
                    .join(',')
                );
                const csv = [headers.join(','), ...rows].join('\n');
                const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `birhan-broker-sessions-${new Date().toISOString().slice(0, 10)}.csv`;
                a.click();
                URL.revokeObjectURL(url);
              }}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          )}
          <button
            type="button"
            disabled={purging}
            onClick={handlePurgeExpired}
            className="px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {purging ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Database className="w-3.5 h-3.5" />}
            <span>Purge &gt;{retentionDays}d</span>
          </button>
          <button
            type="button"
            onClick={() => void loadSessions(false, null)}
            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      <StatusBanner banner={banner} onClose={() => setBanner(null)} />

      {/* Plans & Retention Settings */}
      <form
        onSubmit={handleSavePlans}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5 space-y-4"
      >
        <h5 className="text-sm font-semibold text-slate-900 dark:text-white">
          Free / Premium Packages &amp; Data Retention
        </h5>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Retention (days)</label>
            <input
              type="number"
              min={7}
              max={365}
              value={retentionDays}
              onChange={(e) => setRetentionDays(Number(e.target.value))}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Free Checks / day</label>
            <input
              type="number"
              min={1}
              max={20}
              value={freeDailyAssessments}
              onChange={(e) => setFreeDailyAssessments(Number(e.target.value))}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Premium Checks / day</label>
            <input
              type="number"
              min={5}
              max={100}
              value={premiumDailyAssessments}
              onChange={(e) => setPremiumDailyAssessments(Number(e.target.value))}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Premium Price (ETB)</label>
            <input
              type="number"
              min={0}
              max={10000}
              value={premiumPriceEtb}
              onChange={(e) => setPremiumPriceEtb(Number(e.target.value))}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Tutor Suggest &lt; %</label>
            <input
              type="number"
              min={20}
              max={90}
              value={tutorRecommendBelowScore}
              onChange={(e) => setTutorRecommendBelowScore(Number(e.target.value))}
              className={inputCls}
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingCfg}
            className="px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {savingCfg ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>Save Broker Settings</span>
          </button>
        </div>
      </form>

      {/* Platform Usage Breakdown */}
      {usageStats.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5 space-y-3">
          <h5 className="text-sm font-semibold text-slate-900 dark:text-white">
            Platform Usage Statistics
          </h5>
          <div className="space-y-3">
            {usageStats.map((u) => (
              <div key={u.platform} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-900 dark:text-white">{u.platform}</span>
                  <span className="text-slate-500 tabular-nums">
                    {u.sessions} sessions · {u.estMin}m est.
                    {u.avgScore !== null ? ` · avg ${u.avgScore}%` : ''}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-[#1D4ED8]"
                    style={{ width: `${Math.max(4, Math.round((u.sessions / maxUsage) * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Paginated Sessions Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-900 dark:text-white">
            Student Learning Sessions ({sessions.length} loaded)
          </span>
          <span className="text-slate-500">Paginated · 30 per batch</span>
        </div>
        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">Loading sessions...</div>
        ) : sessions.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">No external learning sessions recorded yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-900/50 text-slate-500 uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-2.5 px-4">Student</th>
                  <th className="py-2.5 px-4">Platform</th>
                  <th className="py-2.5 px-4">Grade · Subject · Topic</th>
                  <th className="py-2.5 px-4">Est. Time</th>
                  <th className="py-2.5 px-4">Score / Band</th>
                  <th className="py-2.5 px-4">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {sessions.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300 truncate max-w-[160px]">
                      {s.userEmail || s.ownerId.slice(0, 8)}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                      {s.platformName}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">
                      {s.gradeLevel} · {s.subject} — {s.topic}
                    </td>
                    <td className="py-2.5 px-4 tabular-nums whitespace-nowrap">{s.estimatedMinutes}m</td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      {s.status === 'completed' ? (
                        <span
                          className={`inline-block px-2 py-0.5 rounded border text-[11px] font-medium ${getPerformanceBandStyles(
                            s.performanceBand
                          )}`}
                        >
                          {s.assessmentScore}% · {s.performanceBand}
                        </span>
                      ) : (
                        <span className="text-slate-400">{s.status}</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 tabular-nums text-slate-500 whitespace-nowrap">{s.dateKey}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {hasMore && (
          <div className="p-3 border-t border-slate-100 dark:border-slate-800 text-center">
            <button
              type="button"
              disabled={loadingMore}
              onClick={() => void loadSessions(true, lastDoc)}
              className="px-4 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
            >
              {loadingMore ? 'Loading...' : 'Load More Sessions'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
