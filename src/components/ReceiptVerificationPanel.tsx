import React, { useMemo, useState } from 'react';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  FileText,
  Home,
  Laptop,
  LayoutGrid,
  List,
  Receipt,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  X,
  XCircle,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { db } from '../firebase';
import type {
  AdminRole,
  AgencySettings,
  MatchAgreement,
  PaymentReceipt,
  ReceiptStatus,
} from '../types';
import {
  buildPaymentReference,
  DEFAULT_AGENCY_SETTINGS,
  getEffectiveAssignmentRef,
  getEffectiveTutoringMethod,
  RECEIPT_STATUS_META,
} from '../utils/commission';
import { createNotification, writeAuditLog } from '../utils/agencyActions';
import { downloadDocumentDataUrl } from '../utils/fileUpload';

interface ReceiptVerificationPanelProps {
  user: User;
  adminRole: AdminRole;
  canVerify: boolean;
  receipts: PaymentReceipt[];
  matches: MatchAgreement[];
  agencySettings?: AgencySettings | null;
  onOpenSettings?: () => void;
  onRefresh: () => void;
}

function formatDateTime(raw: unknown): string {
  if (!raw) return '—';
  try {
    if (typeof raw === 'string') {
      const d = new Date(raw);
      return Number.isNaN(d.getTime()) ? raw.slice(0, 16) : d.toISOString().slice(0, 16).replace('T', ' ');
    }
    if (typeof raw === 'object' && raw !== null) {
      if ('toDate' in raw && typeof (raw as { toDate: () => Date }).toDate === 'function') {
        return (raw as { toDate: () => Date }).toDate().toISOString().slice(0, 16).replace('T', ' ');
      }
      if ('seconds' in raw && typeof (raw as { seconds: number }).seconds === 'number') {
        return new Date((raw as { seconds: number }).seconds * 1000)
          .toISOString()
          .slice(0, 16)
          .replace('T', ' ');
      }
    }
  } catch {
    // ignore malformed dates
  }
  return '—';
}

function getReceiptFlags(receipt: PaymentReceipt, duplicateRefKeys: Set<string>): string[] {
  const flags: string[] = [];
  if (duplicateRefKeys.has(receipt.transactionRefKey)) {
    flags.push('Duplicate Ref');
  }
  if (receipt.expectedAmountEtb > 0) {
    if (receipt.amountPaidEtb < receipt.expectedAmountEtb) {
      flags.push('Underpaid');
    } else if (receipt.amountPaidEtb > receipt.expectedAmountEtb * 1.15) {
      flags.push('Amount Mismatch');
    }
  }
  return flags;
}

function buildReminderMessage(params: {
  match: MatchAgreement;
  party: 'parent' | 'teacher';
  expectedEtb: number;
  status: ReceiptStatus;
  settings: AgencySettings;
  rejectionReason?: string;
}): string {
  const { match, party, expectedEtb, status, settings, rejectionReason } = params;
  const isParent = party === 'parent';
  const partyName = isParent ? match.parentDisplayName : match.tutorDisplayName;
  const assignmentRef = getEffectiveAssignmentRef(match);
  const paymentRef = buildPaymentReference(assignmentRef, party);
  const hasTelebirr = Boolean(settings.telebirrPhone.trim());

  const lead =
    status === 'rejected' || status === 'resubmission_required'
      ? `Hello ${partyName}, please upload a clearer Telebirr receipt screenshot for your assignment ${assignmentRef} (${match.studentName}).${rejectionReason ? ` Note: ${rejectionReason.trim()}` : ''}`
      : `Hello ${partyName}, friendly reminder from Birhan Tutors: your one-time first-month home tutoring commission for assignment ${assignmentRef} (${match.studentName}) is due.`;

  const amountLine = `Amount: ${expectedEtb.toLocaleString()} ETB (one-time, Month 1 only).`;
  const accountLine = hasTelebirr
    ? `Telebirr: ${settings.telebirrPhone.trim()}${settings.telebirrAccountName.trim() ? ` (${settings.telebirrAccountName.trim()})` : ''}. Ref: ${paymentRef}.`
    : `Payment Ref: ${paymentRef}. Open My Agreements to view Telebirr details.`;
  const closeLine = 'After sending via Telebirr, upload your receipt screenshot in My Agreements for admin verification.';

  return [lead, amountLine, accountLine, closeLine].join(' ').slice(0, 580);
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.focus();
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export const ReceiptVerificationPanel: React.FC<ReceiptVerificationPanelProps> = ({
  user,
  adminRole,
  canVerify,
  receipts,
  matches,
  agencySettings = null,
  onOpenSettings,
  onRefresh,
}) => {
  const [viewMode, setViewMode] = useState<'tracker' | 'table'>('tracker');
  const [filterStatus, setFilterStatus] = useState<'all' | 'flagged' | ReceiptStatus>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [selected, setSelected] = useState<PaymentReceipt | null>(null);
  const [adminNote, setAdminNote] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [remindingKey, setRemindingKey] = useState<string | null>(null);
  const [remindedKeys, setRemindedKeys] = useState<Set<string>>(() => new Set());
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const effectiveSettings = useMemo(
    () => ({ ...DEFAULT_AGENCY_SETTINGS, ...(agencySettings || {}) }),
    [agencySettings]
  );
  const telebirrConfigured = Boolean(
    effectiveSettings.telebirrPhone.trim() && effectiveSettings.telebirrAccountName.trim()
  );

  const duplicateRefKeys = useMemo(() => {
    const counts = new Map<string, number>();
    receipts.forEach((r) => {
      if (!r.transactionRefKey) return;
      counts.set(r.transactionRefKey, (counts.get(r.transactionRefKey) || 0) + 1);
    });
    const dups = new Set<string>();
    counts.forEach((count, key) => {
      if (count > 1) dups.add(key);
    });
    return dups;
  }, [receipts]);

  const flaggedCount = useMemo(
    () => receipts.filter((r) => getReceiptFlags(r, duplicateRefKeys).length > 0).length,
    [receipts, duplicateRefKeys]
  );

  const homeMatches = useMemo(
    () => matches.filter((m) => getEffectiveTutoringMethod(m) === 'home' && m.status !== 'rejected'),
    [matches]
  );
  const onlineMatches = useMemo(
    () => matches.filter((m) => getEffectiveTutoringMethod(m) === 'online' && m.status !== 'rejected'),
    [matches]
  );

  const filteredHomeMatches = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return homeMatches.filter((m) => {
      const pRec = receipts.find((r) => r.matchId === m.id && r.payerRole === 'parent');
      const tRec = receipts.find((r) => r.matchId === m.id && r.payerRole === 'teacher');
      const ref = getEffectiveAssignmentRef(m).toLowerCase();

      if (q) {
        const hit =
          ref.includes(q) ||
          m.parentDisplayName.toLowerCase().includes(q) ||
          m.tutorDisplayName.toLowerCase().includes(q) ||
          m.studentName.toLowerCase().includes(q) ||
          (pRec?.transactionRef || '').toLowerCase().includes(q) ||
          (tRec?.transactionRef || '').toLowerCase().includes(q);
        if (!hit) return false;
      }

      if (filterStatus === 'all') return true;
      if (filterStatus === 'flagged') {
        const pf = pRec ? getReceiptFlags(pRec, duplicateRefKeys).length > 0 : false;
        const tf = tRec ? getReceiptFlags(tRec, duplicateRefKeys).length > 0 : false;
        return pf || tf;
      }
      const pStat: ReceiptStatus = pRec?.status || (m.parentOfflineFeePaid ? 'approved' : 'payment_required');
      const tStat: ReceiptStatus = tRec?.status || (m.tutorOfflineFeePaid ? 'approved' : 'payment_required');
      return pStat === filterStatus || tStat === filterStatus;
    });
  }, [homeMatches, receipts, searchTerm, filterStatus, duplicateRefKeys]);

  const filteredReceipts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return receipts
      .filter((r) => {
        if (filterStatus === 'all') return true;
        if (filterStatus === 'flagged') return getReceiptFlags(r, duplicateRefKeys).length > 0;
        return r.status === filterStatus;
      })
      .filter((r) => {
        if (!q) return true;
        return (
          r.assignmentRef.toLowerCase().includes(q) ||
          r.payerName.toLowerCase().includes(q) ||
          r.transactionRef.toLowerCase().includes(q) ||
          r.payerRole.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const order = (s: ReceiptStatus) =>
          s === 'pending_verification' ? 0 : s === 'resubmission_required' ? 1 : s === 'rejected' ? 2 : 3;
        return order(a.status) - order(b.status);
      });
  }, [receipts, filterStatus, searchTerm, duplicateRefKeys]);

  const totalApprovedEtb = receipts
    .filter((r) => r.status === 'approved')
    .reduce((sum, r) => sum + (Number(r.amountPaidEtb) || 0), 0);
  const pendingCount = receipts.filter((r) => r.status === 'pending_verification').length;

  const openReceipt = (r: PaymentReceipt) => {
    setSelected(r);
    setAdminNote(r.adminNote || '');
    setRejectionReason(r.rejectionReason || '');
    setFeedback(null);
  };

  const applyDecision = async (
    receipt: PaymentReceipt,
    decision: 'approved' | 'rejected' | 'resubmission_required'
  ) => {
    if (!canVerify) return;
    if (decision !== 'approved' && rejectionReason.trim().length < 5) {
      setFeedback('Please write a brief reason for rejection or resubmission request.');
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const batch = writeBatch(db);
      const nowIso = new Date().toISOString();
      const prevStatus = receipt.status;
      batch.update(doc(db, 'paymentReceipts', receipt.id), {
        status: decision,
        adminNote: adminNote.trim().slice(0, 400),
        rejectionReason: decision === 'approved' ? '' : rejectionReason.trim().slice(0, 400),
        verifiedByUid: user.uid,
        verifiedByEmail: (user.email || '').slice(0, 120),
        verifiedAtIso: nowIso,
        updatedAt: serverTimestamp(),
      });

      const match = matches.find((m) => m.id === receipt.matchId);
      if (match && decision === 'approved') {
        const parentPaid =
          receipt.payerRole === 'parent' ? true : Boolean(match.parentOfflineFeePaid);
        const tutorPaid =
          receipt.payerRole === 'teacher' ? true : Boolean(match.tutorOfflineFeePaid);
        const bothPaid = parentPaid && tutorPaid;
        batch.update(doc(db, 'matchAgreements', match.id), {
          parentOfflineFeePaid: parentPaid,
          tutorOfflineFeePaid: tutorPaid,
          parentOfflineFeeEtb:
            receipt.payerRole === 'parent'
              ? receipt.amountPaidEtb
              : match.parentOfflineFeeEtb,
          tutorOfflineFeeEtb:
            receipt.payerRole === 'teacher'
              ? receipt.amountPaidEtb
              : match.tutorOfflineFeeEtb,
          paymentStatus: bothPaid ? 'verified' : match.paymentStatus || 'submitted',
          workflowStatus: bothPaid ? 'awaiting_final_confirmation' : 'payment_verification',
          offlineFeeReceiptNote: `Telebirr ${receipt.transactionRef} (${receipt.payerRole}) verified`.slice(0, 300),
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();

      const notifTitle =
        decision === 'approved'
          ? 'Payment Receipt Approved'
          : decision === 'resubmission_required'
            ? 'Clearer Receipt Requested'
            : 'Payment Receipt Rejected';
      const notifMsg =
        decision === 'approved'
          ? `Your Telebirr receipt (${receipt.transactionRef}) of ${receipt.amountPaidEtb.toLocaleString()} ETB for assignment ${receipt.assignmentRef} has been verified & approved. This is a one-time first-month fee.`
          : `Action needed on receipt (${receipt.transactionRef}) for ${receipt.assignmentRef}: ${rejectionReason.trim()}`;

      await createNotification(db, {
        recipientUid: receipt.payerUid,
        title: notifTitle,
        message: notifMsg,
        category: 'receipt',
        relatedId: receipt.id,
        createdByUid: user.uid,
      });

      await writeAuditLog(db, {
        actorUid: user.uid,
        actorEmail: user.email || '',
        actorRole: adminRole,
        action: `receipt_${decision}`,
        targetType: 'paymentReceipts',
        targetId: receipt.id,
        summary: `${decision.toUpperCase()} ${receipt.payerRole} receipt ${receipt.transactionRef} (${receipt.amountPaidEtb} ETB) on ${receipt.assignmentRef}.`,
        previousValue: prevStatus,
        newValue: decision,
      });

      setSelected(null);
      setFeedback(`Receipt ${receipt.transactionRef} marked as ${RECEIPT_STATUS_META[decision].label}.`);
      onRefresh();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to update receipt status.');
    } finally {
      setBusy(false);
    }
  };

  const handleSendPaymentReminder = async (
    match: MatchAgreement,
    party: 'parent' | 'teacher',
    expectedEtb: number,
    status: ReceiptStatus,
    rec?: PaymentReceipt
  ) => {
    if (!canVerify) return;
    const isParent = party === 'parent';
    const recipientUid = isParent ? match.parentOwnerId : match.tutorOwnerId;
    const partyName = isParent ? match.parentDisplayName : match.tutorDisplayName;
    const assignmentRef = getEffectiveAssignmentRef(match);
    const key = `${match.id}_${party}`;

    if (!recipientUid || recipientUid.startsWith('sample_')) {
      setFeedback(
        `${partyName} is a sample demo account — use Copy SMS/TG to preview the reminder message.`
      );
      return;
    }

    setRemindingKey(key);
    setFeedback(null);
    try {
      const message = buildReminderMessage({
        match,
        party,
        expectedEtb,
        status,
        settings: effectiveSettings,
        rejectionReason: rec?.rejectionReason,
      });

      const title =
        status === 'rejected' || status === 'resubmission_required'
          ? `Action Needed: Re-upload Receipt (${assignmentRef})`
          : `Commission Payment Reminder (${assignmentRef})`;

      await createNotification(db, {
        recipientUid,
        title,
        message,
        category: 'payment_required',
        relatedId: match.id,
        createdByUid: user.uid,
      });

      await writeAuditLog(db, {
        actorUid: user.uid,
        actorEmail: user.email || '',
        actorRole: adminRole,
        action: 'payment_reminder_sent',
        targetType: 'matchAgreements',
        targetId: match.id,
        summary: `Sent manual Telebirr payment reminder to ${party} (${partyName}) for ${expectedEtb.toLocaleString()} ETB on ${assignmentRef}.`,
        newValue: status,
      });

      setRemindedKeys((prev) => {
        const next = new Set(prev);
        next.add(key);
        return next;
      });
      setFeedback(`In-app payment reminder sent to ${partyName} (${party}) for ${assignmentRef}.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Could not send payment reminder.');
    } finally {
      setRemindingKey(null);
    }
  };

  const handleCopyReminder = async (
    match: MatchAgreement,
    party: 'parent' | 'teacher',
    expectedEtb: number,
    status: ReceiptStatus,
    rec?: PaymentReceipt
  ) => {
    const key = `${match.id}_${party}`;
    const partyName = party === 'parent' ? match.parentDisplayName : match.tutorDisplayName;
    const text = buildReminderMessage({
      match,
      party,
      expectedEtb,
      status,
      settings: effectiveSettings,
      rejectionReason: rec?.rejectionReason,
    });
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedKey(key);
      setFeedback(`Copied SMS/Telegram reminder for ${partyName}. Paste it into SMS or Telegram.`);
      window.setTimeout(() => {
        setCopiedKey((curr) => (curr === key ? null : curr));
      }, 1800);
    } else {
      setFeedback('Could not access clipboard. Please copy manually.');
    }
  };

  const renderPartyCard = (
    match: MatchAgreement,
    party: 'parent' | 'teacher',
    rec: PaymentReceipt | undefined
  ) => {
    const isParent = party === 'parent';
    const expected = isParent
      ? rec?.expectedAmountEtb ?? match.parentCommissionEtb ?? match.parentOfflineFeeEtb ?? 0
      : rec?.expectedAmountEtb ?? match.teacherCommissionEtb ?? match.tutorOfflineFeeEtb ?? 0;
    const paidFlag = isParent ? match.parentOfflineFeePaid : match.tutorOfflineFeePaid;
    const status: ReceiptStatus = rec?.status || (paidFlag ? 'approved' : 'payment_required');
    const flags = rec ? getReceiptFlags(rec, duplicateRefKeys) : [];
    const partyKey = `${match.id}_${party}`;
    const needsFollowUp =
      !paidFlag &&
      expected > 0 &&
      (!rec ||
        rec.status === 'payment_required' ||
        rec.status === 'rejected' ||
        rec.status === 'resubmission_required');
    const isReminded = remindedKeys.has(partyKey);
    const isReminding = remindingKey === partyKey;
    const isCopied = copiedKey === partyKey;

    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B1120] p-4 space-y-2.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold text-slate-900 dark:text-slate-100">
            {isParent ? '1. Parent Commission Payment' : '2. Teacher Commission Payment'}
          </span>
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded border font-semibold whitespace-nowrap ${RECEIPT_STATUS_META[status].badgeClass}`}
          >
            {RECEIPT_STATUS_META[status].label}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px]">
          <span className="text-slate-500 dark:text-slate-400">Party Name</span>
          <span className="text-right font-medium text-slate-800 dark:text-slate-200 truncate">
            {isParent ? match.parentDisplayName : match.tutorDisplayName}
          </span>

          <span className="text-slate-500 dark:text-slate-400">Required Amount</span>
          <span className="text-right font-mono-nums font-bold text-[#1D4ED8] dark:text-blue-400">
            {expected.toLocaleString()} ETB
          </span>

          <span className="text-slate-500 dark:text-slate-400">Receipt Uploaded</span>
          <span className="text-right font-semibold text-slate-800 dark:text-slate-200">
            {rec ? 'Yes' : 'Not yet'}
          </span>

          <span className="text-slate-500 dark:text-slate-400">Telebirr Ref</span>
          <span className="text-right font-mono-nums text-slate-800 dark:text-slate-200 truncate">
            {rec?.transactionRef || '—'}
          </span>

          <span className="text-slate-500 dark:text-slate-400">Submitted Date</span>
          <span className="text-right font-mono-nums text-slate-600 dark:text-slate-400">
            {rec ? formatDateTime(rec.createdAt) : '—'}
          </span>

          <span className="text-slate-500 dark:text-slate-400">Verified Date</span>
          <span className="text-right font-mono-nums text-slate-600 dark:text-slate-400">
            {rec?.verifiedAtIso ? formatDateTime(rec.verifiedAtIso) : '—'}
          </span>

          <span className="text-slate-500 dark:text-slate-400">Verified By Admin</span>
          <span className="text-right text-slate-700 dark:text-slate-300 truncate">
            {rec?.verifiedByEmail || (rec?.verifiedByUid ? rec.verifiedByUid.slice(0, 10) : '—')}
          </span>
        </div>

        {flags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {flags.map((flag) => (
              <span
                key={flag}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-800 text-[10px] font-bold"
              >
                <AlertTriangle className="w-3 h-3" />
                <span>{flag}</span>
              </span>
            ))}
          </div>
        )}

        {rec && (
          <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono-nums text-slate-600 dark:text-slate-400">
              Paid: <strong>{rec.amountPaidEtb.toLocaleString()} ETB</strong>
            </span>
            <button
              type="button"
              onClick={() => openReceipt(rec)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-blue-300 font-semibold hover:bg-[#1D4ED8]/20"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Inspect &amp; Verify</span>
            </button>
          </div>
        )}

        {needsFollowUp && (
          <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
              Follow up for manual Telebirr receipt
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleCopyReminder(match, party, expected, status, rec)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-[11px] font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                title="Copy ready-to-send SMS or Telegram payment reminder"
              >
                {isCopied ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                    <span className="text-emerald-700 dark:text-emerald-300">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Copy SMS/TG</span>
                  </>
                )}
              </button>
              {canVerify && (
                <button
                  type="button"
                  disabled={isReminding}
                  onClick={() => handleSendPaymentReminder(match, party, expected, status, rec)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors disabled:opacity-50 ${
                    isReminded
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                      : 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-900/50'
                  }`}
                >
                  {isReminded ? (
                    <>
                      <Check className="w-3 h-3" />
                      <span>Sent</span>
                    </>
                  ) : (
                    <>
                      <Bell className="w-3 h-3" />
                      <span>{isReminding ? 'Sending...' : 'Send Reminder'}</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {!telebirrConfigured && (
        <div className="rounded-2xl border border-amber-200 dark:border-amber-900/70 bg-amber-50/70 dark:bg-amber-950/30 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5 text-amber-900 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <span>
              <strong>Telebirr details incomplete:</strong> Add your agency account name and phone number in Settings so payment reminders include your exact receiving number.
            </span>
          </div>
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-600 text-white font-semibold hover:bg-amber-700 whitespace-nowrap"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Open Settings</span>
            </button>
          )}
        </div>
      )}
      {/* Mini KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Home Assignments Tracked</div>
          <div className="font-mono-nums text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
            {homeMatches.length}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {onlineMatches.length} online (exempt)
          </div>
        </div>
        <div className="bg-white dark:bg-[#111827] border border-amber-200 dark:border-amber-900/60 rounded-2xl p-4">
          <div className="text-xs text-amber-700 dark:text-amber-400">Pending Verification</div>
          <div className="font-mono-nums text-2xl font-bold text-amber-800 dark:text-amber-300 mt-1">
            {pendingCount}
          </div>
          <div className="text-[11px] text-amber-700/80 dark:text-amber-400/80 mt-0.5">
            Not counted as revenue
          </div>
        </div>
        <div className="bg-white dark:bg-[#111827] border border-emerald-200 dark:border-emerald-900/60 rounded-2xl p-4">
          <div className="text-xs text-emerald-700 dark:text-emerald-400">Approved Commission</div>
          <div className="font-mono-nums text-2xl font-bold text-emerald-700 dark:text-emerald-300 mt-1">
            {totalApprovedEtb.toLocaleString()} ETB
          </div>
          <div className="text-[11px] text-emerald-700/80 dark:text-emerald-400/80 mt-0.5">
            Verified manual Telebirr
          </div>
        </div>
        <div className="bg-white dark:bg-[#111827] border border-rose-200 dark:border-rose-900/60 rounded-2xl p-4">
          <div className="text-xs text-rose-700 dark:text-rose-400">Flagged / Suspicious</div>
          <div className="font-mono-nums text-2xl font-bold text-rose-700 dark:text-rose-300 mt-1">
            {flaggedCount}
          </div>
          <div className="text-[11px] text-rose-700/80 dark:text-rose-400/80 mt-0.5">
            {duplicateRefKeys.size} duplicate ref group(s)
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setViewMode('tracker')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              viewMode === 'tracker'
                ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Two-Sided Tracker</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              viewMode === 'table'
                ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span>All Receipts ({receipts.length})</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px] justify-end">
          <div className="relative flex-1 max-w-xs min-w-[180px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search ref, party, or Telebirr ID..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
            />
          </div>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as 'all' | 'flagged' | ReceiptStatus)}
            className="px-3 py-2 text-xs bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
          >
            <option value="all">All Statuses</option>
            <option value="flagged">Flagged / Suspicious Only</option>
            <option value="payment_required">Payment Required</option>
            <option value="pending_verification">Pending Verification</option>
            <option value="approved">Approved</option>
            <option value="resubmission_required">Resubmission Required</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-xs text-slate-800 dark:text-slate-200 flex items-center justify-between gap-2">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-slate-500 hover:text-slate-900">
            Dismiss
          </button>
        </div>
      )}

      {viewMode === 'tracker' ? (
        <div className="space-y-4">
          {filteredHomeMatches.length === 0 ? (
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              <Home className="w-8 h-8 mx-auto mb-2 opacity-35" />
              No home-to-home assignments match your current filter.
            </div>
          ) : (
            filteredHomeMatches.map((match) => {
              const pRec = receipts.find((r) => r.matchId === match.id && r.payerRole === 'parent');
              const tRec = receipts.find((r) => r.matchId === match.id && r.payerRole === 'teacher');
              const ref = getEffectiveAssignmentRef(match);
              return (
                <div
                  key={match.id}
                  className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                        <Home className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400" />
                        <span className="font-mono-nums">{ref}</span>
                        <span>· {match.studentName}</span>
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          ({match.gradeLevel}, {match.village})
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        One-time Month-1 Home Tutoring Commission · Agreed rate:{' '}
                        <span className="font-mono-nums font-semibold text-slate-800 dark:text-slate-200">
                          {match.agreedHourlyRate.toLocaleString()} ETB/hr
                        </span>{' '}
                        × {match.commissionRefHours || 12}h base ={' '}
                        <span className="font-mono-nums font-semibold">
                          {(match.agreedHourlyRate * (match.commissionRefHours || 12)).toLocaleString()} ETB
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {renderPartyCard(match, 'parent', pRec)}
                    {renderPartyCard(match, 'teacher', tRec)}
                  </div>
                </div>
              );
            })
          )}

          {onlineMatches.length > 0 && (
            <div className="rounded-2xl border border-sky-200 dark:border-sky-900/70 bg-sky-50/50 dark:bg-sky-950/25 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5 text-sky-900 dark:text-sky-200">
                <Laptop className="w-4 h-4 shrink-0" />
                <span>
                  <strong>{onlineMatches.length} Online Tutoring Assignment(s)</strong> are completely excluded from agency commission (0 ETB due).
                </span>
              </div>
              <span className="font-mono-nums text-[11px] font-semibold text-sky-800 dark:text-sky-300">
                Exempt from Month-1 Commission
              </span>
            </div>
          )}
        </div>
      ) : (
        /* Receipts Table */
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          {filteredReceipts.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              <Receipt className="w-8 h-8 mx-auto mb-2 opacity-40" />
              No payment receipts match your current filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-[#F8FAFC] dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800 text-left text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4 font-semibold">Assignment Ref</th>
                    <th className="py-3 px-4 font-semibold">Payer</th>
                    <th className="py-3 px-4 font-semibold">Telebirr Ref &amp; Flags</th>
                    <th className="py-3 px-4 font-semibold text-right">Amount</th>
                    <th className="py-3 px-4 font-semibold">Submitted / Verified</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredReceipts.map((r) => {
                    const flags = getReceiptFlags(r, duplicateRefKeys);
                    return (
                      <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                        <td className="py-3 px-4 font-mono-nums font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {r.assignmentRef}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">{r.payerName}</div>
                          <div className="text-[11px] uppercase text-slate-500 dark:text-slate-400">{r.payerRole}</div>
                        </td>
                        <td className="py-3 px-4 font-mono-nums">
                          <div className="text-slate-800 dark:text-slate-200">{r.transactionRef}</div>
                          {flags.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {flags.map((flag) => (
                                <span
                                  key={flag}
                                  className="inline-flex items-center px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 text-[10px] font-bold"
                                >
                                  {flag}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-nums whitespace-nowrap">
                          <div className="font-bold text-slate-900 dark:text-slate-100">
                            {r.amountPaidEtb.toLocaleString()} ETB
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">
                            Exp: {r.expectedAmountEtb.toLocaleString()} ETB
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono-nums text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          <div>Sub: {formatDateTime(r.createdAt)}</div>
                          {r.verifiedAtIso && (
                            <div className="text-emerald-700 dark:text-emerald-400">
                              Ver: {formatDateTime(r.verifiedAtIso)}
                            </div>
                          )}
                          {r.verifiedByEmail && (
                            <div className="font-sans text-[10px] truncate max-w-[160px]">
                              By: {r.verifiedByEmail}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded border font-semibold whitespace-nowrap ${
                              RECEIPT_STATUS_META[r.status].badgeClass
                            }`}
                          >
                            {RECEIPT_STATUS_META[r.status].label}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => openReceipt(r)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-blue-300 font-semibold hover:bg-[#1D4ED8]/20"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Inspect</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Inspection & Decision Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h4 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Verify Telebirr Receipt · {selected.assignmentRef} ({selected.payerRole})
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {selected.payerName} ↔ {selected.counterpartyName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs bg-[#F8FAFC] dark:bg-[#0B1120] p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
              <div>
                <span className="text-slate-500 block">Transaction Ref</span>
                <span className="font-mono-nums font-bold text-slate-900 dark:text-slate-100">
                  {selected.transactionRef}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Amount Paid</span>
                <span className="font-mono-nums font-bold text-[#1D4ED8] dark:text-blue-400">
                  {selected.amountPaidEtb.toLocaleString()} ETB
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">
                  Expected ({selected.commissionPercent}% × {selected.referenceHours}h)
                </span>
                <span className="font-mono-nums font-semibold text-slate-900 dark:text-slate-100">
                  {selected.expectedAmountEtb.toLocaleString()} ETB
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Transaction Date</span>
                <span className="font-mono-nums">{selected.transactionDate}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Submitted At</span>
                <span className="font-mono-nums">{formatDateTime(selected.createdAt)}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Verified By / At</span>
                <span className="block truncate">
                  {selected.verifiedByEmail || 'Pending'}
                  {selected.verifiedAtIso ? ` (${formatDateTime(selected.verifiedAtIso)})` : ''}
                </span>
              </div>
              <div className="col-span-2 sm:col-span-3">
                <span className="text-slate-500 block">Payer Note</span>
                <span>{selected.paymentDescription || '—'}</span>
              </div>
            </div>

            {getReceiptFlags(selected, duplicateRefKeys).length > 0 && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <strong>Suspicious / Flagged Receipt:</strong>{' '}
                  {getReceiptFlags(selected, duplicateRefKeys).join(' · ')}. Confirm exact amount and reference in your Telebirr app or SMS before approving.
                </div>
              </div>
            )}

            {/* Receipt Preview */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 bg-slate-50 dark:bg-[#0B1120] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                  <FileText className="w-4 h-4 text-[#1D4ED8]" />
                  {selected.receiptFileName}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    downloadDocumentDataUrl(selected.receiptDataUrl, selected.receiptFileName)
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold text-[#1D4ED8] dark:text-blue-300"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </button>
              </div>
              {selected.receiptMimeType.startsWith('image/') && (
                <img
                  src={selected.receiptDataUrl}
                  alt="Receipt attachment"
                  className="max-h-72 w-auto mx-auto rounded-lg border border-slate-200 dark:border-slate-700 object-contain"
                />
              )}
            </div>

            {feedback && (
              <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{feedback}</span>
              </div>
            )}

            {canVerify && (
              <div className="space-y-3 pt-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Internal Finance Note (visible to admins)
                  </label>
                  <input
                    type="text"
                    maxLength={400}
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    placeholder="e.g. Confirmed in Telebirr app / SMS receipt"
                    className="w-full px-3 py-2 text-xs bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Message to User (required if rejecting or requesting clearer receipt)
                  </label>
                  <input
                    type="text"
                    maxLength={400}
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="e.g. Transaction ID is blurry — please re-upload a clear screenshot."
                    className="w-full px-3 py-2 text-xs bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => applyDecision(selected, 'rejected')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 disabled:opacity-50"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>Reject</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => applyDecision(selected, 'resubmission_required')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 hover:bg-amber-100 disabled:opacity-50"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Request Clearer Receipt</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => applyDecision(selected, 'approved')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Approve Payment</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
