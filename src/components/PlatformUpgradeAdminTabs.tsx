import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  MessageSquare,
  Plus,
  Printer,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../firebase';
import type {
  FreeEducationalResource,
  FreeResourceCategory,
  LearnerFeedback,
  OnlineSubscription,
  ReferralEvent,
  ReferralProfile,
  SubscriptionPayment,
} from '../types';
import {
  NATIONWIDE_GRADES,
  NATIONWIDE_SUBJECTS,
  RESOURCE_CATEGORY_META,
  isSafeExternalHttpsUrl,
} from '../utils/platformConfig';
import { createNotification, writeAuditLog } from '../utils/agencyActions';
import { generateSafeId } from '../utils/fileUpload';
import { downloadCsv } from '../utils/csvExport';

// ---------------------------------------------------------------------------
// 1. Pending Manual Telebirr Subscription Payments Tab
// ---------------------------------------------------------------------------
export const PendingSubscriptionPaymentsTab: React.FC<{ user: User }> = ({ user }) => {
  const [payments, setPayments] = useState<SubscriptionPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'pending_verification' | 'approved' | 'rejected' | 'info_requested'>('pending_verification');
  const [previewPay, setPreviewPay] = useState<SubscriptionPayment | null>(null);
  const [reasonDraft, setReasonDraft] = useState('');
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const loadPayments = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(query(collection(db, 'subscriptionPayments'), limit(150)));
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<SubscriptionPayment, 'id'>) }))
        .sort((a, b) => (b.submittedAtIso || '').localeCompare(a.submittedAtIso || ''));
      setPayments(list);
    } catch {
      setError('Could not load subscription payment receipts.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPayments();
  }, []);

  // Cross-user duplicate transaction ref detection
  const refCounts = useMemo(() => {
    const counts = new Map<string, number>();
    payments.forEach((p) => {
      counts.set(p.transactionRefKey, (counts.get(p.transactionRefKey) || 0) + 1);
    });
    return counts;
  }, [payments]);

  const filtered = useMemo(
    () => (filter === 'all' ? payments : payments.filter((p) => p.status === filter)),
    [payments, filter]
  );

  const handleApprove = async (pay: SubscriptionPayment) => {
    setError('');
    setNotice('');
    setActionBusy(pay.id);
    try {
      const now = new Date();
      const expiry = new Date(now.getTime() + (pay.durationDays || 30) * 24 * 60 * 60 * 1000);
      const nowIso = now.toISOString();
      const expiryIso = expiry.toISOString();

      await updateDoc(doc(db, 'subscriptionPayments', pay.id), {
        status: 'approved',
        verifiedByUid: user.uid,
        verifiedByEmail: (user.email || 'admin').slice(0, 120),
        verifiedAtIso: nowIso,
        rejectionReason: '',
        infoRequestNote: '',
        updatedAt: serverTimestamp(),
      });

      await setDoc(
        doc(db, 'onlineSubscriptions', pay.payerUid),
        {
          ownerId: pay.payerUid,
          userEmail: pay.payerEmail,
          userName: pay.payerName,
          status: 'active',
          trialStartedAtIso: '',
          trialEndsAtIso: '',
          subscriptionStartIso: nowIso,
          subscriptionExpiryIso: expiryIso,
          trialCompletedNotified: true,
          lastPaymentId: pay.id,
          lastVerifiedByUid: user.uid,
          lastVerifiedByEmail: (user.email || 'admin').slice(0, 120),
          lastVerifiedAtIso: nowIso,
          adminNote: `Approved ${pay.amountPaidEtb} ETB (${pay.durationDays} days).`,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      await Promise.allSettled([
        createNotification(db, {
          recipientUid: pay.payerUid,
          title: 'Online Tutoring Subscription Approved',
          message: `Your ${pay.amountPaidEtb} ETB Telebirr payment (${pay.transactionRef}) was verified. Active until ${expiryIso.slice(0, 10)}.`,
          category: 'receipt',
          relatedId: pay.id,
          createdByUid: user.uid,
        }),
        writeAuditLog(db, {
          actorUid: user.uid,
          actorEmail: user.email || 'admin',
          actorRole: 'finance_admin',
          action: 'approve_subscription_payment',
          targetType: 'subscriptionPayment',
          targetId: pay.id,
          summary: `Approved ${pay.amountPaidEtb} ETB manual Telebirr subscription for ${pay.payerName} (${pay.transactionRef}).`,
          newValue: 'approved',
        }),
      ]);

      setNotice(`Approved payment for ${pay.payerName}. Access activated until ${expiryIso.slice(0, 10)}.`);
      setPreviewPay(null);
      await loadPayments();
    } catch {
      setError('Could not approve payment. Verify Finance Admin permissions.');
    } finally {
      setActionBusy(null);
    }
  };

  const handleReject = async (pay: SubscriptionPayment) => {
    if (reasonDraft.trim().length < 4) {
      setError('Please enter a clear rejection reason before rejecting.');
      return;
    }
    setError('');
    setNotice('');
    setActionBusy(pay.id);
    try {
      const nowIso = new Date().toISOString();
      await updateDoc(doc(db, 'subscriptionPayments', pay.id), {
        status: 'rejected',
        rejectionReason: reasonDraft.trim().slice(0, 500),
        verifiedByUid: user.uid,
        verifiedByEmail: (user.email || 'admin').slice(0, 120),
        verifiedAtIso: nowIso,
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'onlineSubscriptions', pay.payerUid), {
        status: 'rejected',
        adminNote: reasonDraft.trim().slice(0, 500),
        updatedAt: serverTimestamp(),
      }).catch(() => {});

      await Promise.allSettled([
        createNotification(db, {
          recipientUid: pay.payerUid,
          title: 'Subscription Payment Rejected',
          message: `Your payment (${pay.transactionRef}) was rejected: ${reasonDraft.trim()}. You may upload a corrected receipt.`,
          category: 'receipt',
          relatedId: pay.id,
          createdByUid: user.uid,
        }),
        writeAuditLog(db, {
          actorUid: user.uid,
          actorEmail: user.email || 'admin',
          actorRole: 'finance_admin',
          action: 'reject_subscription_payment',
          targetType: 'subscriptionPayment',
          targetId: pay.id,
          summary: `Rejected ${pay.amountPaidEtb} ETB subscription for ${pay.payerName}: ${reasonDraft.trim()}`,
          newValue: 'rejected',
        }),
      ]);

      setReasonDraft('');
      setPreviewPay(null);
      setNotice(`Rejected payment for ${pay.payerName}. User notified.`);
      await loadPayments();
    } catch {
      setError('Could not reject payment.');
    } finally {
      setActionBusy(null);
    }
  };

  const handleRequestInfo = async (pay: SubscriptionPayment) => {
    if (reasonDraft.trim().length < 4) {
      setError('Please enter what additional info or clearer screenshot you need.');
      return;
    }
    setError('');
    setNotice('');
    setActionBusy(pay.id);
    try {
      await updateDoc(doc(db, 'subscriptionPayments', pay.id), {
        status: 'info_requested',
        infoRequestNote: reasonDraft.trim().slice(0, 500),
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'onlineSubscriptions', pay.payerUid), {
        status: 'info_requested',
        adminNote: reasonDraft.trim().slice(0, 500),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
      await createNotification(db, {
        recipientUid: pay.payerUid,
        title: 'More Information Needed for Payment',
        message: `Admin note on payment ${pay.transactionRef}: ${reasonDraft.trim()}`,
        category: 'receipt',
        relatedId: pay.id,
        createdByUid: user.uid,
      });
      setReasonDraft('');
      setPreviewPay(null);
      setNotice(`Requested further info from ${pay.payerName}.`);
      await loadPayments();
    } catch {
      setError('Could not update payment status.');
    } finally {
      setActionBusy(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
            Pending Subscription Payments (Manual Telebirr)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Personal verification only. Paid access is never activated until you explicitly click Approve Payment.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(['pending_verification', 'info_requested', 'approved', 'rejected', 'all'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setFilter(s)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors ${
                filter === s
                  ? 'bg-emerald-700 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {s.replace(/_/g, ' ')}
            </button>
          ))}
        </div>
      </div>

      {notice && <p className="rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-3 py-2 text-sm text-emerald-800 dark:text-emerald-300">{notice}</p>}
      {error && <p className="rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-3 py-2 text-sm text-rose-700 dark:text-rose-300">{error}</p>}

      {loading ? (
        <div className="h-32 rounded-xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          No subscription payments in this status.
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-xs uppercase text-slate-500 dark:text-slate-400">
              <tr>
                <th className="text-left px-4 py-2.5 font-semibold">Payer</th>
                <th className="text-left px-4 py-2.5 font-semibold">Phone</th>
                <th className="text-left px-4 py-2.5 font-semibold">Txn Ref</th>
                <th className="text-right px-4 py-2.5 font-semibold">Amount</th>
                <th className="text-left px-4 py-2.5 font-semibold">Paid Date</th>
                <th className="text-left px-4 py-2.5 font-semibold">Status</th>
                <th className="text-right px-4 py-2.5 font-semibold">Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((p) => {
                const isDup = p.duplicateFlagged || (refCounts.get(p.transactionRefKey) || 0) > 1;
                return (
                  <tr key={p.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                      {p.payerName}
                      <span className="block text-xs font-normal text-slate-500 dark:text-slate-400">{p.payerEmail}</span>
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-700 dark:text-slate-300">{p.payerPhone}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-800 dark:text-slate-200">
                      {p.transactionRef}
                      {isDup && (
                        <span className="flex items-center gap-1 text-rose-600 dark:text-rose-400 font-sans font-semibold mt-0.5">
                          <AlertTriangle className="w-3 h-3" /> Duplicate ref
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900 dark:text-white">
                      {p.amountPaidEtb} ETB
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-600 dark:text-slate-300">{p.paymentDate}</td>
                    <td className="px-4 py-3 text-xs font-semibold capitalize text-slate-700 dark:text-slate-300">
                      {p.status.replace(/_/g, ' ')}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setPreviewPay(p);
                          setReasonDraft(p.rejectionReason || p.infoRequestNote || '');
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90"
                      >
                        <Eye className="w-3.5 h-3.5" /> Inspect
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Inspect Modal */}
      {previewPay && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h4 className="text-base font-semibold text-slate-900 dark:text-white">
                  Inspect Telebirr Receipt — {previewPay.payerName}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {previewPay.payerPhone} · Ref: {previewPay.transactionRef} · {previewPay.amountPaidEtb} ETB · {previewPay.paymentDate}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewPay(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {previewPay.receiptMimeType.startsWith('image/') ? (
              <img
                src={previewPay.receiptDataUrl}
                alt={`Receipt from ${previewPay.payerName}`}
                className="w-full max-h-80 object-contain rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
              />
            ) : (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 text-center text-sm text-slate-600 dark:text-slate-300">
                PDF receipt attached: {previewPay.receiptFileName}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Rejection Reason or Info Request Note (required for Reject / Request Info)
              </label>
              <textarea
                rows={2}
                value={reasonDraft}
                onChange={(e) => setReasonDraft(e.target.value)}
                placeholder="e.g. Receipt image is cropped, please upload full Telebirr confirmation."
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={actionBusy === previewPay.id}
                onClick={() => handleRequestInfo(previewPay)}
                className="px-3.5 py-2 rounded-lg border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 text-xs font-semibold hover:bg-amber-50 dark:hover:bg-amber-950/30"
              >
                C. Request Further Info
              </button>
              <button
                type="button"
                disabled={actionBusy === previewPay.id}
                onClick={() => handleReject(previewPay)}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
              >
                <XCircle className="w-4 h-4" /> B. Reject Payment
              </button>
              <button
                type="button"
                disabled={actionBusy === previewPay.id}
                onClick={() => handleApprove(previewPay)}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
              >
                <CheckCircle2 className="w-4 h-4" /> A. Approve Payment
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// 2. Admin Subscription Financial Dashboard (Approved Revenue ONLY)
// ---------------------------------------------------------------------------
export const SubscriptionFinanceReportTab: React.FC = () => {
  const [payments, setPayments] = useState<SubscriptionPayment[]>([]);
  const [subs, setSubs] = useState<OnlineSubscription[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      getDocs(query(collection(db, 'subscriptionPayments'), limit(300))),
      getDocs(query(collection(db, 'onlineSubscriptions'), limit(300))),
    ])
      .then(([pSnap, sSnap]) => {
        setPayments(pSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SubscriptionPayment, 'id'>) })));
        setSubs(sSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OnlineSubscription, 'id'>) })));
      })
      .finally(() => setLoading(false));
  }, []);

  const stats = useMemo(() => {
    const approved = payments.filter((p) => p.status === 'approved');
    const pending = payments.filter((p) => p.status === 'pending_verification' || p.status === 'info_requested');
    const rejected = payments.filter((p) => p.status === 'rejected');

    const now = Date.now();
    const dayAgo = now - 86_400_000;
    const weekAgo = now - 7 * 86_400_000;
    const monthAgo = now - 30 * 86_400_000;

    const sumApprovedSince = (sinceMs: number) =>
      approved
        .filter((p) => {
          const ts = Date.parse(p.verifiedAtIso || p.submittedAtIso || '');
          return Number.isFinite(ts) && ts >= sinceMs;
        })
        .reduce((acc, p) => acc + (Number(p.amountPaidEtb) || 0), 0);

    const activeSubs = subs.filter((s) => s.status === 'active' && Date.parse(s.subscriptionExpiryIso) > now);
    const trialUsers = subs.filter((s) => s.status === 'trial_active' && Date.parse(s.trialEndsAtIso) > now);
    const expiringSoon = activeSubs.filter((s) => Date.parse(s.subscriptionExpiryIso) - now < 5 * 86_400_000);

    return {
      totalApprovedCount: approved.length,
      totalRevenueEtb: approved.reduce((acc, p) => acc + (Number(p.amountPaidEtb) || 0), 0),
      dailyRevenue: sumApprovedSince(dayAgo),
      weeklyRevenue: sumApprovedSince(weekAgo),
      monthlyRevenue: sumApprovedSince(monthAgo),
      activeCount: activeSubs.length,
      trialCount: trialUsers.length,
      pendingCount: pending.length,
      rejectedCount: rejected.length,
      expiringSoon,
    };
  }, [payments, subs]);

  const handleExportCsv = () => {
    downloadCsv(
      `birhan-subscription-finance-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Payer Name', 'Email', 'Phone', 'Txn Ref', 'Amount ETB', 'Status', 'Payment Date', 'Verified By', 'Verified At'],
      payments.map((p) => [
        p.payerName,
        p.payerEmail,
        p.payerPhone,
        p.transactionRef,
        p.amountPaidEtb,
        p.status,
        p.paymentDate,
        p.verifiedByEmail,
        p.verifiedAtIso,
      ])
    );
  };

  if (loading) return <div className="h-40 rounded-xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
            Online Subscription Financial Dashboard
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Revenue counts approved manual Telebirr payments ONLY.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            <Printer className="w-3.5 h-3.5" /> Print / PDF
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Approved Revenue</p>
          <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums mt-1">
            {stats.totalRevenueEtb.toLocaleString()} ETB
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
            {stats.totalApprovedCount} approved payments
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Daily / Weekly / Monthly</p>
          <p className="text-sm font-bold text-slate-900 dark:text-white tabular-nums mt-1.5 space-y-0.5">
            <span className="block">24h: {stats.dailyRevenue} ETB</span>
            <span className="block">7d: {stats.weeklyRevenue} ETB</span>
            <span className="block">30d: {stats.monthlyRevenue} ETB</span>
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Active / Free Trial</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">
            {stats.activeCount} / {stats.trialCount}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Paid active · On 3-day trial</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Pending / Rejected</p>
          <p className="text-2xl font-bold text-amber-600 dark:text-amber-400 tabular-nums mt-1">
            {stats.pendingCount} <span className="text-slate-400 text-base">/</span>{' '}
            <span className="text-rose-600 dark:text-rose-400">{stats.rejectedCount}</span>
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Awaiting review · Declined</p>
        </div>
      </div>

      {stats.expiringSoon.length > 0 && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20 p-4 space-y-2">
          <h4 className="text-sm font-semibold text-amber-900 dark:text-amber-200">
            Subscriptions Expiring Within 5 Days ({stats.expiringSoon.length})
          </h4>
          <div className="text-xs space-y-1 text-slate-700 dark:text-slate-300">
            {stats.expiringSoon.map((s) => (
              <div key={s.id} className="flex justify-between gap-2 tabular-nums">
                <span>{s.userName} ({s.userEmail})</span>
                <span>Expires {(s.subscriptionExpiryIso || '').slice(0, 10)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// 3. Manage Free Educational Resources (CRUD + duplicate URL prevention)
// ---------------------------------------------------------------------------
export const ManageFreeResourcesTab: React.FC<{ user: User }> = ({ user }) => {
  const [items, setItems] = useState<FreeEducationalResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<FreeResourceCategory>('textbook');
  const [subject, setSubject] = useState('All Subjects');
  const [grade, setGrade] = useState('All Grades');
  const [ethiopiaFocused, setEthiopiaFocused] = useState(true);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(query(collection(db, 'freeResources'), limit(120)));
      setItems(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FreeEducationalResource, 'id'>) })));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    if (!isSafeExternalHttpsUrl(url)) {
      setErr('URL must start with https://');
      return;
    }
    const norm = url.trim().toLowerCase().replace(/\/+$/, '');
    if (items.some((i) => i.url.trim().toLowerCase().replace(/\/+$/, '') === norm)) {
      setErr('This resource URL already exists in the directory.');
      return;
    }
    try {
      const id = generateSafeId('res');
      await setDoc(doc(db, 'freeResources', id), {
        ownerId: user.uid,
        title: title.trim().slice(0, 140),
        description: description.trim().slice(0, 500),
        url: url.trim().slice(0, 500),
        gradeLevels: [grade],
        subject,
        topic: '',
        category,
        language: 'en',
        ethiopiaFocused,
        active: true,
        orderIndex: 10,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setTitle('');
      setUrl('');
      setDescription('');
      setMsg('Free resource link added.');
      await load();
    } catch {
      setErr('Could not save resource.');
    }
  };

  const handleToggle = async (item: FreeEducationalResource) => {
    await updateDoc(doc(db, 'freeResources', item.id), {
      active: !item.active,
      updatedAt: serverTimestamp(),
    });
    await load();
  };

  const handleDelete = async (id: string) => {
    await deleteDoc(doc(db, 'freeResources', id));
    await load();
  };

  return (
    <div className="space-y-5">
      <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
        Manage Free Educational Resources &amp; Channels
      </h3>
      <form onSubmit={handleAdd} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Resource title *" className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white" />
          <input required type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://... *" className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white" />
          <select value={category} onChange={(e) => setCategory(e.target.value as FreeResourceCategory)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white">
            {(Object.keys(RESOURCE_CATEGORY_META) as FreeResourceCategory[]).map((c) => (
              <option key={c} value={c}>{RESOURCE_CATEGORY_META[c].label}</option>
            ))}
          </select>
          <select value={grade} onChange={(e) => setGrade(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white">
            <option value="All Grades">All Grades</option>
            {NATIONWIDE_GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
          <select value={subject} onChange={(e) => setSubject(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white">
            <option value="All Subjects">All Subjects</option>
            {NATIONWIDE_SUBJECTS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 px-2">
            <input type="checkbox" checked={ethiopiaFocused} onChange={(e) => setEthiopiaFocused(e.target.checked)} className="accent-emerald-700" />
            Ethiopia-accessible priority
          </label>
        </div>
        <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Short helpful description" className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white" />
        {err && <p className="text-xs text-rose-600 dark:text-rose-400">{err}</p>}
        {msg && <p className="text-xs text-emerald-700 dark:text-emerald-400">{msg}</p>}
        <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold">
          <Plus className="w-4 h-4" /> Add External Resource Link
        </button>
      </form>

      {loading ? (
        <div className="h-24 rounded-xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
      ) : (
        <div className="space-y-2">
          {items.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No custom admin links added yet. Built-in Ethiopia-accessible defaults are live automatically.
            </p>
          ) : (
            items.map((item) => (
              <div key={item.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{item.title}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {item.category} · {item.subject} · {item.gradeLevels.join(', ')} · {item.active ? 'Active' : 'Disabled'}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <a href={item.url} target="_blank" rel="noopener noreferrer" className="p-1.5 text-slate-500 hover:text-emerald-700">
                    <ExternalLink className="w-4 h-4" />
                  </a>
                  <button type="button" onClick={() => handleToggle(item)} className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {item.active ? 'Disable' : 'Enable'}
                  </button>
                  <button type="button" onClick={() => handleDelete(item.id)} className="p-1.5 text-slate-400 hover:text-rose-600">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// 4. Learner Feedback Admin Tab
// ---------------------------------------------------------------------------
export const LearnerFeedbackAdminTab: React.FC = () => {
  const [rows, setRows] = useState<LearnerFeedback[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(query(collection(db, 'learnerFeedback'), limit(120)));
      setRows(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LearnerFeedback, 'id'>) })));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const setStatus = async (fb: LearnerFeedback, status: 'reviewed' | 'resolved') => {
    await updateDoc(doc(db, 'learnerFeedback', fb.id), {
      status,
      updatedAt: serverTimestamp(),
    });
    await load();
  };

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2">
        <MessageSquare className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
        Learner Feedback ({rows.length})
      </h3>
      {loading ? (
        <div className="h-28 rounded-xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
      ) : rows.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">No learner feedback submitted yet.</p>
      ) : (
        <div className="space-y-3">
          {rows.map((fb) => (
            <div key={fb.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {fb.userName} · <span className="capitalize">{fb.category.replace(/_/g, ' ')}</span> · {fb.rating}/5
                </p>
                <span className="text-xs font-semibold capitalize text-slate-500 dark:text-slate-400">
                  {fb.gradeLevel} · {fb.status}
                </span>
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-300">{fb.message}</p>
              <div className="flex justify-end gap-2 pt-1">
                {fb.status === 'new' && (
                  <button type="button" onClick={() => setStatus(fb, 'reviewed')} className="px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold">
                    Mark Reviewed
                  </button>
                )}
                {fb.status !== 'resolved' && (
                  <button type="button" onClick={() => setStatus(fb, 'resolved')} className="px-3 py-1 rounded-lg bg-emerald-700 text-white text-xs font-semibold">
                    Mark Resolved
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// 5. Referrals Monitor Admin Tab
// ---------------------------------------------------------------------------
export const ReferralsAdminTab: React.FC = () => {
  const [profiles, setProfiles] = useState<ReferralProfile[]>([]);
  const [events, setEvents] = useState<ReferralEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      getDocs(query(collection(db, 'referralProfiles'), limit(150))),
      getDocs(query(collection(db, 'referralEvents'), limit(150))),
    ])
      .then(([pSnap, eSnap]) => {
        setProfiles(pSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReferralProfile, 'id'>) })));
        setEvents(eSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReferralEvent, 'id'>) })));
      })
      .finally(() => setLoading(false));
  }, []);

  const eventCounts = useMemo(() => {
    const map = new Map<string, number>();
    events.forEach((ev) => map.set(ev.referrerUid, (map.get(ev.referrerUid) || 0) + 1));
    return map;
  }, [events]);

  if (loading) return <div className="h-32 rounded-xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 max-w-md">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Active Referral Codes</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">{profiles.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Verified Referrals</p>
          <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums mt-1">{events.length}</p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 dark:bg-slate-900/60 text-xs uppercase text-slate-500 dark:text-slate-400">
            <tr>
              <th className="text-left px-4 py-2.5 font-semibold">Referrer</th>
              <th className="text-left px-4 py-2.5 font-semibold">Code</th>
              <th className="text-right px-4 py-2.5 font-semibold">Registrations</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {profiles.length === 0 ? (
              <tr><td colSpan={3} className="px-4 py-6 text-center text-xs text-slate-500">No referral profiles created yet.</td></tr>
            ) : (
              profiles.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{p.displayName}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700 dark:text-slate-300">{p.referralCode}</td>
                  <td className="px-4 py-3 text-right font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {Math.max(p.successfulCount || 0, eventCounts.get(p.ownerId) || 0)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
