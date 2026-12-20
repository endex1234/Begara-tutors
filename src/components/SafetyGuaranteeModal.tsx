import React from 'react';
import {
  ShieldCheck,
  RefreshCcw,
  Phone,
  Printer,
  X,
  CheckCircle2,
  AlertTriangle,
  MessageSquare,
} from 'lucide-react';
import type { Language, MatchAgreement } from '../types';

interface SafetyGuaranteeModalProps {
  lang: Language;
  match?: MatchAgreement | null;
  onClose: () => void;
  onRequestReplacement: (prefillMessage: string) => void;
}

const COPY: Record<
  Language,
  {
    title: string;
    subtitle: string;
    promiseTitle: string;
    promiseItems: string[];
    checklistTitle: string;
    checklistItems: string[];
    emergencyTitle: string;
    replaceBtn: string;
    safetyBtn: string;
    printBtn: string;
    signParent: string;
    signTutor: string;
    signDate: string;
  }
> = {
  en: {
    title: 'Parent Trust Shield & Free Replacement Hub',
    subtitle: '100% Free Tutor Replacement Guarantee & Home Visit Safety Checklist.',
    promiseTitle: 'Our Guarantee to Every Family',
    promiseItems: [
      'Free replacement tutor within 48 hours if the fit, schedule, or teaching style is not working.',
      'Every active tutor passes coordinator National ID & CV verification before visiting a home.',
      'Coordinator oversight on all first visits, session logs, and safety reports.',
      'Zero hidden fees for changing tutors on an active agreement.',
    ],
    checklistTitle: 'First Home Visit Safety Checklist',
    checklistItems: [
      'Meet in an open living/study area with a parent or guardian present at home.',
      'Confirm the tutor matches their verified Birhan Tutors badge/QR profile photo.',
      'Review agreed start/end times, weekly subjects, and notebook progress tracker.',
      'Save coordinator emergency numbers on the parent phone before the first lesson.',
      'Log each completed lesson inside Birhan Tutors so both sides have clear records.',
      'Report any tardiness, concern, or schedule issue immediately via coordinator chat.',
    ],
    emergencyTitle: 'Coordinator Emergency & Support Contacts',
    replaceBtn: 'Request Free Replacement',
    safetyBtn: 'Report Safety Concern',
    printBtn: 'Print Checklist',
    signParent: 'Parent / Guardian Signature',
    signTutor: 'Tutor Signature',
    signDate: 'Date',
  },
  am: {
    title: 'የወላጅ እምነት ጋሻ እና ነፃ ምትክ ማዕከል',
    subtitle: '100% ነፃ የአስተማሪ ምትክ ዋስትና እና የቤት ውስጥ ትምህርት ደህንነት ማረጋገጫ።',
    promiseTitle: 'ለእያንዳንዱ ቤተሰብ ቃል ኪዳናችን',
    promiseItems: [
      'መርሃ ግብር ወይም የማስተማር ዘዴ ካልተስማማ በ48 ሰዓታት ውስጥ ነፃ ምትክ አስተማሪ።',
      'ሁሉም አስተማሪዎች ቤት ከመሄዳቸው በፊት ብሔራዊ መታወቂያ እና ሲቪ (CV) ተረጋግጠዋል።',
      'በመጀመሪያ ጉብኝት፣ በክፍለ-ጊዜ መዝገቦች እና በደህንነት ሪፖርቶች ላይ የአስተባባሪ ድጋፍ።',
      'በንቁ ስምምነት ላይ አስተማሪ ለመቀየር ምንም ተጨማሪ ክፍያ የለም።',
    ],
    checklistTitle: 'የመጀመሪያ ጉብኝት የደህንነት ማረጋገጫ ዝርዝር',
    checklistItems: [
      'ወላጅ ወይም አሳዳጊ ባለበት ክፍት የጥናት/ሳሎን ቦታ ላይ ይገናኙ።',
      'አስተማሪው ከተረጋገጠው የብርሃን ቲውተርስ QR ባጅ ፎቶ ጋር መመሳሰሉን ያረጋግጡ።',
      'ሰዓቱን፣ ሳምንታዊ ትምህርቶችን እና የደብተር ክትትል ዕቅዱን ይስማሙ።',
      'የመጀመሪያው ትምህርት ከመጀመሩ በፊት የአስተባባሪ ስልኮችን ይመዝግቡ።',
      'እያንዳንዱን ትምህርት በብርሃን ቲውተርስ ውስጥ ይመዝግቡ።',
      'ማንኛውንም መዘግየት ወይም ስጋት ወዲያውኑ በአስተባባሪ ውይይት ያሳውቁ።',
    ],
    emergencyTitle: 'የአስተባባሪ አስቸኳይ እና ድጋፍ ስልኮች',
    replaceBtn: 'ነፃ ምትክ ጠይቅ',
    safetyBtn: 'የደህንነት ሪፖርት ላክ',
    printBtn: 'ዝርዝሩን አትም',
    signParent: 'የወላጅ / አሳዳጊ ፊርማ',
    signTutor: 'የአስተማሪ ፊርማ',
    signDate: 'ቀን',
  },
  om: {
    title: 'Eegumsa Maatii fi Bakka Bu\'iinsa Bilisaa',
    subtitle: 'Wabii bakka bu\'iinsa barsiisaa 100% bilisaa fi qajeelfama nageenya mana keessaa.',
    promiseTitle: 'Wabii Keenya Maatii Hundaaf',
    promiseItems: [
      'Yoo sagantaan ykn haalli barsiisaa hin mijanne sa\'aatii 48 keessatti bakka bu\'iinsa bilisaa.',
      'Barsiisaan hundi mana seenuu dura Eenyummaa fi CV mirkanaa\'e qaba.',
      'Hordoffii qindeessaa daawwannaa jalqabaa fi gabaasa nageenyaa hunda irratti.',
      'Waliigaltee hojii irra jiru irratti barsiisaa jijjiiruuf kaffaltiin dabalataa hin jiru.',
    ],
    checklistTitle: 'Qajeelfama Nageenya Daawwannaa Jalqabaa',
    checklistItems: [
      'Bakka qo\'annoo banaa maatiin argamutti wal argaa.',
      'Suuraa fi QR baajii barsiisaa Birhan Tutors mirkaneessaa.',
      'Sa\'aatii barnootaa, gosa barumsaa fi hordoffii dabtaraa irratti waliigalaa.',
      'Lakk. bilbila qindeessaa jalqaba barumsaa dura kuufadhaa.',
      'Barnoota xumurame hunda Birhan Tutors keessatti galmeessaa.',
      'Yaaddoo ykn rakkina kamiyyuu battalumatti chat qindeessaan beeksisaa.',
    ],
    emergencyTitle: 'Bilbila Gargaarsaa fi Ariifachiisaa Qindeessaa',
    replaceBtn: 'Bakka Bu\'iinsa Bilisaa Gaafadhu',
    safetyBtn: 'Yaaddoo Nageenyaa Gabaasi',
    printBtn: 'Tarree Maxxansi',
    signParent: 'Mallattoo Maatii',
    signTutor: 'Mallattoo Barsiisaa',
    signDate: 'Guyyaa',
  },
  ti: {
    title: 'ዋሕስነት ወለድን ነፃ ምትካእ መምህርን',
    subtitle: '100% ነፃ ምትካእ መምህርን ናይ ገዛ ትምህርቲ ድሕንነት ዝርዝርን።',
    promiseTitle: 'ንነፍሲ ወከፍ ስድራ ዝኣተናዮ ቃል',
    promiseItems: [
      'ሰዓት ወይ ኣገባብ ምምሃር እንተዘይተሰማሚዑ ኣብ ውሽጢ 48 ሰዓታት ነፃ ምትካእ መምህር።',
      'ኩሎም መምህራን ቅድሚ ናብ ገዛ ምኻዶም መንነትን CVን ተረጋጊጹ እዩ።',
      'ኣብ ቀዳማይ ምብጻሕን መዝገብ ትምህርትን ናይ ኣተሓባባሪ ክትትል።',
      'ኣብ ንጡፍ ውዕል መምህር ንምቕያር ተወሳኺ ክፍሊት የለን።',
    ],
    checklistTitle: 'ናይ ቀዳማይ ምብጻሕ ድሕንነት ዝርዝር',
    checklistItems: [
      'ወላዲ ወይ ሓላዊ ኣብ ዝርከበሉ ክፉት ቦታ ተራኸቡ።',
      'እቲ መምህር ምስ ዝተረጋገጸ Birhan Tutors QR ባጅ ምምስሳሉ ኣረጋግጹ።',
      'ሰዓት፣ ትምህርትታትን መከታተሊ ደብተርን ተሰማምዑ።',
      'ቅድሚ ቀዳማይ ትምህርቲ ቁጽሪ ስልኪ ኣተሓባባሪ ዓቅቡ።',
      'ነፍሲ ወከፍ ትምህርቲ ኣብ Birhan Tutors መዝግቡ።',
      'ዝኾነ ጸገም ወይ ስግኣት ብቕልጡፍ ብመልእኽቲ ኣተሓባባሪ ኣፍልጡ።',
    ],
    emergencyTitle: 'ናይ ኣተሓባባሪ ህጹጽን ሓገዝን ስልክታት',
    replaceBtn: 'ነፃ ምትካእ ሕተት',
    safetyBtn: 'ጸብጻብ ድሕንነት ስደድ',
    printBtn: 'ዝርዝር ሕተም',
    signParent: 'ክታም ወላዲ / ሓላዊ',
    signTutor: 'ክታም መምህር',
    signDate: 'ዕለት',
  },
};

export const SafetyGuaranteeModal: React.FC<SafetyGuaranteeModalProps> = ({
  lang,
  match,
  onClose,
  onRequestReplacement,
}) => {
  const c = COPY[lang] || COPY.en;

  const handleReplacementClick = () => {
    const context = match
      ? `Free Replacement Request — Student: ${match.studentName}, Grade: ${match.gradeLevel}, Village: ${match.village}, Current Tutor: ${match.tutorDisplayName}. Please help us arrange a free replacement tutor.`
      : 'Free Replacement Request — I would like help arranging a replacement tutor under the Birhan Tutors Free Replacement Guarantee.';
    onRequestReplacement(context);
  };

  const handleSafetyClick = () => {
    const context = match
      ? `Safety / Conduct Report — Match: ${match.studentName} & ${match.tutorDisplayName} (${match.village}). Please contact me urgently.`
      : 'Safety / Conduct Report — I need coordinator assistance with a tutoring safety concern. Please contact me.';
    onRequestReplacement(context);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 dark:bg-slate-950/80 backdrop-blur-xs p-4 overflow-y-auto print:static print:bg-white print:p-0"
      role="dialog"
      aria-modal="true"
    >
      <div className="relative w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] shadow-2xl overflow-hidden print:shadow-none print:border-slate-300">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 bg-gradient-to-r from-[#1D4ED8]/10 via-white to-white dark:from-blue-950/40 dark:via-[#111827] dark:to-[#111827] px-6 py-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#1D4ED8] text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-serif text-xl font-bold text-slate-900 dark:text-slate-100">
                {c.title}
              </h2>
              <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
                {c.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 print:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="max-h-[75vh] overflow-y-auto px-6 py-5 space-y-5 print:max-h-none">
          {match && (
            <div className="rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/60 dark:bg-blue-950/30 px-4 py-3 text-xs text-blue-900 dark:text-blue-200">
              <span className="font-semibold">Active Match:</span>{' '}
              {match.studentName} ({match.gradeLevel}) · {match.village} · Tutor:{' '}
              {match.tutorDisplayName}
            </div>
          )}

          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#1D4ED8] dark:text-blue-400 mb-2.5">
              {c.promiseTitle}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {c.promiseItems.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B1120] p-3 text-xs text-slate-700 dark:text-slate-300"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1D4ED8] dark:text-blue-400 mt-0.5" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-3 flex items-center gap-2">
              <Printer className="h-4 w-4 text-[#1D4ED8] dark:text-blue-400 print:hidden" />
              {c.checklistTitle}
            </h3>
            <ul className="space-y-2.5">
              {c.checklistItems.map((item, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300"
                >
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border border-slate-400 dark:border-slate-600 text-[10px] font-bold text-slate-500">
                    {idx + 1}
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <div className="mt-5 grid grid-cols-3 gap-4 border-t border-dashed border-slate-300 dark:border-slate-700 pt-4 text-[11px] text-slate-500 dark:text-slate-400">
              <div>
                <div className="h-6 border-b border-slate-300 dark:border-slate-700" />
                <div className="mt-1">{c.signParent}</div>
              </div>
              <div>
                <div className="h-6 border-b border-slate-300 dark:border-slate-700" />
                <div className="mt-1">{c.signTutor}</div>
              </div>
              <div>
                <div className="h-6 border-b border-slate-300 dark:border-slate-700" />
                <div className="mt-1">{c.signDate}</div>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-amber-900 dark:text-amber-300">
                {c.emergencyTitle}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs font-semibold text-amber-800 dark:text-amber-200">
                <span className="inline-flex items-center gap-1">
                  <Phone className="h-3.5 w-3.5" />
                  0948039021 · Jemo, Addis Ababa
                </span>
                <span className="inline-flex items-center gap-1">
                  <MessageSquare className="h-3.5 w-3.5" />
                  Telegram: +251 948 039 021
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 print:hidden"
            >
              <Printer className="h-3.5 w-3.5" />
              {c.printBtn}
            </button>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B1120] px-6 py-4 print:hidden">
          <button
            type="button"
            onClick={handleSafetyClick}
            className="inline-flex items-center gap-1.5 rounded-md border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/70"
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            {c.safetyBtn}
          </button>
          <button
            type="button"
            onClick={handleReplacementClick}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A]"
          >
            <RefreshCcw className="h-3.5 w-3.5" />
            {c.replaceBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
