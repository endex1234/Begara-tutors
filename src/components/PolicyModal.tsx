import React, { useEffect, useState } from 'react';
import { Banknote, FileText, ShieldCheck, X } from 'lucide-react';
import type { Language } from '../types';

export type PolicyTab = 'privacy' | 'terms' | 'commission';

interface PolicyModalProps {
  initialTab: PolicyTab;
  lang: Language;
  onClose: () => void;
}

const MODAL_LABELS: Record<
  Language,
  {
    title: string;
    subtitle: string;
    close: string;
    tabs: Record<PolicyTab, string>;
  }
> = {
  en: {
    title: 'Policies & Safety Standards',
    subtitle: 'Transparent rules for parents, students, and tutors using Birhan Tutors.',
    close: 'Close',
    tabs: {
      privacy: 'Privacy Policy',
      terms: 'Terms & Guarantee',
      commission: 'Commission & Telebirr',
    },
  },
  am: {
    title: 'ፖሊሲዎች እና የደህንነት ደንቦች',
    subtitle: 'ብርሃን ቱተርስን ለሚጠቀሙ ወላጆች፣ ተማሪዎች እና መምህራን ግልጽ መመሪያዎች።',
    close: 'ዝጋ',
    tabs: {
      privacy: 'የግላዊነት ፖሊሲ',
      terms: 'ደንቦችና ዋስትና',
      commission: 'ኮሚሽንና ቴሌብር',
    },
  },
  om: {
    title: 'Imaammataa fi Nageenya',
    subtitle: 'Qajeelfamoota ifa ta’an maatiiwwan, barattootaa fi barsiisotaaf.',
    close: 'Cufi',
    tabs: {
      privacy: 'Imaammata Dhuunfaa',
      terms: 'Waliigaltee fi Wabii',
      commission: 'Koomishinii fi Telebirr',
    },
  },
  ti: {
    title: 'ፖሊሲታትን ደሕንነትን',
    subtitle: 'ንወለዲ፣ ተምሃሮን መምህራንን ብርሃን ቱተርስ ዝግበር ግልጺ መምርሒታት።',
    close: 'ዕጸው',
    tabs: {
      privacy: 'ፖሊሲ ግላዊነት',
      terms: 'ውዕልን ውሕስናን',
      commission: 'ኮሚሽንን ቴሌብርን',
    },
  },
};

export const PolicyModal: React.FC<PolicyModalProps> = ({ initialTab, lang, onClose }) => {
  const [tab, setTab] = useState<PolicyTab>(initialTab);
  const labels = MODAL_LABELS[lang];

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="policy-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[86vh] flex flex-col bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
          <div className="space-y-0.5">
            <h2
              id="policy-modal-title"
              className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white"
            >
              {labels.title}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              {labels.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={labels.close}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 sm:px-6 pt-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap gap-2 bg-slate-50/70 dark:bg-slate-900/40">
          {([
            { id: 'privacy', icon: ShieldCheck },
            { id: 'terms', icon: FileText },
            { id: 'commission', icon: Banknote },
          ] as const).map(({ id, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-[#1D4ED8] text-[#1D4ED8] dark:border-blue-400 dark:text-blue-400'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{labels.tabs[id]}</span>
              </button>
            );
          })}
        </div>

        <div className="px-5 sm:px-6 py-5 overflow-y-auto text-sm text-slate-700 dark:text-slate-300 space-y-4 leading-relaxed">
          {tab === 'privacy' && (
            <>
              <section className="space-y-1.5">
                <h3 className="font-semibold text-slate-900 dark:text-white">
                  1. Verification Documents & Contact Details
                </h3>
                <p>
                  Fayda / National IDs, CVs, personal phone numbers, exact home addresses, and
                  payment receipts are kept strictly private and visible only to the submitting
                  member and authorized Birhan Tutors coordinators. They are never shown in the
                  public directory.
                </p>
              </section>
              <section className="space-y-1.5">
                <h3 className="font-semibold text-slate-900 dark:text-white">
                  2. Online Learning Broker Privacy
                </h3>
                <p>
                  Birhan Tutors acts as an educational broker linking learners to external
                  platforms (such as Khan Academy, CK-12, YouTube, BBC Learning English, Wayground,
                  ChatGPT, and Google Gemini). We never collect external platform passwords, never
                  claim to monitor activity inside third-party websites, and never store AI chat
                  conversations permanently.
                </p>
              </section>
              <section className="space-y-1.5">
                <h3 className="font-semibold text-slate-900 dark:text-white">
                  3. Minimal Metadata & Retention
                </h3>
                <p>
                  For learning sessions, we store only essential metadata: student ID, platform
                  name, grade, subject, topic, start/return timestamps, estimated session duration,
                  assessment score, and completion status. Administrators manage retention periods
                  and can purge expired session logs from the portal.
                </p>
              </section>
              <section className="space-y-1.5">
                <h3 className="font-semibold text-slate-900 dark:text-white">
                  4. Account & Deletion Requests
                </h3>
                <p>
                  Parents and tutors may request corrections or removal of their profile data at any
                  time by contacting our coordinator on 0948039021 / 0703144821 or via Telegram at
                  +251 948 039 021.
                </p>
              </section>
            </>
          )}

          {tab === 'terms' && (
            <>
              <section className="space-y-1.5">
                <h3 className="font-semibold text-slate-900 dark:text-white">
                  1. Free Replacement Guarantee
                </h3>
                <p>
                  If a matched tutor is not the right fit for your child, submit a replacement
                  request from your dashboard or contact our coordinator. Birhan Tutors will assign
                  another vetted tutor at no extra agency fee.
                </p>
              </section>
              <section className="space-y-1.5">
                <h3 className="font-semibold text-slate-900 dark:text-white">
                  2. Screening & Parental Oversight
                </h3>
                <p>
                  All tutors complete identity (Fayda / National ID) and CV review before entering
                  the approved directory. For students in KG 1 to Grade 12, we recommend a parent or
                  guardian remain present during initial home-to-home sessions and review weekly
                  session logs.
                </p>
              </section>
              <section className="space-y-1.5">
                <h3 className="font-semibold text-slate-900 dark:text-white">
                  3. Respectful Conduct & Fair Scheduling
                </h3>
                <p>
                  Both families and tutors agree to communicate schedule changes promptly, log
                  teaching hours honestly, and uphold safe, respectful learning environments.
                  Direct verified complaints are reviewed by our admin team.
                </p>
              </section>
            </>
          )}

          {tab === 'commission' && (
            <>
              <section className="space-y-1.5">
                <h3 className="font-semibold text-slate-900 dark:text-white">
                  1. Home-to-Home Tutoring (First Month Only)
                </h3>
                <p>
                  For home-to-home placements, Birhan Tutors charges a one-time, first-month-only
                  10% agency commission calculated on the agreed 12-hour monthly base salary — paid
                  separately by the parent and by the teacher. Starting in Month 2, the agency
                  commission is 0%.
                </p>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-3.5 text-xs sm:text-sm space-y-1 font-mono-nums">
                  <div>Example: 200 ETB/hr × 12 hrs = 2,400 ETB agreed monthly salary</div>
                  <div>Parent first-month agency commission (10%): 240 ETB (one-time)</div>
                  <div>Teacher first-month agency commission (10%): 240 ETB (one-time)</div>
                  <div className="font-semibold text-emerald-700 dark:text-emerald-400">
                    Month 2 onward: 0 ETB agency commission
                  </div>
                </div>
              </section>
              <section className="space-y-1.5">
                <h3 className="font-semibold text-slate-900 dark:text-white">
                  2. Online 1-to-1 Tutoring (0% Commission)
                </h3>
                <p>
                  Online 1-to-1 tutoring matches are completely exempt from agency commission (0%)
                  for both parents and teachers.
                </p>
              </section>
              <section className="space-y-1.5">
                <h3 className="font-semibold text-slate-900 dark:text-white">
                  3. Manual Telebirr Verification
                </h3>
                <p>
                  Agency commission payments are made manually via Telebirr to the active account
                  listed in your Agreement panel. Upload your transaction receipt screenshot for
                  manual coordinator review and approval. There is no automated payment gateway or
                  stored card data on this platform.
                </p>
              </section>
            </>
          )}
        </div>

        <div className="px-5 sm:px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 flex items-center justify-between gap-3">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Birhan Tutors · Jemo, Addis Ababa · 0948039021 / 0703144821
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors cursor-pointer"
          >
            {labels.close}
          </button>
        </div>
      </div>
    </div>
  );
};
