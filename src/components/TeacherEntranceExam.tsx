import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Headphones,
  Loader2,
  Lock,
  Pause,
  PenTool,
  Play,
  RefreshCw,
  Send,
  ShieldCheck,
  UserCheck,
  Volume2,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';
import type {
  AiEvaluationRecord,
  ExamSectionId,
  ExamSettings,
  ExaminationAttempt,
  ExaminationRecord,
  ExaminationResult,
  PublicEntranceExam,
  RubricScores,
} from '../types';
import {
  DEFAULT_EXAM_SETTINGS,
  EXAM_SECTION_META,
  countEffectiveLines,
  countWords,
  fetchExamAudioApi,
  formatExamTimer,
  generateTeacherExamApi,
  getClassificationBadgeClass,
  gradeTeacherExamApi,
  parseMcqMap,
  parsePublicExam,
  parseRubricScores,
} from '../utils/examConfig';

interface TeacherEntranceExamProps {
  user: User;
  tutorId: string;
  teacherName: string;
  subject: string;
  location: string;
  onClose?: () => void;
  onExamCompleted?: (result: ExaminationResult) => void;
}

type ExamPhase = 'loading' | 'intro' | 'generating' | 'active' | 'submitting' | 'result';

const SECTION_QUESTIONS: Record<ExamSectionId, number[]> = {
  A: [1],
  B: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  C: [12, 13, 14, 15, 16, 17, 18, 19, 20, 21],
  D: [22],
  E: [23, 24, 25, 26, 27, 28, 29, 30],
};

function sectionOfQuestion(qNum: number): ExamSectionId {
  if (qNum === 1) return 'A';
  if (qNum >= 2 && qNum <= 11) return 'B';
  if (qNum >= 12 && qNum <= 21) return 'C';
  if (qNum === 22) return 'D';
  return 'E';
}

function base64ToWavUrl(base64: string, mimeType = 'audio/wav'): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType });
  return URL.createObjectURL(blob);
}

export const TeacherEntranceExam: React.FC<TeacherEntranceExamProps> = ({
  user,
  tutorId,
  teacherName,
  subject,
  location,
  onClose,
  onExamCompleted,
}) => {
  const [phase, setPhase] = useState<ExamPhase>('loading');
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<ExamSettings>(DEFAULT_EXAM_SETTINGS);

  const [attempt, setAttempt] = useState<ExaminationAttempt | null>(null);
  const [examRecord, setExamRecord] = useState<ExaminationRecord | null>(null);
  const [publicExam, setPublicExam] = useState<PublicEntranceExam | null>(null);
  const [priorAttemptCount, setPriorAttemptCount] = useState(0);
  const [retakeAllowed, setRetakeAllowed] = useState(false);

  const [resultDoc, setResultDoc] = useState<ExaminationResult | null>(null);
  const [aiEvalDoc, setAiEvalDoc] = useState<AiEvaluationRecord | null>(null);

  // Active exam answers & navigation
  const [currentQ, setCurrentQ] = useState(1);
  const [selfIntro, setSelfIntro] = useState('');
  const [writing, setWriting] = useState('');
  const [mcqAnswers, setMcqAnswers] = useState<Record<string, number>>({});
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [secondsLeft, setSecondsLeft] = useState<number>(3600);
  const [showConfirmSubmit, setShowConfirmSubmit] = useState(false);

  // Listening Audio state (max 2 plays, transcript NEVER exposed to teacher)
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioLoading, setAudioLoading] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [audioUnavailable, setAudioUnavailable] = useState(false);
  const [audioPlaysUsed, setAudioPlaysUsed] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const autoSubmitFiredRef = useRef(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Clean up object URL on unmount
  useEffect(() => {
    return () => {
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [audioUrl]);

  // Initial load: fetch config, existing attempts, and results (never regenerates active exam)
  useEffect(() => {
    let cancelled = false;
    async function load() {
      setPhase('loading');
      setError(null);
      try {
        // 1. Settings
        const cfgSnap = await getDoc(doc(db, 'examSettings', 'config'));
        const loadedSettings: ExamSettings = cfgSnap.exists()
          ? { ...DEFAULT_EXAM_SETTINGS, ...(cfgSnap.data() as Partial<ExamSettings>) }
          : DEFAULT_EXAM_SETTINGS;
        if (!cancelled) setSettings(loadedSettings);

        // 2. Existing attempts for this user & tutorId
        const attemptsQ = query(
          collection(db, 'examinationAttempts'),
          where('ownerId', '==', user.uid),
          where('tutorId', '==', tutorId),
          limit(20)
        );
        const attemptsSnap = await getDocs(attemptsQ);
        const attempts = attemptsSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ExaminationAttempt, 'id'>) }))
          .sort((a, b) => (b.attemptNumber || 0) - (a.attemptNumber || 0));

        if (!cancelled) setPriorAttemptCount(attempts.length);

        const activeAttempt = attempts.find((a) => a.status === 'in_progress');
        if (activeAttempt) {
          const [examSnap, ansSnap] = await Promise.all([
            getDoc(doc(db, 'examinations', activeAttempt.id)),
            getDoc(doc(db, 'teacherAnswers', activeAttempt.id)),
          ]);
          if (examSnap.exists()) {
            const rec = { id: examSnap.id, ...(examSnap.data() as Omit<ExaminationRecord, 'id'>) };
            const parsed = parsePublicExam(rec.publicExamJson);
            if (parsed && !cancelled) {
              setAttempt(activeAttempt);
              setExamRecord(rec);
              setPublicExam(parsed);
              setAudioPlaysUsed(activeAttempt.audioPlaysUsed || 0);
              setAudioUnavailable(Boolean(activeAttempt.audioUnavailable));
              if (ansSnap.exists()) {
                const ans = ansSnap.data() as {
                  selfIntro?: string;
                  writing?: string;
                  mcqAnswersJson?: string;
                };
                setSelfIntro(ans.selfIntro || '');
                setWriting(ans.writing || '');
                setMcqAnswers(parseMcqMap(ans.mcqAnswersJson || '{}'));
              }
              const remaining = Math.max(
                0,
                Math.floor((new Date(activeAttempt.expiresAtIso).getTime() - Date.now()) / 1000)
              );
              setSecondsLeft(remaining);
              setPhase('active');
              return;
            }
          }
        }

        // 3. Check latest submitted result
        const resultsQ = query(
          collection(db, 'examinationResults'),
          where('ownerId', '==', user.uid),
          where('tutorId', '==', tutorId),
          limit(10)
        );
        const resultsSnap = await getDocs(resultsQ);
        const results = resultsSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ExaminationResult, 'id'>) }))
          .sort((a, b) => (b.examDateIso || '').localeCompare(a.examDateIso || ''));

        if (results.length > 0) {
          const latest = results[0];
          const canRetake = latest.retakeAuthorized === true || latest.approvalStatus === 'retake_authorized';
          if (!cancelled) {
            setRetakeAllowed(canRetake);
            setResultDoc(latest);
            const evalSnap = await getDoc(doc(db, 'aiEvaluations', latest.attemptId));
            if (evalSnap.exists() && !cancelled) {
              setAiEvalDoc({ id: evalSnap.id, ...(evalSnap.data() as Omit<AiEvaluationRecord, 'id'>) });
            }
            setPhase(canRetake ? 'intro' : 'result');
          }
          return;
        }

        if (!cancelled) setPhase('intro');
      } catch (err) {
        console.error('Failed to load entrance exam:', err);
        if (!cancelled) {
          setError('Could not load your entrance examination status. Please refresh and try again.');
          setPhase('intro');
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [user.uid, tutorId]);

  // Compute answered question count
  const answeredSet = useMemo(() => {
    const s = new Set<number>();
    if (selfIntro.trim().length >= 10) s.add(1);
    if (writing.trim().length >= 10) s.add(22);
    for (const [k, v] of Object.entries(mcqAnswers)) {
      if (typeof v === 'number' && v >= 0 && v <= 3) s.add(Number(k));
    }
    return s;
  }, [selfIntro, writing, mcqAnswers]);

  const answeredCount = answeredSet.size;

  // Save answers helper
  const persistAnswers = useCallback(
    async (
      targetAttemptId: string,
      introVal: string,
      writingVal: string,
      mcqVal: Record<string, number>
    ) => {
      setSaveState('saving');
      try {
        const count =
          (introVal.trim().length >= 10 ? 1 : 0) +
          (writingVal.trim().length >= 10 ? 1 : 0) +
          Object.values(mcqVal).filter((v) => typeof v === 'number' && v >= 0 && v <= 3).length;
        await setDoc(doc(db, 'teacherAnswers', targetAttemptId), {
          ownerId: user.uid,
          tutorId,
          selfIntro: introVal.slice(0, 8000),
          writing: writingVal.slice(0, 8000),
          mcqAnswersJson: JSON.stringify(mcqVal).slice(0, 4000),
          answeredCount: Math.min(30, count),
          lastSavedIso: new Date().toISOString(),
          updatedAt: serverTimestamp(),
        });
        setSaveState('saved');
      } catch {
        setSaveState('error');
      }
    },
    [user.uid, tutorId]
  );

  // Debounced auto-save when answers change during active exam
  useEffect(() => {
    if (phase !== 'active' || !attempt) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      void persistAnswers(attempt.id, selfIntro, writing, mcqAnswers);
    }, 2200);
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [phase, attempt, selfIntro, writing, mcqAnswers, persistAnswers]);

  // Final submit handler
  const handleSubmitExam = useCallback(
    async (submittedVia: 'manual' | 'timer_expired') => {
      if (!attempt || !examRecord || phase === 'submitting') return;
      setShowConfirmSubmit(false);
      setPhase('submitting');
      setError(null);

      try {
        // Save final answers first
        await persistAnswers(attempt.id, selfIntro, writing, mcqAnswers);

        const graded = await gradeTeacherExamApi(user, {
          attemptId: attempt.id,
          tutorId,
          teacherName,
          subject,
          location,
          sealedVault: examRecord.sealedVault,
          selfIntro,
          writing,
          mcqAnswers,
          audioUnavailable,
          thresholds: {
            excellentMin: settings.excellentMin,
            veryGoodMin: settings.veryGoodMin,
            qualifiedMin: settings.qualifiedMin,
            manualReviewMin: settings.manualReviewMin,
          },
        });

        const nowIso = new Date().toISOString();
        const resultPayload: Omit<ExaminationResult, 'id'> = {
          attemptId: attempt.id,
          ownerId: user.uid,
          tutorId,
          teacherName,
          subject,
          location,
          examDateIso: nowIso,
          selfIntroScore: graded.selfIntroScore,
          grammarScore: graded.grammarScore,
          readingScore: graded.readingScore,
          writingScore: graded.writingScore,
          listeningScore: graded.listeningScore,
          totalScore: graded.totalScore,
          autoTotalScore: graded.totalScore,
          classification: graded.classification,
          aiRecommendation: graded.aiRecommendation,
          aiEvaluationStatus: graded.aiEvaluationStatus,
          listeningStatus: graded.listeningStatus,
          approvalStatus: 'pending_review',
          manualAdjustmentDelta: 0,
          manualAdjustmentReason: '',
          reviewedByUid: '',
          reviewedByEmail: '',
          reviewedAtIso: '',
          retakeAuthorized: false,
          submittedVia,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        const aiEvalPayload: Omit<AiEvaluationRecord, 'id'> = {
          ownerId: user.uid,
          tutorId,
          attemptId: attempt.id,
          status: graded.aiEvaluationStatus,
          errorReason: graded.aiErrorReason || '',
          selfIntroRubricJson: JSON.stringify(graded.selfIntroRubric),
          writingRubricJson: JSON.stringify(graded.writingRubric),
          grammarAssessment: graded.grammarAssessment || '',
          vocabularyAssessment: graded.vocabularyAssessment || '',
          strengths: graded.strengths || [],
          weaknesses: graded.weaknesses || [],
          recommendations: graded.recommendations || [],
          overallExplanation: graded.overallExplanation || '',
          evaluatedAtIso: nowIso,
          createdAt: serverTimestamp(),
        };

        const notifPayload = {
          type: 'exam_submitted' as const,
          createdByUid: user.uid,
          attemptId: attempt.id,
          tutorId,
          teacherName,
          subject,
          location,
          examDateIso: nowIso,
          selfIntroScore: graded.selfIntroScore,
          grammarScore: graded.grammarScore,
          readingScore: graded.readingScore,
          writingScore: graded.writingScore,
          listeningScore: graded.listeningScore,
          totalScore: graded.totalScore,
          classification: graded.classification,
          aiRecommendation: graded.aiRecommendation,
          read: false,
          createdAt: serverTimestamp(),
        };

        await Promise.all([
          setDoc(doc(db, 'examinationResults', attempt.id), resultPayload),
          setDoc(doc(db, 'aiEvaluations', attempt.id), aiEvalPayload),
          setDoc(doc(db, 'adminNotifications', attempt.id), notifPayload),
          updateDoc(doc(db, 'examinationAttempts', attempt.id), {
            status:
              graded.aiEvaluationStatus === 'pending_review' || graded.listeningStatus === 'pending_review'
                ? 'pending_review'
                : submittedVia === 'timer_expired'
                  ? 'expired_submitted'
                  : 'submitted',
            submittedAtIso: nowIso,
            audioUnavailable,
            updatedAt: serverTimestamp(),
          }),
          updateDoc(doc(db, 'examinations', attempt.id), { status: 'submitted' }),
        ]);

        const finalResult: ExaminationResult = { id: attempt.id, ...resultPayload };
        const finalEval: AiEvaluationRecord = { id: attempt.id, ...aiEvalPayload };
        setResultDoc(finalResult);
        setAiEvalDoc(finalEval);
        setRetakeAllowed(false);
        setPhase('result');
        onExamCompleted?.(finalResult);
      } catch (err) {
        console.error('Exam submission error:', err);
        setError(
          err instanceof Error
            ? err.message
            : 'Could not finish grading right now. Your saved answers are safe — please click Submit again.'
        );
        setPhase('active');
      }
    },
    [
      attempt,
      examRecord,
      phase,
      persistAnswers,
      selfIntro,
      writing,
      mcqAnswers,
      user,
      tutorId,
      teacherName,
      subject,
      location,
      audioUnavailable,
      settings,
      onExamCompleted,
    ]
  );

  // Countdown timer synced to expiresAtIso
  useEffect(() => {
    if (phase !== 'active' || !attempt) return;
    const tick = () => {
      const rem = Math.max(
        0,
        Math.floor((new Date(attempt.expiresAtIso).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(rem);
      if (rem === 0 && !autoSubmitFiredRef.current) {
        autoSubmitFiredRef.current = true;
        void handleSubmitExam('timer_expired');
      }
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [phase, attempt, handleSubmitExam]);

  // Start new exam attempt (generates unique 30-Q exam via Gemini once)
  const handleStartExam = async () => {
    setError(null);
    setPhase('generating');
    const attemptId = `exam_${tutorId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24)}_${Date.now()}`;
    try {
      const generated = await generateTeacherExamApi(user, {
        attemptId,
        tutorId,
        teacherName,
        subject,
        durationMinutes: settings.durationMinutes,
        maxAudioPlays: settings.maxAudioPlays,
      });

      const startedAtIso = new Date().toISOString();
      const expiresAtIso = new Date(Date.now() + settings.durationMinutes * 60_000).toISOString();

      const attemptData: Omit<ExaminationAttempt, 'id'> = {
        ownerId: user.uid,
        tutorId,
        teacherName,
        teacherEmail: user.email || '',
        subject,
        location,
        attemptNumber: priorAttemptCount + 1,
        durationMinutes: settings.durationMinutes,
        startedAtIso,
        expiresAtIso,
        submittedAtIso: '',
        status: 'in_progress',
        audioPlaysUsed: 0,
        audioUnavailable: false,
        retakeAuthorized: false,
        retakeAuthorizedByEmail: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const examDocData: Omit<ExaminationRecord, 'id'> = {
        attemptId,
        ownerId: user.uid,
        tutorId,
        teacherName,
        subject,
        location,
        durationMinutes: settings.durationMinutes,
        publicExamJson: JSON.stringify(generated.publicExam),
        sealedVault: generated.sealedVault,
        status: 'active',
        createdAt: serverTimestamp(),
      };

      const initialAns = {
        ownerId: user.uid,
        tutorId,
        selfIntro: '',
        writing: '',
        mcqAnswersJson: '{}',
        answeredCount: 0,
        lastSavedIso: startedAtIso,
        updatedAt: serverTimestamp(),
      };

      await Promise.all([
        setDoc(doc(db, 'examinations', attemptId), examDocData),
        setDoc(doc(db, 'examinationAttempts', attemptId), attemptData),
        setDoc(doc(db, 'teacherAnswers', attemptId), initialAns),
      ]);

      setAttempt({ id: attemptId, ...attemptData });
      setExamRecord({ id: attemptId, ...examDocData });
      setPublicExam(generated.publicExam);
      setPriorAttemptCount((c) => c + 1);
      setSelfIntro('');
      setWriting('');
      setMcqAnswers({});
      setAudioUrl(null);
      setAudioPlaysUsed(0);
      setAudioUnavailable(false);
      setAudioError(null);
      setCurrentQ(1);
      setSecondsLeft(settings.durationMinutes * 60);
      autoSubmitFiredRef.current = false;
      setPhase('active');
    } catch (err) {
      console.error('Start exam error:', err);
      setError(
        err instanceof Error
          ? err.message
          : 'Could not start your entrance examination. Please try again.'
      );
      setPhase('intro');
    }
  };

  // Listening Audio play handler (enforces maxPlays, caches Blob URL, graceful fallback on error)
  const maxAudioPlays = publicExam?.sectionE.maxPlays ?? settings.maxAudioPlays;
  const remainingPlays = Math.max(0, maxAudioPlays - audioPlaysUsed);

  const handlePlayAudio = async () => {
    if (!examRecord || !attempt) return;
    if (audioPlaying && audioRef.current) {
      audioRef.current.pause();
      setAudioPlaying(false);
      return;
    }

    // Resume paused current playback without consuming another play
    if (audioRef.current && audioUrl && audioRef.current.currentTime > 0 && !audioRef.current.ended) {
      await audioRef.current.play().catch(() => {});
      setAudioPlaying(true);
      return;
    }

    if (audioPlaysUsed >= maxAudioPlays) {
      setAudioError(`You have already used all ${maxAudioPlays} allowed plays.`);
      return;
    }

    setAudioError(null);
    let urlToPlay = audioUrl;

    if (!urlToPlay) {
      setAudioLoading(true);
      const res = await fetchExamAudioApi(user, examRecord.sealedVault);
      setAudioLoading(false);
      if (!res.ok || !res.audioBase64) {
        setAudioUnavailable(true);
        setAudioError(
          res.error ||
            'Audio generation failed. You will not be penalized — Section E will be marked pending admin review.'
        );
        await updateDoc(doc(db, 'examinationAttempts', attempt.id), {
          audioUnavailable: true,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
        return;
      }
      urlToPlay = base64ToWavUrl(res.audioBase64, res.mimeType || 'audio/wav');
      setAudioUrl(urlToPlay);
    }

    const nextCount = audioPlaysUsed + 1;
    setAudioPlaysUsed(nextCount);
    await updateDoc(doc(db, 'examinationAttempts', attempt.id), {
      audioPlaysUsed: nextCount,
      updatedAt: serverTimestamp(),
    }).catch(() => {});

    if (audioRef.current) {
      audioRef.current.src = urlToPlay;
      audioRef.current.currentTime = 0;
      try {
        await audioRef.current.play();
        setAudioPlaying(true);
      } catch {
        setAudioError('Tap the Play button again to start audio playback on your device.');
      }
    }
  };

  // Helper to get active MCQ object
  const activeMcq = useMemo(() => {
    if (!publicExam) return null;
    if (currentQ >= 2 && currentQ <= 11) {
      return publicExam.sectionB.find((q) => q.questionNumber === currentQ) || null;
    }
    if (currentQ >= 12 && currentQ <= 21) {
      return publicExam.sectionC.questions.find((q) => q.questionNumber === currentQ) || null;
    }
    if (currentQ >= 23 && currentQ <= 30) {
      return publicExam.sectionE.questions.find((q) => q.questionNumber === currentQ) || null;
    }
    return null;
  }, [publicExam, currentQ]);

  const activeSection = sectionOfQuestion(currentQ);

  // ===== RENDER: LOADING =====
  if (phase === 'loading') {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <Loader2 className="mx-auto mb-3 h-8 w-8 animate-spin text-blue-600" />
        <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
          Loading your English Entrance Examination…
        </p>
      </div>
    );
  }

  // ===== RENDER: GENERATING =====
  if (phase === 'generating') {
    return (
      <div className="rounded-2xl border border-blue-200 bg-white p-10 text-center shadow-sm dark:border-blue-800 dark:bg-slate-900">
        <Loader2 className="mx-auto mb-4 h-10 w-10 animate-spin text-blue-600" />
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">
          Preparing Your Unique Entrance Exam…
        </h3>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-600 dark:text-slate-300">
          Creating 30 tailored questions across Self-Introduction, Grammar, Reading, Writing, and
          Listening Comprehension. Please stay on this screen for a few seconds.
        </p>
      </div>
    );
  }

  // ===== RENDER: SUBMITTING =====
  if (phase === 'submitting') {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-white p-10 text-center shadow-sm dark:border-emerald-800 dark:bg-slate-900">
        <Loader2 className="mx-auto mb-4 h-10 w-10 animate-spin text-emerald-600" />
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">
          Evaluating Your Examination…
        </h3>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-600 dark:text-slate-300">
          Calculating your multiple-choice scores, evaluating written responses against our rubric,
          saving your official result, and notifying the Birhan Tutors administrator.
        </p>
      </div>
    );
  }

  // ===== RENDER: RESULT VIEW =====
  if (phase === 'result' && resultDoc) {
    const siRubric: RubricScores | null = aiEvalDoc ? parseRubricScores(aiEvalDoc.selfIntroRubricJson) : null;
    const wrRubric: RubricScores | null = aiEvalDoc ? parseRubricScores(aiEvalDoc.writingRubricJson) : null;
    const sectionRows = [
      { label: 'Section A — Self-Introduction', score: resultDoc.selfIntroScore, max: 10 },
      { label: 'Section B — Grammar', score: resultDoc.grammarScore, max: 30 },
      { label: 'Section C — Reading Comprehension', score: resultDoc.readingScore, max: 20 },
      { label: 'Section D — Writing', score: resultDoc.writingScore, max: 10 },
      { label: 'Section E — Listening Comprehension', score: resultDoc.listeningScore, max: 30 },
    ];
    return (
      <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-700">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
              <Award className="h-3.5 w-3.5" /> Examination Completed
            </div>
            <h2 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
              English Proficiency Entrance Exam Result
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {resultDoc.teacherName} • Teacher ID: <span className="font-mono font-semibold">{resultDoc.tutorId}</span>
            </p>
          </div>
          <div className="text-right">
            <div className="text-4xl font-extrabold text-blue-700 dark:text-blue-400">
              {resultDoc.totalScore}
              <span className="text-lg font-semibold text-slate-400">/100</span>
            </div>
            <span
              className={`mt-1 inline-block rounded-full border px-3 py-0.5 text-xs font-bold ${getClassificationBadgeClass(resultDoc.classification)}`}
            >
              {resultDoc.classification}
            </span>
          </div>
        </div>

        {(resultDoc.aiEvaluationStatus === 'pending_review' || resultDoc.listeningStatus === 'pending_review') && (
          <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold">Pending Administrator Manual Review</p>
              <p className="mt-0.5 text-xs leading-relaxed">
                {resultDoc.aiEvaluationStatus === 'pending_review'
                  ? 'Automated written evaluation could not finish, so your written answers were flagged for manual review (not scored zero). '
                  : ''}
                {resultDoc.listeningStatus === 'pending_review'
                  ? 'Listening audio was unavailable during your session, so Section E will be reviewed by our team without penalizing you.'
                  : ''}
              </p>
            </div>
          </div>
        )}

        <div className="grid gap-3">
          {sectionRows.map((row) => {
            const pct = Math.min(100, Math.round((row.score / row.max) * 100));
            return (
              <div key={row.label} className="rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/50">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-700 dark:text-slate-200">{row.label}</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {row.score} / {row.max}
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                  <div
                    className="h-full rounded-full bg-blue-600 transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-4 text-sm dark:border-blue-900 dark:bg-blue-950/30">
          <div className="flex items-center gap-2 font-semibold text-blue-900 dark:text-blue-200">
            <ShieldCheck className="h-4 w-4" /> Application Approval Status:{' '}
            <span className="capitalize">{resultDoc.approvalStatus.replace(/_/g, ' ')}</span>
          </div>
          <p className="mt-1 text-xs text-blue-800 dark:text-blue-300">
            AI evaluation serves as a recommendation only. The Birhan Tutors administrator reviews all
            results and issues the final approval decision. Unauthorized retakes are locked.
          </p>
        </div>

        {aiEvalDoc && (
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">Strengths</h4>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-600 dark:text-slate-300">
                {(aiEvalDoc.strengths?.length ? aiEvalDoc.strengths : ['Completed all sections of the examination.']).map(
                  (s, i) => <li key={i}>{s}</li>
                )}
              </ul>
            </div>
            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">Recommendations</h4>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-600 dark:text-slate-300">
                {(aiEvalDoc.recommendations?.length
                  ? aiEvalDoc.recommendations
                  : ['Await administrator feedback and final decision.']
                ).map((r, i) => <li key={i}>{r}</li>)}
              </ul>
            </div>
            {siRubric && (
              <div className="rounded-xl border border-slate-200 p-4 text-xs dark:border-slate-700">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">Self-Introduction Feedback ({siRubric.total}/10)</h4>
                <p className="mt-1 text-slate-600 dark:text-slate-300">
                  Grammar {siRubric.grammar}/3 · Vocabulary {siRubric.vocabulary}/2 · Relevance {siRubric.relevance}/2 · Clarity {siRubric.clarityOrOrganization}/2 · Spelling {siRubric.spelling}/1
                </p>
                {siRubric.feedback && <p className="mt-2 text-slate-700 dark:text-slate-200">{siRubric.feedback}</p>}
              </div>
            )}
            {wrRubric && (
              <div className="rounded-xl border border-slate-200 p-4 text-xs dark:border-slate-700">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">Writing Feedback ({wrRubric.total}/10)</h4>
                <p className="mt-1 text-slate-600 dark:text-slate-300">
                  Grammar {wrRubric.grammar}/3 · Vocabulary {wrRubric.vocabulary}/2 · Organization {wrRubric.clarityOrOrganization}/2 · Relevance {wrRubric.relevance}/2 · Spelling {wrRubric.spelling}/1
                </p>
                {wrRubric.feedback && <p className="mt-2 text-slate-700 dark:text-slate-200">{wrRubric.feedback}</p>}
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-3 pt-2">
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Return to Dashboard
            </button>
          )}
        </div>
      </div>
    );
  }

  // ===== RENDER: INTRO / INSTRUCTIONS SCREEN =====
  if (phase === 'intro') {
    return (
      <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
              <FileText className="h-3.5 w-3.5" /> Birhan Tutors Entrance Exam
            </span>
            <h2 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
              English Proficiency Entrance Examination
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Candidate: <span className="font-semibold">{teacherName}</span> · ID:{' '}
              <span className="font-mono">{tutorId}</span>
            </p>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
              aria-label="Close examination"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {retakeAllowed && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
            An administrator has authorized a retake examination for your account. Starting now will
            generate a brand-new set of 30 questions.
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
            <div className="text-xs text-slate-500 dark:text-slate-400">Total Questions</div>
            <div className="mt-1 text-xl font-bold text-slate-900 dark:text-white">30</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
            <div className="text-xs text-slate-500 dark:text-slate-400">Total Marks</div>
            <div className="mt-1 text-xl font-bold text-slate-900 dark:text-white">100</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
            <div className="text-xs text-slate-500 dark:text-slate-400">Duration</div>
            <div className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
              {settings.durationMinutes} min
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
            <div className="text-xs text-slate-500 dark:text-slate-400">Passing Score</div>
            <div className="mt-1 text-xl font-bold text-emerald-600 dark:text-emerald-400">
              {settings.passingScore}/100
            </div>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-5">
          {EXAM_SECTION_META.map((sec) => (
            <div
              key={sec.id}
              className="rounded-xl border border-slate-200 p-3 text-center dark:border-slate-700"
            >
              <div className="text-xs font-bold text-blue-600 dark:text-blue-400">
                Section {sec.id}
              </div>
              <div className="mt-0.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                {sec.short}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {sec.questions} · {sec.maxMarks} pts
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs leading-relaxed text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
          <div className="mb-1.5 font-bold">Important Examination Rules</div>
          <ul className="list-disc space-y-1 pl-4">
            <li>Your unique exam saves automatically — refreshing the page resumes the same exam without losing answers.</li>
            <li>The countdown timer runs continuously and automatically submits saved answers when time expires.</li>
            <li>Section E (Listening) allows a maximum of <strong>{settings.maxAudioPlays} plays</strong>. Audio transcripts are hidden.</li>
            <li>If audio or automated written evaluation encounters an issue, you will never be penalized; the section goes to manual review.</li>
            <li>Only one attempt is permitted unless an administrator authorizes a retake.</li>
          </ul>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Take Later
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleStartExam()}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-blue-700"
          >
            <Play className="h-4 w-4" /> Start Examination
          </button>
        </div>
      </div>
    );
  }

  // ===== RENDER: ACTIVE EXAM =====
  if (!publicExam || !attempt) return null;

  const timerWarning =
    secondsLeft <= 180
      ? 'border-red-300 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300'
      : secondsLeft <= 600
        ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
        : 'border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100';

  const progressPct = Math.round((answeredCount / 30) * 100);
  const introWords = countWords(selfIntro);
  const introLines = countEffectiveLines(selfIntro);
  const writingWords = countWords(writing);
  const writingLines = countEffectiveLines(writing);

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 dark:border-slate-700 dark:bg-slate-900">
      {/* Hidden audio element */}
      <audio
        ref={audioRef}
        onEnded={() => setAudioPlaying(false)}
        onPause={() => setAudioPlaying(false)}
        className="hidden"
      />

      {/* Sticky Top Header: Progress + Timer + Save State */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-700">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-400">
            Section {activeSection} — {EXAM_SECTION_META.find((s) => s.id === activeSection)?.label}
          </div>
          <div className="text-sm font-bold text-slate-900 dark:text-white">
            Question {currentQ} of 30 · {answeredCount}/30 answered ({progressPct}%)
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {saveState === 'saving'
              ? 'Saving…'
              : saveState === 'saved'
                ? 'Saved'
                : saveState === 'error'
                  ? 'Save retry'
                  : 'Auto-save on'}
          </span>
          <div className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-mono text-sm font-bold ${timerWarning}`}>
            <Clock className="h-4 w-4" />
            {formatExamTimer(secondsLeft)}
          </div>
          <button
            type="button"
            onClick={() => setShowConfirmSubmit(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
          >
            <Send className="h-3.5 w-3.5" /> Submit
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        <div
          className="h-full rounded-full bg-blue-600 transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {EXAM_SECTION_META.map((sec) => {
          const isCurrent = activeSection === sec.id;
          const qs = SECTION_QUESTIONS[sec.id];
          const doneInSec = qs.filter((q) => answeredSet.has(q)).length;
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => setCurrentQ(qs[0])}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                isCurrent
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              <span>
                {sec.id}: {sec.short}
              </span>
              <span className={isCurrent ? 'text-blue-100' : 'text-slate-400'}>
                ({doneInSec}/{qs.length})
              </span>
            </button>
          );
        })}
      </div>

      {/* Main Question Body */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 sm:p-5 dark:border-slate-700 dark:bg-slate-800/30">
        {/* SECTION A: SELF-INTRODUCTION (Q1) */}
        {currentQ === 1 && (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 text-blue-700 dark:text-blue-300">
                <UserCheck className="h-5 w-5" />
                <h3 className="text-base font-bold">Question 1: Self-Introduction</h3>
              </div>
              <span className="rounded-lg bg-blue-100 px-2.5 py-1 text-xs font-bold text-blue-800 dark:bg-blue-950 dark:text-blue-200">
                10 marks
              </span>
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-200">
              {publicExam.sectionA.prompt} Be sure to cover:
            </p>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {publicExam.sectionA.checklist.map((item) => (
                <div key={item} className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-blue-500" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
            <textarea
              value={selfIntro}
              onChange={(e) => setSelfIntro(e.target.value)}
              rows={9}
              placeholder="Write your detailed self-introduction here (at least 7 lines / ~90+ words)…"
              className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-600 dark:bg-slate-900 dark:text-white"
            />
            <div className="flex flex-wrap justify-between gap-2 text-xs">
              <span className={introLines >= 7 || introWords >= 90 ? 'font-semibold text-emerald-600' : 'text-slate-500'}>
                Lines: {introLines} / 7 min · Words: {introWords} / ~90 min
              </span>
              <span className="text-slate-500">
                Rubric: Grammar 3 · Vocabulary 2 · Relevance 2 · Clarity 2 · Spelling 1
              </span>
            </div>
          </div>
        )}

        {/* SECTION D: WRITING (Q22) */}
        {currentQ === 22 && (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 text-blue-700 dark:text-blue-300">
                <PenTool className="h-5 w-5" />
                <h3 className="text-base font-bold">Question 22: Writing</h3>
              </div>
              <span className="rounded-lg bg-blue-100 px-2.5 py-1 text-xs font-bold text-blue-800 dark:bg-blue-950 dark:text-blue-200">
                10 marks
              </span>
            </div>
            <div className="rounded-xl border border-blue-200 bg-white p-3.5 dark:border-blue-900 dark:bg-slate-900">
              <div className="text-xs font-semibold uppercase text-blue-600 dark:text-blue-400">
                Assigned Writing Topic
              </div>
              <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                {publicExam.sectionD.topic}
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                {publicExam.sectionD.prompt}
              </p>
            </div>
            <textarea
              value={writing}
              onChange={(e) => setWriting(e.target.value)}
              rows={7}
              placeholder="Write your 5-line paragraph (~60+ words) here…"
              className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-600 dark:bg-slate-900 dark:text-white"
            />
            <div className="flex flex-wrap justify-between gap-2 text-xs">
              <span className={writingLines >= 5 || writingWords >= 60 ? 'font-semibold text-emerald-600' : 'text-slate-500'}>
                Lines: {writingLines} / 5 min · Words: {writingWords} / ~60 min
              </span>
              <span className="text-slate-500">
                Rubric: Grammar 3 · Vocabulary 2 · Organization 2 · Relevance 2 · Spelling 1
              </span>
            </div>
          </div>
        )}

        {/* READING PASSAGE (for Section C Q12-21) */}
        {activeSection === 'C' && (
          <div className="mb-4 rounded-xl border border-blue-200 bg-white p-4 dark:border-blue-900 dark:bg-slate-900">
            <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase text-blue-700 dark:text-blue-300">
              <BookOpen className="h-4 w-4" /> Reading Passage: {publicExam.sectionC.topic}
            </div>
            <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-200">
              {publicExam.sectionC.passage}
            </p>
          </div>
        )}

        {/* LISTENING AUDIO PLAYER (for Section E Q23-30 — TRANSCRIPT NEVER SHOWN) */}
        {activeSection === 'E' && (
          <div className="mb-4 rounded-xl border border-indigo-200 bg-white p-4 dark:border-indigo-900 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Headphones className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    Listening Audio Passage
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Topic: {publicExam.sectionE.topic} · Transcript is hidden
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                    remainingPlays > 0
                      ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'
                      : 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300'
                  }`}
                >
                  Plays left: {remainingPlays} / {maxAudioPlays}
                </span>
                <button
                  type="button"
                  disabled={audioLoading || (remainingPlays === 0 && !audioPlaying)}
                  onClick={() => void handlePlayAudio()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {audioLoading ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading Audio…
                    </>
                  ) : audioPlaying ? (
                    <>
                      <Pause className="h-3.5 w-3.5" /> Pause
                    </>
                  ) : remainingPlays > 0 ? (
                    <>
                      <Volume2 className="h-3.5 w-3.5" /> Play Audio
                    </>
                  ) : (
                    <>
                      <Lock className="h-3.5 w-3.5" /> Limit Reached
                    </>
                  )}
                </button>
              </div>
            </div>
            {audioError && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                <span>{audioError}</span>
                {audioUnavailable && (
                  <button
                    type="button"
                    onClick={() => {
                      setAudioUnavailable(false);
                      setAudioError(null);
                      void handlePlayAudio();
                    }}
                    className="inline-flex items-center gap-1 font-bold underline"
                  >
                    <RefreshCw className="h-3 w-3" /> Retry Audio
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* MCQ RENDERER (B, C, E) */}
        {activeMcq && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {activeMcq.skillTag}
                </span>
                <h3 className="mt-0.5 text-base font-bold text-slate-900 dark:text-white">
                  Q{activeMcq.questionNumber}. {activeMcq.prompt}
                </h3>
              </div>
              <span className="shrink-0 rounded-lg bg-blue-100 px-2.5 py-1 text-xs font-bold text-blue-800 dark:bg-blue-950 dark:text-blue-200">
                {activeMcq.marks} {activeMcq.marks === 1 ? 'mark' : 'marks'}
              </span>
            </div>
            <div className="grid gap-2.5">
              {activeMcq.options.map((opt, idx) => {
                const letter = ['A', 'B', 'C', 'D'][idx];
                const selected = mcqAnswers[String(activeMcq.questionNumber)] === idx;
                return (
                  <button
                    key={letter}
                    type="button"
                    onClick={() =>
                      setMcqAnswers((prev) => ({
                        ...prev,
                        [String(activeMcq.questionNumber)]: idx,
                      }))
                    }
                    className={`flex w-full items-center gap-3 rounded-xl border p-3.5 text-left text-sm transition ${
                      selected
                        ? 'border-blue-600 bg-blue-50 font-semibold text-blue-900 ring-1 ring-blue-600 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-100'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50/40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                        selected
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {letter}
                    </span>
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Prev / Next Navigation */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          disabled={currentQ <= 1}
          onClick={() => setCurrentQ((q) => Math.max(1, q - 1))}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <ChevronLeft className="h-4 w-4" /> Previous
        </button>
        {currentQ < 30 ? (
          <button
            type="button"
            onClick={() => setCurrentQ((q) => Math.min(30, q + 1))}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Next <ChevronRight className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setShowConfirmSubmit(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-bold text-white hover:bg-emerald-700"
          >
            <Send className="h-4 w-4" /> Review & Submit
          </button>
        )}
      </div>

      {/* Question Navigator Grid (1–30) */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/40">
        <div className="mb-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <span className="font-semibold">Question Navigator</span>
          <span>Green = answered · Blue = current</span>
        </div>
        <div className="grid grid-cols-10 gap-1.5 sm:grid-cols-15">
          {Array.from({ length: 30 }, (_, i) => i + 1).map((num) => {
            const isActive = num === currentQ;
            const isDone = answeredSet.has(num);
            return (
              <button
                key={num}
                type="button"
                onClick={() => setCurrentQ(num)}
                className={`h-8 rounded-lg text-xs font-bold transition ${
                  isActive
                    ? 'bg-blue-600 text-white ring-2 ring-blue-300'
                    : isDone
                      ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200 dark:bg-emerald-950 dark:text-emerald-300'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                {num}
              </button>
            );
          })}
        </div>
      </div>

      {/* Confirm Submission Modal */}
      {showConfirmSubmit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl dark:bg-slate-900">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Submit Your Entrance Examination?
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              You have answered <strong>{answeredCount} of 30</strong> questions.
              {30 - answeredCount > 0 ? (
                <span className="text-amber-700 dark:text-amber-300">
                  {' '}
                  {30 - answeredCount} question(s) are still unanswered.
                </span>
              ) : (
                ' All questions are answered!'
              )}
            </p>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Once submitted, you cannot edit your answers or retake the exam unless authorized by
              an administrator.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowConfirmSubmit(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200"
              >
                Continue Exam
              </button>
              <button
                type="button"
                onClick={() => void handleSubmitExam('manual')}
                className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-bold text-white hover:bg-emerald-700"
              >
                Confirm & Submit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
