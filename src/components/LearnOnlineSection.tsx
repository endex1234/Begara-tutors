import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  CheckSquare,
  Copy,
  Download,
  FileText,
  HelpCircle,
  Loader2,
  Lock,
  LogIn,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { formatGradeLabel, LANGUAGE_LABELS, type TranslationDict } from '../i18n/translations';
import {
  GRADE_LEVELS,
  SUBJECT_OPTIONS,
  type GradeLevel,
  type Language,
  type StudyMaterial,
  type StudyMode,
} from '../types';
import {
  cleanupStudyFileChunks,
  commitStudyFileChunks,
  downloadDocumentDataUrl,
  formatFileSize,
  generateSafeId,
  processDocumentUpload,
  reassembleStudyMaterialDataUrl,
  type ProcessedUpload,
} from '../utils/fileUpload';

interface LearnOnlineSectionProps {
  t: TranslationDict;
  lang: Language;
  user: User | null;
  isAdmin: boolean;
  materials: StudyMaterial[];
  loadingMaterials: boolean;
  onSignIn: () => void;
  onRefreshMaterials: () => void;
  onBack?: () => void;
}

const MAX_CHATBOT_UPLOADS = 2;

const inputClass =
  'w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-xl placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F766E]/25 focus:border-[#0F766E] transition-colors';

export const LearnOnlineSection: React.FC<LearnOnlineSectionProps> = ({
  t,
  lang,
  user,
  isAdmin,
  materials,
  loadingMaterials,
  onSignIn,
  onRefreshMaterials,
  onBack,
}) => {
  // Library filters
  const [filterGrade, setFilterGrade] = useState<string>('ALL');
  const [filterSubject, setFilterSubject] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Admin upload drawer state
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadGrade, setUploadGrade] = useState<GradeLevel>('Grade 8');
  const [uploadSubject, setUploadSubject] = useState<string>(SUBJECT_OPTIONS[1]);
  const [uploadChapter, setUploadChapter] = useState('Unit 1');
  const [uploadLang, setUploadLang] = useState<Language>(lang);
  const [uploadNotes, setUploadNotes] = useState('');
  const [uploadFile, setUploadFile] = useState<ProcessedUpload | null>(null);
  const [uploading, setUploading] = useState(false);
  const [libraryFeedback, setLibraryFeedback] = useState<{
    type: 'error' | 'info';
    text: string;
  } | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Study AI Bot state
  const [selectedMaterial, setSelectedMaterial] = useState<StudyMaterial | null>(null);
  const [customGrade, setCustomGrade] = useState<GradeLevel>('Grade 8');
  const [customSubject, setCustomSubject] = useState<string>('Mathematics');
  const [customTopic, setCustomTopic] = useState('');
  const [customNotes, setCustomNotes] = useState('');
  const [localStudyFile, setLocalStudyFile] = useState<ProcessedUpload | null>(null);
  const [uploadsUsed, setUploadsUsed] = useState<number>(0);
  const [loadingQuota, setLoadingQuota] = useState<boolean>(false);
  const [recordingUpload, setRecordingUpload] = useState<boolean>(false);

  const [studyMode, setStudyMode] = useState<StudyMode>('notes');
  const [studentPrompt, setStudentPrompt] = useState('');
  const [studyLoading, setStudyLoading] = useState(false);
  const [studyError, setStudyError] = useState<string | null>(null);
  const [resultsByMode, setResultsByMode] = useState<Partial<Record<StudyMode, string>>>({});
  const [copiedMode, setCopiedMode] = useState<StudyMode | null>(null);

  const filteredMaterials = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return materials.filter((item) => {
      if (filterGrade !== 'ALL' && item.gradeLevel !== filterGrade) return false;
      if (filterSubject !== 'ALL' && item.subject !== filterSubject) return false;
      if (q) {
        const hay = `${item.title} ${item.chapterLabel} ${item.subject} ${item.gradeLevel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [materials, filterGrade, filterSubject, searchQuery]);

  const handleSelectAdminFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLibraryFeedback(null);
    try {
      const processed = await processDocumentUpload(file);
      setUploadFile(processed);
    } catch (err) {
      setLibraryFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to process file.',
      });
    }
    e.target.value = '';
  };

  useEffect(() => {
    if (!user) {
      setLocalStudyFile(null);
      setUploadsUsed(0);
      setLoadingQuota(false);
      return;
    }
    let cancelled = false;
    setLoadingQuota(true);
    getDoc(doc(db, 'studyUploadUsage', user.uid))
      .then((snap) => {
        if (cancelled) return;
        const count = snap.exists() ? Number(snap.data()?.uploadCount) || 0 : 0;
        setUploadsUsed(Math.min(MAX_CHATBOT_UPLOADS, Math.max(0, count)));
      })
      .catch(() => {
        if (!cancelled) setUploadsUsed(0);
      })
      .finally(() => {
        if (!cancelled) setLoadingQuota(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleSelectLocalStudyFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!user) {
      setStudyError(t.learnSignInToUpload);
      return;
    }
    if (uploadsUsed >= MAX_CHATBOT_UPLOADS) {
      setStudyError(t.learnUploadLimitReached);
      return;
    }
    setStudyError(null);
    setRecordingUpload(true);
    try {
      const processed = await processDocumentUpload(file);
      const usageRef = doc(db, 'studyUploadUsage', user.uid);
      const latestSnap = await getDoc(usageRef);
      const currentCount = latestSnap.exists() ? Number(latestSnap.data()?.uploadCount) || 0 : 0;

      if (currentCount >= MAX_CHATBOT_UPLOADS) {
        setUploadsUsed(MAX_CHATBOT_UPLOADS);
        setStudyError(t.learnUploadLimitReached);
        return;
      }

      if (!latestSnap.exists()) {
        await setDoc(usageRef, {
          ownerId: user.uid,
          uploadCount: 1,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setUploadsUsed(1);
      } else {
        const nextCount = currentCount + 1;
        await updateDoc(usageRef, {
          uploadCount: nextCount,
          updatedAt: serverTimestamp(),
        });
        setUploadsUsed(nextCount);
      }

      setLocalStudyFile(processed);
    } catch (err) {
      setStudyError(err instanceof Error ? err.message : 'Failed to read textbook file.');
    } finally {
      setRecordingUpload(false);
    }
  };

  const handleCreateMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isAdmin) return;

    const cleanTitle = uploadTitle.trim();
    const cleanChapter = uploadChapter.trim() || 'Unit 1';
    const cleanNotes = uploadNotes.trim().slice(0, 8000);

    if (cleanTitle.length < 2) {
      setLibraryFeedback({ type: 'error', text: 'Please enter a chapter or textbook unit title.' });
      return;
    }
    if (!uploadFile && cleanNotes.length < 10) {
      setLibraryFeedback({
        type: 'error',
        text: 'Please attach a PDF/image file (up to 3 MB) or enter at least 10 characters of textbook notes.',
      });
      return;
    }

    setUploading(true);
    setLibraryFeedback(null);
    const materialId = generateSafeId('study');
    let committedChunks = false;

    try {
      if (uploadFile && uploadFile.chunks.length > 0) {
        await commitStudyFileChunks(db, {
          ownerId: user.uid,
          materialId,
          upload: uploadFile,
        });
        committedChunks = true;
      }

      await setDoc(doc(db, 'studyMaterials', materialId), {
        ownerId: user.uid,
        title: cleanTitle.slice(0, 160),
        gradeLevel: uploadGrade,
        subject: uploadSubject,
        chapterLabel: cleanChapter.slice(0, 80),
        language: uploadLang,
        summaryNotes: cleanNotes,
        fileName: uploadFile?.fileName || '',
        mimeType: uploadFile?.mimeType || '',
        fileDataUrl: uploadFile?.dataUrl || '',
        hasFile: Boolean(uploadFile),
        published: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setUploadTitle('');
      setUploadChapter('Unit 1');
      setUploadNotes('');
      setUploadFile(null);
      setShowUploadForm(false);
      setLibraryFeedback({ type: 'info', text: t.learnUploadSuccess });
      onRefreshMaterials();
    } catch (err) {
      if (committedChunks) {
        cleanupStudyFileChunks(db, materialId).catch(() => {});
      }
      handleFirestoreError(err, OperationType.CREATE, `studyMaterials/${materialId}`);
    } finally {
      setUploading(false);
    }
  };

  const handleDownloadMaterial = async (item: StudyMaterial) => {
    if (!item.hasFile || !item.fileDataUrl) return;
    setDownloadingId(item.id);
    setLibraryFeedback(null);
    try {
      const { dataUrl, chunkError } = await reassembleStudyMaterialDataUrl(
        db,
        item.id,
        item.fileDataUrl
      );
      if (chunkError) {
        setLibraryFeedback({ type: 'error', text: chunkError });
        return;
      }
      const res = downloadDocumentDataUrl(dataUrl, item.fileName || item.title);
      if (!res.ok) {
        setLibraryFeedback({ type: 'error', text: res.error });
      }
    } catch (err) {
      setLibraryFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Download failed.',
      });
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDeleteMaterial = async (item: StudyMaterial) => {
    if (!isAdmin) return;
    setDeletingId(item.id);
    setLibraryFeedback(null);
    try {
      await cleanupStudyFileChunks(db, item.id);
      await deleteDoc(doc(db, 'studyMaterials', item.id));
      if (selectedMaterial?.id === item.id) {
        setSelectedMaterial(null);
      }
      onRefreshMaterials();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `studyMaterials/${item.id}`);
    } finally {
      setDeletingId(null);
    }
  };

  const handleSelectMaterialForStudy = (item: StudyMaterial) => {
    setSelectedMaterial(item);
    setResultsByMode({});
    setStudyError(null);
    setStudyMode('notes');
  };

  const runStudyBot = async (targetMode: StudyMode, overridePrompt?: string) => {
    const promptToSend = (overridePrompt ?? studentPrompt).trim();
    if (targetMode === 'qa' && !promptToSend) {
      setStudyError(t.learnPromptRequired);
      return;
    }

    const activeGrade = selectedMaterial ? selectedMaterial.gradeLevel : customGrade;
    const activeSubject = selectedMaterial ? selectedMaterial.subject : customSubject;
    const activeTitle = selectedMaterial
      ? `${selectedMaterial.chapterLabel}: ${selectedMaterial.title}`
      : customTopic.trim() || `${activeSubject} (${activeGrade})`;
    const activeNotes = selectedMaterial
      ? selectedMaterial.summaryNotes
      : customNotes.trim();

    if (!selectedMaterial && localStudyFile && !user) {
      setStudyError(t.learnSignInToUpload);
      return;
    }

    if (
      selectedMaterial &&
      selectedMaterial.hasFile &&
      !selectedMaterial.summaryNotes.trim() &&
      !user
    ) {
      setStudyError(t.learnSignInToUpload);
      return;
    }

    setStudyMode(targetMode);
    setStudyLoading(true);
    setStudyError(null);

    try {
      let resolvedFileDataUrl = '';

      if (selectedMaterial && selectedMaterial.hasFile && selectedMaterial.fileDataUrl && user) {
        const { dataUrl, chunkError } = await reassembleStudyMaterialDataUrl(
          db,
          selectedMaterial.id,
          selectedMaterial.fileDataUrl
        );
        if (chunkError) {
          throw new Error(chunkError);
        }
        resolvedFileDataUrl = dataUrl;
      } else if (!selectedMaterial && localStudyFile && user) {
        if (localStudyFile.chunks.length > 0) {
          resolvedFileDataUrl = localStudyFile.chunks.join('');
        } else {
          resolvedFileDataUrl = localStudyFile.dataUrl;
        }
      }

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (user) {
        const idToken = await user.getIdToken();
        headers.Authorization = `Bearer ${idToken}`;
      }

      const response = await fetch('/api/learn/study', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          mode: targetMode,
          gradeLevel: activeGrade,
          subject: activeSubject,
          chapterTitle: activeTitle,
          chapterNotes: activeNotes,
          prompt: promptToSend,
          contextQuestions:
            targetMode === 'answers' ? resultsByMode.questions || '' : '',
          lang,
          materialId: selectedMaterial?.id || '',
          fileDataUrl: resolvedFileDataUrl,
        }),
      });

      const payload = (await response.json()) as { output?: string; error?: string };
      if (!response.ok || !payload.output) {
        throw new Error(payload.error || 'Unable to generate study response.');
      }

      setResultsByMode((prev) => ({
        ...prev,
        [targetMode]: payload.output,
      }));
    } catch (err) {
      setStudyError(
        err instanceof Error ? err.message : 'Unable to reach the Study AI bot.'
      );
    } finally {
      setStudyLoading(false);
    }
  };

  const handleCopyOutput = async (mode: StudyMode) => {
    const text = resultsByMode[mode];
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMode(mode);
      setTimeout(() => setCopiedMode(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const modeTabs: Array<{ id: StudyMode; label: string; icon: React.ReactNode }> = [
    { id: 'notes', label: t.learnTabNotes, icon: <BookOpen className="w-3.5 h-3.5" /> },
    { id: 'questions', label: t.learnTabQuestions, icon: <HelpCircle className="w-3.5 h-3.5" /> },
    { id: 'answers', label: t.learnTabAnswers, icon: <CheckSquare className="w-3.5 h-3.5" /> },
    { id: 'qa', label: t.learnTabQa, icon: <Sparkles className="w-3.5 h-3.5" /> },
  ];

  const activeOutput = resultsByMode[studyMode];

  return (
    <section id="learn-online" className="py-10 lg:py-14 bg-[#F8FAFC] border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {onBack && (
          <div className="pb-6 mb-6 border-b border-slate-200/80">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{t.backToHome}</span>
            </button>
          </div>
        )}

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div className="space-y-2 max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight text-balance">
              {t.learnTitle}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              {t.learnSubtitle}
            </p>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowUploadForm((prev) => !prev)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0F766E] rounded-xl hover:bg-[#115E59] transition-colors self-start shrink-0"
            >
              {showUploadForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              <span>{showUploadForm ? t.chatCancelBtn : t.learnUploadBtn}</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Ethiopian Textbook Library */}
          <div className="lg:col-span-5 space-y-4">
            {isAdmin && showUploadForm && (
              <form
                onSubmit={handleCreateMaterial}
                className="bg-white border border-emerald-200 rounded-2xl p-5 shadow-xs space-y-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-slate-900">
                    {t.learnUploadBtn}
                  </h3>
                  <span className="text-[11px] font-medium text-[#0F766E]">Max 3 MB / unit</span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t.learnChapterTitleLabel}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                    placeholder="e.g. Unit 3: Linear Equations (Ethiopian Grade 8 Math)"
                    className={inputClass}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {t.gradeLevelLabel}
                    </label>
                    <select
                      value={uploadGrade}
                      onChange={(e) => setUploadGrade(e.target.value as GradeLevel)}
                      className={inputClass}
                    >
                      {GRADE_LEVELS.map((g) => (
                        <option key={g} value={g}>
                          {formatGradeLabel(g, lang)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {t.learnUnitLabel}
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={uploadChapter}
                      onChange={(e) => setUploadChapter(e.target.value)}
                      placeholder="Unit 1 / Chapter 2"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {t.subjectsLabel}
                    </label>
                    <select
                      value={uploadSubject}
                      onChange={(e) => setUploadSubject(e.target.value)}
                      className={inputClass}
                    >
                      {SUBJECT_OPTIONS.map((subj) => (
                        <option key={subj} value={subj}>
                          {subj}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Language
                    </label>
                    <select
                      value={uploadLang}
                      onChange={(e) => setUploadLang(e.target.value as Language)}
                      className={inputClass}
                    >
                      {(Object.keys(LANGUAGE_LABELS) as Language[]).map((code) => (
                        <option key={code} value={code}>
                          {LANGUAGE_LABELS[code].native}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t.learnTextbookFileLabel}
                  </label>
                  <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs bg-[#F8FAFC] border border-dashed border-slate-300 rounded-xl cursor-pointer hover:border-[#0F766E] transition-colors">
                    <span className="inline-flex items-center gap-2 text-slate-700 truncate">
                      <Upload className="w-4 h-4 text-[#0F766E] shrink-0" />
                      <span className="truncate">
                        {uploadFile
                          ? `${uploadFile.fileName} (${formatFileSize(uploadFile.originalSizeBytes)})`
                          : 'PDF, JPG, PNG, or TXT (up to 3 MB)'}
                      </span>
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.txt,image/*"
                      onChange={handleSelectAdminFile}
                      className="hidden"
                    />
                  </label>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t.learnSummaryNotesLabel}
                  </label>
                  <textarea
                    rows={4}
                    maxLength={8000}
                    value={uploadNotes}
                    onChange={(e) => setUploadNotes(e.target.value)}
                    placeholder="Paste chapter summary, definitions, key formulas, or textbook excerpt..."
                    className={inputClass}
                  />
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowUploadForm(false)}
                    className="px-3.5 py-2 text-xs font-semibold text-slate-600 bg-slate-100 rounded-xl hover:bg-slate-200 transition-colors"
                  >
                    {t.chatCancelBtn}
                  </button>
                  <button
                    type="submit"
                    disabled={uploading}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-xl hover:bg-[#115E59] disabled:opacity-50 transition-colors"
                  >
                    {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                    <span>{uploading ? t.submitting : t.learnSaveChapterBtn}</span>
                  </button>
                </div>
              </form>
            )}

            <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold text-slate-900">
                  {t.learnLibraryTitle}{' '}
                  <span className="font-mono-nums text-xs text-slate-500 font-medium">
                    ({filteredMaterials.length})
                  </span>
                </h3>
              </div>

              {libraryFeedback && (
                <div
                  className={`p-3 rounded-xl border flex items-start gap-2 text-xs ${
                    libraryFeedback.type === 'error'
                      ? 'bg-red-50 border-red-200 text-red-900'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  }`}
                >
                  {libraryFeedback.type === 'error' ? (
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" />
                  )}
                  <span>{libraryFeedback.text}</span>
                </div>
              )}

              <div className="space-y-2.5">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t.learnSearchPlaceholder}
                    className={`${inputClass} pl-9`}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <select
                    value={filterGrade}
                    onChange={(e) => setFilterGrade(e.target.value)}
                    className={inputClass}
                  >
                    <option value="ALL">{t.filterAllGrades}</option>
                    {GRADE_LEVELS.map((g) => (
                      <option key={g} value={g}>
                        {formatGradeLabel(g, lang)}
                      </option>
                    ))}
                  </select>
                  <select
                    value={filterSubject}
                    onChange={(e) => setFilterSubject(e.target.value)}
                    className={inputClass}
                  >
                    <option value="ALL">{t.filterSubjectAll}</option>
                    {SUBJECT_OPTIONS.map((subj) => (
                      <option key={subj} value={subj}>
                        {subj}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {loadingMaterials ? (
                <div className="py-10 text-center text-xs text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[#0F766E]" />
                  Loading textbook chapters...
                </div>
              ) : filteredMaterials.length === 0 ? (
                <div className="p-6 bg-[#F8FAFC] border border-slate-200/80 rounded-xl text-center space-y-1.5">
                  <BookOpen className="w-6 h-6 text-[#0F766E] mx-auto" />
                  <p className="text-xs font-semibold text-slate-800">{t.learnEmptyLibrary}</p>
                  <p className="text-xs text-slate-500 leading-relaxed">{t.learnEmptyHint}</p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
                  {filteredMaterials.map((item) => {
                    const isSelected = selectedMaterial?.id === item.id;
                    return (
                      <div
                        key={item.id}
                        className={`p-4 rounded-xl border transition-all space-y-2.5 ${
                          isSelected
                            ? 'bg-emerald-50/70 border-[#0F766E]'
                            : 'bg-[#F8FAFC] border-slate-200/90 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-[11px] font-semibold text-[#0F766E] flex flex-wrap items-center gap-1.5">
                              <span>{formatGradeLabel(item.gradeLevel, lang)}</span>
                              <span aria-hidden="true" className="text-slate-300">·</span>
                              <span>{item.subject}</span>
                              <span aria-hidden="true" className="text-slate-300">·</span>
                              <span>{item.chapterLabel}</span>
                            </div>
                            <h4 className="text-sm font-bold text-slate-900 mt-0.5 leading-snug">
                              {item.title}
                            </h4>
                          </div>
                          {isAdmin && (
                            <button
                              type="button"
                              disabled={deletingId === item.id}
                              onClick={() => handleDeleteMaterial(item)}
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors shrink-0"
                              title="Delete chapter"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        {item.summaryNotes && (
                          <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                            {item.summaryNotes}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          <button
                            type="button"
                            onClick={() => handleSelectMaterialForStudy(item)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                              isSelected
                                ? 'bg-[#0F766E] text-white'
                                : 'bg-white text-[#0F766E] border border-[#0F766E]/40 hover:bg-emerald-50'
                            }`}
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>{isSelected ? t.learnSelectedBadge : t.learnStudyWithBotBtn}</span>
                          </button>

                          {item.hasFile && (
                            <button
                              type="button"
                              disabled={downloadingId === item.id}
                              onClick={() => handleDownloadMaterial(item)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 disabled:opacity-50 transition-colors"
                            >
                              <Download className="w-3 h-3" />
                              <span>{downloadingId === item.id ? '...' : 'PDF / File'}</span>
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

          {/* Right Column: AI Study Bot (Notes, Questions, Answers, Q&A) */}
          <div className="lg:col-span-7 bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[#0F766E]" />
                  <span>{t.learnBotTitle}</span>
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">{t.learnBotSubtitle}</p>
              </div>
              {selectedMaterial && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMaterial(null);
                    setResultsByMode({});
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors"
                >
                  <X className="w-3 h-3" />
                  <span>Switch to Custom Topic</span>
                </button>
              )}
            </div>

            {/* Active Source Context */}
            {selectedMaterial ? (
              <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
                <div className="text-[11px] font-semibold text-[#0F766E]">
                  {formatGradeLabel(selectedMaterial.gradeLevel, lang)} · {selectedMaterial.subject} ·{' '}
                  {selectedMaterial.chapterLabel}
                </div>
                <p className="text-sm font-bold text-slate-900">{selectedMaterial.title}</p>
                {selectedMaterial.hasFile && (
                  <p className="text-xs text-slate-600 inline-flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-[#0F766E]" />
                    <span>{selectedMaterial.fileName}</span>
                  </p>
                )}
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200/80 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {t.gradeLevelLabel}
                    </label>
                    <select
                      value={customGrade}
                      onChange={(e) => setCustomGrade(e.target.value as GradeLevel)}
                      className={inputClass}
                    >
                      {GRADE_LEVELS.map((g) => (
                        <option key={g} value={g}>
                          {formatGradeLabel(g, lang)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {t.subjectsLabel}
                    </label>
                    <select
                      value={customSubject}
                      onChange={(e) => setCustomSubject(e.target.value)}
                      className={inputClass}
                    >
                      {SUBJECT_OPTIONS.map((subj) => (
                        <option key={subj} value={subj}>
                          {subj}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {t.learnTopicLabel}
                    </label>
                    <input
                      type="text"
                      maxLength={140}
                      value={customTopic}
                      onChange={(e) => setCustomTopic(e.target.value)}
                      placeholder="e.g. Fractions, Photosynthesis, Verbs"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="block text-[11px] font-semibold text-slate-600">
                        {t.learnLocalFileLabel}
                      </label>
                      {user && (
                        <span
                          className={`font-mono-nums text-[11px] font-semibold ${
                            uploadsUsed >= MAX_CHATBOT_UPLOADS
                              ? 'text-amber-700'
                              : 'text-[#0F766E]'
                          }`}
                        >
                          {loadingQuota ? '...' : `${uploadsUsed} / ${MAX_CHATBOT_UPLOADS}`}{' '}
                          {t.learnUploadsUsedLabel}
                        </span>
                      )}
                    </div>
                    {user ? (
                      uploadsUsed >= MAX_CHATBOT_UPLOADS && !localStudyFile ? (
                        <div className="flex items-center gap-2 px-3 py-2 text-xs bg-amber-50/70 border border-amber-200 rounded-xl text-amber-900">
                          <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>{t.learnUploadLimitReached}</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <label
                            className={`flex-1 flex items-center gap-2 px-3 py-2 text-xs bg-white border border-dashed rounded-xl truncate ${
                              recordingUpload || uploadsUsed >= MAX_CHATBOT_UPLOADS
                                ? 'border-slate-200 opacity-65 cursor-not-allowed'
                                : 'border-slate-300 cursor-pointer hover:border-[#0F766E]'
                            }`}
                          >
                            {recordingUpload ? (
                              <Loader2 className="w-3.5 h-3.5 text-[#0F766E] animate-spin shrink-0" />
                            ) : (
                              <Upload className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                            )}
                            <span className="truncate text-slate-700">
                              {localStudyFile
                                ? `${localStudyFile.fileName} (${formatFileSize(localStudyFile.originalSizeBytes)})`
                                : 'Attach chapter PDF or photo (<=3 MB)'}
                            </span>
                            <input
                              type="file"
                              accept=".pdf,.txt,image/*"
                              disabled={recordingUpload || uploadsUsed >= MAX_CHATBOT_UPLOADS}
                              onChange={handleSelectLocalStudyFile}
                              className="hidden"
                            />
                          </label>
                          {localStudyFile && (
                            <button
                              type="button"
                              onClick={() => setLocalStudyFile(null)}
                              className="p-2 text-slate-400 hover:text-red-600 rounded-lg border border-slate-200 bg-white"
                              title="Remove file"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )
                    ) : (
                      <div className="flex items-center justify-between gap-2 px-3 py-2 text-xs bg-white border border-amber-200 rounded-xl">
                        <span className="inline-flex items-center gap-1.5 text-slate-700 min-w-0">
                          <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span className="truncate">{t.learnSignInToUpload}</span>
                        </span>
                        <button
                          type="button"
                          onClick={onSignIn}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] transition-colors shrink-0"
                        >
                          <LogIn className="w-3 h-3" />
                          <span>{t.learnSignInUploadBtn}</span>
                        </button>
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {t.learnPasteExcerptLabel}
                    </label>
                    <input
                      type="text"
                      maxLength={8000}
                      value={customNotes}
                      onChange={(e) => setCustomNotes(e.target.value)}
                      placeholder="Optional: paste textbook paragraph or problem..."
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Mode Selector Tabs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {modeTabs.map((tab) => {
                const active = studyMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStudyMode(tab.id)}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold rounded-xl border transition-colors ${
                      active
                        ? 'bg-[#0F766E] text-white border-[#0F766E]'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Prompt + Generate Row */}
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                maxLength={1500}
                value={studentPrompt}
                onChange={(e) => setStudentPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !studyLoading) {
                    e.preventDefault();
                    runStudyBot(studyMode);
                  }
                }}
                placeholder={
                  studyMode === 'qa'
                    ? t.learnQaPlaceholder
                    : studyMode === 'answers'
                      ? t.learnAnswersPlaceholder
                      : t.learnOptionalFocusPlaceholder
                }
                className={`${inputClass} flex-1`}
              />
              <button
                type="button"
                disabled={studyLoading}
                onClick={() => runStudyBot(studyMode)}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#0F766E] rounded-xl hover:bg-[#115E59] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                {studyLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>
                  {studyLoading
                    ? t.learnGenerating
                    : studyMode === 'notes'
                      ? t.learnGenerateNotesBtn
                      : studyMode === 'questions'
                        ? t.learnGenerateQuestionsBtn
                        : studyMode === 'answers'
                          ? t.learnGenerateAnswersBtn
                          : t.learnAskBtn}
                </span>
              </button>
            </div>

            {studyError && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-900">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{studyError}</span>
              </div>
            )}

            {/* Output Area */}
            <div className="rounded-2xl border border-slate-200/90 bg-[#F8FAFC] p-4 sm:p-5 min-h-[260px] flex flex-col justify-between gap-4">
              {studyLoading ? (
                <div className="flex-1 flex flex-col items-center justify-center py-10 text-center space-y-2">
                  <Loader2 className="w-6 h-6 text-[#0F766E] animate-spin" />
                  <p className="text-xs font-medium text-slate-600">{t.learnGenerating}</p>
                </div>
              ) : activeOutput ? (
                <>
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 pb-2.5">
                    <span className="text-xs font-bold text-[#0F766E] uppercase tracking-wider">
                      {modeTabs.find((m) => m.id === studyMode)?.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyOutput(studyMode)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors"
                    >
                      {copiedMode === studyMode ? (
                        <Check className="w-3.5 h-3.5 text-[#0F766E]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedMode === studyMode ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>

                  <div className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                    {activeOutput}
                  </div>

                  {studyMode === 'questions' && (
                    <div className="pt-2 border-t border-slate-200/80 flex justify-end">
                      <button
                        type="button"
                        onClick={() => runStudyBot('answers', '')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-xl hover:bg-[#115E59] transition-colors"
                      >
                        <CheckSquare className="w-3.5 h-3.5" />
                        <span>{t.learnShowAnswersForQuizBtn}</span>
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center py-10 text-center space-y-2 max-w-md mx-auto">
                  <BookOpen className="w-7 h-7 text-[#0F766E]/80" />
                  <p className="text-xs font-semibold text-slate-800">{t.learnReadyTitle}</p>
                  <p className="text-xs text-slate-500 leading-relaxed">{t.learnReadyHint}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
