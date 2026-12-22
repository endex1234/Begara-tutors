import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ExternalLink,
  Globe,
  GraduationCap,
  Layers,
  Loader2,
  Play,
  Printer,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  UserPlus,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  BrokerSession,
  ExternalPlatform,
  ExternalPlatformCategory,
  Language,
  LearningSettings,
  PerformanceBand,
  ReusableQuestion,
} from '../types';
import { generateSafeId } from '../utils/fileUpload';
import {
  getTodayDateKey,
  LEARNING_LANGUAGE_LABELS,
  type ServerProviderAvailability,
} from '../utils/learningConfig';
import {
  BROKER_DEFAULTS,
  buildUnderstandingSummary,
  clearActiveBrokerSessionLocal,
  computeEstimatedMinutes,
  DEFAULT_EXTERNAL_PLATFORMS,
  getPerformanceBand,
  getPerformanceBandLabel,
  getPerformanceBandStyles,
  getPlatformBrand,
  getTopicSuggestions,
  isValidBrokerHttpsUrl,
  loadActiveBrokerSessionLocal,
  PLATFORM_CATEGORY_LABELS,
  saveActiveBrokerSessionLocal,
  type ActiveBrokerSessionLocal,
  type BrokerAssessmentQuestion,
} from '../utils/brokerConfig';

interface ExternalLearningBrokerProps {
  lang: Language;
  user: User | null;
  isAdmin?: boolean;
  learningSettings: LearningSettings;
  providerStatus: ServerProviderAvailability | null;
  defaultGrade?: string;
  onRequestSignIn: () => void;
  onBookTutor: () => void;
}

interface EvaluationReport {
  sessionId: string;
  platformName: string;
  gradeLevel: string;
  subject: string;
  topic: string;
  estimatedMinutes: number;
  correctCount: number;
  incorrectCount: number;
  totalQuestions: number;
  scorePct: number;
  band: Exclude<PerformanceBand, 'none'>;
  summary: string;
  weakAreas: string[];
  questions: BrokerAssessmentQuestion[];
  answers: number[];
  reusedCount: number;
  generatedCount: number;
}

const inputCls =
  'w-full px-3 py-2 text-xs sm:text-sm bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]';

const CATEGORY_TABS: Array<{ id: 'all' | ExternalPlatformCategory; label: Record<Language, string> }> = [
  { id: 'all', label: { en: 'All Platforms', am: 'ሁሉም መድረኮች', om: 'Waltajjii Hunda', ti: 'ኩሎም መድረኻት' } },
  { id: 'ai', label: { en: 'AI Learning', am: 'AI ትምህርት', om: 'Barnoota AI', ti: 'AI ትምህርቲ' } },
  { id: 'video', label: { en: 'Video Learning', am: 'ቪዲዮ ትምህርት', om: 'Viidiyoo', ti: 'ቪድዮ' } },
  { id: 'learning', label: { en: 'Learning & Quiz', am: 'ትምህርት እና ፈተና', om: 'Barnoota & Qormaata', ti: 'ትምህርትን ፈተናን' } },
];

const JOURNEY_STEPS: Array<{ num: string; label: Record<Language, string> }> = [
  { num: '01', label: { en: 'Choose Grade & Subject', am: 'ክፍል እና ትምህርት ይምረጡ', om: 'Kutaa fi Gosa Filadhu', ti: 'ክፍልን ትምህርትን ምረጽ' } },
  { num: '02', label: { en: 'Pick Topic & Platform', am: 'ርዕስ እና መድረክ ይምረጡ', om: 'Mata duree & Waltajjii', ti: 'ርእስን መድረኽን ምረጽ' } },
  { num: '03', label: { en: 'Study in New Tab', am: 'በአዲስ ትር ይማሩ', om: 'Fuula Haaraatti Baradhu', ti: 'ኣብ ሓድሽ ታብ ተማሃር' } },
  { num: '04', label: { en: 'Evaluate Your Learning', am: 'ትምህርትዎን ይገምግሙ', om: 'Barnoota Kee Madaali', ti: 'ትምህርትኻ ገምግም' } },
];

export const ExternalLearningBroker: React.FC<ExternalLearningBrokerProps> = ({
  lang,
  user,
  isAdmin = false,
  learningSettings,
  providerStatus,
  defaultGrade,
  onRequestSignIn,
  onBookTutor,
}) => {
  const grades = learningSettings.managedGrades;
  const subjects = learningSettings.managedSubjects;

  const [platforms, setPlatforms] = useState<ExternalPlatform[]>(DEFAULT_EXTERNAL_PLATFORMS);
  const [loadingPlatforms, setLoadingPlatforms] = useState(true);
  const [sessions, setSessions] = useState<BrokerSession[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);

  // Step 1–4 learner selections
  const [selectedGrade, setSelectedGrade] = useState<string>(
    defaultGrade && grades.includes(defaultGrade) ? defaultGrade : grades.includes('Grade 8') ? 'Grade 8' : grades[0] || 'Grade 8'
  );
  const [selectedSubject, setSelectedSubject] = useState<string>(
    subjects.includes('Mathematics') ? 'Mathematics' : subjects[0] || 'Mathematics'
  );
  const [topic, setTopic] = useState<string>('Linear Equations');
  const [assessmentLang, setAssessmentLang] = useState<Language>(lang);
  const [questionCount, setQuestionCount] = useState<number>(5);
  const [categoryFilter, setCategoryFilter] = useState<'all' | ExternalPlatformCategory>('all');
  const [platformSearch, setPlatformSearch] = useState('');
  const [brokerView, setBrokerView] = useState<'platforms' | 'dashboard'>('platforms');

  // Active external learning session
  const [activeSession, setActiveSession] = useState<ActiveBrokerSessionLocal | null>(() =>
    loadActiveBrokerSessionLocal(user?.uid)
  );
  const [returnedPromptVisible, setReturnedPromptVisible] = useState(false);
  const [liveEstimatedMin, setLiveEstimatedMin] = useState<number>(1);
  const sessionLeftPageRef = useRef(false);

  // Assessment state
  const [assessOpen, setAssessOpen] = useState(false);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [assessError, setAssessError] = useState<string | null>(null);
  const [questions, setQuestions] = useState<BrokerAssessmentQuestion[]>([]);
  const [reusedCount, setReusedCount] = useState(0);
  const [generatedCount, setGeneratedCount] = useState(0);
  const [currentQIdx, setCurrentQIdx] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [savingResult, setSavingResult] = useState(false);
  const [savingToBank, setSavingToBank] = useState(false);
  const [savedToBankDone, setSavedToBankDone] = useState(false);
  const [report, setReport] = useState<EvaluationReport | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const tutorThreshold =
    learningSettings.tutorRecommendBelowScore ?? BROKER_DEFAULTS.tutorRecommendBelowScore;
  const freeDailyLimit =
    learningSettings.freeDailyAssessments ?? BROKER_DEFAULTS.freeDailyAssessments;
  const premiumDailyLimit =
    learningSettings.premiumDailyAssessments ?? BROKER_DEFAULTS.premiumDailyAssessments;
  const premiumPriceEtb =
    learningSettings.premiumPriceEtb ?? BROKER_DEFAULTS.premiumPriceEtb;
  const retentionDays = learningSettings.retentionDays ?? BROKER_DEFAULTS.retentionDays;

  useEffect(() => {
    setAssessmentLang(lang);
  }, [lang]);

  useEffect(() => {
    if (defaultGrade && grades.includes(defaultGrade)) {
      setSelectedGrade(defaultGrade);
    }
  }, [defaultGrade, grades]);

  // Keep topic suggestion synced when subject changes if topic is empty
  const topicChips = useMemo(() => getTopicSuggestions(selectedSubject), [selectedSubject]);

  // Load approved non-disabled external platforms from Firestore (fallback to the 7 default platforms)
  const loadPlatforms = useCallback(async () => {
    setLoadingPlatforms(true);
    try {
      const snap = await getDocs(
        query(
          collection(db, 'externalPlatforms'),
          where('approved', '==', true),
          where('disabled', '==', false),
          limit(40)
        )
      );
      if (snap.empty) {
        setPlatforms(DEFAULT_EXTERNAL_PLATFORMS);
      } else {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ExternalPlatform, 'id'>) }))
          .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
        setPlatforms(list);
      }
    } catch {
      // Public fallback ensures the broker remains usable out of the box
      setPlatforms(DEFAULT_EXTERNAL_PLATFORMS);
    } finally {
      setLoadingPlatforms(false);
    }
  }, []);

  const loadMySessions = useCallback(async () => {
    if (!user) {
      setSessions([]);
      return;
    }
    setLoadingSessions(true);
    try {
      const snap = await getDocs(
        query(collection(db, 'brokerSessions'), where('ownerId', '==', user.uid), limit(40))
      );
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<BrokerSession, 'id'>) }))
        .sort((a, b) => (b.startedAtIso || '').localeCompare(a.startedAtIso || ''));
      setSessions(list);
    } catch (err) {
      console.warn('Could not load broker sessions:', err);
    } finally {
      setLoadingSessions(false);
    }
  }, [user]);

  useEffect(() => {
    void loadPlatforms();
  }, [loadPlatforms]);

  useEffect(() => {
    void loadMySessions();
    setActiveSession(loadActiveBrokerSessionLocal(user?.uid));
  }, [loadMySessions, user?.uid]);

  // Browser visibility / focus tracking to record return time and estimated session duration
  useEffect(() => {
    if (!activeSession) return;
    setLiveEstimatedMin(computeEstimatedMinutes(activeSession.startedAtMs));

    const markReturned = async () => {
      if (!sessionLeftPageRef.current) return;
      sessionLeftPageRef.current = false;
      const nowMs = Date.now();
      const estMin = computeEstimatedMinutes(activeSession.startedAtMs, nowMs);
      const updated: ActiveBrokerSessionLocal = {
        ...activeSession,
        returnedAtMs: nowMs,
        estimatedMinutes: estMin,
      };
      setActiveSession(updated);
      setLiveEstimatedMin(estMin);
      setReturnedPromptVisible(true);
      saveActiveBrokerSessionLocal(updated);

      if (user) {
        try {
          await updateDoc(doc(db, 'brokerSessions', activeSession.sessionId), {
            returnedAtIso: new Date(nowMs).toISOString(),
            estimatedMinutes: estMin,
            status: 'returned',
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Best-effort metadata update; will finalize on assessment submit
        }
      }
    };

    const handleVisibility = () => {
      if (document.hidden) {
        sessionLeftPageRef.current = true;
      } else {
        void markReturned();
      }
    };
    const handleBlur = () => {
      sessionLeftPageRef.current = true;
    };
    const handleFocus = () => {
      void markReturned();
    };

    const interval = window.setInterval(() => {
      setLiveEstimatedMin(computeEstimatedMinutes(activeSession.startedAtMs));
    }, 30000);

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('focus', handleFocus);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('focus', handleFocus);
    };
  }, [activeSession, user]);

  // Filter platforms by category + search query
  const filteredPlatforms = useMemo(() => {
    const q = platformSearch.trim().toLowerCase();
    const base = platforms.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.subjects.some((s) => s.toLowerCase().includes(q))
      );
    });
    return [...base].sort((a, b) => {
      const aMatch =
        a.subjects.includes(selectedSubject) && a.grades.includes(selectedGrade) ? 1 : 0;
      const bMatch =
        b.subjects.includes(selectedSubject) && b.grades.includes(selectedGrade) ? 1 : 0;
      if (aMatch !== bMatch) return bMatch - aMatch;
      if (a.recommended !== b.recommended) return a.recommended ? -1 : 1;
      return (a.orderIndex ?? 0) - (b.orderIndex ?? 0);
    });
  }, [platforms, categoryFilter, platformSearch, selectedGrade, selectedSubject]);

  const todayEvaluationsUsed = useMemo(() => {
    const todayKey = getTodayDateKey();
    return sessions.filter((s) => s.status === 'completed' && s.dateKey === todayKey).length;
  }, [sessions]);

  const handleStartLearning = async (platform: ExternalPlatform) => {
    const cleanTopic = topic.trim().slice(0, 120) || selectedSubject;
    const targetUrl =
      platform.lessonUrl && isValidBrokerHttpsUrl(platform.lessonUrl)
        ? platform.lessonUrl
        : platform.url;

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const sessionId = generateSafeId('bsess');
    const localSession: ActiveBrokerSessionLocal = {
      sessionId,
      ownerId: user?.uid || 'guest',
      platformId: platform.id,
      platformName: platform.name,
      platformUrl: targetUrl,
      gradeLevel: selectedGrade,
      subject: selectedSubject,
      topic: cleanTopic,
      language: assessmentLang,
      startedAtMs: nowMs,
      startedAtIso: nowIso,
      estimatedMinutes: 1,
    };

    sessionLeftPageRef.current = true;
    setActiveSession(localSession);
    setLiveEstimatedMin(1);
    setReturnedPromptVisible(false);
    setReport(null);
    saveActiveBrokerSessionLocal(localSession);
    setNotice(
      lang === 'am'
        ? `${platform.name} በአዲስ ትር ተከፍቷል። ሲመለሱ "ትምህርቴን ገምግም" የሚለውን ይጫኑ።`
        : `${platform.name} opened in a new tab. When you return, click "Evaluate My Learning" to check your understanding.`
    );

    if (user) {
      try {
        await setDoc(doc(db, 'brokerSessions', sessionId), {
          ownerId: user.uid,
          userEmail: (user.email || '').slice(0, 120),
          platformId: platform.id.slice(0, 128),
          platformName: platform.name.slice(0, 80),
          gradeLevel: selectedGrade.slice(0, 24),
          subject: selectedSubject.slice(0, 60),
          topic: cleanTopic.slice(0, 120),
          language: assessmentLang,
          startedAtIso: nowIso,
          returnedAtIso: '',
          estimatedMinutes: 1,
          assessmentScore: 0,
          correctCount: 0,
          totalQuestions: 0,
          performanceBand: 'none',
          understandingSummary: '',
          weakAreas: [],
          status: 'in_progress',
          dateKey: getTodayDateKey(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        void loadMySessions();
      } catch (err) {
        console.warn('Session start log skipped:', err);
      }
    }
  };

  const handleDismissSession = () => {
    clearActiveBrokerSessionLocal();
    setActiveSession(null);
    setReturnedPromptVisible(false);
  };

  const handleStartEvaluation = async () => {
    if (!user) {
      onRequestSignIn();
      return;
    }

    // Enforce configurable daily evaluation cap for non-admin free learners
    if (!isAdmin && todayEvaluationsUsed >= freeDailyLimit) {
      setAssessOpen(true);
      setLoadingQuestions(false);
      setQuestions([]);
      setReport(null);
      setAssessError(
        `You have completed ${todayEvaluationsUsed}/${freeDailyLimit} free evaluations today. Come back tomorrow, explore the Premium Guided Plan (${premiumPriceEtb} ETB/mo for ${premiumDailyLimit}/day), or book a tutor for 1-on-1 help.`
      );
      return;
    }

    const evalGrade = activeSession?.gradeLevel || selectedGrade;
    const evalSubject = activeSession?.subject || selectedSubject;
    const evalTopic = activeSession?.topic || topic.trim() || evalSubject;
    const evalLang = activeSession?.language || assessmentLang;
    const targetCount = Math.max(5, Math.min(10, questionCount));

    setAssessOpen(true);
    setLoadingQuestions(true);
    setAssessError(null);
    setQuestions([]);
    setAnswers([]);
    setCurrentQIdx(0);
    setSavedToBankDone(false);
    setReport(null);

    try {
      // 1. Check reusable admin-approved question bank first (saves API cost & storage)
      const collected: BrokerAssessmentQuestion[] = [];
      let bankHits = 0;

      try {
        const qSnap = await getDocs(
          query(
            collection(db, 'reusableQuestions'),
            where('approved', '==', true),
            where('subject', '==', evalSubject),
            limit(20)
          )
        );
        const candidates = qSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ReusableQuestion, 'id'>) }))
          .filter((item) => {
            const topicMatch =
              item.topic.toLowerCase().includes(evalTopic.toLowerCase()) ||
              evalTopic.toLowerCase().includes(item.topic.toLowerCase());
            const gradeMatch = item.gradeLevel === evalGrade;
            return topicMatch || gradeMatch;
          })
          .sort((a, b) => {
            const scoreA =
              (a.topic.toLowerCase() === evalTopic.toLowerCase() ? 4 : 0) +
              (a.gradeLevel === evalGrade ? 2 : 0) +
              (a.language === evalLang ? 1 : 0);
            const scoreB =
              (b.topic.toLowerCase() === evalTopic.toLowerCase() ? 4 : 0) +
              (b.gradeLevel === evalGrade ? 2 : 0) +
              (b.language === evalLang ? 1 : 0);
            return scoreB - scoreA;
          });

        for (const item of candidates) {
          if (collected.length >= targetCount) break;
          collected.push({
            id: item.id,
            question: item.question,
            options: item.options,
            correctIndex: item.correctIndex,
            explanation: item.explanation,
            skillTag: item.skillTag || evalTopic,
            source: 'reusable_bank',
          });
          bankHits += 1;
        }
      } catch (bankErr) {
        console.warn('Reusable question bank read skipped:', bankErr);
      }

      // 2. If fewer than targetCount, generate remaining on demand via server AI (store: false)
      let aiHits = 0;
      const needed = targetCount - collected.length;
      if (needed > 0) {
        const aiCount = Math.max(5, Math.min(10, needed));
        const idToken = await user.getIdToken();
        const preferredProvider =
          providerStatus?.gemini === false && providerStatus?.openai
            ? 'openai'
            : learningSettings.defaultProvider;
        const resp = await fetch('/api/learning/generate-assessment', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            gradeLevel: evalGrade,
            subject: evalSubject,
            topic: evalTopic,
            language: evalLang,
            count: aiCount,
            provider: preferredProvider,
            model:
              preferredProvider === 'openai'
                ? learningSettings.openAiModel
                : learningSettings.geminiModel,
          }),
        });
        const data = (await resp.json().catch(() => ({}))) as {
          questions?: Array<{
            question: string;
            options: [string, string, string, string];
            correctIndex: number;
            explanation: string;
            skillTag: string;
          }>;
          error?: string;
        };
        if (!resp.ok) {
          if (collected.length < 3) {
            throw new Error(data.error || 'Could not generate assessment questions right now.');
          }
        } else if (Array.isArray(data.questions)) {
          for (const gq of data.questions) {
            if (collected.length >= targetCount) break;
            collected.push({
              id: generateSafeId('aq'),
              question: gq.question,
              options: gq.options,
              correctIndex: gq.correctIndex,
              explanation: gq.explanation,
              skillTag: gq.skillTag || 'Core Concept',
              source: 'ai_generated',
            });
            aiHits += 1;
          }
        }
      }

      if (collected.length === 0) {
        throw new Error(
          'No questions are available yet for this topic. Ask an admin to add questions or verify AI keys.'
        );
      }

      setQuestions(collected);
      setAnswers(new Array(collected.length).fill(-1));
      setReusedCount(bankHits);
      setGeneratedCount(aiHits);
    } catch (err) {
      setAssessError(
        err instanceof Error ? err.message : 'Unable to prepare your topic assessment.'
      );
    } finally {
      setLoadingQuestions(false);
    }
  };

  const handleSelectAnswer = (optIdx: number) => {
    setAnswers((prev) => {
      const next = [...prev];
      next[currentQIdx] = optIdx;
      return next;
    });
  };

  const handleSubmitAssessment = async () => {
    if (!user || questions.length === 0) return;
    setSavingResult(true);
    setAssessError(null);

    try {
      let correctCount = 0;
      const weakTagCounts = new Map<string, number>();

      questions.forEach((q, idx) => {
        if (answers[idx] === q.correctIndex) {
          correctCount += 1;
        } else {
          const tag = (q.skillTag || 'Core Concept').trim().slice(0, 40);
          weakTagCounts.set(tag, (weakTagCounts.get(tag) || 0) + 1);
        }
      });

      const totalQuestions = questions.length;
      const incorrectCount = totalQuestions - correctCount;
      const scorePct = Math.round((correctCount / totalQuestions) * 100);
      const band = getPerformanceBand(scorePct);
      const weakAreas = Array.from(weakTagCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([tag]) => tag);

      const evalGrade = activeSession?.gradeLevel || selectedGrade;
      const evalSubject = activeSession?.subject || selectedSubject;
      const evalTopic = activeSession?.topic || topic.trim() || evalSubject;
      const evalLang = activeSession?.language || assessmentLang;
      const evalPlatformId = activeSession?.platformId || 'direct_assessment';
      const evalPlatformName = activeSession?.platformName || 'Self-Check Assessment';
      const startedIso = activeSession?.startedAtIso || new Date().toISOString();
      const returnedIso = new Date().toISOString();
      const estimatedMinutes = activeSession
        ? computeEstimatedMinutes(activeSession.startedAtMs)
        : Math.max(2, Math.round(totalQuestions * 1.5));
      const summary = buildUnderstandingSummary(band, evalTopic, weakAreas, evalLang).slice(0, 300);

      const targetSessionId = activeSession?.sessionId || generateSafeId('bsess');
      const sessionPayload = {
        ownerId: user.uid,
        userEmail: (user.email || '').slice(0, 120),
        platformId: evalPlatformId.slice(0, 128),
        platformName: evalPlatformName.slice(0, 80),
        gradeLevel: evalGrade.slice(0, 24),
        subject: evalSubject.slice(0, 60),
        topic: evalTopic.slice(0, 120),
        language: evalLang,
        startedAtIso: startedIso.slice(0, 40),
        returnedAtIso: returnedIso.slice(0, 40),
        estimatedMinutes: Math.max(0, Math.min(600, estimatedMinutes)),
        assessmentScore: scorePct,
        correctCount,
        totalQuestions,
        performanceBand: band,
        understandingSummary: summary,
        weakAreas: weakAreas.slice(0, 8),
        status: 'completed' as const,
        dateKey: getTodayDateKey(),
      };

      const sessionRef = doc(db, 'brokerSessions', targetSessionId);
      const existsInList = sessions.some((s) => s.id === targetSessionId);
      if (activeSession && existsInList) {
        await updateDoc(sessionRef, {
          ...sessionPayload,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(sessionRef, {
          ...sessionPayload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      clearActiveBrokerSessionLocal();
      setActiveSession(null);
      setReturnedPromptVisible(false);

      setReport({
        sessionId: targetSessionId,
        platformName: evalPlatformName,
        gradeLevel: evalGrade,
        subject: evalSubject,
        topic: evalTopic,
        estimatedMinutes,
        correctCount,
        incorrectCount,
        totalQuestions,
        scorePct,
        band,
        summary,
        weakAreas,
        questions,
        answers,
        reusedCount,
        generatedCount,
      });

      void loadMySessions();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'brokerSessions');
      setAssessError('Could not save your assessment result. Please try again.');
    } finally {
      setSavingResult(false);
    }
  };

  // Student Dashboard Analytics
  const stats = useMemo(() => {
    const totalEstimatedMinutes = sessions.reduce(
      (sum, s) => sum + (Number(s.estimatedMinutes) || 0),
      0
    );
    const completed = sessions.filter((s) => s.status === 'completed');
    const uniquePlatforms = new Set(sessions.map((s) => s.platformName).filter(Boolean));
    const uniqueSubjects = new Set(sessions.map((s) => s.subject).filter(Boolean));
    const uniqueTopics = new Set(completed.map((s) => `${s.subject}:${s.topic}`));
    const avgScore =
      completed.length > 0
        ? Math.round(
            completed.reduce((sum, s) => sum + (Number(s.assessmentScore) || 0), 0) /
              completed.length
          )
        : 0;

    // Weekly learning progress (last 7 days)
    const days: Array<{ key: string; label: string; minutes: number; count: number }> = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-US', { weekday: 'short' });
      const daySessions = sessions.filter((s) => s.dateKey === key);
      days.push({
        key,
        label,
        minutes: daySessions.reduce((sum, s) => sum + (Number(s.estimatedMinutes) || 0), 0),
        count: daySessions.length,
      });
    }
    const maxDayMin = Math.max(15, ...days.map((d) => d.minutes));

    // Recommended next lesson
    const weakest = completed
      .slice()
      .sort((a, b) => (a.assessmentScore || 0) - (b.assessmentScore || 0))[0];
    const unstudiedSubject = subjects.find((subj) => !uniqueSubjects.has(subj)) || subjects[0];
    const recommendedNext =
      weakest && weakest.assessmentScore < 80
        ? {
            title: `${weakest.subject}: ${weakest.topic}`,
            reason: `Last score ${weakest.assessmentScore}% (${weakest.performanceBand}). Practice one more time to strengthen weak areas.`,
            subject: weakest.subject,
            topic: weakest.topic,
            grade: weakest.gradeLevel,
            needsTutor: weakest.assessmentScore < tutorThreshold,
          }
        : {
            title: `${unstudiedSubject}: Core Concepts`,
            reason: `Explore a new subject from the ${selectedGrade} curriculum using our approved platforms.`,
            subject: unstudiedSubject,
            topic: getTopicSuggestions(unstudiedSubject)[0] || 'Core Concepts',
            grade: selectedGrade,
            needsTutor: false,
          };

    const todayKey = getTodayDateKey();
    const todayAssessments = completed.filter((s) => s.dateKey === todayKey).length;

    return {
      totalEstimatedMinutes,
      platformsVisited: uniquePlatforms.size,
      subjectsStudied: uniqueSubjects.size,
      topicsCompleted: uniqueTopics.size,
      avgScore,
      completed,
      days,
      maxDayMin,
      recommendedNext,
      todayAssessments,
    };
  }, [sessions, subjects, selectedGrade, tutorThreshold]);

  const answeredCount = answers.filter((a) => a >= 0).length;
  const currentQ = questions[currentQIdx];

  return (
    <div className="space-y-8">
      {/* Header + Sub-switch */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
        <div className="max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1D4ED8] dark:text-blue-400">
            {lang === 'am' ? 'የትምህርት አገናኝ ማዕከል' : 'Educational Broker · KG 1 – Grade 12'}
          </p>
          <h2 className="mt-1.5 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
            {lang === 'am'
              ? 'በምርጥ የትምህርት መድረኮች ይማሩ፣ እውቀትዎን ይገምግሙ'
              : 'Learn on Trusted Platforms. Evaluate Your Mastery.'}
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Birhan connects students directly to verified external AI, video, and assessment platforms—storing only essential learning progress, never heavy media files or external passwords.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 border border-slate-200 dark:border-slate-700 p-1 rounded-xl bg-white dark:bg-[#0F172A]">
          <button
            type="button"
            onClick={() => setBrokerView('platforms')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 ${
              brokerView === 'platforms'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Platforms ({platforms.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setBrokerView('dashboard')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 ${
              brokerView === 'dashboard'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>My Progress</span>
          </button>
        </div>
      </div>

      {/* Active / Returned External Learning Session Banner */}
      {activeSession && (
        <div className="rounded-2xl border border-[#1D4ED8]/30 bg-blue-50/70 dark:bg-blue-950/30 dark:border-blue-800/70 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#1D4ED8] dark:text-blue-400">
              {returnedPromptVisible
                ? 'Welcome back from your learning session'
                : 'External learning session in progress'}
            </p>
            <p className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
              {activeSession.platformName} · {activeSession.gradeLevel} · {activeSession.subject} — {activeSession.topic}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>
                Estimated session time: {liveEstimatedMin} min (based on tab return timestamps; we do not monitor activity inside external websites).
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleStartEvaluation}
              className="px-4 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer transition"
            >
              <ClipboardCheck className="w-4 h-4" />
              <span>Evaluate My Learning</span>
            </button>
            <button
              type="button"
              onClick={handleDismissSession}
              className="px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-medium hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Clear active session"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {notice && !activeSession && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between gap-3">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="opacity-60 hover:opacity-100">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Interactive Assessment Workspace */}
      {assessOpen && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] p-5 sm:p-7 space-y-6">
          <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#1D4ED8] dark:text-blue-400">
                Topic Mastery Evaluation
              </p>
              <h3 className="text-lg sm:text-xl font-semibold text-slate-900 dark:text-white mt-0.5">
                {activeSession?.subject || selectedSubject} — {activeSession?.topic || topic}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {activeSession?.gradeLevel || selectedGrade} · {LEARNING_LANGUAGE_LABELS[activeSession?.language || assessmentLang].label}
                {questions.length > 0 && ` · ${reusedCount} bank + ${generatedCount} AI questions`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAssessOpen(false)}
              className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Close assessment"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {loadingQuestions ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-center">
              <Loader2 className="w-7 h-7 animate-spin text-[#1D4ED8]" />
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Preparing your {questionCount}-question topic assessment...
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md">
                Checking our reusable approved question bank first, then generating any remaining questions on demand without storing chat logs.
              </p>
            </div>
          ) : assessError ? (
            <div className="p-4 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-sm text-red-800 dark:text-red-200 flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="space-y-2 flex-1">
                <p>{assessError}</p>
                <button
                  type="button"
                  onClick={handleStartEvaluation}
                  className="px-3 py-1.5 rounded-lg bg-red-700 text-white text-xs font-semibold hover:bg-red-800 cursor-pointer"
                >
                  Retry Assessment
                </button>
              </div>
            </div>
          ) : report ? (
            /* Post-assessment Evaluation Report */
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                <div className="md:col-span-5 space-y-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md border text-xs font-semibold ${getPerformanceBandStyles(report.band)}`}
                  >
                    <Award className="w-3.5 h-3.5" />
                    <span>{getPerformanceBandLabel(report.band, lang)}</span>
                  </span>
                  <div className="text-4xl sm:text-5xl font-semibold tracking-tight text-slate-900 dark:text-white tabular-nums">
                    {report.scorePct}%
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {report.summary}
                  </p>
                </div>

                <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-4 border-t md:border-t-0 md:border-l border-slate-200 dark:border-slate-800 pt-4 md:pt-0 md:pl-6">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-slate-500">Correct</p>
                    <p className="text-2xl font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                      {report.correctCount}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-slate-500">Incorrect</p>
                    <p className="text-2xl font-semibold text-rose-600 dark:text-rose-400 tabular-nums mt-0.5">
                      {report.incorrectCount}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-slate-500">Questions</p>
                    <p className="text-2xl font-semibold text-slate-900 dark:text-white tabular-nums mt-0.5">
                      {report.totalQuestions}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-slate-500">Est. Time</p>
                    <p className="text-2xl font-semibold text-slate-900 dark:text-white tabular-nums mt-0.5">
                      {report.estimatedMinutes}m
                    </p>
                  </div>
                </div>
              </div>

              {report.weakAreas.length > 0 && (
                <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Areas requiring improvement:
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {report.weakAreas.join(' · ')}
                  </p>
                </div>
              )}

              {report.scorePct < tutorThreshold && (
                <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                      Recommended: Private Tutor Support
                    </p>
                    <p className="text-xs text-amber-800/90 dark:text-amber-300/90 mt-0.5">
                      Scores below {tutorThreshold}% qualify for guided one-on-one help from a verified Ethiopian tutor.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onBookTutor}
                    className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Book a Tutor</span>
                  </button>
                </div>
              )}

              {/* Compact answer review */}
              <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Question Review
                </p>
                {report.questions.map((q, idx) => {
                  const chosen = report.answers[idx];
                  const isCorrect = chosen === q.correctIndex;
                  return (
                    <div
                      key={q.id}
                      className="py-3 border-b border-slate-100 dark:border-slate-800/80 last:border-b-0 text-xs space-y-1"
                    >
                      <div className="flex items-start gap-2">
                        {isCorrect ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        ) : (
                          <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                        )}
                        <div className="flex-1 space-y-1">
                          <p className="font-medium text-slate-900 dark:text-slate-100">
                            {idx + 1}. {q.question}
                          </p>
                          <p className="text-slate-600 dark:text-slate-400">
                            Correct: <span className="font-semibold text-emerald-700 dark:text-emerald-300">{q.options[q.correctIndex]}</span>
                            {!isCorrect && chosen >= 0 && (
                              <> · Your answer: <span className="text-rose-600 dark:text-rose-400">{q.options[chosen]}</span></>
                            )}
                          </p>
                          {q.explanation && (
                            <p className="text-slate-500 dark:text-slate-400">{q.explanation}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setAssessOpen(false);
                    setBrokerView('dashboard');
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                >
                  View Updated Progress
                </button>
                <button
                  type="button"
                  onClick={handleStartEvaluation}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Retake Topic Check</span>
                </button>
                <button
                  type="button"
                  onClick={onBookTutor}
                  className="px-4 py-2 rounded-xl border border-[#1D4ED8]/30 text-[#1D4ED8] dark:text-blue-400 text-xs font-semibold flex items-center gap-1.5 cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-950/30"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Book a Tutor</span>
                </button>
                {isAdmin && user && report.generatedCount > 0 && (
                  <button
                    type="button"
                    disabled={savingToBank || savedToBankDone}
                    onClick={async () => {
                      setSavingToBank(true);
                      try {
                        const aiItems = report.questions.filter((q) => q.source === 'ai_generated');
                        for (const item of aiItems) {
                          const qid = generateSafeId('rq');
                          await setDoc(doc(db, 'reusableQuestions', qid), {
                            ownerId: user.uid,
                            gradeLevel: report.gradeLevel.slice(0, 24),
                            subject: report.subject.slice(0, 60),
                            topic: report.topic.slice(0, 120),
                            language: assessmentLang,
                            question: item.question.slice(0, 400),
                            options: item.options.map((o) => o.slice(0, 200)) as [string, string, string, string],
                            correctIndex: item.correctIndex,
                            explanation: (item.explanation || '').slice(0, 400),
                            skillTag: (item.skillTag || 'Core Concept').slice(0, 60),
                            approved: true,
                            createdAt: serverTimestamp(),
                            updatedAt: serverTimestamp(),
                          });
                        }
                        setSavedToBankDone(true);
                      } catch (err) {
                        handleFirestoreError(err, OperationType.WRITE, 'reusableQuestions');
                      } finally {
                        setSavingToBank(false);
                      }
                    }}
                    className="px-4 py-2 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {savingToBank ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Save className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {savedToBankDone
                        ? 'Saved to Question Bank'
                        : `Save ${report.generatedCount} AI Qs to Bank`}
                    </span>
                  </button>
                )}
              </div>
            </div>
          ) : currentQ ? (
            /* Active question view */
            <div className="space-y-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    Question {currentQIdx + 1} of {questions.length} · {currentQ.skillTag}
                  </span>
                  <span>
                    {answeredCount}/{questions.length} answered
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-[#1D4ED8] transition-all"
                    style={{ width: `${((currentQIdx + 1) / questions.length) * 100}%` }}
                  />
                </div>
              </div>

              <p className="text-base sm:text-lg font-medium text-slate-900 dark:text-white leading-relaxed">
                {currentQ.question}
              </p>

              <div className="space-y-2.5">
                {currentQ.options.map((opt, oIdx) => {
                  const selected = answers[currentQIdx] === oIdx;
                  return (
                    <button
                      key={`${currentQ.id}_${oIdx}`}
                      type="button"
                      onClick={() => handleSelectAnswer(oIdx)}
                      className={`w-full text-left px-4 py-3 rounded-xl border text-sm transition cursor-pointer flex items-center gap-3 ${
                        selected
                          ? 'border-[#1D4ED8] bg-blue-50 dark:bg-blue-950/40 text-slate-900 dark:text-white font-medium'
                          : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-md text-xs font-semibold flex items-center justify-center shrink-0 ${
                          selected
                            ? 'bg-[#1D4ED8] text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {String.fromCharCode(65 + oIdx)}
                      </span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  disabled={currentQIdx === 0}
                  onClick={() => setCurrentQIdx((i) => Math.max(0, i - 1))}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <div className="flex items-center gap-2">
                  {currentQIdx < questions.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => setCurrentQIdx((i) => Math.min(questions.length - 1, i + 1))}
                      className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold cursor-pointer flex items-center gap-1.5"
                    >
                      <span>Next</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={savingResult || answeredCount < questions.length}
                      onClick={handleSubmitAssessment}
                      className="px-5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                    >
                      {savingResult && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>Submit &amp; Evaluate</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {brokerView === 'platforms' ? (
        <div className="space-y-8">
          {/* Guided Learning Journey Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 border-y border-slate-200 dark:border-slate-800 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
            {JOURNEY_STEPS.map((st) => (
              <div key={st.num} className="py-3.5 px-4 flex items-start gap-3">
                <span className="text-[11px] font-semibold tracking-wider text-[#1D4ED8] dark:text-blue-400 tabular-nums mt-0.5">
                  {st.num}
                </span>
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300 leading-snug">
                  {st.label[lang] || st.label.en}
                </span>
              </div>
            ))}
          </div>

          {/* Step 1–4 Selector Controls */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-4 sm:p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Grade (KG 1 – G12)
                </label>
                <select
                  value={selectedGrade}
                  onChange={(e) => setSelectedGrade(e.target.value)}
                  className={inputCls}
                >
                  {grades.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Subject
                </label>
                <select
                  value={selectedSubject}
                  onChange={(e) => {
                    const nextSubj = e.target.value;
                    setSelectedSubject(nextSubj);
                    const suggested = getTopicSuggestions(nextSubj)[0];
                    if (suggested) setTopic(suggested);
                  }}
                  className={inputCls}
                >
                  {subjects.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="lg:col-span-2">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Topic to Study
                </label>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  maxLength={120}
                  placeholder="e.g. Quadratic Equations, Photosynthesis, Verb Tenses..."
                  className={inputCls}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                    Quiz Lang
                  </label>
                  <select
                    value={assessmentLang}
                    onChange={(e) => setAssessmentLang(e.target.value as Language)}
                    className={inputCls}
                  >
                    {(['en', 'am', 'om', 'ti'] as Language[]).map((code) => (
                      <option key={code} value={code}>
                        {LEARNING_LANGUAGE_LABELS[code].native}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                    Qs
                  </label>
                  <select
                    value={questionCount}
                    onChange={(e) => setQuestionCount(Number(e.target.value))}
                    className={inputCls}
                  >
                    <option value={5}>5</option>
                    <option value={7}>7</option>
                    <option value={10}>10</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-slate-500 mr-1">Suggested:</span>
                {topicChips.slice(0, 5).map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setTopic(chip)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition cursor-pointer ${
                      topic === chip
                        ? 'border-[#1D4ED8] bg-blue-50 text-[#1D4ED8] dark:bg-blue-950/40 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {chip}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleStartEvaluation}
                className="text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline flex items-center gap-1.5 cursor-pointer"
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                <span>
                  Evaluate My Learning Now
                  {user && !isAdmin ? ` (${todayEvaluationsUsed}/${freeDailyLimit} today)` : ''}
                </span>
              </button>
            </div>
          </div>

          {/* Category Filter Rail + Platform Search */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-2 md:pb-0">
            <div className="flex items-center gap-6 overflow-x-auto">
              {CATEGORY_TABS.map((tab) => {
                const active = categoryFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCategoryFilter(tab.id)}
                    className={`pb-3 text-xs sm:text-sm font-medium whitespace-nowrap border-b-2 transition cursor-pointer ${
                      active
                        ? 'border-[#1D4ED8] text-slate-900 dark:text-white'
                        : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {tab.label[lang] || tab.label.en}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-3 pb-2">
              <div className="relative w-full md:w-56">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={platformSearch}
                  onChange={(e) => setPlatformSearch(e.target.value)}
                  placeholder="Search platform or subject..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>
              <p className="hidden xl:flex text-[11px] text-slate-500 dark:text-slate-400 items-center gap-1.5 whitespace-nowrap">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Est. time only · no passwords</span>
              </p>
            </div>
          </div>

          {/* Platform Cards Grid */}
          {loadingPlatforms ? (
            <div className="py-12 flex items-center justify-center gap-2 text-slate-500 text-sm">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Loading approved learning platforms...</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredPlatforms.map((platform) => {
                const brand = getPlatformBrand(platform.logoKey, platform.name);
                const targetUrl =
                  platform.lessonUrl && isValidBrokerHttpsUrl(platform.lessonUrl)
                    ? platform.lessonUrl
                    : platform.url;
                const safeHref = isValidBrokerHttpsUrl(targetUrl) ? targetUrl : 'https://www.khanacademy.org/';
                const matchesSelection =
                  platform.subjects.includes(selectedSubject) &&
                  platform.grades.includes(selectedGrade);

                return (
                  <article
                    key={platform.id}
                    className="group rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5 flex flex-col justify-between gap-5 transition hover:border-slate-300 dark:hover:border-slate-700"
                  >
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-11 h-11 rounded-xl flex items-center justify-center font-bold text-xs tracking-wider shrink-0 ${brand.bgClass} ${brand.textClass}`}
                          >
                            {brand.code}
                          </div>
                          <div>
                            <h3 className="text-base font-semibold text-slate-900 dark:text-white leading-snug">
                              {platform.name}
                            </h3>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {PLATFORM_CATEGORY_LABELS[platform.category][lang]} ·{' '}
                              {platform.tier === 'premium' ? 'Premium Plan' : 'Free Access'}
                            </p>
                          </div>
                        </div>
                        {platform.recommended && (
                          <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#1D4ED8] dark:text-blue-400">
                            Recommended
                          </span>
                        )}
                      </div>

                      <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed">
                        {platform.description}
                      </p>

                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          Subjects:
                        </span>{' '}
                        {platform.subjects.slice(0, 4).join(' · ')}
                        {platform.subjects.length > 4 ? ` +${platform.subjects.length - 4}` : ''}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {matchesSelection ? `Matches ${selectedGrade}` : 'All grades welcome'}
                      </span>
                      <a
                        href={safeHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => {
                          void handleStartLearning(platform);
                        }}
                        className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-[#1D4ED8] dark:bg-white dark:hover:bg-blue-400 text-white dark:text-slate-900 text-xs font-semibold flex items-center gap-1.5 transition shrink-0"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>Start Learning</span>
                        <ExternalLink className="w-3 h-3 opacity-75" />
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Free & Premium Access Tiers (configured by Admin) */}
          <div className="grid grid-cols-1 md:grid-cols-2 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800 bg-white dark:bg-[#0F172A]">
            <div className="p-5 sm:p-6 space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                Free Learning Plan
              </p>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-semibold text-slate-900 dark:text-white">0 ETB</span>
                <span className="text-xs text-slate-500">/ month</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Access all approved external platforms, track estimated learning sessions, and complete up to {freeDailyLimit} topic evaluations per day.
              </p>
            </div>
            <div className="p-5 sm:p-6 space-y-2 bg-slate-50/70 dark:bg-slate-900/40">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#1D4ED8] dark:text-blue-400">
                Premium Guided Plan
              </p>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
                  {premiumPriceEtb} ETB
                </span>
                <span className="text-xs text-slate-500">/ month</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Up to {premiumDailyLimit} AI-powered evaluations per day, priority tutor matching when scores fall below {tutorThreshold}%, and {retentionDays}-day progress history.
              </p>
            </div>
          </div>
        </div>
      ) : (
        /* Student Broker Dashboard */
        <div className="space-y-8">
          {!user ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-8 text-center space-y-4">
              <GraduationCap className="w-8 h-8 text-[#1D4ED8] mx-auto" />
              <div className="space-y-1 max-w-md mx-auto">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                  Sign in to track your learning progress
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Save your estimated learning time, topic assessment results, weak areas, and weekly progress securely.
                </p>
              </div>
              <button
                type="button"
                onClick={onRequestSignIn}
                className="px-5 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
              >
                Sign in with Google
              </button>
            </div>
          ) : (
            <>
              {/* Key Metrics Hairline Grid */}
              <div className="grid grid-cols-2 md:grid-cols-5 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800 bg-white dark:bg-[#0F172A]">
                <div className="p-5">
                  <p className="text-[11px] uppercase tracking-wider text-slate-500 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> Est. Time
                  </p>
                  <p className="mt-1.5 text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white tabular-nums">
                    {stats.totalEstimatedMinutes}m
                  </p>
                </div>
                <div className="p-5">
                  <p className="text-[11px] uppercase tracking-wider text-slate-500 flex items-center gap-1">
                    <Globe className="w-3 h-3" /> Platforms
                  </p>
                  <p className="mt-1.5 text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white tabular-nums">
                    {stats.platformsVisited}
                  </p>
                </div>
                <div className="p-5">
                  <p className="text-[11px] uppercase tracking-wider text-slate-500 flex items-center gap-1">
                    <BookOpen className="w-3 h-3" /> Subjects
                  </p>
                  <p className="mt-1.5 text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white tabular-nums">
                    {stats.subjectsStudied}
                  </p>
                </div>
                <div className="p-5">
                  <p className="text-[11px] uppercase tracking-wider text-slate-500 flex items-center gap-1">
                    <Layers className="w-3 h-3" /> Topics Done
                  </p>
                  <p className="mt-1.5 text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white tabular-nums">
                    {stats.topicsCompleted}
                  </p>
                </div>
                <div className="p-5 col-span-2 md:col-span-1">
                  <p className="text-[11px] uppercase tracking-wider text-slate-500 flex items-center gap-1">
                    <Target className="w-3 h-3" /> Avg Score
                  </p>
                  <p className="mt-1.5 text-2xl sm:text-3xl font-semibold text-[#1D4ED8] dark:text-blue-400 tabular-nums">
                    {stats.completed.length > 0 ? `${stats.avgScore}%` : '—'}
                  </p>
                </div>
              </div>

              {/* Weekly Progress + Recommended Next Lesson */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5 sm:p-6 space-y-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                        <TrendingUp className="w-4 h-4 text-[#1D4ED8]" />
                        <span>Weekly Learning Progress</span>
                      </h3>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Estimated minutes across external study sessions (last 7 days)
                      </p>
                    </div>
                    <span className="text-[11px] text-slate-500 tabular-nums">
                      Today: {stats.todayAssessments}/{freeDailyLimit} checks
                    </span>
                  </div>

                  <div className="grid grid-cols-7 gap-2 items-end h-36 pt-4">
                    {stats.days.map((d) => {
                      const heightPct = Math.max(6, Math.round((d.minutes / stats.maxDayMin) * 100));
                      return (
                        <div key={d.key} className="flex flex-col items-center gap-1.5 h-full justify-end">
                          <span className="text-[10px] text-slate-500 tabular-nums">
                            {d.minutes > 0 ? `${d.minutes}m` : ''}
                          </span>
                          <div className="w-full max-w-[36px] flex-1 flex items-end bg-slate-100 dark:bg-slate-800/70 rounded-t-md overflow-hidden">
                            <div
                              className={`w-full rounded-t-md transition-all ${
                                d.minutes > 0 ? 'bg-[#1D4ED8] dark:bg-blue-500' : 'bg-transparent'
                              }`}
                              style={{ height: d.minutes > 0 ? `${heightPct}%` : '0%' }}
                            />
                          </div>
                          <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                            {d.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5 sm:p-6 flex flex-col justify-between gap-5">
                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#1D4ED8] dark:text-blue-400 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Recommended Next Lesson</span>
                    </p>
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                      {stats.recommendedNext.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {stats.recommendedNext.reason}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedGrade(stats.recommendedNext.grade);
                        setSelectedSubject(stats.recommendedNext.subject);
                        setTopic(stats.recommendedNext.topic);
                        setBrokerView('platforms');
                      }}
                      className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold cursor-pointer flex items-center gap-1.5"
                    >
                      <span>Continue Learning</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={onBookTutor}
                      className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Book a Tutor</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Assessment History Table */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Recent Sessions &amp; Assessment Results
                    </h3>
                    <span className="text-[11px] text-slate-500">
                      Retained for {retentionDays} days · metadata only
                    </span>
                  </div>
                  {sessions.length > 0 && (
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer print:hidden"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print Report</span>
                    </button>
                  )}
                </div>
                {loadingSessions ? (
                  <div className="p-8 text-center text-xs text-slate-500">Loading your sessions...</div>
                ) : sessions.length === 0 ? (
                  <div className="p-8 text-center space-y-3">
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      No learning sessions recorded yet. Start with any approved platform to build your history.
                    </p>
                    <button
                      type="button"
                      onClick={() => setBrokerView('platforms')}
                      className="px-4 py-2 rounded-xl bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
                    >
                      Browse External Platforms
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-900/50 text-slate-500 uppercase tracking-wider text-[10px]">
                        <tr>
                          <th className="py-3 px-4 font-semibold">Platform</th>
                          <th className="py-3 px-4 font-semibold">Grade · Subject · Topic</th>
                          <th className="py-3 px-4 font-semibold">Est. Time</th>
                          <th className="py-3 px-4 font-semibold">Score</th>
                          <th className="py-3 px-4 font-semibold">Evaluation</th>
                          <th className="py-3 px-4 font-semibold">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {sessions.slice(0, 20).map((s) => (
                          <tr key={s.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                            <td className="py-3 px-4 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                              {s.platformName}
                            </td>
                            <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                              <span className="font-medium">{s.gradeLevel}</span> · {s.subject} — {s.topic}
                            </td>
                            <td className="py-3 px-4 text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                              {s.estimatedMinutes} min
                            </td>
                            <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                              {s.status === 'completed'
                                ? `${s.assessmentScore}% (${s.correctCount}/${s.totalQuestions})`
                                : 'Pending check'}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              {s.status === 'completed' ? (
                                <span
                                  className={`inline-block px-2 py-0.5 rounded border text-[11px] font-medium ${getPerformanceBandStyles(
                                    s.performanceBand
                                  )}`}
                                >
                                  {getPerformanceBandLabel(s.performanceBand, lang)}
                                </span>
                              ) : (
                                <span className="text-slate-400">{s.status}</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-slate-500 tabular-nums whitespace-nowrap">
                              {s.dateKey}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
