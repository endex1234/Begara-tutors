import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  Home,
  Laptop,
  Printer,
  Search,
  Wallet,
} from 'lucide-react';
import { formatGradeLabel } from '../i18n/translations';
import type {
  Language,
  MatchAgreement,
  ParentRequest,
  PaymentReceipt,
  ReceiptStatus,
  SessionLog,
  TutorProfile,
} from '../types';
import {
  getEffectiveAssignmentRef,
  getEffectiveTutoringMethod,
  RECEIPT_STATUS_META,
} from '../utils/commission';
import { downloadCsv } from '../utils/csvExport';

interface FinancialAnalyticsPanelProps {
  allMatches: MatchAgreement[];
  allReceipts: PaymentReceipt[];
  allSessionLogs: SessionLog[];
  allTutors: TutorProfile[];
  allParents: ParentRequest[];
  lang: Language;
  exportCsvLabel: string;
}

function getReceiptDateStr(r: PaymentReceipt): string {
  if (r.transactionDate && /^\d{4}-\d{2}-\d{2}/.test(r.transactionDate)) {
    return r.transactionDate.slice(0, 10);
  }
  if (r.verifiedAtIso && r.verifiedAtIso.length >= 10) {
    return r.verifiedAtIso.slice(0, 10);
  }
  const raw = r.createdAt;
  if (raw && typeof raw === 'object' && 'toDate' in raw && typeof (raw as { toDate: () => Date }).toDate === 'function') {
    return (raw as { toDate: () => Date }).toDate().toISOString().slice(0, 10);
  }
  return '';
}

function toMonthKey(raw: unknown): string {
  if (!raw) return 'Unknown';
  if (typeof raw === 'string' && raw.length >= 7) return raw.slice(0, 7);
  if (typeof raw === 'object' && raw !== null && 'toDate' in raw && typeof (raw as { toDate: () => Date }).toDate === 'function') {
    return (raw as { toDate: () => Date }).toDate().toISOString().slice(0, 7);
  }
  return 'Unknown';
}

export const FinancialAnalyticsPanel: React.FC<FinancialAnalyticsPanelProps> = ({
  allMatches,
  allReceipts,
  allSessionLogs,
  allTutors,
  allParents,
  lang,
  exportCsvLabel,
}) => {
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [assignmentSearch, setAssignmentSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ReceiptStatus>('all');
  const [payerTypeFilter, setPayerTypeFilter] = useState<'all' | 'parent' | 'teacher'>('all');

  const filteredReceipts = useMemo(() => {
    const q = assignmentSearch.trim().toLowerCase();
    return allReceipts.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (payerTypeFilter !== 'all' && r.payerRole !== payerTypeFilter) return false;
      if (q) {
        const hit =
          r.assignmentRef.toLowerCase().includes(q) ||
          r.payerName.toLowerCase().includes(q) ||
          r.transactionRef.toLowerCase().includes(q);
        if (!hit) return false;
      }
      const d = getReceiptDateStr(r);
      if (dateFrom && d && d < dateFrom) return false;
      if (dateTo && d && d > dateTo) return false;
      return true;
    });
  }, [allReceipts, dateFrom, dateTo, assignmentSearch, statusFilter, payerTypeFilter]);

  // Strict accounting rule: ONLY status === 'approved' counts as collected revenue.
  // Pending receipts are NEVER counted as revenue.
  const metrics = useMemo(() => {
    const approved = filteredReceipts.filter((r) => r.status === 'approved');
    const pending = filteredReceipts.filter(
      (r) => r.status === 'pending_verification' || r.status === 'receipt_uploaded'
    );
    const rejected = filteredReceipts.filter((r) => r.status === 'rejected');
    const resubmission = filteredReceipts.filter((r) => r.status === 'resubmission_required');

    const parentApproved = approved.filter((r) => r.payerRole === 'parent');
    const teacherApproved = approved.filter((r) => r.payerRole === 'teacher');
    const parentPending = pending.filter((r) => r.payerRole === 'parent');
    const teacherPending = pending.filter((r) => r.payerRole === 'teacher');

    const parentCollectedEtb = parentApproved.reduce((s, r) => s + (Number(r.amountPaidEtb) || 0), 0);
    const teacherCollectedEtb = teacherApproved.reduce((s, r) => s + (Number(r.amountPaidEtb) || 0), 0);
    const parentPendingEtb = parentPending.reduce((s, r) => s + (Number(r.amountPaidEtb) || 0), 0);
    const teacherPendingEtb = teacherPending.reduce((s, r) => s + (Number(r.amountPaidEtb) || 0), 0);

    return {
      parentCollectedEtb,
      teacherCollectedEtb,
      totalCollectedEtb: parentCollectedEtb + teacherCollectedEtb,
      parentPendingCount: parentPending.length,
      parentPendingEtb,
      teacherPendingCount: teacherPending.length,
      teacherPendingEtb,
      approvedCount: approved.length,
      rejectedCount: rejected.length,
      resubmissionCount: resubmission.length,
      pendingCount: pending.length,
    };
  }, [filteredReceipts]);

  const homeMatches = useMemo(
    () => allMatches.filter((m) => getEffectiveTutoringMethod(m) === 'home'),
    [allMatches]
  );
  const onlineMatches = useMemo(
    () => allMatches.filter((m) => getEffectiveTutoringMethod(m) === 'online'),
    [allMatches]
  );

  // Monthly revenue (approved ONLY)
  const monthlyRevenue = useMemo(() => {
    const map = new Map<string, { parent: number; teacher: number }>();
    filteredReceipts
      .filter((r) => r.status === 'approved')
      .forEach((r) => {
        const d = getReceiptDateStr(r);
        const key = d ? d.slice(0, 7) : 'Unknown';
        const cur = map.get(key) || { parent: 0, teacher: 0 };
        if (r.payerRole === 'parent') cur.parent += Number(r.amountPaidEtb) || 0;
        else cur.teacher += Number(r.amountPaidEtb) || 0;
        map.set(key, cur);
      });
    return Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-12);
  }, [filteredReceipts]);

  // Yearly revenue (approved ONLY)
  const yearlyRevenue = useMemo(() => {
    const map = new Map<string, { parent: number; teacher: number }>();
    filteredReceipts
      .filter((r) => r.status === 'approved')
      .forEach((r) => {
        const d = getReceiptDateStr(r);
        const key = d ? d.slice(0, 4) : 'Unknown';
        const cur = map.get(key) || { parent: 0, teacher: 0 };
        if (r.payerRole === 'parent') cur.parent += Number(r.amountPaidEtb) || 0;
        else cur.teacher += Number(r.amountPaidEtb) || 0;
        map.set(key, cur);
      });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [filteredReceipts]);

  const totalLoggedHours = allSessionLogs.reduce((sum, l) => sum + (Number(l.hours) || 0), 0);

  const matchesByMonth = useMemo(
    () =>
      Object.entries(
        allMatches.reduce<Record<string, number>>((acc, m) => {
          const k = toMonthKey(m.createdAt);
          acc[k] = (acc[k] || 0) + 1;
          return acc;
        }, {})
      )
        .sort((a, b) => a[0].localeCompare(b[0]))
        .slice(-6),
    [allMatches]
  );

  const topSubjects = useMemo(
    () =>
      Object.entries(
        allParents.reduce<Record<string, number>>((acc, p) => {
          p.subjects.forEach((s) => {
            acc[s] = (acc[s] || 0) + 1;
          });
          return acc;
        }, {})
      )
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6),
    [allParents]
  );

  const topGrades = useMemo(
    () =>
      Object.entries(
        allParents.reduce<Record<string, number>>((acc, p) => {
          acc[p.gradeLevel] = (acc[p.gradeLevel] || 0) + 1;
          return acc;
        }, {})
      )
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6),
    [allParents]
  );

  const exportFinancialLedgerCsv = () => {
    downloadCsv(
      `birhan-financial-ledger-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Receipt ID',
        'Assignment Ref',
        'Party Role',
        'Payer Name',
        'Counterparty',
        'Transaction Date',
        'Telebirr Ref',
        'Expected ETB',
        'Amount Paid ETB',
        'Status',
        'Counted As Revenue',
        'Verified By Email',
        'Verified At',
        'Admin Note',
      ],
      filteredReceipts.map((r) => [
        r.id,
        r.assignmentRef,
        r.payerRole,
        r.payerName,
        r.counterpartyName,
        getReceiptDateStr(r),
        r.transactionRef,
        r.expectedAmountEtb,
        r.amountPaidEtb,
        r.status,
        r.status === 'approved' ? 'Yes' : 'No',
        r.verifiedByEmail || '',
        r.verifiedAtIso || '',
        r.adminNote || '',
      ])
    );
  };

  const exportMatchesCsv = () => {
    downloadCsv(
      `birhan-matches-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Assignment Ref',
        'Match ID',
        'Method',
        'Parent',
        'Student',
        'Tutor',
        'Grade',
        'Village',
        'Rate (ETB/hr)',
        'Status',
        'Workflow Status',
        'Parent Fee (ETB)',
        'Parent Paid',
        'Teacher Fee (ETB)',
        'Teacher Paid',
      ],
      allMatches.map((m) => [
        getEffectiveAssignmentRef(m),
        m.id,
        getEffectiveTutoringMethod(m),
        m.parentDisplayName,
        m.studentName,
        m.tutorDisplayName,
        m.gradeLevel,
        m.village,
        m.agreedHourlyRate,
        m.status,
        m.workflowStatus || '',
        m.parentCommissionEtb ?? m.parentOfflineFeeEtb,
        m.parentOfflineFeePaid ? 'Yes' : 'No',
        m.teacherCommissionEtb ?? m.tutorOfflineFeeEtb,
        m.tutorOfflineFeePaid ? 'Yes' : 'No',
      ])
    );
  };

  const exportSessionsCsv = () => {
    downloadCsv(
      `birhan-sessions-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Session ID', 'Match ID', 'Date', 'Student', 'Tutor', 'Hours', 'Topic', 'Parent Confirmed'],
      allSessionLogs.map((l) => [
        l.id,
        l.matchId,
        l.date,
        l.studentName,
        l.tutorDisplayName,
        l.hours,
        l.topicNote,
        l.parentConfirmed ? 'Yes' : 'No',
      ])
    );
  };

  const exportTutorsCsv = () => {
    downloadCsv(
      `birhan-tutors-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Tutor ID', 'Full Name', 'City', 'Villages', 'Grades', 'Subjects', 'Min Rate', 'Max Rate', 'Experience (yrs)', 'Status'],
      allTutors.map((tut) => [
        tut.id,
        tut.fullName,
        tut.city,
        tut.villagesCovered.join('; '),
        tut.gradesTaught.join('; '),
        tut.subjects.join('; '),
        tut.hourlyRateMin,
        tut.hourlyRateMax,
        tut.experienceYears,
        tut.status,
      ])
    );
  };

  const maxMonthly = Math.max(
    ...monthlyRevenue.map(([, v]) => v.parent + v.teacher),
    1
  );
  const maxYearly = Math.max(
    ...yearlyRevenue.map(([, v]) => v.parent + v.teacher),
    1
  );

  return (
    <div className="space-y-6">
      {/* Header & Exports */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
            <Wallet className="w-5 h-5 text-[#1D4ED8] dark:text-blue-400" />
            <span>Financial Analytics &amp; Commission Ledger</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Strict accounting: only <strong>Approved</strong> manual Telebirr receipts count as collected revenue. Pending receipts are excluded.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 no-print">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Export PDF / Print</span>
          </button>
          <button
            type="button"
            onClick={exportFinancialLedgerCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Excel CSV: Ledger</span>
          </button>
          <button
            type="button"
            onClick={exportMatchesCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exportCsvLabel}: Matches</span>
          </button>
          <button
            type="button"
            onClick={exportSessionsCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exportCsvLabel}: Sessions</span>
          </button>
          <button
            type="button"
            onClick={exportTutorsCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exportCsvLabel}: Tutors</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 no-print">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={assignmentSearch}
            onChange={(e) => setAssignmentSearch(e.target.value)}
            placeholder="Assignment ref / name..."
            className="w-full pl-8 pr-3 py-2 text-xs bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl"
          />
        </div>
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          aria-label="Date from"
          className="px-3 py-2 text-xs font-mono-nums bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl"
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          aria-label="Date to"
          className="px-3 py-2 text-xs font-mono-nums bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | ReceiptStatus)}
          className="px-3 py-2 text-xs bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl"
        >
          <option value="all">All Statuses</option>
          <option value="approved">Approved Only</option>
          <option value="pending_verification">Pending Verification</option>
          <option value="resubmission_required">Resubmission Required</option>
          <option value="rejected">Rejected</option>
        </select>
        <select
          value={payerTypeFilter}
          onChange={(e) => setPayerTypeFilter(e.target.value as 'all' | 'parent' | 'teacher')}
          className="px-3 py-2 text-xs bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl"
        >
          <option value="all">Parent &amp; Teacher</option>
          <option value="parent">Parent Payments Only</option>
          <option value="teacher">Teacher Payments Only</option>
        </select>
      </div>

      {/* Revenue KPI Row (Approved Only) */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <div className="bg-white dark:bg-[#111827] border border-emerald-200 dark:border-emerald-900/60 rounded-2xl p-4">
          <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">Total Collected Revenue</div>
          <div className="font-mono-nums text-xl font-bold text-emerald-700 dark:text-emerald-300 mt-1">
            {metrics.totalCollectedEtb.toLocaleString()} ETB
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Approved receipts only</div>
        </div>
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Parent Collected</div>
          <div className="font-mono-nums text-xl font-bold text-[#1D4ED8] dark:text-blue-400 mt-1">
            {metrics.parentCollectedEtb.toLocaleString()} ETB
          </div>
        </div>
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Teacher Collected</div>
          <div className="font-mono-nums text-xl font-bold text-indigo-700 dark:text-indigo-400 mt-1">
            {metrics.teacherCollectedEtb.toLocaleString()} ETB
          </div>
        </div>
        <div className="bg-white dark:bg-[#111827] border border-amber-200 dark:border-amber-900/60 rounded-2xl p-4">
          <div className="text-[11px] font-medium text-amber-700 dark:text-amber-400">Pending Parent</div>
          <div className="font-mono-nums text-lg font-bold text-amber-800 dark:text-amber-300 mt-1">
            {metrics.parentPendingCount} ({metrics.parentPendingEtb.toLocaleString()} ETB)
          </div>
          <div className="text-[10px] text-amber-700/80">Excluded from revenue</div>
        </div>
        <div className="bg-white dark:bg-[#111827] border border-amber-200 dark:border-amber-900/60 rounded-2xl p-4">
          <div className="text-[11px] font-medium text-amber-700 dark:text-amber-400">Pending Teacher</div>
          <div className="font-mono-nums text-lg font-bold text-amber-800 dark:text-amber-300 mt-1">
            {metrics.teacherPendingCount} ({metrics.teacherPendingEtb.toLocaleString()} ETB)
          </div>
          <div className="text-[10px] text-amber-700/80">Excluded from revenue</div>
        </div>
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Receipt Decisions</div>
          <div className="text-xs font-mono-nums mt-1.5 space-y-0.5 text-slate-700 dark:text-slate-300">
            <div>Approved: <strong>{metrics.approvedCount}</strong></div>
            <div>Resubmit: <strong>{metrics.resubmissionCount}</strong></div>
            <div>Rejected: <strong>{metrics.rejectedCount}</strong></div>
          </div>
        </div>
      </div>

      {/* Home vs Online Separate Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1D4ED8] dark:text-blue-400">
              <Home className="w-4 h-4" />
              <span>Home-to-Home Tutoring (Commissionable)</span>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              One-time Month-1 commission (Parent + Teacher) · {totalLoggedHours} total logged hrs across platform
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="font-mono-nums text-2xl font-bold text-slate-900 dark:text-slate-100">
              {homeMatches.length}
            </div>
            <div className="text-[11px] text-slate-500">assignments</div>
          </div>
        </div>
        <div className="bg-white dark:bg-[#111827] border border-sky-200 dark:border-sky-900/70 rounded-2xl p-5 flex items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-700 dark:text-sky-300">
              <Laptop className="w-4 h-4" />
              <span>Online Tutoring (Commission Exempt)</span>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Strictly excluded from agency commission (0 ETB billed)
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="font-mono-nums text-2xl font-bold text-sky-700 dark:text-sky-300">
              {onlineMatches.length}
            </div>
            <div className="text-[11px] text-slate-500">0 ETB fee</div>
          </div>
        </div>
      </div>

      {/* Revenue Charts: Monthly & Yearly */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400" />
              <span>Monthly Collected Revenue (Approved Only)</span>
            </h4>
            <div className="flex items-center gap-3 text-[11px]">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#1D4ED8]" /> Parent
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-indigo-400" /> Teacher
              </span>
            </div>
          </div>
          {monthlyRevenue.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
              No approved commission receipts in this filter range yet.
            </p>
          ) : (
            <div className="space-y-3">
              {monthlyRevenue.map(([month, v]) => {
                const total = v.parent + v.teacher;
                return (
                  <div key={month} className="space-y-1">
                    <div className="flex justify-between text-xs font-mono-nums">
                      <span className="text-slate-700 dark:text-slate-300">{month}</span>
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        {total.toLocaleString()} ETB
                      </span>
                    </div>
                    <div className="h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
                      <div
                        className="h-full bg-[#1D4ED8]"
                        style={{ width: `${Math.round((v.parent / maxMonthly) * 100)}%` }}
                        title={`Parent: ${v.parent.toLocaleString()} ETB`}
                      />
                      <div
                        className="h-full bg-indigo-400"
                        style={{ width: `${Math.round((v.teacher / maxMonthly) * 100)}%` }}
                        title={`Teacher: ${v.teacher.toLocaleString()} ETB`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <h4 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Yearly Revenue Summary (Approved Only)</span>
          </h4>
          {yearlyRevenue.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
              No approved commission receipts recorded yet.
            </p>
          ) : (
            <div className="space-y-3">
              {yearlyRevenue.map(([year, v]) => {
                const total = v.parent + v.teacher;
                return (
                  <div key={year} className="space-y-1">
                    <div className="flex justify-between text-xs font-mono-nums">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">{year}</span>
                      <span className="text-slate-600 dark:text-slate-400">
                        P: {v.parent.toLocaleString()} · T: {v.teacher.toLocaleString()} ·{' '}
                        <strong className="text-emerald-700 dark:text-emerald-400">
                          {total.toLocaleString()} ETB
                        </strong>
                      </span>
                    </div>
                    <div className="h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
                      <div
                        className="h-full bg-emerald-600"
                        style={{ width: `${Math.round((v.parent / maxYearly) * 100)}%` }}
                      />
                      <div
                        className="h-full bg-teal-400"
                        style={{ width: `${Math.round((v.teacher / maxYearly) * 100)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Receipt Ledger Table */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h4 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
            Filtered Commission Ledger ({filteredReceipts.length})
          </h4>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Revenue column includes Approved rows only
          </span>
        </div>
        {filteredReceipts.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            No receipts match the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#F8FAFC] dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800 text-left text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-4 font-semibold">Date</th>
                  <th className="py-2.5 px-4 font-semibold">Assignment Ref</th>
                  <th className="py-2.5 px-4 font-semibold">Party</th>
                  <th className="py-2.5 px-4 font-semibold">Telebirr Ref</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Amount</th>
                  <th className="py-2.5 px-4 font-semibold">Status</th>
                  <th className="py-2.5 px-4 font-semibold text-right">In Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredReceipts.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 px-4 font-mono-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {getReceiptDateStr(r) || '—'}
                    </td>
                    <td className="py-2.5 px-4 font-mono-nums font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {r.assignmentRef}
                    </td>
                    <td className="py-2.5 px-4">
                      <span className="font-medium text-slate-800 dark:text-slate-200">{r.payerName}</span>{' '}
                      <span className="text-[10px] uppercase text-slate-500">({r.payerRole})</span>
                    </td>
                    <td className="py-2.5 px-4 font-mono-nums text-slate-700 dark:text-slate-300">
                      {r.transactionRef}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-nums font-semibold">
                      {r.amountPaidEtb.toLocaleString()} ETB
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded border font-semibold whitespace-nowrap ${
                          RECEIPT_STATUS_META[r.status].badgeClass
                        }`}
                      >
                        {RECEIPT_STATUS_META[r.status].label}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-nums font-semibold">
                      {r.status === 'approved' ? (
                        <span className="text-emerald-700 dark:text-emerald-400">
                          +{r.amountPaidEtb.toLocaleString()} ETB
                        </span>
                      ) : (
                        <span className="text-slate-400">0 ETB</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Existing Operational Breakdown (preserved) */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="space-y-2.5">
          <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
            Assignments by Month
          </h4>
          {matchesByMonth.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">No matches yet.</p>
          ) : (
            matchesByMonth.map(([month, count]) => {
              const max = Math.max(...matchesByMonth.map(([, c]) => c), 1);
              return (
                <div key={month} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-mono-nums text-slate-700 dark:text-slate-300">{month}</span>
                    <span className="font-mono-nums font-bold text-slate-900 dark:text-slate-100">{count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-[#1D4ED8] rounded-full"
                      style={{ width: `${Math.round((count / max) * 100)}%` }}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="space-y-2.5">
          <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
            Top Requested Subjects
          </h4>
          {topSubjects.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">No parent requests yet.</p>
          ) : (
            topSubjects.map(([subj, count]) => {
              const max = Math.max(...topSubjects.map(([, c]) => c), 1);
              return (
                <div key={subj} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-700 dark:text-slate-300 truncate pr-2">{subj}</span>
                    <span className="font-mono-nums font-bold text-slate-900 dark:text-slate-100">{count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-amber-500 rounded-full"
                      style={{ width: `${Math.round((count / max) * 100)}%` }}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="space-y-2.5">
          <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
            Top Requested Grades
          </h4>
          {topGrades.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">No parent requests yet.</p>
          ) : (
            topGrades.map(([grade, count]) => {
              const max = Math.max(...topGrades.map(([, c]) => c), 1);
              return (
                <div key={grade} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-700 dark:text-slate-300">{formatGradeLabel(grade, lang)}</span>
                    <span className="font-mono-nums font-bold text-slate-900 dark:text-slate-100">{count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-slate-800 dark:bg-slate-400 rounded-full"
                      style={{ width: `${Math.round((count / max) * 100)}%` }}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
