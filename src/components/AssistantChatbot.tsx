import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Bot, RotateCcw, Send, Sparkles, X } from 'lucide-react';
import { type TranslationDict } from '../i18n/translations';
import { type Language, type ParentRequest, type TutorProfile } from '../types';

interface AssistantChatbotProps {
  t: TranslationDict;
  lang: Language;
  isAdmin: boolean;
  tutors: TutorProfile[];
  parentRequests: ParentRequest[];
}

interface AssistantTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

export const AssistantChatbot: React.FC<AssistantChatbotProps> = ({
  t,
  lang,
  isAdmin,
  tutors,
  parentRequests,
}) => {
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<AssistantTurn[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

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

  const sendQuestion = async (rawQuestion: string) => {
    const question = rawQuestion.trim();
    if (!question || loading) return;

    const userTurn: AssistantTurn = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: question,
    };

    const nextHistory = [...turns, userTurn];
    setTurns(nextHistory);
    setInput('');
    setErrorMsg(null);
    setLoading(true);

    try {
      const response = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: question,
          lang,
          isAdmin,
          history: turns.slice(-8).map((turn) => ({
            role: turn.role,
            text: turn.text,
          })),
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

      if (!response.ok || !payload.reply) {
        throw new Error(payload.error || 'Assistant could not answer right now.');
      }

      setTurns((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: payload.reply!,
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
          className="inline-flex items-center gap-2.5 px-4 py-3 text-xs sm:text-sm font-semibold text-white bg-slate-900 rounded-2xl shadow-lg hover:bg-slate-800 hover:-translate-y-0.5 transition-all"
          aria-label={t.assistantTitle}
        >
          <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{t.assistantTriggerBtn}</span>
        </button>
      ) : (
        <div
          role="dialog"
          aria-label={t.assistantTitle}
          className="w-[calc(100vw-2rem)] sm:w-[400px] max-h-[78vh] bg-white border border-slate-200/90 rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-view-enter"
        >
          {/* Header */}
          <div className="px-4 py-3.5 bg-slate-900 text-white flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-[#0F766E] flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4 text-white" />
              </div>
              <div className="min-w-0">
                <h3 className="font-display text-sm font-bold truncate">{t.assistantTitle}</h3>
                <p className="text-[11px] text-slate-300 truncate font-mono-nums">
                  {tutors.length} tutors · {parentRequests.length} parents
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {turns.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setTurns([]);
                    setErrorMsg(null);
                  }}
                  title="Clear chat"
                  className="p-1.5 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close assistant"
                className="p-1.5 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F8FAFC] min-h-[240px]">
            {turns.length === 0 && (
              <div className="space-y-3">
                <div className="p-3.5 bg-white border border-slate-200/90 rounded-2xl text-xs text-slate-600 leading-relaxed">
                  {t.assistantWelcome}
                </div>

                <div className="space-y-1.5">
                  {quickPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={loading}
                      onClick={() => sendQuestion(prompt)}
                      className="w-full text-left px-3 py-2 text-xs font-medium text-[#0F766E] bg-white border border-emerald-200/80 rounded-xl hover:bg-emerald-50 transition-colors"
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
                      ? 'bg-[#0F766E] text-white'
                      : 'bg-white border border-slate-200/90 text-slate-800'
                  }`}
                >
                  {turn.text}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="bg-white border border-slate-200/90 rounded-2xl px-3.5 py-2.5 text-xs text-slate-500">
                  {t.assistantThinking}
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2 text-xs text-red-900">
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
            className="p-3 bg-white border-t border-slate-200 flex items-end gap-2"
          >
            <textarea
              rows={1}
              maxLength={800}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendQuestion(input);
                }
              }}
              placeholder={t.assistantPlaceholder}
              className="flex-1 min-w-0 px-3 py-2 text-xs sm:text-sm bg-[#F8FAFC] focus:bg-white border border-slate-200 rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label={t.chatSendBtn}
              className="p-2.5 text-white bg-[#0F766E] rounded-xl hover:bg-[#115E59] disabled:opacity-50 transition-colors shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
