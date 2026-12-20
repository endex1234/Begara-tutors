import React, { useMemo, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  ExternalLink,
  Library,
  Search,
} from 'lucide-react';
import type { GradeLevel, Language } from '../types';

export interface TextbookPortal {
  id: string;
  name: string;
  url: string;
  badgeEn: string;
  badgeAm: string;
  descEn: string;
  descAm: string;
}

export const TEXTBOOK_PORTALS: TextbookPortal[] = [
  {
    id: 'kehulum',
    name: 'Kehulum',
    url: 'https://kehulum.com',
    badgeEn: 'G1–G12 PDFs',
    badgeAm: '1–12 PDF',
    descEn: 'New & old curriculum student textbooks and teacher guides',
    descAm: 'አዲሱ እና የቀድሞው ስርዓተ ትምህርት መጽሐፍት እና የመምህር መመሪያ',
  },
  {
    id: 'ethiopiatemari',
    name: 'EthiopiaTemari',
    url: 'https://ethiopiatemari.com',
    badgeEn: 'G1–G12 Library',
    badgeAm: '1–12 ቤተ-መጽሐፍት',
    descEn: 'Organized free MoE textbooks by grade, subject & past papers',
    descAm: 'በክፍል እና በትምህርት ዓይነት የተደራጁ ነፃ የMoE መጽሐፍት',
  },
  {
    id: 'ethiobookreview',
    name: 'Ethio Book Review',
    url: 'https://ethiobookreview.com',
    badgeEn: 'New Curriculum',
    badgeAm: 'አዲስ ስርዓተ ትምህርት',
    descEn: 'Categorized Grade 1–12 new curriculum student textbook PDFs',
    descAm: 'በክፍል ደረጃ የተከፋፈሉ የአዲሱ ስርዓተ ትምህርት መጽሐፍት',
  },
  {
    id: 'moestudy',
    name: 'MoE Study Portal',
    url: 'https://study.moe.gov.et',
    badgeEn: 'Official LMS',
    badgeAm: 'ይፋዊ LMS',
    descEn: 'Official Ministry of Education K–12 digital learning platform',
    descAm: 'የትምህርት ሚኒስቴር ይፋዊ የኦንላይን ትምህርት መድረክ',
  },
  {
    id: 'moe',
    name: 'MoE Official Portal',
    url: 'https://moe.gov.et',
    badgeEn: 'Official OER',
    badgeAm: 'ይፋዊ MoE',
    descEn: 'FDRE Ministry of Education curriculum & open resources hub',
    descAm: 'የኢፌዴሪ ትምህርት ሚኒስቴር ይፋዊ ድረ-ገጽ',
  },
];

interface SubjectMeta {
  en: string;
  am: string;
  group: 'Languages' | 'Mathematics' | 'Sciences' | 'Social Studies' | 'ICT & Technical' | 'Arts & Health';
}

const SUBJECT_CATALOG: Record<string, SubjectMeta> = {
  Mathematics: { en: 'Mathematics', am: 'ሒሳብ', group: 'Mathematics' },
  English: { en: 'English', am: 'እንግሊዝኛ', group: 'Languages' },
  Amharic: { en: 'Amharic', am: 'አማርኛ', group: 'Languages' },
  RegionalLang: { en: 'Afaan Oromoo / Tigrigna', am: 'አፋን ኦሮሞ / ትግርኛ', group: 'Languages' },
  EnvScience: { en: 'Environmental Science', am: 'የአካባቢ ሳይንስ', group: 'Sciences' },
  GeneralScience: { en: 'General Science', am: 'አጠቃላይ ሳይንስ', group: 'Sciences' },
  Physics: { en: 'Physics', am: 'ፊዚክስ', group: 'Sciences' },
  Chemistry: { en: 'Chemistry', am: 'ኬሚስትሪ', group: 'Sciences' },
  Biology: { en: 'Biology', am: 'ባዮሎጂ', group: 'Sciences' },
  SocialStudies: { en: 'Social Studies', am: 'ማህበራዊ ጥናት', group: 'Social Studies' },
  Geography: { en: 'Geography', am: 'ጂኦግራፊ', group: 'Social Studies' },
  History: { en: 'History', am: 'ታሪክ', group: 'Social Studies' },
  Citizenship: { en: 'Citizenship Education', am: 'የዜግነት ትምህርት', group: 'Social Studies' },
  Moral: { en: 'Moral Education', am: 'የሥነ-ምግባር ትምህርት', group: 'Social Studies' },
  Economics: { en: 'Economics', am: 'ኢኮኖሚክስ', group: 'Social Studies' },
  Agriculture: { en: 'Agriculture', am: 'ግብርና', group: 'Sciences' },
  Business: { en: 'General Business', am: 'አጠቃላይ ቢዝነስ', group: 'Social Studies' },
  IT: { en: 'Information Technology (IT)', am: 'ኢንፎርሜሽን ቴክኖሎጂ (IT)', group: 'ICT & Technical' },
  CTE: { en: 'Career & Technical Education', am: 'የሙያ እና ቴክኒክ ትምህርት', group: 'ICT & Technical' },
  Arts: { en: 'Performing & Visual Arts', am: 'ሥነ-ጥበብ', group: 'Arts & Health' },
  HPE: { en: 'Health & Physical Education', am: 'ጤና እና ሰውነት ማጎልመሻ', group: 'Arts & Health' },
};

const GRADES_1_TO_12: GradeLevel[] = [
  'Grade 1',
  'Grade 2',
  'Grade 3',
  'Grade 4',
  'Grade 5',
  'Grade 6',
  'Grade 7',
  'Grade 8',
  'Grade 9',
  'Grade 10',
  'Grade 11',
  'Grade 12',
];

function getSubjectKeysForGrade(gradeNum: number): string[] {
  if (gradeNum <= 4) {
    return ['Mathematics', 'English', 'Amharic', 'RegionalLang', 'EnvScience', 'Arts', 'HPE'];
  }
  if (gradeNum <= 6) {
    return ['Mathematics', 'English', 'Amharic', 'EnvScience', 'Moral', 'Arts', 'HPE'];
  }
  if (gradeNum <= 8) {
    return [
      'Mathematics',
      'English',
      'Amharic',
      'GeneralScience',
      'SocialStudies',
      'Citizenship',
      'IT',
      'CTE',
      'Arts',
      'HPE',
    ];
  }
  if (gradeNum <= 10) {
    return [
      'Mathematics',
      'English',
      'Physics',
      'Chemistry',
      'Biology',
      'Geography',
      'History',
      'Citizenship',
      'Economics',
      'IT',
      'HPE',
    ];
  }
  return [
    'Mathematics',
    'English',
    'Physics',
    'Chemistry',
    'Biology',
    'IT',
    'Geography',
    'History',
    'Economics',
    'Agriculture',
    'Business',
  ];
}

function getLevelInfo(gradeNum: number): { en: string; am: string } {
  if (gradeNum <= 4) return { en: 'Lower Primary', am: '1ኛ ደረጃ (1–4)' };
  if (gradeNum <= 6) return { en: 'Upper Primary', am: '1ኛ ደረጃ (5–6)' };
  if (gradeNum <= 8) return { en: 'Middle School', am: 'መካከለኛ (7–8)' };
  if (gradeNum <= 10) return { en: 'High School', am: 'ሁለተኛ (9–10)' };
  return { en: 'Preparatory', am: 'መሰናዶ (11–12)' };
}

const GROUP_BADGE_COLORS: Record<SubjectMeta['group'], string> = {
  Mathematics: 'bg-blue-100 text-[#1E3A8A] border-blue-200 dark:bg-blue-950/70 dark:text-blue-300 dark:border-blue-800',
  Sciences: 'bg-emerald-100 text-emerald-900 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  Languages: 'bg-sky-100 text-sky-900 border-sky-200 dark:bg-sky-950/70 dark:text-sky-300 dark:border-sky-800',
  'Social Studies': 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  'ICT & Technical': 'bg-indigo-100 text-indigo-900 border-indigo-200 dark:bg-indigo-950/70 dark:text-indigo-300 dark:border-indigo-800',
  'Arts & Health': 'bg-slate-100 text-slate-800 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700',
};

const SUBJECT_GROUPS: Array<'ALL' | SubjectMeta['group']> = [
  'ALL',
  'Mathematics',
  'Sciences',
  'Languages',
  'Social Studies',
  'ICT & Technical',
  'Arts & Health',
];

interface TextbookDirectoryProps {
  lang: Language;
  defaultGrade?: string;
}

export const TextbookDirectory: React.FC<TextbookDirectoryProps> = ({
  lang,
  defaultGrade = 'Grade 9',
}) => {
  const isAm = lang === 'am';
  const [selectedGrade, setSelectedGrade] = useState<string>(defaultGrade);
  const [selectedGroup, setSelectedGroup] = useState<'ALL' | SubjectMeta['group']>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const allEntries = useMemo(() => {
    const items: Array<{
      id: string;
      gradeLevel: GradeLevel;
      gradeNum: number;
      subject: SubjectMeta;
      level: { en: string; am: string };
    }> = [];
    for (let g = 1; g <= 12; g++) {
      const gradeLevel = GRADES_1_TO_12[g - 1];
      const level = getLevelInfo(g);
      for (const key of getSubjectKeysForGrade(g)) {
        const subject = SUBJECT_CATALOG[key];
        if (!subject) continue;
        items.push({
          id: `g${g}_${key}`,
          gradeLevel,
          gradeNum: g,
          subject,
          level,
        });
      }
    }
    return items;
  }, []);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allEntries.filter((item) => {
      if (selectedGrade !== 'ALL' && item.gradeLevel !== selectedGrade) return false;
      if (selectedGroup !== 'ALL' && item.subject.group !== selectedGroup) return false;
      if (q) {
        const hay = `${item.gradeLevel} ${item.subject.en} ${item.subject.am} ${item.subject.group} ${item.level.en}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allEntries, selectedGrade, selectedGroup, searchQuery]);

  const displayedEntries = filteredEntries.slice(0, 48);

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-[#0F172A] via-[#1E3A8A] to-[#1D4ED8] text-white p-6 sm:p-8 shadow-md space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-400/45 text-xs font-bold text-amber-300">
              <Library className="w-3.5 h-3.5" />
              <span>
                {isAm
                  ? 'የኢትዮጵያ ስርዓተ ትምህርት መጽሐፍት ማውጫ (1ኛ–12ኛ)'
                  : 'Ethiopian New Curriculum Textbook Directory (Grades 1–12)'}
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
              {isAm
                ? 'ነፃ የ1ኛ–12ኛ ክፍል የተማሪ መጽሐፍት እና የመምህር መመሪያዎች'
                : 'Free Grade 1–12 Student Textbooks & Teacher Guides'}
            </h2>
            <p className="text-sm text-blue-100 leading-relaxed">
              {isAm
                ? 'በክፍል ደረጃ እና በትምህርት ዓይነት ይፈልጉ፣ ወዲያውኑ ወደ የተረጋገጡ የኢትዮጵያ መጽሐፍት ቤተ-መጽሐፍት እና የትምህርት ሚኒስቴር ድረ-ገጾች ይግቡ።'
                : 'Browse every Ethiopian New Curriculum subject from Grade 1 to Grade 12 and open verified Ministry of Education and free textbook PDF libraries in one tap.'}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <div className="px-4 py-3 rounded-2xl bg-white/10 border border-white/15 text-center">
              <div className="font-mono-nums text-xl font-extrabold text-amber-300">
                {allEntries.length}
              </div>
              <div className="text-[11px] text-blue-100">
                {isAm ? 'መጽሐፍት' : 'Textbooks'}
              </div>
            </div>
            <div className="px-4 py-3 rounded-2xl bg-white/10 border border-white/15 text-center">
              <div className="font-mono-nums text-xl font-extrabold text-white">5</div>
              <div className="text-[11px] text-blue-100">
                {isAm ? 'ምንጮች' : 'Verified Hubs'}
              </div>
            </div>
          </div>
        </div>

        {/* 5 Verified Portals */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-1">
          {TEXTBOOK_PORTALS.map((portal) => (
            <a
              key={portal.id}
              href={portal.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group p-3.5 rounded-2xl bg-white/10 hover:bg-white text-white hover:text-[#0F172A] border border-white/15 hover:border-amber-300 backdrop-blur-sm transition-all flex flex-col justify-between gap-2"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-xs font-extrabold truncate">{portal.name}</span>
                  <ExternalLink className="w-3.5 h-3.5 opacity-80 shrink-0" />
                </div>
                <p className="text-[11px] opacity-85 leading-snug">
                  {isAm ? portal.descAm : portal.descEn}
                </p>
              </div>
              <span className="inline-flex self-start px-2 py-0.5 rounded-full bg-amber-400 text-[#0F172A] text-[10px] font-extrabold">
                {isAm ? portal.badgeAm : portal.badgeEn}
              </span>
            </a>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isAm
                  ? 'መጽሐፍ ይፈልጉ (ምሳሌ፡ ሒሳብ፣ Physics፣ Grade 12)…'
                  : 'Search textbook (e.g., Mathematics, Physics, Grade 12)…'
              }
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]"
            />
          </div>

          <select
            value={selectedGrade}
            onChange={(e) => setSelectedGrade(e.target.value)}
            aria-label="Filter by grade"
            className="px-4 py-2.5 text-sm font-bold bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl text-[#0F172A] dark:text-white"
          >
            <option value="ALL">{isAm ? 'ሁሉም ክፍሎች (1–12)' : 'All Grades (1–12)'}</option>
            {GRADES_1_TO_12.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>

        {/* Grade Quick Chips */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedGrade('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
              selectedGrade === 'ALL'
                ? 'bg-[#0F172A] text-amber-300'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-blue-50'
            }`}
          >
            {isAm ? 'ሁሉም' : 'All'}
          </button>
          {GRADES_1_TO_12.map((g) => {
            const num = g.replace('Grade ', 'G');
            const active = selectedGrade === g;
            return (
              <button
                key={g}
                type="button"
                onClick={() => setSelectedGrade(g)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  active
                    ? 'bg-[#1D4ED8] text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-slate-700'
                }`}
              >
                {num}
              </button>
            );
          })}
        </div>

        {/* Subject Group Chips */}
        <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
          {SUBJECT_GROUPS.map((grp) => {
            const active = selectedGroup === grp;
            return (
              <button
                key={grp}
                type="button"
                onClick={() => setSelectedGroup(grp)}
                className={`px-3 py-1 rounded-full text-[11px] font-bold border transition-colors ${
                  active
                    ? 'bg-amber-400 text-[#0F172A] border-amber-400'
                    : 'bg-white dark:bg-[#0B1120] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#1D4ED8]'
                }`}
              >
                {grp === 'ALL' ? (isAm ? 'ሁሉም ትምህርቶች' : 'All Subjects') : grp}
              </button>
            );
          })}
        </div>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 px-1">
        <span>
          {isAm
            ? `${filteredEntries.length} የኢትዮጵያ ስርዓተ ትምህርት መጽሐፍት ተገኝተዋል`
            : `Showing ${displayedEntries.length} of ${filteredEntries.length} Grade 1–12 textbooks`}
        </span>
        {selectedGrade === 'ALL' && filteredEntries.length > 48 && (
          <span className="font-semibold text-[#1D4ED8] dark:text-blue-400">
            {isAm ? 'ለሁሉም ውጤት ክፍል ይምረጡ' : 'Pick a grade above to narrow results'}
          </span>
        )}
      </div>

      {/* Textbook Cards Grid */}
      {displayedEntries.length === 0 ? (
        <div className="bg-white dark:bg-[#111827] border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl p-10 text-center space-y-2">
          <BookOpen className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
            {isAm ? 'ምንም መጽሐፍ አልተገኘም።' : 'No textbooks match your filter.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {displayedEntries.map((item) => (
            <article
              key={item.id}
              className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 hover:border-[#1D4ED8]/50 dark:hover:border-blue-700 rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#0F172A] text-amber-300 text-[11px] font-extrabold">
                    {item.gradeLevel}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                      GROUP_BADGE_COLORS[item.subject.group]
                    }`}
                  >
                    {item.subject.group}
                  </span>
                </div>

                <div>
                  <h3 className="font-display text-base font-extrabold text-[#0F172A] dark:text-white flex items-start gap-2">
                    <BookMarked className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400 shrink-0 mt-1" />
                    <span>
                      {isAm ? item.subject.am : item.subject.en}{' '}
                      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block mt-0.5">
                        {isAm ? item.subject.en : item.subject.am}
                      </span>
                    </span>
                  </h3>
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isAm ? item.level.am : item.level.en} ·{' '}
                  {isAm ? 'አዲሱ የኢትዮጵያ ስርዓተ ትምህርት' : 'Ethiopian New Curriculum'}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {isAm ? 'መጽሐፉን ይክፈቱ' : 'Open verified source'}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <a
                    href="https://kehulum.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white text-[11px] font-bold transition-colors"
                  >
                    <span>Kehulum</span>
                    <ExternalLink className="w-2.5 h-2.5 opacity-80" />
                  </a>
                  <a
                    href="https://ethiopiatemari.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 dark:hover:bg-blue-900/60 text-[#1E3A8A] dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-[11px] font-bold transition-colors"
                  >
                    <span>EthiopiaTemari</span>
                    <ExternalLink className="w-2.5 h-2.5 opacity-75" />
                  </a>
                  <a
                    href="https://ethiobookreview.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 text-amber-900 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[11px] font-bold transition-colors"
                  >
                    <span>Book Review</span>
                    <ExternalLink className="w-2.5 h-2.5 opacity-75" />
                  </a>
                  <a
                    href="https://study.moe.gov.et"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-[11px] font-bold transition-colors"
                  >
                    <span>MoE</span>
                    <ExternalLink className="w-2.5 h-2.5 opacity-75" />
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
