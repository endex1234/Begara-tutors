import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Bot, Loader2, Lock, LogIn, Send, Sparkles, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { type TranslationDict } from '../i18n/translations';
import { type Language, type ParentRequest, type TutorProfile } from '../types';

interface AssistantChatbotProps {
  t: TranslationDict;
  lang: Language;
  user: User | null;
  isAdmin: boolean;
  tutors: TutorProfile[];
  parentRequests: ParentRequest[];
  onSignIn: () => void;
}

interface AssistantTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

const MAX_INFO_BOT_QUESTIONS = 1;

export const AssistantChatbot: React.FC<AssistantChatbotProps> = ({
  t,
  lang,
  user,
  isAdmin,
  tutors,
  parentRequests,
  onSignIn,
}) => {
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<AssistantTurn[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingQuota, setLoadingQuota] = useState(false);
  const [questionsUsed, setQuestionsUsed] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!user) {
      setTurns([]);
      setQuestionsUsed(0);
      setLoadingQuota(false);
      setErrorMsg(null);
      return;
    }

    let cancelled = false;
    setLoadingQuota(true);
    getDoc(doc(db, 'assistantUsage', user.uid))
      .then((snap) => {
        if (cancelled) return;
        const count = snap.exists() ? Number(snap.data()?.askCount) || 0 : 0;
        setQuestionsUsed(Math.min(MAX_INFO_BOT_QUESTIONS, Math.max(0, count)));
      })
      .catch(() => {
        if (!cancelled) setQuestionsUsed(0);
      })
      .finally(() => {
        if (!cancelled) setLoadingQuota(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    if (open) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [turns, loading, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const limitReached = Boolean(user) && questionsUsed >= MAX_INFO_BOT_QUESTIONS;

  const sendQuestion = async (rawQuestion: string) => {
    const question = rawQuestion.trim();
    if (!question || loading || loadingQuota) return;

    if (!user) {
      setErrorMsg(t.assistantSignInRequired);
      return;
    }

    if (questionsUsed >= MAX_INFO_BOT_QUESTIONS) {
      setErrorMsg(t.assistantLimitReached);
      return;
    }

    setErrorMsg(null);
    setLoading(true);

    try {
      const usageRef = doc(db, 'assistantUsage', user.uid);
      const latestSnap = await getDoc(usageRef);
      const currentCount = latestSnap.exists() ? Number(latestSnap.data()?.askCount) || 0 : 0;

      if (currentCount >= MAX_INFO_BOT_QUESTIONS) {
        setQuestionsUsed(MAX_INFO_BOT_QUESTIONS);
        setErrorMsg(t.assistantLimitReached);
        return;
      }

      const idToken = await user.getIdToken();
      const userTurn: AssistantTurn = {
        id: `u_${Date.now()}`,
        role: 'user',
        text: question,
      };
      setTurns([userTurn]);
      setInput('');

      const response = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          message: question,
          lang,
          isAdmin,
          tutors: tutors.slice(0, 60).map((tut) => ({
            fullName: tut.fullName,
            gradesTaught: tut.gradesTaught,
            subjects: tut.subjects,
            villagesCovered: tut.villagesCovered,
            city: tut.city,
            hourlyRateMin: tut.hourlyRateMin,
            hourlyRateMax: tut.hourlyRateMax,
            experienceYears: tut.experienceYears,
            educationSummary: tut.educationSummary,
            languagesSpoken: tut.languagesSpoken,
            status: tut.status,
            nationalIdVerified: tut.nationalIdVerified,
            cvVerified: tut.cvVerified,
            bio: tut.bio,
          })),
          parents: parentRequests.slice(0, 60).map((req) => ({
            parentFirstName: req.parentFirstName,
            studentName: req.studentName,
            isBabyOrToddler: req.isBabyOrToddler,
            gradeLevel: req.gradeLevel,
            subjects: req.subjects,
            village: req.village,
            city: req.city,
            budgetMin: req.budgetMin,
            budgetMax: req.budgetMax,
            scheduleNote: req.scheduleNote,
            notes: req.notes,
            status: req.status,
            nationalIdVerified: req.nationalIdVerified,
          })),
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
      };

      if (response.status === 429) {
        setQuestionsUsed(MAX_INFO_BOT_QUESTIONS);
        setTurns([]);
        setErrorMsg(payload.error || t.assistantLimitReached);
        return;
      }

      if (!response.ok || !payload.reply) {
        setTurns([]);
        throw new Error(payload.error || 'Assistant could not answer right now.');
      }

      try {
        await setDoc(usageRef, {
          ownerId: user.uid,
          askCount: 1,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Quota already enforced server-side if doc already existed
      }

      setQuestionsUsed(MAX_INFO_BOT_QUESTIONS);
      setTurns([
        userTurn,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: payload.reply,
        },
      ]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Assistant request failed.');
    } finally {
      setLoading(false);
    }
  };

  const quickPrompts = [
    t.assistantPrompt1,
    t.assistantPrompt2,
    t.assistantPrompt3,
  ];

  return (
    <div className="fixed bottom-5 right-5 z-40 no-print">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2.5 px-4 py-3 text-xs sm:text-sm font-semibold text-white bg-slate-900 dark:bg-slate-700 rounded-2xl shadow-lg hover:bg-slate-800 dark:hover:bg-slate-600 hover:-translate-y-0.5 transition-all"
          aria-label={t.assistantTitle}
        >
          <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{t.assistantTriggerBtn}</span>
        </button>
      ) : (
        <div
          role="dialog"
          aria-label={t.assistantTitle}
          className="w-[calc(100vw-2rem)] sm:w-[400px] max-h-[78vh] bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-view-enter"
        >
          {/* Header */}
          <div className="px-4 py-3.5 bg-slate-900 dark:bg-slate-700 text-white flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-[#1D4ED8] flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4 text-white" />
              </div>
              <div className="min-w-0">
                <h3 className="font-display text-sm font-bold truncate">{t.assistantTitle}</h3>
                <p className="text-[11px] text-slate-300 truncate font-mono-nums">
                  {user
                    ? `${loadingQuota ? '...' : `${questionsUsed} / ${MAX_INFO_BOT_QUESTIONS}`} ${t.assistantQuestionsUsedLabel}`
                    : `${tutors.length} tutors · ${parentRequests.length} parents`}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close assistant"
              className="p-1.5 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F8FAFC] dark:bg-[#0B1120] min-h-[240px]">
            {!user ? (
              <div className="p-4 bg-white dark:bg-[#111827] border border-amber-200 dark:border-amber-800/70 rounded-2xl space-y-3 text-center">
                <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 flex items-center justify-center mx-auto">
                  <Lock className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {t.assistantSignInRequired}
                </p>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] transition-colors"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{t.assistantSignInBtn}</span>
                </button>
              </div>
            ) : loadingQuota ? (
              <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Loader2 className="w-4 h-4 animate-spin text-[#1D4ED8] dark:text-blue-400" />
                <span>{t.assistantThinking}</span>
              </div>
            ) : (
              <>
                {turns.length === 0 && !limitReached && (
                  <div className="space-y-3">
                    <div className="p-3.5 bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {t.assistantWelcome}
                    </div>

                    <div className="space-y-1.5">
                      {quickPrompts.map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          disabled={loading}
                          onClick={() => sendQuestion(prompt)}
                          className="w-full text-left px-3 py-2 text-xs font-medium text-[#1D4ED8] dark:text-blue-400 bg-white dark:bg-[#111827] border border-blue-200/80 dark:border-blue-800/80 rounded-xl hover:bg-blue-50 dark:hover:bg-blue-950/60 transition-colors"
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {turns.map((turn) => (
                  <div
                    key={turn.id}
                    className={`flex ${turn.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words ${
                        turn.role === 'user'
                          ? 'bg-[#1D4ED8] text-white'
                          : 'bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {turn.text}
                    </div>
                  </div>
                ))}

                {loading && (
                  <div className="flex justify-start">
                    <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl px-3.5 py-2.5 text-xs text-slate-500 dark:text-slate-400">
                      {t.assistantThinking}
                    </div>
                  </div>
                )}

                {limitReached && (
                  <div className="p-3 rounded-xl bg-amber-50/80 dark:bg-amber-950/45 border border-amber-200 dark:border-amber-800/70 flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
                    <Lock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>{t.assistantLimitReached}</span>
                  </div>
                )}
              </>
            )}

            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/45 border border-red-200 dark:border-red-900/70 flex items-start gap-2 text-xs text-red-900 dark:text-red-200">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div ref={scrollEndRef} />
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuestion(input);
            }}
            className="p-3 bg-white dark:bg-[#111827] border-t border-slate-200 dark:border-slate-800 flex items-end gap-2"
          >
            <textarea
              rows={1}
              maxLength={800}
              disabled={!user || loading || loadingQuota || limitReached}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendQuestion(input);
                }
              }}
              placeholder={
                !user
                  ? t.assistantSignInRequired
                  : limitReached
                    ? t.assistantLimitReached
                    : t.assistantPlaceholder
              }
              className="flex-1 min-w-0 px-3 py-2 text-xs sm:text-sm bg-[#F8FAFC] dark:bg-[#0B1120] focus:bg-white dark:focus:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl resize-none disabled:opacity-60 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
            />
            <button
              type="submit"
              disabled={!user || loading || loadingQuota || limitReached || !input.trim()}
              aria-label={t.chatSendBtn}
              className="p-2.5 text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] disabled:opacity-50 transition-colors shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
