import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { FlashcardItem, Language } from '../types';
import { isSpeechSupported, speakText, stopSpeaking } from '../utils/speech';

interface FlashcardsPanelProps {
  cards: FlashcardItem[];
  title: string;
  lang: Language;
  canSave?: boolean;
  saving?: boolean;
  saved?: boolean;
  onSaveDeck?: (summaryText: string) => void;
}

const STORAGE_KEY_PREFIX = 'birhan_flashcard_status_';

export const FlashcardsPanel: React.FC<FlashcardsPanelProps> = ({
  cards,
  title,
  lang,
  canSave = false,
  saving = false,
  saved = false,
  onSaveDeck,
}) => {
  const storageKey = `${STORAGE_KEY_PREFIX}${title.slice(0, 40).replace(/\s+/g, '_')}`;
  const [deckOrder, setDeckOrder] = useState<number[]>(() => cards.map((_, i) => i));
  const [cursor, setCursor] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [statusMap, setStatusMap] = useState<Record<number, 'known' | 'review'>>({});
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    setDeckOrder(cards.map((_, i) => i));
    setCursor(0);
    setFlipped(false);
    setShowHint(false);
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          setStatusMap(parsed);
          return;
        }
      }
    } catch {
      // ignore storage errors
    }
    setStatusMap({});
  }, [cards, storageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(statusMap));
    } catch {
      // ignore
    }
  }, [statusMap, storageKey]);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  if (cards.length === 0) return null;

  const activeCardIdx = deckOrder[cursor] ?? 0;
  const activeCard = cards[activeCardIdx] || cards[0];
  const knownCount = cards.filter((_, idx) => statusMap[idx] === 'known').length;
  const reviewIndices = cards
    .map((_, idx) => idx)
    .filter((idx) => statusMap[idx] === 'review');
  const pct = Math.round((knownCount / cards.length) * 100);

  const advance = (nextIdx: number) => {
    stopSpeaking();
    setSpeaking(false);
    setFlipped(false);
    setShowHint(false);
    setCursor((nextIdx + deckOrder.length) % deckOrder.length);
  };

  const markCard = (state: 'known' | 'review') => {
    setStatusMap((prev) => ({ ...prev, [activeCardIdx]: state }));
    if (cursor < deckOrder.length - 1) {
      advance(cursor + 1);
    } else {
      setFlipped(false);
      setShowHint(false);
    }
  };

  const practiceReviewOnly = () => {
    if (reviewIndices.length === 0) return;
    setDeckOrder(reviewIndices);
    setCursor(0);
    setFlipped(false);
    setShowHint(false);
  };

  const resetAll = () => {
    setDeckOrder(cards.map((_, i) => i));
    setStatusMap({});
    setCursor(0);
    setFlipped(false);
    setShowHint(false);
  };

  const toggleSpeak = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    const text = flipped ? activeCard.back : activeCard.front;
    setSpeaking(speakText(text, lang, () => setSpeaking(false)));
  };

  const handleSave = () => {
    if (!onSaveDeck) return;
    const summary = cards
      .map((c, idx) => `${idx + 1}. Q: ${c.front}\n   A: ${c.back}`)
      .join('\n\n');
    onSaveDeck(summary);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <div className="text-xs font-bold text-[#1D4ED8] dark:text-blue-400 uppercase tracking-wider">
            Interactive Flashcards ({cursor + 1} / {deckOrder.length})
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Tap card to flip · <strong className="font-mono-nums text-slate-800 dark:text-slate-200">{knownCount}</strong> of{' '}
            <strong className="font-mono-nums text-slate-800 dark:text-slate-200">{cards.length}</strong> mastered ({pct}%)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {reviewIndices.length > 0 && (
            <button
              type="button"
              onClick={practiceReviewOnly}
              className="px-2.5 py-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 rounded-lg hover:bg-amber-100 dark:hover:bg-amber-900/60"
            >
              Review tough ({reviewIndices.length})
            </button>
          )}
          <button
            type="button"
            onClick={resetAll}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-400 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset</span>
          </button>
          {canSave && onSaveDeck && (
            <button
              type="button"
              disabled={saving || saved}
              onClick={handleSave}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8] dark:text-blue-400 bg-blue-50 dark:bg-blue-950/45 border border-blue-200 dark:border-blue-800/80 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/60 disabled:opacity-60"
            >
              <Bookmark className="w-3 h-3" />
              <span>{saved ? 'Saved' : saving ? 'Saving...' : 'Save Deck'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Mastery Progress Bar */}
      <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
        <div
          className="h-full bg-[#1D4ED8] rounded-full transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Flip Card Surface */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => setFlipped((prev) => !prev)}
        onKeyDown={(e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            setFlipped((prev) => !prev);
          }
        }}
        className={`min-h-[190px] rounded-2xl border p-6 flex flex-col justify-between gap-4 cursor-pointer select-none transition-all shadow-xs ${
          flipped
            ? 'bg-blue-50/70 dark:bg-blue-950/45 border-[#1D4ED8]/50'
            : 'bg-white dark:bg-[#111827] border-slate-200 dark:border-slate-800 hover:border-[#1D4ED8]/40 dark:hover:border-blue-500/50'
        }`}
      >
        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
          <span className={flipped ? 'text-[#1D4ED8] dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'}>
            {flipped ? 'ANSWER' : 'QUESTION / TERM'}
          </span>
          <div className="flex items-center gap-2">
            {statusMap[activeCardIdx] && (
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  statusMap[activeCardIdx] === 'known'
                    ? 'bg-blue-100 dark:bg-blue-900/55 text-[#1D4ED8] dark:text-blue-400'
                    : 'bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300'
                }`}
              >
                {statusMap[activeCardIdx] === 'known' ? 'Got it' : 'Review again'}
              </span>
            )}
            {isSpeechSupported() && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleSpeak();
                }}
                className="p-1 text-slate-500 dark:text-slate-400 hover:text-[#1D4ED8] dark:hover:text-blue-400 rounded"
                aria-label="Read aloud"
              >
                {speaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>
        </div>

        <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 leading-snug text-center py-3">
          {flipped ? activeCard.back : activeCard.front}
        </p>

        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          {!flipped && activeCard.hint ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowHint((prev) => !prev);
              }}
              className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-400 hover:underline"
            >
              <Lightbulb className="w-3.5 h-3.5" />
              <span>{showHint ? activeCard.hint : 'Show hint'}</span>
            </button>
          ) : (
            <span />
          )}
          <span>{flipped ? 'Tap to see question' : 'Tap to reveal answer'}</span>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => advance(cursor - 1)}
          className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/80"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Prev</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => markCard('review')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 rounded-xl hover:bg-amber-100 dark:hover:bg-amber-900/60"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Review Again</span>
          </button>
          <button
            type="button"
            onClick={() => markCard('known')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF]"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Got It</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => advance(cursor + 1)}
          className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/80"
        >
          <span>Next</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
