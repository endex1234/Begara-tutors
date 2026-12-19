import type { Language } from '../types';

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopSpeaking(): void {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore browser speech cancel failures
  }
}

export function speakText(
  text: string,
  lang: Language = 'en',
  onEnd?: () => void
): boolean {
  if (!isSpeechSupported() || !text.trim()) return false;
  try {
    stopSpeaking();
    // Strip light markdown symbols so spoken output sounds natural
    const cleaned = text
      .replace(/[#*_`>~]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 2200);
    if (!cleaned) return false;

    const utterance = new SpeechSynthesisUtterance(cleaned);
    const langTagMap: Record<Language, string> = {
      en: 'en-US',
      am: 'am-ET',
      om: 'om-ET',
      ti: 'ti-ET',
    };
    const desiredTag = langTagMap[lang] || 'en-US';
    const voices = window.speechSynthesis.getVoices();
    const matchedVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith(desiredTag.split('-')[0])) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('en'));

    if (matchedVoice) {
      utterance.voice = matchedVoice;
      utterance.lang = matchedVoice.lang;
    } else {
      utterance.lang = 'en-US';
    }
    utterance.rate = 0.92;
    utterance.pitch = 1.0;

    if (onEnd) {
      utterance.onend = onEnd;
      utterance.onerror = onEnd;
    }
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}
