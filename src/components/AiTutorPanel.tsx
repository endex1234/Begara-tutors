import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  HelpCircle,
  ListChecks,
  Loader2,
  LogIn,
  RotateCcw,
  Send,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import type { AiProviderId, AiTutorMode, Language, LearningSettings } from '../types';
import {
  getProviderLabel,
  getTodayDateKey,
  LEARNING_LANGUAGE_LABELS,
  normalizeLearningSettings,
  type ServerProviderAvailability,
} from '../utils/learningConfig';
import { generateSafeId } from '../utils/fileUpload';

export interface AiTutorContextPreset {
  gradeLevel?: string;
  subject?: string;
  topic?: string;
  language?: Language;
  mode?: AiTutorMode;
  prompt?: string;
}

interface AiTutorPanelProps {
  user: User | null;
  lang: Language;
  learningSettings?: LearningSettings | null;
  serverProviders: ServerProviderAvailability | null;
  initialPreset?: AiTutorContextPreset | null;
  studentGrade?: string;
  onSignIn: () => void;
  onBookTutor?: () => void;
  onAiUsed?: () => void;
}

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  mode: AiTutorMode;
  provider?: AiProviderId;
  model?: string;
  language: Language;
  timestamp: string;
}

const MODE_OPTIONS: Array<{
  id: AiTutorMode;
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'question',
    label: 'Ask Question',
    hint: 'Direct, grade-appropriate academic answer',
    icon: HelpCircle,
  },
  {
    id: 'explain',
    label: 'Step-by-Step',
    hint: 'Clear worked steps, rules & mistakes to avoid',
    icon: BookOpen,
  },
  {
    id: 'practice',
    label: 'Practice Questions',
    hint: 'Generate 5 MCQ & short exercises with hints',
    icon: ListChecks,
  },
  {
    id: 'feedback',
    label: 'Answer Feedback',
    hint: 'Submit your attempt for grading & corrections',
    icon: ClipboardCheck,
  },
];

const STARTER_PROMPTS: Record<AiTutorMode, string[]> = {
  question: [
    'What is the difference between speed and velocity?',
    'Explain photosynthesis simply with an example.',
    'How do I solve linear equations with fractions?',
  ],
  explain: [
    'Solve 2x² - 7x + 3 = 0 step by step.',
    'Explain Newton’s Second Law (F = ma) with worked problems.',
    'How do we balance chemical equations?',
  ],
  practice: [
    'Give me practice questions on quadratic equations.',
    'Quiz me on human circulatory system.',
    'Practice questions on present perfect vs past simple.',
  ],
  feedback: [
    'Solve for x: 3x + 5 = 20',
    'Find the area of a triangle with base 8 cm and height 5 cm.',
    'Write a topic sentence about why forests matter in Ethiopia.',
  ],
};

export const AiTutorPanel: React.FC<AiTutorPanelProps> = ({
  user,
  lang,
  learningSettings = null,
  serverProviders,
  initialPreset = null,
  studentGrade,
  onSignIn,
  onBookTutor,
  onAiUsed,
}) => {
  const settings = useMemo(
    () => normalizeLearningSettings(learningSettings),
    [learningSettings]
  );

  const [provider, setProvider] = useState<AiProviderId>(settings.defaultProvider);
  const [mode, setMode] = useState<AiTutorMode>('explain');
  const [gradeLevel, setGradeLevel] = useState<string>(
    studentGrade || settings.managedGrades[Math.min(10, settings.managedGrades.length - 1)] || 'Grade 8'
  );
  const [subject, setSubject] = useState<string>(settings.managedSubjects[0] || 'Mathematics');
  const [topic, setTopic] = useState<string>('');
  const [tutorLang, setTutorLang] = useState<Language>(lang);
  const [questionInput, setQuestionInput] = useState<string>('');
  const [answerAttempt, setAnswerAttempt] = useState<string>('');
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [sessionCount, setSessionCount] = useState(0);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setTutorLang(lang);
  }, [lang]);

  useEffect(() => {
    if (!settings.enabledProviders.includes(provider)) {
      setProvider(settings.defaultProvider);
    }
  }, [settings.enabledProviders, settings.defaultProvider, provider]);

  useEffect(() => {
    if (studentGrade && settings.managedGrades.includes(studentGrade) && !initialPreset?.gradeLevel) {
      setGradeLevel(studentGrade);
    }
  }, [studentGrade, settings.managedGrades, initialPreset?.gradeLevel]);

  useEffect(() => {
    if (!initialPreset) return;
    if (initialPreset.gradeLevel) setGradeLevel(initialPreset.gradeLevel);
    if (initialPreset.subject) setSubject(initialPreset.subject);
    if (initialPreset.topic !== undefined) setTopic(initialPreset.topic);
    if (initialPreset.language) setTutorLang(initialPreset.language);
    if (initialPreset.mode) setMode(initialPreset.mode);
    if (initialPreset.prompt) setQuestionInput(initialPreset.prompt);
  }, [initialPreset]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [turns.length, loading]);

  const isSelectedProviderAvailable =
    serverProviders === null
      ? true
      : provider === 'openai'
        ? serverProviders.openai
        : serverProviders.gemini;

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1600);
    } catch {
      // ignore clipboard denial
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);

    if (!user || !user.emailVerified) {
      onSignIn();
      return;
    }

    const cleanQuestion = questionInput.trim();
    const cleanAttempt = answerAttempt.trim();

    if (mode !== 'practice' && cleanQuestion.length < 3) {
      setError('Please type your academic question or problem (at least 3 characters).');
      return;
    }
    if (mode === 'feedback' && cleanAttempt.length < 1) {
      setError('Please write your answer attempt so the AI Tutor can review and give feedback.');
      return;
    }
    if (sessionCount >= settings.dailyAiLimitPerStudent) {
      setError(
        `Session limit reached (${settings.dailyAiLimitPerStudent} queries). Please take a short break or book a 1-on-1 tutor.`
      );
      return;
    }

    const displayUserText =
      mode === 'feedback'
        ? `Question: ${cleanQuestion}\n\nMy Answer: ${cleanAttempt}`
        : cleanQuestion || `Generate 5 practice questions for ${gradeLevel} ${subject}${topic ? ` — ${topic}` : ''}.`;

    const userTurn: ChatTurn = {
      id: generateSafeId('u'),
      role: 'user',
      text: displayUserText,
      mode,
      language: tutorLang,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const historyPayload = turns.slice(-6).map((t) => ({
      role: t.role,
      text: t.text.slice(0, 1200),
    }));

    setTurns((prev) => [...prev, userTurn]);
    setLoading(true);
    setQuestionInput('');
    if (mode === 'feedback') setAnswerAttempt('');

    try {
      const idToken = await user.getIdToken();
      const requestedModel = provider === 'openai' ? settings.openAiModel : settings.geminiModel;

      const res = await fetch('/api/learning/ai-tutor', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          provider,
          model: requestedModel,
          mode,
          gradeLevel,
          subject,
          topic: topic.trim(),
          language: tutorLang,
          message: cleanQuestion,
          studentAnswer: cleanAttempt,
          history: historyPayload,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        reply?: string;
        provider?: AiProviderId;
        model?: string;
        durationMs?: number;
        error?: string;
      };

      if (!res.ok || !data.reply) {
        setError(data.error || 'The AI Tutor could not respond right now. Please try again.');
        setTurns((prev) => prev.filter((item) => item.id !== userTurn.id));
        setQuestionInput(cleanQuestion);
        if (mode === 'feedback') setAnswerAttempt(cleanAttempt);
        return;
      }

      const usedProvider: AiProviderId = data.provider === 'openai' ? 'openai' : 'gemini';
      const usedModel = (data.model || requestedModel).slice(0, 64);
      const durationMs = Math.max(0, Math.min(120000, Math.round(Number(data.durationMs) || 0)));

      const assistantTurn: ChatTurn = {
        id: generateSafeId('a'),
        role: 'assistant',
        text: data.reply,
        mode,
        provider: usedProvider,
        model: usedModel,
        language: tutorLang,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setTurns((prev) => [...prev, assistantTurn]);
      setSessionCount((c) => c + 1);

      // Persist anonymized usage log to Firestore for admin AI usage monitoring
      const logId = generateSafeId('ailog');
      try {
        await setDoc(doc(db, 'aiUsageLogs', logId), {
          userId: user.uid,
          userEmail: (user.email || '').slice(0, 120),
          provider: usedProvider,
          model: usedModel,
          mode,
          gradeLevel: gradeLevel.slice(0, 24),
          subject: subject.slice(0, 60),
          language: tutorLang,
          durationMs,
          dateKey: getTodayDateKey(),
          createdAt: serverTimestamp(),
        });
        onAiUsed?.();
      } catch (logErr) {
        console.warn('AI usage log skipped:', logErr);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error while contacting AI Tutor.');
      setTurns((prev) => prev.filter((item) => item.id !== userTurn.id));
      setQuestionInput(cleanQuestion);
      if (mode === 'feedback') setAnswerAttempt(cleanAttempt);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Editorial AI Tutor Header */}
      <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-semibold text-[#1D4ED8] dark:text-amber-300">
            Birhan AI Tutor · Gemini &amp; ChatGPT
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] dark:text-white tracking-tight text-balance">
            Step-by-step academic tutoring in four languages
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Ask homework questions, generate practice quizzes, and receive feedback on your answers in English, Amharic, Afaan Oromo, and Tigrigna.
          </p>
        </div>

        {/* Provider Switcher */}
        <div className="flex flex-col gap-2 shrink-0">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Choose AI provider
          </span>
          <div className="flex flex-wrap gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            {settings.enabledProviders.map((pid) => {
              const active = provider === pid;
              const configured =
                serverProviders === null
                  ? true
                  : pid === 'openai'
                    ? serverProviders.openai
                    : serverProviders.gemini;
              return (
                <button
                  key={pid}
                  type="button"
                  onClick={() => {
                    setProvider(pid);
                    setError(null);
                  }}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#0F172A] text-white dark:bg-amber-400 dark:text-[#0F172A] shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white'
                  }`}
                >
                  <Bot className="w-3.5 h-3.5" />
                  <span>{getProviderLabel(pid)}</span>
                  <span
                    className={`text-[11px] font-normal ${
                      active
                        ? 'text-blue-200 dark:text-slate-800'
                        : configured
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {configured ? 'Ready' : 'Not set'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Controls Card */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Grade Level
            </label>
            <select
              value={gradeLevel}
              onChange={(e) => setGradeLevel(e.target.value)}
              className="w-full px-3 py-2 text-sm font-semibold rounded-xl bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            >
              {settings.managedGrades.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Subject
            </label>
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3 py-2 text-sm font-semibold rounded-xl bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            >
              {settings.managedSubjects.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Topic (Optional)
            </label>
            <input
              type="text"
              maxLength={120}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., Quadratic Equations"
              className="w-full px-3 py-2 text-sm rounded-xl bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Tutor Language
            </label>
            <select
              value={tutorLang}
              onChange={(e) => setTutorLang(e.target.value as Language)}
              className="w-full px-3 py-2 text-sm font-semibold rounded-xl bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            >
              {(['en', 'am', 'om', 'ti'] as Language[]).map((code) => (
                <option key={code} value={code}>
                  {LEARNING_LANGUAGE_LABELS[code].native} ({LEARNING_LANGUAGE_LABELS[code].label})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Mode Buttons */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {MODE_OPTIONS.map((m) => {
            const Icon = m.icon;
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setMode(m.id);
                  setError(null);
                }}
                className={`text-left p-3 rounded-xl border transition-all ${
                  active
                    ? 'bg-[#0F172A] dark:bg-amber-400 border-[#0F172A] dark:border-amber-400 text-white dark:text-[#0F172A]'
                    : 'bg-[#F8FAFC] dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-[#1E3A8A]'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-extrabold">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{m.label}</span>
                </div>
                <p
                  className={`text-[11px] mt-1 leading-snug ${
                    active ? 'text-blue-100 dark:text-slate-800' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {m.hint}
                </p>
              </button>
            );
          })}
        </div>

        {!isSelectedProviderAvailable && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
            <span>
              <strong>{getProviderLabel(provider)}</strong> is not configured with a server API key yet.
              {provider === 'openai' && serverProviders?.gemini
                ? ' Switch to Google Gemini above to start chatting immediately, or configure OPENAI_API_KEY in server environment variables.'
                : ' Please add the API key in your server environment variables.'}
            </span>
          </div>
        )}
      </div>

      {/* Chat Workspace */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col">
        <div className="px-5 py-3 bg-[#F8FAFC] dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 font-bold text-slate-700 dark:text-slate-200">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>
              {gradeLevel} · {subject} · {LEARNING_LANGUAGE_LABELS[tutorLang].native}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono-nums text-slate-500 dark:text-slate-400">
              {sessionCount} / {settings.dailyAiLimitPerStudent} today
            </span>
            {turns.length > 0 && (
              <button
                type="button"
                onClick={() => setTurns([])}
                className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900 dark:hover:text-white font-semibold"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Clear Chat</span>
              </button>
            )}
          </div>
        </div>

        {/* Messages Area */}
        <div className="p-5 min-h-[280px] max-h-[520px] overflow-y-auto space-y-4">
          {turns.length === 0 ? (
            <div className="text-center py-6 space-y-4">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-[#1E3A8A] dark:text-amber-300 flex items-center justify-center">
                <Bot className="w-6 h-6" />
              </div>
              <div className="space-y-1 max-w-md mx-auto">
                <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                  Ready to learn {subject} in {LEARNING_LANGUAGE_LABELS[tutorLang].native}?
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Pick a quick prompt below or type your own question.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2 max-w-2xl mx-auto">
                {STARTER_PROMPTS[mode].map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => setQuestionInput(prompt)}
                    className="px-3 py-2 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#1E3A8A] dark:hover:border-amber-400 transition-colors"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            turns.map((turn) => (
              <div
                key={turn.id}
                className={`flex ${turn.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[90%] sm:max-w-[82%] rounded-2xl p-4 space-y-2 text-sm leading-relaxed ${
                    turn.role === 'user'
                      ? 'bg-[#0F172A] text-white'
                      : 'bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 text-[10px] font-bold uppercase tracking-wider opacity-75">
                    <span>
                      {turn.role === 'user'
                        ? `You · ${turn.mode}`
                        : `${getProviderLabel(turn.provider || 'gemini')} · ${turn.model || ''}`}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-nums">{turn.timestamp}</span>
                      {turn.role === 'assistant' && (
                        <button
                          type="button"
                          onClick={() => handleCopy(turn.id, turn.text)}
                          className="inline-flex items-center gap-1 hover:opacity-100"
                          title="Copy answer"
                        >
                          {copiedId === turn.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="whitespace-pre-wrap break-words">{turn.text}</div>
                </div>
              </div>
            ))
          )}

          {loading && (
            <div className="flex justify-start">
              <div className="rounded-2xl bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-4 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#1E3A8A] dark:text-amber-400" />
                <span>
                  {getProviderLabel(provider)} is preparing your{' '}
                  {mode === 'practice' ? 'practice questions' : mode === 'feedback' ? 'feedback' : 'step-by-step reply'}...
                </span>
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Input Composer */}
        <form
          onSubmit={handleSend}
          className="p-4 bg-[#F8FAFC] dark:bg-[#0B1120] border-t border-slate-200 dark:border-slate-800 space-y-3"
        >
          {error && (
            <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-800 dark:text-red-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {!user ? (
            <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800">
              <span className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                Sign in with Google to ask questions and save your learning progress.
              </span>
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F172A] text-xs font-extrabold"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In with Google</span>
              </button>
            </div>
          ) : (
            <>
              <textarea
                rows={mode === 'feedback' ? 2 : 3}
                maxLength={2500}
                value={questionInput}
                onChange={(e) => setQuestionInput(e.target.value)}
                placeholder={
                  mode === 'practice'
                    ? `Optional focus (e.g., "Word problems on linear equations") or leave blank for 5 mixed ${subject} questions...`
                    : mode === 'feedback'
                      ? 'Paste the question or exercise you tried...'
                      : `Ask your ${gradeLevel} ${subject} question in ${LEARNING_LANGUAGE_LABELS[tutorLang].native}...`
                }
                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-400/50 focus:border-[#1E3A8A]"
              />

              {mode === 'feedback' && (
                <textarea
                  rows={2}
                  maxLength={2000}
                  value={answerAttempt}
                  onChange={(e) => setAnswerAttempt(e.target.value)}
                  placeholder="Write your answer attempt or steps here so the AI Tutor can check your work..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-white dark:bg-[#111827] border border-amber-300 dark:border-amber-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-400/50"
                />
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                {onBookTutor ? (
                  <button
                    type="button"
                    onClick={onBookTutor}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1E3A8A] dark:text-amber-300 hover:underline"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>Need a real 1-on-1 teacher? Book a Tutor</span>
                  </button>
                ) : (
                  <span className="text-[11px] text-slate-500">
                    Powered securely via server-side API
                  </span>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F172A] hover:bg-[#1E3A8A] text-amber-300 text-xs sm:text-sm font-extrabold disabled:opacity-50 transition-colors"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  <span>
                    {mode === 'practice'
                      ? 'Generate Practice'
                      : mode === 'feedback'
                        ? 'Check My Answer'
                        : 'Ask AI Tutor'}
                  </span>
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
};
