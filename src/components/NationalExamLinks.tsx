import React from 'react';
import { ExternalLink, GraduationCap } from 'lucide-react';
import type { Language } from '../types';

export interface ExamPrepSite {
  id: string;
  name: string;
  url: string;
  grades: string;
  descEn: string;
  descAm: string;
}

export const NATIONAL_EXAM_SITES: ExamPrepSite[] = [
  {
    id: 'temari',
    name: 'Temari.et',
    url: 'https://temari.et',
    grades: 'G6 · G8 · G12',
    descEn: 'Past papers, mock exams & free PDFs',
    descAm: 'ያለፉ ፈተናዎች፣ ሞክ እና PDF',
  },
  {
    id: 'doit',
    name: 'DOIT EXAMS',
    url: 'https://doittechs.com',
    grades: 'G6 · G8 · G12',
    descEn: '150k+ model & past exam questions',
    descAm: 'ሞዴል እና ያለፉ ፈተና ጥያቄዎች',
  },
  {
    id: 'fikerlearn',
    name: 'FikerLearn',
    url: 'https://fikerlearn.com',
    grades: 'G6–G12',
    descEn: 'Question banks, timed mocks & notes',
    descAm: 'የጥያቄ ባንክ እና የጊዜ ሞክ ፈተና',
  },
  {
    id: 'paandos',
    name: 'PAANDOS',
    url: 'https://paandos.com',
    grades: 'G8–G12',
    descEn: 'Bilingual courses & exam prep',
    descAm: 'በአማርኛ እና እንግሊዝኛ ኮርሶች',
  },
  {
    id: 'ethioexam',
    name: 'Ethio National Exam',
    url: 'https://ethioexam.et',
    grades: 'G6 · G8 · G12',
    descEn: 'Entrance papers, solutions & mocks',
    descAm: 'መግቢያ ፈተናዎች እና መፍትሔዎች',
  },
];

interface NationalExamLinksProps {
  lang: Language;
  variant?: 'compact' | 'section';
}

export const NationalExamLinks: React.FC<NationalExamLinksProps> = ({
  lang,
  variant = 'section',
}) => {
  const isAm = lang === 'am';

  if (variant === 'compact') {
    return (
      <div className="flex flex-wrap gap-1.5 pt-1">
        {NATIONAL_EXAM_SITES.map((site) => (
          <a
            key={site.id}
            href={site.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-[#1D4ED8] text-[#1E3A8A] hover:text-white dark:bg-sky-950/60 dark:hover:bg-[#1D4ED8] dark:text-sky-300 dark:hover:text-white border border-sky-200 dark:border-sky-800/80 text-[11px] font-bold transition-colors"
            title={`${site.name} (${site.grades}) — ${isAm ? site.descAm : site.descEn}`}
          >
            <span>{site.name}</span>
            <ExternalLink className="w-2.5 h-2.5 opacity-75 shrink-0" />
          </a>
        ))}
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-[#111827] border border-blue-200/90 dark:border-blue-900/70 rounded-2xl p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-[#0F172A] text-amber-300 shrink-0">
            <GraduationCap className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-display text-sm sm:text-base font-extrabold text-[#0F172A] dark:text-white">
              {isAm
                ? 'የብሔራዊ ፈተና ዝግጅት ድረ-ገጾች (6ኛ፣ 8ኛ፣ 12ኛ)'
                : 'National Exam Prep Quick Links (G6, G8, G12)'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isAm
                ? 'በቀጥታ ወደ ታዋቂ የኢትዮጵያ የፈተና መለማመጃ ድረ-ገጾች ይግቡ።'
                : 'Jump directly to trusted Ethiopian past-paper and mock exam platforms.'}
            </p>
          </div>
        </div>
        <span className="inline-flex items-center self-start sm:self-auto px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300 text-[11px] font-bold">
          {isAm ? '6ኛ · 8ኛ · 12ኛ' : 'G6 · G8 · G12'}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {NATIONAL_EXAM_SITES.map((site) => (
          <a
            key={site.id}
            href={site.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group p-3.5 rounded-xl bg-slate-50 hover:bg-blue-50 dark:bg-[#0B1120] dark:hover:bg-blue-950/45 border border-slate-200 dark:border-slate-800 hover:border-[#1D4ED8]/50 dark:hover:border-blue-700 transition-all flex flex-col justify-between gap-2"
          >
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-xs font-extrabold text-[#1E3A8A] dark:text-blue-300 group-hover:text-[#1D4ED8] dark:group-hover:text-amber-300 truncate">
                  {site.name}
                </span>
                <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#1D4ED8] dark:group-hover:text-amber-300 shrink-0 transition-colors" />
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                {isAm ? site.descAm : site.descEn}
              </p>
            </div>
            <span className="text-[10px] font-bold text-amber-700 dark:text-amber-400">
              {site.grades}
            </span>
          </a>
        ))}
      </div>
    </div>
  );
};
