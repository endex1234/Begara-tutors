import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Bookmark,
  BookMarked,
  BookOpen,
  CalendarRange,
  Check,
  CheckCircle2,
  CheckSquare,
  Compass,
  Copy,
  Download,
  FileText,
  GraduationCap,
  HelpCircle,
  Layers,
  Lightbulb,
  Loader2,
  Lock,
  LogIn,
  PenTool,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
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
  type FlashcardItem,
  type GradeLevel,
  type Language,
  type QuizQuestion,
  type SavedStudyItem,
  type StudyGoal,
  type StudyMaterial,
  type StudyMode,
} from '../types';
import { DiagnosticRoadmapPanel } from './DiagnosticRoadmapPanel';
import { FlashcardsPanel } from './FlashcardsPanel';
import { GlossaryCheatSheet } from './GlossaryCheatSheet';
import { InteractiveQuizPanel } from './InteractiveQuizPanel';
import { NationalExamHub } from './NationalExamHub';
import { StudyGoalsBar } from './StudyGoalsBar';
import { StudyTimerWidget } from './StudyTimerWidget';
import { SubjectMasteryHeatmap } from './SubjectMasteryHeatmap';
import { WhiteboardPanel } from './WhiteboardPanel';
import { isSpeechSupported, speakText, stopSpeaking } from '../utils/speech';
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
  savedItems?: SavedStudyItem[];
  studyGoal?: StudyGoal | null;
  onSignIn: () => void;
  onRefreshMaterials: () => void;
  onRefreshSavedItems?: () => void;
  onRefreshStudyGoal?: () => void;
  onBack?: () => void;
}

const MAX_CHATBOT_UPLOADS = 2;

const inputClass =
  'w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/25 focus:border-[#1D4ED8] transition-colors';

export const LearnOnlineSection: React.FC<LearnOnlineSectionProps> = ({
  t,
  lang,
  user,
  isAdmin,
  materials,
  loadingMaterials,
  savedItems = [],
  studyGoal = null,
  onSignIn,
  onRefreshMaterials,
  onRefreshSavedItems,
  onRefreshStudyGoal,
  onBack,
}) => {
  const [sectionView, setSectionView] = useState<'library' | 'exam' | 'diagnostic' | 'whiteboard' | 'glossary'>('library');
  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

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
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [flashcards, setFlashcards] = useState<FlashcardItem[]>([]);
  const [lessonMinutes, setLessonMinutes] = useState<60 | 90 | 120>(90);
  const [savingItem, setSavingItem] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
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
    setQuizQuestions([]);
    setFlashcards([]);
    setSavedNotice(null);
    setStudyError(null);
    setStudyMode('notes');
  };

  const upsertStudyGoalActivity = async (activity: 'quiz' | 'exam' | 'hint') => {
    if (!user) return;
    const today = new Date().toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    const ref = doc(db, 'studyGoals', user.uid);
    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          ownerId: user.uid,
          weeklyQuizTarget: 5,
          currentStreak: 1,
          longestStreak: 1,
          lastStudyDate: today,
          totalQuizzesCompleted: activity === 'quiz' ? 1 : 0,
          totalExamsCompleted: activity === 'exam' ? 1 : 0,
          totalHintsUsed: activity === 'hint' ? 1 : 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        const data = snap.data() as Partial<StudyGoal>;
        const prevDate = data.lastStudyDate || '';
        const prevStreak = Number(data.currentStreak) || 0;
        const nextStreak =
          prevDate === today
            ? Math.max(1, prevStreak)
            : prevDate === yesterday
              ? prevStreak + 1
              : 1;
        const nextLongest = Math.max(Number(data.longestStreak) || 0, nextStreak);
        await updateDoc(ref, {
          weeklyQuizTarget: Math.max(1, Math.min(50, Math.round(Number(data.weeklyQuizTarget) || 5))),
          currentStreak: Math.min(3650, Math.round(nextStreak)),
          longestStreak: Math.min(3650, Math.round(nextLongest)),
          lastStudyDate: today,
          totalQuizzesCompleted: Math.min(
            10000,
            Math.round((Number(data.totalQuizzesCompleted) || 0) + (activity === 'quiz' ? 1 : 0))
          ),
          totalExamsCompleted: Math.min(
            10000,
            Math.round((Number(data.totalExamsCompleted) || 0) + (activity === 'exam' ? 1 : 0))
          ),
          totalHintsUsed: Math.min(
            10000,
            Math.round((Number(data.totalHintsUsed) || 0) + (activity === 'hint' ? 1 : 0))
          ),
          updatedAt: serverTimestamp(),
        });
      }
      onRefreshStudyGoal?.();
    } catch {
      // Non-blocking streak update
    }
  };

  const handleUpdateQuizTarget = async (newTarget: number) => {
    if (!user) return;
    const clamped = Math.max(1, Math.min(50, Math.round(newTarget)));
    const ref = doc(db, 'studyGoals', user.uid);
    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          ownerId: user.uid,
          weeklyQuizTarget: clamped,
          currentStreak: 0,
          longestStreak: 0,
          lastStudyDate: '',
          totalQuizzesCompleted: 0,
          totalExamsCompleted: 0,
          totalHintsUsed: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(ref, {
          weeklyQuizTarget: clamped,
          updatedAt: serverTimestamp(),
        });
      }
      onRefreshStudyGoal?.();
    } catch {
      // Ignore transient errors
    }
  };

  const runStudyBot = async (targetMode: StudyMode, overridePrompt?: string) => {
    const promptToSend = (overridePrompt ?? studentPrompt).trim();
    if ((targetMode === 'qa' || targetMode === 'hint') && !promptToSend && !localStudyFile && !customNotes.trim() && !selectedMaterial) {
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
          durationMinutes: targetMode === 'lesson_plan' ? lessonMinutes : undefined,
          contextQuestions:
            targetMode === 'answers' ? resultsByMode.questions || '' : '',
          lang,
          materialId: selectedMaterial?.id || '',
          fileDataUrl: resolvedFileDataUrl,
        }),
      });

      const payload = (await response.json()) as {
        output?: string;
        quiz?: QuizQuestion[];
        cards?: FlashcardItem[];
        error?: string;
      };
      if (!response.ok) {
        throw new Error(payload.error || 'Unable to generate study response.');
      }

      if (targetMode === 'quiz') {
        if (!Array.isArray(payload.quiz) || payload.quiz.length === 0) {
          throw new Error('Could not generate interactive quiz questions. Please try again.');
        }
        setQuizQuestions(payload.quiz);
        setSavedNotice(null);
      } else if (targetMode === 'flashcards') {
        if (!Array.isArray(payload.cards) || payload.cards.length === 0) {
          throw new Error('Could not generate flashcards right now. Please try again.');
        }
        setFlashcards(payload.cards);
        setSavedNotice(null);
      } else {
        if (!payload.output) {
          throw new Error('Unable to generate study response.');
        }
        setResultsByMode((prev) => ({
          ...prev,
          [targetMode]: payload.output,
        }));
        if (targetMode === 'hint' && user) {
          upsertStudyGoalActivity('hint');
        }
      }
    } catch (err) {
      setStudyError(
        err instanceof Error ? err.message : 'Unable to reach the Study AI bot.'
      );
    } finally {
      setStudyLoading(false);
    }
  };

  const handleSaveStudyItem = async (
    kind: 'bookmark' | 'quiz' | 'exam' | 'hint',
    content: string,
    score = 0,
    totalQuestions = 0,
    overrideMeta?: { gradeLevel: GradeLevel; subject: string; title: string }
  ) => {
    if (!user) {
      setStudyError(t.learnSignInToSave);
      return;
    }
    const activeGrade = overrideMeta?.gradeLevel || (selectedMaterial ? selectedMaterial.gradeLevel : customGrade);
    const activeSubject = overrideMeta?.subject || (selectedMaterial ? selectedMaterial.subject : customSubject);
    const activeTitle =
      overrideMeta?.title ||
      (selectedMaterial
        ? `${selectedMaterial.chapterLabel}: ${selectedMaterial.title}`
        : customTopic.trim() || `${activeSubject} (${activeGrade})`);

    setSavingItem(true);
    setStudyError(null);
    const itemId = generateSafeId('save');
    try {
      await setDoc(doc(db, 'savedStudyItems', itemId), {
        ownerId: user.uid,
        kind,
        title: activeTitle.slice(0, 160),
        gradeLevel: activeGrade,
        subject: activeSubject.slice(0, 80),
        content: content.slice(0, 6000),
        score: Math.max(0, Math.min(50, Math.round(score))),
        totalQuestions: Math.max(0, Math.min(50, Math.round(totalQuestions))),
        createdAt: serverTimestamp(),
      });
      setSavedNotice(kind);
      if (kind === 'quiz' || kind === 'exam') {
        await upsertStudyGoalActivity(kind);
      }
      onRefreshSavedItems?.();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `savedStudyItems/${itemId}`);
    } finally {
      setSavingItem(false);
    }
  };

  const handleDeleteSavedItem = async (itemId: string) => {
    try {
      await deleteDoc(doc(db, 'savedStudyItems', itemId));
      onRefreshSavedItems?.();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `savedStudyItems/${itemId}`);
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
    { id: 'flashcards', label: t.flashcardsTab, icon: <Layers className="w-3.5 h-3.5" /> },
    { id: 'quiz', label: t.learnTabQuiz, icon: <Award className="w-3.5 h-3.5" /> },
    { id: 'questions', label: t.learnTabQuestions, icon: <HelpCircle className="w-3.5 h-3.5" /> },
    { id: 'answers', label: t.learnTabAnswers, icon: <CheckSquare className="w-3.5 h-3.5" /> },
    { id: 'hint', label: t.homeworkHintTab, icon: <Lightbulb className="w-3.5 h-3.5" /> },
    { id: 'lesson_plan', label: t.lessonPlanTab, icon: <CalendarRange className="w-3.5 h-3.5" /> },
    { id: 'qa', label: t.learnTabQa, icon: <Sparkles className="w-3.5 h-3.5" /> },
  ];

  const handleToggleSpeech = (text: string) => {
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
      return;
    }
    const started = speakText(text, lang, () => setIsSpeaking(false));
    setIsSpeaking(started);
  };

  const activeOutput = resultsByMode[studyMode];

  return (
    <section id="learn-online" className="py-10 lg:py-14 bg-[#F8FAFC] dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {onBack && (
          <div className="pb-6 mb-6 border-b border-slate-200/80 dark:border-slate-800/80">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{t.backToHome}</span>
            </button>
          </div>
        )}

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div className="space-y-2 max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 tracking-tight text-balance">
              {t.learnTitle}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
              {t.learnSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start shrink-0">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800/80 rounded-xl border border-slate-200/90 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setSectionView('library')}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                  sectionView === 'library'
                    ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Textbook &amp; AI</span>
              </button>
              <button
                type="button"
                onClick={() => setSectionView('exam')}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                  sectionView === 'exam'
                    ? 'bg-white dark:bg-[#111827] text-[#1D4ED8] dark:text-blue-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span>{t.examHubTab}</span>
              </button>
              <button
                type="button"
                onClick={() => setSectionView('diagnostic')}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                  sectionView === 'diagnostic'
                    ? 'bg-white dark:bg-[#111827] text-[#1D4ED8] dark:text-blue-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Diagnostic</span>
              </button>
              <button
                type="button"
                onClick={() => setSectionView('whiteboard')}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                  sectionView === 'whiteboard'
                    ? 'bg-white dark:bg-[#111827] text-[#1D4ED8] dark:text-blue-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <PenTool className="w-3.5 h-3.5" />
                <span>Whiteboard</span>
              </button>
              <button
                type="button"
                onClick={() => setSectionView('glossary')}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                  sectionView === 'glossary'
                    ? 'bg-white dark:bg-[#111827] text-[#1D4ED8] dark:text-blue-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <BookMarked className="w-3.5 h-3.5" />
                <span>{t.glossaryHubTab}</span>
              </button>
            </div>

            {isAdmin && sectionView === 'library' && (
              <button
                type="button"
                onClick={() => setShowUploadForm((prev) => !prev)}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] transition-colors shrink-0"
              >
                {showUploadForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                <span>{showUploadForm ? t.chatCancelBtn : t.learnUploadBtn}</span>
              </button>
            )}
          </div>
        </div>

        <div className="mb-6 space-y-4">
          <StudyGoalsBar
            t={t}
            goal={studyGoal}
            savedItems={savedItems}
            isSignedIn={Boolean(user)}
            onUpdateTarget={handleUpdateQuizTarget}
          />
          <SubjectMasteryHeatmap t={t} savedItems={savedItems} />
          <StudyTimerWidget t={t} />
        </div>

        {sectionView === 'glossary' ? (
          <GlossaryCheatSheet t={t} lang={lang} />
        ) : sectionView === 'diagnostic' ? (
          <DiagnosticRoadmapPanel
            lang={lang}
            canSave={Boolean(user)}
            onRequireSignIn={onSignIn}
            onSaveRoadmap={async ({ title, gradeLevel, subject, content, score, totalQuestions }) => {
              await handleSaveStudyItem('quiz', content, score, totalQuestions, {
                gradeLevel,
                subject,
                title,
              });
            }}
          />
        ) : sectionView === 'whiteboard' ? (
          <WhiteboardPanel
            onSendToHints={(dataUrl) => {
              if (!user) {
                onSignIn();
                return;
              }
              setSelectedMaterial(null);
              setLocalStudyFile({
                fileName: 'whiteboard-work.jpg',
                mimeType: 'image/jpeg',
                dataUrl,
                chunks: [],
                originalSizeBytes: Math.round(dataUrl.length * 0.75),
              });
              setStudyMode('hint');
              setStudentPrompt('Please review the work drawn on my whiteboard and give me step-by-step hints.');
              setSectionView('library');
            }}
          />
        ) : sectionView === 'exam' ? (
          <NationalExamHub
            t={t}
            lang={lang}
            isSignedIn={Boolean(user)}
            onSaveExamResult={async ({ gradeLevel, subject, title, score, totalQuestions, weakTopics }) => {
              const summary = `National Exam Mock (${score}/${totalQuestions}). Weak topics: ${
                weakTopics.length > 0 ? weakTopics.join(', ') : 'None — Great job!'
              }`;
              await handleSaveStudyItem('exam', summary, score, totalQuestions, {
                gradeLevel,
                subject,
                title,
              });
            }}
          />
        ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Ethiopian Textbook Library */}
          <div className="lg:col-span-5 space-y-4">
            {isAdmin && showUploadForm && (
              <form
                onSubmit={handleCreateMaterial}
                className="bg-white dark:bg-[#111827] border border-blue-200 dark:border-blue-800/80 rounded-2xl p-5 shadow-xs space-y-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                    {t.learnUploadBtn}
                  </h3>
                  <span className="text-[11px] font-medium text-[#1D4ED8] dark:text-blue-400">Max 3 MB / unit</span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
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
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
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
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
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
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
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
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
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
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t.learnTextbookFileLabel}
                  </label>
                  <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs bg-[#F8FAFC] dark:bg-[#0B1120] border border-dashed border-slate-300 dark:border-slate-700 rounded-xl cursor-pointer hover:border-[#1D4ED8] dark:hover:border-blue-500 transition-colors">
                    <span className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 truncate">
                      <Upload className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400 shrink-0" />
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
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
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
                    className="px-3.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                  >
                    {t.chatCancelBtn}
                  </button>
                  <button
                    type="submit"
                    disabled={uploading}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] disabled:opacity-50 transition-colors"
                  >
                    {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                    <span>{uploading ? t.submitting : t.learnSaveChapterBtn}</span>
                  </button>
                </div>
              </form>
            )}

            <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  {t.learnLibraryTitle}{' '}
                  <span className="font-mono-nums text-xs text-slate-500 dark:text-slate-400 font-medium">
                    ({filteredMaterials.length})
                  </span>
                </h3>
              </div>

              {libraryFeedback && (
                <div
                  className={`p-3 rounded-xl border flex items-start gap-2 text-xs ${
                    libraryFeedback.type === 'error'
                      ? 'bg-red-50 dark:bg-red-950/45 border-red-200 dark:border-red-900/70 text-red-900 dark:text-red-200'
                      : 'bg-blue-50 dark:bg-blue-950/45 border-blue-200 dark:border-blue-800/80 text-blue-950 dark:text-blue-100'
                  }`}
                >
                  {libraryFeedback.type === 'error' ? (
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400 shrink-0 mt-0.5" />
                  )}
                  <span>{libraryFeedback.text}</span>
                </div>
              )}

              <div className="space-y-2.5">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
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
                <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[#1D4ED8] dark:text-blue-400" />
                  Loading textbook chapters...
                </div>
              ) : filteredMaterials.length === 0 ? (
                <div className="p-6 bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800/80 rounded-xl text-center space-y-1.5">
                  <BookOpen className="w-6 h-6 text-[#1D4ED8] dark:text-blue-400 mx-auto" />
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">{t.learnEmptyLibrary}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{t.learnEmptyHint}</p>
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
                            ? 'bg-blue-50/70 dark:bg-blue-950/45 border-[#1D4ED8]'
                            : 'bg-[#F8FAFC] dark:bg-[#0B1120] border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-[11px] font-semibold text-[#1D4ED8] dark:text-blue-400 flex flex-wrap items-center gap-1.5">
                              <span>{formatGradeLabel(item.gradeLevel, lang)}</span>
                              <span aria-hidden="true" className="text-slate-300">·</span>
                              <span>{item.subject}</span>
                              <span aria-hidden="true" className="text-slate-300">·</span>
                              <span>{item.chapterLabel}</span>
                            </div>
                            <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5 leading-snug">
                              {item.title}
                            </h4>
                          </div>
                          {isAdmin && (
                            <button
                              type="button"
                              disabled={deletingId === item.id}
                              onClick={() => handleDeleteMaterial(item)}
                              className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-red-600 dark:hover:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors shrink-0"
                              title="Delete chapter"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        {item.summaryNotes && (
                          <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                            {item.summaryNotes}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          <button
                            type="button"
                            onClick={() => handleSelectMaterialForStudy(item)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                              isSelected
                                ? 'bg-[#1D4ED8] text-white'
                                : 'bg-white dark:bg-[#111827] text-[#1D4ED8] dark:text-blue-400 border border-[#1D4ED8]/40 hover:bg-blue-50 dark:hover:bg-blue-950/60'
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
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors"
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
          <div className="lg:col-span-7 bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800/80 pb-4">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[#1D4ED8] dark:text-blue-400" />
                  <span>{t.learnBotTitle}</span>
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{t.learnBotSubtitle}</p>
              </div>
              {selectedMaterial && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMaterial(null);
                    setResultsByMode({});
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                >
                  <X className="w-3 h-3" />
                  <span>Switch to Custom Topic</span>
                </button>
              )}
            </div>

            {/* Active Source Context */}
            {selectedMaterial ? (
              <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/45 border border-blue-200 dark:border-blue-800/80 space-y-1.5">
                <div className="text-[11px] font-semibold text-[#1D4ED8] dark:text-blue-400">
                  {formatGradeLabel(selectedMaterial.gradeLevel, lang)} · {selectedMaterial.subject} ·{' '}
                  {selectedMaterial.chapterLabel}
                </div>
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{selectedMaterial.title}</p>
                {selectedMaterial.hasFile && (
                  <p className="text-xs text-slate-600 dark:text-slate-400 inline-flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-blue-400" />
                    <span>{selectedMaterial.fileName}</span>
                  </p>
                )}
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800/80 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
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
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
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
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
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
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                        {t.learnLocalFileLabel}
                      </label>
                      {user && (
                        <span
                          className={`font-mono-nums text-[11px] font-semibold ${
                            uploadsUsed >= MAX_CHATBOT_UPLOADS
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-[#1D4ED8] dark:text-blue-400'
                          }`}
                        >
                          {loadingQuota ? '...' : `${uploadsUsed} / ${MAX_CHATBOT_UPLOADS}`}{' '}
                          {t.learnUploadsUsedLabel}
                        </span>
                      )}
                    </div>
                    {user ? (
                      uploadsUsed >= MAX_CHATBOT_UPLOADS && !localStudyFile ? (
                        <div className="flex items-center gap-2 px-3 py-2 text-xs bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 rounded-xl text-amber-900 dark:text-amber-200">
                          <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>{t.learnUploadLimitReached}</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <label
                            className={`flex-1 flex items-center gap-2 px-3 py-2 text-xs bg-white dark:bg-[#111827] border border-dashed rounded-xl truncate ${
                              recordingUpload || uploadsUsed >= MAX_CHATBOT_UPLOADS
                                ? 'border-slate-200 dark:border-slate-800 opacity-65 cursor-not-allowed'
                                : 'border-slate-300 dark:border-slate-700 cursor-pointer hover:border-[#1D4ED8] dark:hover:border-blue-500'
                            }`}
                          >
                            {recordingUpload ? (
                              <Loader2 className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-blue-400 animate-spin shrink-0" />
                            ) : (
                              <Upload className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-blue-400 shrink-0" />
                            )}
                            <span className="truncate text-slate-700 dark:text-slate-300">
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
                              className="p-2 text-slate-400 dark:text-slate-500 hover:text-red-600 dark:hover:text-red-400 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]"
                              title="Remove file"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )
                    ) : (
                      <div className="flex items-center justify-between gap-2 px-3 py-2 text-xs bg-white dark:bg-[#111827] border border-amber-200 dark:border-amber-800/70 rounded-xl">
                        <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300 min-w-0">
                          <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span className="truncate">{t.learnSignInToUpload}</span>
                        </span>
                        <button
                          type="button"
                          onClick={onSignIn}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors shrink-0"
                        >
                          <LogIn className="w-3 h-3" />
                          <span>{t.learnSignInUploadBtn}</span>
                        </button>
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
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
                    className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-2.5 text-xs font-semibold rounded-xl border transition-colors ${
                      active
                        ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                        : 'bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/80'
                    }`}
                  >
                    {tab.icon}
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {studyMode === 'lesson_plan' && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-slate-600 dark:text-slate-400">Lesson Duration:</span>
                {([60, 90, 120] as const).map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setLessonMinutes(mins)}
                    className={`px-3 py-1 rounded-lg font-mono-nums font-semibold border transition-colors ${
                      lessonMinutes === mins
                        ? 'bg-slate-900 dark:bg-slate-700 text-white border-slate-900 dark:border-slate-600'
                        : 'bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/80'
                    }`}
                  >
                    {mins} min
                  </button>
                ))}
              </div>
            )}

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
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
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
                      : studyMode === 'flashcards'
                        ? t.flashcardsBtn
                        : studyMode === 'quiz'
                          ? t.learnGenerateQuizBtn
                          : studyMode === 'questions'
                            ? t.learnGenerateQuestionsBtn
                            : studyMode === 'answers'
                              ? t.learnGenerateAnswersBtn
                              : studyMode === 'hint'
                                ? t.homeworkHintBtn
                                : studyMode === 'lesson_plan'
                                  ? t.lessonPlanBtn
                                  : t.learnAskBtn}
                </span>
              </button>
            </div>

            {studyError && (
              <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/45 border border-red-200 dark:border-red-900/70 flex items-start gap-2.5 text-xs text-red-900 dark:text-red-200">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{studyError}</span>
              </div>
            )}

            {/* Output Area */}
            <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B1120] p-4 sm:p-5 min-h-[260px] flex flex-col justify-between gap-4">
              {studyLoading ? (
                <div className="flex-1 flex flex-col items-center justify-center py-10 text-center space-y-2">
                  <Loader2 className="w-6 h-6 text-[#1D4ED8] dark:text-blue-400 animate-spin" />
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-400">{t.learnGenerating}</p>
                </div>
              ) : studyMode === 'flashcards' && flashcards.length > 0 ? (
                <FlashcardsPanel
                  cards={flashcards}
                  title={
                    selectedMaterial
                      ? selectedMaterial.title
                      : customTopic.trim() || customSubject
                  }
                  lang={lang}
                  canSave={Boolean(user)}
                  saving={savingItem}
                  saved={savedNotice === 'bookmark'}
                  onSaveDeck={(summaryText) =>
                    handleSaveStudyItem('bookmark', summaryText)
                  }
                />
              ) : studyMode === 'quiz' && quizQuestions.length > 0 ? (
                <InteractiveQuizPanel
                  questions={quizQuestions}
                  title={
                    selectedMaterial
                      ? selectedMaterial.title
                      : customTopic.trim() || customSubject
                  }
                  canSave={Boolean(user)}
                  saving={savingItem}
                  saved={savedNotice === 'quiz'}
                  onSaveResult={(score, total, _weak, summary) =>
                    handleSaveStudyItem('quiz', summary, score, total)
                  }
                />
              ) : activeOutput ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800/80 pb-2.5">
                    <span className="text-xs font-bold text-[#1D4ED8] dark:text-blue-400 uppercase tracking-wider">
                      {modeTabs.find((m) => m.id === studyMode)?.label}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      {isSpeechSupported() && (
                        <button
                          type="button"
                          onClick={() => handleToggleSpeech(activeOutput)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg border transition-colors ${
                            isSpeaking
                              ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                              : 'text-slate-600 dark:text-slate-400 bg-white dark:bg-[#111827] border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          {isSpeaking ? (
                            <VolumeX className="w-3.5 h-3.5" />
                          ) : (
                            <Volume2 className="w-3.5 h-3.5" />
                          )}
                          <span>{isSpeaking ? t.stopReadingBtn : t.readAloudBtn}</span>
                        </button>
                      )}
                      {user && (
                        <button
                          type="button"
                          disabled={savingItem}
                          onClick={() =>
                            handleSaveStudyItem(
                              studyMode === 'hint' ? 'hint' : 'bookmark',
                              activeOutput
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8] dark:text-blue-400 bg-blue-50 dark:bg-blue-950/45 border border-blue-200 dark:border-blue-800/80 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/60 disabled:opacity-50 transition-colors"
                        >
                          <Bookmark className="w-3 h-3" />
                          <span>
                            {savedNotice === (studyMode === 'hint' ? 'hint' : 'bookmark')
                              ? t.learnSavedBadge
                              : t.learnSaveBookmarkBtn}
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleCopyOutput(studyMode)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-400 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        {copiedMode === studyMode ? (
                          <Check className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-blue-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedMode === studyMode ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {activeOutput}
                  </div>

                  {studyMode === 'questions' && (
                    <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800/80 flex justify-end">
                      <button
                        type="button"
                        onClick={() => runStudyBot('answers', '')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] transition-colors"
                      >
                        <CheckSquare className="w-3.5 h-3.5" />
                        <span>{t.learnShowAnswersForQuizBtn}</span>
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center py-10 text-center space-y-2 max-w-md mx-auto">
                  <BookOpen className="w-7 h-7 text-[#1D4ED8]/80 dark:text-blue-400/90" />
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">{t.learnReadyTitle}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{t.learnReadyHint}</p>
                </div>
              )}
            </div>

            {/* Saved Notes & Quiz History */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <Bookmark className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400" />
                  <span>{t.learnSavedHistoryTitle}</span>
                  <span className="font-mono-nums text-xs text-slate-500 dark:text-slate-400 font-medium">
                    ({savedItems.length})
                  </span>
                </h4>
                {!user && (
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline"
                  >
                    {t.signIn}
                  </button>
                )}
              </div>

              {!user || savedItems.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">{t.learnNoSavedHistory}</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {savedItems.slice(0, 6).map((item) => (
                    <div
                      key={item.id}
                      className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800/80 space-y-1.5 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold uppercase text-[#1D4ED8] dark:text-blue-400">
                            {item.kind === 'exam'
                              ? `Exam · ${item.score}/${item.totalQuestions}`
                              : item.kind === 'quiz'
                                ? `Quiz · ${item.score}/${item.totalQuestions}`
                                : item.kind === 'hint'
                                  ? 'Homework Hint'
                                  : 'Saved Note'}
                          </span>
                          <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">{item.title}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteSavedItem(item.id)}
                          className="p-1 text-slate-400 dark:text-slate-500 hover:text-red-600 dark:hover:text-red-400 rounded"
                          title="Delete saved item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-slate-600 dark:text-slate-400 line-clamp-2 whitespace-pre-wrap">
                        {item.content}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
        )}
      </div>
    </section>
  );
};
