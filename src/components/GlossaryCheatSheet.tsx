import React, { useMemo, useState } from 'react';
import { BookMarked, Printer, Search, Volume2, VolumeX } from 'lucide-react';
import type { TranslationDict } from '../i18n/translations';
import type { Language } from '../types';
import { isSpeechSupported, speakText, stopSpeaking } from '../utils/speech';

interface GlossaryEntry {
  id: string;
  subject: 'Mathematics' | 'Physics' | 'Chemistry' | 'Biology' | 'English';
  en: string;
  am: string;
  om: string;
  ti: string;
  formulaOrNote: string;
}

const GLOSSARY_ENTRIES: GlossaryEntry[] = [
  {
    id: 'm1',
    subject: 'Mathematics',
    en: 'Fraction',
    am: 'ክፍልፋይ',
    om: 'Kukkuffaa',
    ti: 'ክፍልፋይ',
    formulaOrNote: 'a / b (b ≠ 0), where a is numerator and b is denominator.',
  },
  {
    id: 'm2',
    subject: 'Mathematics',
    en: 'Linear Equation',
    am: 'መስመራዊ እኩልታ',
    om: 'Walqixxaattoo Sararaawaa',
    ti: 'መስመራዊ ማዕርነት',
    formulaOrNote: 'ax + b = c  →  x = (c - b) / a',
  },
  {
    id: 'm3',
    subject: 'Mathematics',
    en: 'Pythagorean Theorem',
    am: 'የፓይታጎራስ ቲዎረም',
    om: 'Tiyooramii Paayitaagoras',
    ti: 'ቲዎረም ፓይታጎራስ',
    formulaOrNote: 'a² + b² = c² (right-angled triangle hypotenuse c).',
  },
  {
    id: 'm4',
    subject: 'Mathematics',
    en: 'Quadratic Formula',
    am: 'የሁለተኛ ዲግሪ ቀመር',
    om: 'Foormulaa Kuwadiiraatikii',
    ti: 'ቀመር ኳድራቲክ',
    formulaOrNote: 'x = (-b ± √(b² - 4ac)) / 2a',
  },
  {
    id: 'm5',
    subject: 'Mathematics',
    en: 'Percentage',
    am: 'መቶኛ',
    om: 'Dhibbeentaa',
    ti: 'ሚእታዊ',
    formulaOrNote: '% = (Part / Whole) × 100',
  },
  {
    id: 'm6',
    subject: 'Mathematics',
    en: 'Area of a Circle',
    am: 'የክብ ስፋት',
    om: 'Bal’ina Geengoo',
    ti: 'ስፍሓት ክቢ',
    formulaOrNote: 'A = πr² (Circumference C = 2πr).',
  },
  {
    id: 'p1',
    subject: 'Physics',
    en: 'Velocity',
    am: 'ፍጥነት (አቅጣጫ ያለው)',
    om: 'Saffisa Kallattii',
    ti: 'ፍጥነት (ብኣንፈት)',
    formulaOrNote: 'v = Δs / Δt (SI unit: m/s).',
  },
  {
    id: 'p2',
    subject: 'Physics',
    en: 'Newton’s Second Law',
    am: 'ሁለተኛው የኒውተን ህግ',
    om: 'Seera Lammaffaa Niwutan',
    ti: 'ካልኣይ ሕጊ ኒውተን',
    formulaOrNote: 'F = m × a (Force in Newtons, N).',
  },
  {
    id: 'p3',
    subject: 'Physics',
    en: 'Ohm’s Law',
    am: 'የኦም ህግ',
    om: 'Seera Oomii',
    ti: 'ሕጊ ኦም',
    formulaOrNote: 'V = I × R (Voltage = Current × Resistance).',
  },
  {
    id: 'p4',
    subject: 'Physics',
    en: 'Kinetic Energy',
    am: 'የእንቅስቃሴ ጉልበት',
    om: 'Anniisaa Sochii',
    ti: 'ሓይሊ ምንቅስቓስ',
    formulaOrNote: 'KE = ½mv² (SI unit: Joules, J).',
  },
  {
    id: 'p5',
    subject: 'Physics',
    en: 'Density',
    am: 'እፍጋት',
    om: 'Rukkina',
    ti: 'ጽቕቕቲ',
    formulaOrNote: 'ρ = m / V (kg/m³ or g/cm³).',
  },
  {
    id: 'c1',
    subject: 'Chemistry',
    en: 'Atom',
    am: 'አተም',
    om: 'Atoomii',
    ti: 'ኣተም',
    formulaOrNote: 'Smallest unit of an element keeping its chemical properties.',
  },
  {
    id: 'c2',
    subject: 'Chemistry',
    en: 'Mole',
    am: 'ሞል',
    om: 'Moolii',
    ti: 'ሞል',
    formulaOrNote: 'n = m / M  (1 mol = 6.022 × 10²³ particles).',
  },
  {
    id: 'c3',
    subject: 'Chemistry',
    en: 'pH Scale',
    am: 'የፒኤች መለኪያ',
    om: 'Safartuu pH',
    ti: 'መለክዒ pH',
    formulaOrNote: '< 7 Acidic · = 7 Neutral (pure water) · > 7 Basic.',
  },
  {
    id: 'c4',
    subject: 'Chemistry',
    en: 'Oxidation / Reduction',
    am: 'ኦክሲዴሽን / ሪዳክሽን',
    om: 'Oksidashinii / Riidaakshinii',
    ti: 'ኦክሲደሽን / ሪዳክሽን',
    formulaOrNote: 'OIL RIG — Oxidation Is Loss, Reduction Is Gain of electrons.',
  },
  {
    id: 'b1',
    subject: 'Biology',
    en: 'Photosynthesis',
    am: 'ፎቶሲንተሲስ (ብርሃን ቅንብር)',
    om: 'Footoosinteesisii',
    ti: 'ፎቶሲንተሲስ',
    formulaOrNote: '6CO₂ + 6H₂O + Light → C₆H₁₂O₆ + 6O₂',
  },
  {
    id: 'b2',
    subject: 'Biology',
    en: 'Osmosis',
    am: 'ኦስሞሲስ',
    om: 'Osmoosisii',
    ti: 'ኦስሞሲስ',
    formulaOrNote: 'Water movement through a semi-permeable membrane (low → high solute).',
  },
  {
    id: 'b3',
    subject: 'Biology',
    en: 'Mitosis',
    am: 'ማይቶሲስ (የሴል ክፍፍል)',
    om: 'Maayitoosisii',
    ti: 'ማይቶሲስ',
    formulaOrNote: 'Cell division producing 2 genetically identical daughter cells.',
  },
  {
    id: 'b4',
    subject: 'Biology',
    en: 'Ecosystem',
    am: 'ሥነ-ምህዳር',
    om: 'Sirna Ikooloojii',
    ti: 'ስነ-ከባቢ',
    formulaOrNote: 'Interaction of biotic (living) and abiotic (non-living) factors.',
  },
  {
    id: 'e1',
    subject: 'English',
    en: 'Verb Tense',
    am: 'የግስ ጊዜ',
    om: 'Yeroo Gochimaa',
    ti: 'ግዜ ግሲ',
    formulaOrNote: 'Past (walked) · Present (walks) · Future (will walk).',
  },
  {
    id: 'e2',
    subject: 'English',
    en: 'Subject–Verb Agreement',
    am: 'የባለቤትና ግስ ስምምነት',
    om: 'Walsimsiisa Matimaa fi Gochimaa',
    ti: 'ምስምማዕ በዓል ቤትን ግስን',
    formulaOrNote: 'Singular subject takes singular verb ("She reads", "They read").',
  },
  {
    id: 'e3',
    subject: 'English',
    en: 'Active vs. Passive Voice',
    am: 'ገላጭ እና ተገላጭ',
    om: 'Sagalee Gochaa fi Gochama',
    ti: 'ንጡፍን ተገባርን',
    formulaOrNote: 'Active: "Abebe wrote a letter." → Passive: "A letter was written by Abebe."',
  },
  {
    id: 'e4',
    subject: 'English',
    en: 'Synonym / Antonym',
    am: 'ተመሳሳይ / ተቃራኒ ቃል',
    om: 'Hiika Walfakkaataa / Faallaa',
    ti: 'ተመሳሳሊ / ተጻራሪ ቃል',
    formulaOrNote: 'Synonym: happy/glad · Antonym: bright/dark.',
  },
];

interface GlossaryCheatSheetProps {
  t: TranslationDict;
  lang: Language;
}

const SUBJECTS = ['ALL', 'Mathematics', 'Physics', 'Chemistry', 'Biology', 'English'] as const;

export const GlossaryCheatSheet: React.FC<GlossaryCheatSheetProps> = ({ t, lang }) => {
  const [subject, setSubject] = useState<(typeof SUBJECTS)[number]>('ALL');
  const [search, setSearch] = useState('');
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return GLOSSARY_ENTRIES.filter((entry) => {
      if (subject !== 'ALL' && entry.subject !== subject) return false;
      if (!q) return true;
      return `${entry.en} ${entry.am} ${entry.om} ${entry.ti} ${entry.formulaOrNote}`
        .toLowerCase()
        .includes(q);
    });
  }, [subject, search]);

  const handleSpeak = (entry: GlossaryEntry) => {
    if (speakingId === entry.id) {
      stopSpeaking();
      setSpeakingId(null);
      return;
    }
    const text = `${entry.en}. ${entry.formulaOrNote}`;
    setSpeakingId(entry.id);
    const ok = speakText(text, lang, () => setSpeakingId(null));
    if (!ok) setSpeakingId(null);
  };

  return (
    <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
            <BookMarked className="w-5 h-5 text-[#1D4ED8] dark:text-blue-400" />
            <span>{t.glossaryHubTab} — 4-Language Cheat Sheet</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Offline reference cards pairing English, Amharic, Afaan Oromoo &amp; Tigrigna formulas and concepts.
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 no-print"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>Print Cards</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 no-print">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search term or formula (e.g. Pythagoras, Mole, Ohm)..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {SUBJECTS.map((subj) => (
            <button
              key={subj}
              type="button"
              onClick={() => setSubject(subj)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors ${
                subject === subj
                  ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                  : 'bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/80'
              }`}
            >
              {subj === 'ALL' ? 'All Subjects' : subj}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {filtered.map((entry) => (
          <div
            key={entry.id}
            className="p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-[#F8FAFC]/70 dark:bg-slate-900/60 space-y-2.5 flex flex-col justify-between"
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#1D4ED8] dark:text-blue-400">
                  {entry.subject}
                </span>
                {isSpeechSupported() && (
                  <button
                    type="button"
                    onClick={() => handleSpeak(entry)}
                    className="p-1 text-slate-400 dark:text-slate-500 hover:text-[#1D4ED8] dark:hover:text-blue-400 rounded no-print"
                    aria-label={`Listen to ${entry.en}`}
                  >
                    {speakingId === entry.id ? (
                      <VolumeX className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-blue-400" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
              </div>
              <h4 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">{entry.en}</h4>
              <div className="grid grid-cols-1 gap-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                <span>
                  <strong className="text-slate-500 dark:text-slate-400 font-medium">አማ:</strong> {entry.am}
                </span>
                <span>
                  <strong className="text-slate-500 dark:text-slate-400 font-medium">OM:</strong> {entry.om}
                </span>
                <span>
                  <strong className="text-slate-500 dark:text-slate-400 font-medium">ትግ:</strong> {entry.ti}
                </span>
              </div>
            </div>
            <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800/80 font-mono-nums text-xs text-slate-800 dark:text-slate-200">
              {entry.formulaOrNote}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
