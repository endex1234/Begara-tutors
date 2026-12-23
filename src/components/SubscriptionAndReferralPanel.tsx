import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Clock,
  Copy,
  Gift,
  MapPin,
  Receipt,
  Share2,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';
import type {
  AgencySettings,
  Language,
  OnlineSubscription,
  ParentRequest,
  ReferralEvent,
  ReferralProfile,
  SubscriptionPayment,
  TutorProfile,
} from '../types';
import {
  buildReferralLink,
  buildSocialShareUrls,
  computeSmartMatchesForParent,
  computeSmartMatchesForTutor,
  generateReferralCode,
  getSubscriptionTimeState,
  resolveSubscriptionConfig,
} from '../utils/platformConfig';
import { generateSafeId, processDocumentUpload, formatFileSize } from '../utils/fileUpload';
import { sendTelegramAlert } from '../utils/telegramAlert';
import { TelegramIcon } from './TelegramIcon';

interface SubscriptionAndReferralPanelProps {
  user: User;
  lang: Language;
  agencySettings?: Partial<AgencySettings> | null;
  parentRequests?: ParentRequest[];
  tutors?: TutorProfile[];
}

export const SubscriptionAndReferralPanel: React.FC<SubscriptionAndReferralPanelProps> = ({
  user,
  lang,
  agencySettings,
  parentRequests = [],
  tutors = [],
}) => {
  const isAm = lang === 'am';
  const subCfg = useMemo(() => resolveSubscriptionConfig(agencySettings), [agencySettings]);

  // Subscription state
  const [subscription, setSubscription] = useState<OnlineSubscription | null>(null);
  const [payments, setPayments] = useState<SubscriptionPayment[]>([]);
  const [subLoading, setSubLoading] = useState(true);
  const [subNotice, setSubNotice] = useState('');
  const [subError, setSubError] = useState('');

  // Manual Telebirr receipt form
  const [payerPhone, setPayerPhone] = useState('');
  const [txRef, setTxRef] = useState('');
  const [amountPaid, setAmountPaid] = useState(String(subCfg.amountEtb));
  const [paymentDate, setPaymentDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [receiptFile, setReceiptFile] = useState<{
    fileName: string;
    mimeType: string;
    dataUrl: string;
    sizeBytes: number;
  } | null>(null);
  const [uploadingReceipt, setUploadingReceipt] = useState(false);

  // Referral state
  const [refProfile, setRefProfile] = useState<ReferralProfile | null>(null);
  const [refEvents, setRefEvents] = useState<ReferralEvent[]>([]);
  const [copiedRef, setCopiedRef] = useState(false);

  const timeState = useMemo(() => getSubscriptionTimeState(subscription), [subscription]);

  const myParentReqs = useMemo(
    () => parentRequests.filter((r) => r.ownerId === user.uid && !r.isSample),
    [parentRequests, user.uid]
  );
  const myTutorProfiles = useMemo(
    () => tutors.filter((t) => t.ownerId === user.uid && !t.isSample),
    [tutors, user.uid]
  );

  const smartMatches = useMemo(() => {
    const out = [
      ...myParentReqs.flatMap((req) => computeSmartMatchesForParent(req, tutors)),
      ...myTutorProfiles.flatMap((tut) => computeSmartMatchesForTutor(tut, parentRequests)),
    ];
    return out.slice(0, 6);
  }, [myParentReqs, myTutorProfiles, tutors, parentRequests]);

  const loadSubscriptionData = async () => {
    setSubLoading(true);
    try {
      const [subSnap, paySnap] = await Promise.all([
        getDoc(doc(db, 'onlineSubscriptions', user.uid)),
        getDocs(query(collection(db, 'subscriptionPayments'), where('payerUid', '==', user.uid), limit(25))),
      ]);
      const loadedSub = subSnap.exists()
        ? ({ id: subSnap.id, ...(subSnap.data() as Omit<OnlineSubscription, 'id'>) })
        : null;
      setSubscription(loadedSub);

      const loadedPays = paySnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<SubscriptionPayment, 'id'>) }))
        .sort((a, b) => (b.submittedAtIso || '').localeCompare(a.submittedAtIso || ''));
      setPayments(loadedPays);

      // Notify once if 3-day free trial expired
      if (loadedSub && loadedSub.status === 'trial_active' && !loadedSub.trialCompletedNotified) {
        const endMs = Date.parse(loadedSub.trialEndsAtIso);
        if (Number.isFinite(endMs) && endMs <= Date.now()) {
          updateDoc(doc(db, 'onlineSubscriptions', user.uid), {
            status: 'trial_expired',
            trialCompletedNotified: true,
            updatedAt: serverTimestamp(),
          }).catch(() => {});
          sendTelegramAlert(user, 'trial_completed', { role: 'online_learner' }).catch(() => {});
        }
      }
    } catch {
      // Ignore quietly if offline
    } finally {
      setSubLoading(false);
    }
  };

  const ensureReferralProfile = async () => {
    try {
      const refDocRef = doc(db, 'referralProfiles', user.uid);
      const snap = await getDoc(refDocRef);
      let prof: ReferralProfile;
      if (snap.exists()) {
        prof = { id: snap.id, ...(snap.data() as Omit<ReferralProfile, 'id'>) };
      } else {
        const code = generateReferralCode(user.uid);
        const displayName = (user.displayName || user.email?.split('@')[0] || 'Member').slice(0, 100);
        await setDoc(refDocRef, {
          ownerId: user.uid,
          referralCode: code,
          displayName,
          successfulCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        // Create single-read immutable lookup doc for ?ref=CODE resolution
        await setDoc(doc(db, 'referralCodes', code), {
          referrerUid: user.uid,
          referralCode: code,
          displayName,
          createdAt: serverTimestamp(),
        }).catch(() => {});
        prof = { id: user.uid, ownerId: user.uid, referralCode: code, displayName, successfulCount: 0 };
      }
      setRefProfile(prof);

      const evSnap = await getDocs(
        query(collection(db, 'referralEvents'), where('referrerUid', '==', user.uid), limit(50))
      );
      setRefEvents(evSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReferralEvent, 'id'>) })));
    } catch {
      // Skip silently if unverified email
    }
  };

  useEffect(() => {
    setAmountPaid(String(subCfg.amountEtb));
  }, [subCfg.amountEtb]);

  useEffect(() => {
    loadSubscriptionData();
    ensureReferralProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.uid]);

  const handleStartFreeTrial = async () => {
    setSubError('');
    setSubNotice('');
    try {
      const now = new Date();
      const end = new Date(now.getTime() + subCfg.freeTrialDays * 24 * 60 * 60 * 1000);
      await setDoc(doc(db, 'onlineSubscriptions', user.uid), {
        ownerId: user.uid,
        userEmail: (user.email || '').slice(0, 120),
        userName: (user.displayName || user.email?.split('@')[0] || 'Learner').slice(0, 100),
        status: 'trial_active',
        trialStartedAtIso: now.toISOString(),
        trialEndsAtIso: end.toISOString(),
        subscriptionStartIso: '',
        subscriptionExpiryIso: '',
        trialCompletedNotified: false,
        lastPaymentId: '',
        lastVerifiedByUid: '',
        lastVerifiedByEmail: '',
        lastVerifiedAtIso: '',
        adminNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSubNotice(`Your ${subCfg.freeTrialDays}-day free trial is now active!`);
      await loadSubscriptionData();
    } catch {
      setSubError('Could not start your free trial right now.');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setSubError('');
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const processed = await processDocumentUpload(file);
      if (processed.dataUrl.length > 600000) {
        setSubError('Receipt screenshot is too large. Please upload a smaller image (under 400 KB).');
        return;
      }
      setReceiptFile({
        fileName: processed.fileName.slice(0, 140),
        mimeType: processed.mimeType,
        dataUrl: processed.dataUrl,
        sizeBytes: processed.originalSizeBytes,
      });
    } catch (err) {
      setSubError(err instanceof Error ? err.message : 'Invalid receipt file.');
    }
  };

  const handleSubmitReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubError('');
    setSubNotice('');
    if (!receiptFile) {
      setSubError('Please attach your Telebirr receipt screenshot.');
      return;
    }
    const refClean = txRef.trim();
    const refKey = refClean.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (refKey.length < 3) {
      setSubError('Please enter your Telebirr transaction reference number.');
      return;
    }
    const phoneClean = payerPhone.trim();
    if (phoneClean.length < 8) {
      setSubError('Please enter the phone number used for Telebirr.');
      return;
    }
    const amt = Number(amountPaid);
    if (!Number.isFinite(amt) || amt <= 0) {
      setSubError('Please enter a valid payment amount in ETB.');
      return;
    }

    setUploadingReceipt(true);
    try {
      const payId = generateSafeId('subpay');
      const duplicateFlagged = payments.some((p) => p.transactionRefKey === refKey);
      const nowIso = new Date().toISOString();

      await setDoc(doc(db, 'subscriptionPayments', payId), {
        payerUid: user.uid,
        payerName: (user.displayName || user.email?.split('@')[0] || 'Member').slice(0, 100),
        payerPhone: phoneClean.slice(0, 30),
        payerEmail: (user.email || '').slice(0, 120),
        transactionRef: refClean.slice(0, 80),
        transactionRefKey: refKey.slice(0, 64),
        amountPaidEtb: amt,
        expectedAmountEtb: subCfg.amountEtb,
        paymentDate: paymentDate.slice(0, 20),
        receiptFileName: receiptFile.fileName,
        receiptMimeType: receiptFile.mimeType,
        receiptDataUrl: receiptFile.dataUrl,
        durationDays: subCfg.durationDays,
        status: 'pending_verification',
        rejectionReason: '',
        infoRequestNote: '',
        verifiedByUid: '',
        verifiedByEmail: '',
        verifiedAtIso: '',
        submittedAtIso: nowIso,
        duplicateFlagged,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Ensure subscription doc exists, mark pending_verification (NEVER 'active'!)
      if (subscription) {
        await updateDoc(doc(db, 'onlineSubscriptions', user.uid), {
          status: 'pending_verification',
          lastPaymentId: payId,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }

      sendTelegramAlert(user, 'subscription_payment', {
        amountPaidEtb: amt,
        expectedAmountEtb: subCfg.amountEtb,
        refHint: refKey.slice(-6),
        duplicateRefWarning: duplicateFlagged,
      }).catch(() => {});

      setTxRef('');
      setReceiptFile(null);
      setSubNotice(
        'Receipt submitted for manual admin verification. Paid access activates only after the admin personally approves your payment.'
      );
      await loadSubscriptionData();
    } catch {
      setSubError('Could not upload your payment receipt. Please check file size and try again.');
    } finally {
      setUploadingReceipt(false);
    }
  };

  const referralUrl = refProfile ? buildReferralLink(refProfile.referralCode) : '';
  const refShareUrls = useMemo(
    () =>
      buildSocialShareUrls(
        referralUrl,
        'Join Birhan Tutors for verified Ethiopian home & online tutoring plus free Grades 1–12 learning resources!'
      ),
    [referralUrl]
  );

  const handleCopyRef = async () => {
    if (!referralUrl) return;
    try {
      await navigator.clipboard.writeText(referralUrl);
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 2000);
    } catch {
      setCopiedRef(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Online Tutoring Subscription & Manual Telebirr */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Receipt className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
              {isAm ? 'የኦንላይን ትምህርት ምዝገባ እና ማኑዋል ቴሌብር ክፍያ' : 'Online Tutoring Subscription & Manual Telebirr'}
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
              {subCfg.freeTrialDays}-day free trial for new users · {subCfg.amountEtb} ETB per {subCfg.durationDays} days · Manual verification only (no automatic charges).
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-500 dark:text-slate-400">Current Status</p>
            <p className="text-sm font-bold text-slate-900 dark:text-white">
              {!subscription
                ? 'Not started'
                : timeState.isPaidActive
                  ? 'Active Subscription'
                  : timeState.isTrialActive
                    ? 'Free Trial Active'
                    : subscription.status === 'pending_verification'
                      ? 'Pending Manual Review'
                      : subscription.status === 'info_requested'
                        ? 'Info Requested'
                        : subscription.status === 'rejected'
                          ? 'Payment Rejected'
                          : 'Expired'}
            </p>
            {subscription && (timeState.isTrialActive || timeState.isPaidActive) && (
              <p className="text-xs text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5 flex items-center justify-end gap-1">
                <Clock className="w-3.5 h-3.5" />
                {timeState.remainingDays > 0
                  ? `${timeState.remainingDays}d ${timeState.remainingHours % 24}h left`
                  : `${timeState.remainingHours}h left`}
              </p>
            )}
          </div>
        </div>

        {(timeState.isExpiringSoon || timeState.isExpired) && (
          <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3.5 flex items-start gap-2.5 text-sm text-amber-900 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              {timeState.isTrialActive
                ? `Your free trial ends soon (${timeState.remainingHours}h left). Please pay ${subCfg.amountEtb} ETB via Telebirr and upload your receipt below for uninterrupted access.`
                : `Please complete the ${subCfg.amountEtb} ETB manual Telebirr payment below and upload your receipt screenshot for admin approval.`}
            </span>
          </div>
        )}

        {!subLoading && !subscription && (
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/20 p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h4 className="text-base font-semibold text-slate-900 dark:text-white">
                Start your {subCfg.freeTrialDays}-day free trial
              </h4>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                Explore online tutoring free for {subCfg.freeTrialDays} days. No payment required to start and no automatic billing.
              </p>
            </div>
            <button
              type="button"
              onClick={handleStartFreeTrial}
              className="px-4 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold transition-colors whitespace-nowrap"
            >
              Activate {subCfg.freeTrialDays}-Day Free Trial
            </button>
          </div>
        )}

        {subNotice && (
          <p className="rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-4 py-2.5 text-sm text-emerald-800 dark:text-emerald-300">
            {subNotice}
          </p>
        )}
        {subError && (
          <p className="rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-4 py-2.5 text-sm text-rose-700 dark:text-rose-300">
            {subError}
          </p>
        )}

        {/* Manual Telebirr Instructions + Receipt Upload Form */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2">
          <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 space-y-3">
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              Official Manual Telebirr Instructions
            </h4>
            <dl className="text-sm space-y-1.5">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Account Name:</dt>
                <dd className="font-semibold text-slate-900 dark:text-white text-right">
                  {agencySettings?.telebirrAccountName || 'Birhan Tutors (configured by Admin)'}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Telebirr Phone:</dt>
                <dd className="font-semibold text-slate-900 dark:text-white tabular-nums">
                  {agencySettings?.telebirrPhone || 'Ask Admin / See Settings'}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Amount:</dt>
                <dd className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {subCfg.amountEtb} ETB / {subCfg.durationDays} days
                </dd>
              </div>
            </dl>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-200 dark:border-slate-800 pt-2.5">
              {subCfg.instructions}
            </p>
          </div>

          <form onSubmit={handleSubmitReceipt} className="lg:col-span-7 space-y-3">
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
              Submit Telebirr Payment Receipt
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Your Telebirr Phone *</label>
                <input
                  type="tel"
                  required
                  value={payerPhone}
                  onChange={(e) => setPayerPhone(e.target.value)}
                  placeholder="09xxxxxxxx"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Transaction Reference *</label>
                <input
                  type="text"
                  required
                  value={txRef}
                  onChange={(e) => setTxRef(e.target.value)}
                  placeholder="e.g. BL49K72XYZ"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Amount Paid (ETB) *</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={amountPaid}
                  onChange={(e) => setAmountPaid(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Payment Date *</label>
                <input
                  type="date"
                  required
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Receipt Screenshot (JPG/PNG/PDF, compressed under 400 KB) *
              </label>
              <label className="flex items-center justify-center gap-2 px-4 py-3 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 cursor-pointer hover:border-emerald-500 transition-colors text-sm text-slate-700 dark:text-slate-300">
                <Upload className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>
                  {receiptFile
                    ? `${receiptFile.fileName} (${formatFileSize(receiptFile.sizeBytes)})`
                    : 'Choose Telebirr receipt screenshot'}
                </span>
                <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={handleFileChange} className="sr-only" />
              </label>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Access activates only after manual admin approval.
              </p>
              <button
                type="submit"
                disabled={uploadingReceipt}
                className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold transition-colors whitespace-nowrap"
              >
                {uploadingReceipt ? 'Submitting...' : 'Submit for Verification'}
              </button>
            </div>
          </form>
        </div>

        {/* User Payment History */}
        {payments.length > 0 && (
          <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-2.5">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Your Payment History
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-xs text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                  <tr>
                    <th className="text-left py-2 pr-3 font-semibold">Date</th>
                    <th className="text-left py-2 pr-3 font-semibold">Ref</th>
                    <th className="text-right py-2 pr-3 font-semibold">Amount</th>
                    <th className="text-left py-2 font-semibold">Status &amp; Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2 pr-3 tabular-nums text-slate-600 dark:text-slate-300">{p.paymentDate}</td>
                      <td className="py-2 pr-3 font-mono text-xs text-slate-800 dark:text-slate-200">{p.transactionRef}</td>
                      <td className="py-2 pr-3 text-right tabular-nums font-semibold text-slate-900 dark:text-white">{p.amountPaidEtb} ETB</td>
                      <td className="py-2 text-xs">
                        <span className="font-semibold capitalize text-slate-900 dark:text-white">
                          {p.status.replace(/_/g, ' ')}
                        </span>
                        {p.rejectionReason && (
                          <span className="block text-rose-600 dark:text-rose-400">Reason: {p.rejectionReason}</span>
                        )}
                        {p.infoRequestNote && (
                          <span className="block text-amber-700 dark:text-amber-300">Note: {p.infoRequestNote}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* 2. Referral System */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Gift className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
              {isAm ? 'የማስተዋወቂያ (Referral) ሊንክዎ' : 'Your Referral Link & Rewards'}
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
              Invite parents, students, or tutors to Birhan Tutors. Duplicate and self-referrals are blocked automatically.
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-500 dark:text-slate-400">Successful Referrals</p>
            <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {Math.max(refProfile?.successfulCount || 0, refEvents.length)}
            </p>
          </div>
        </div>

        {referralUrl && (
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              readOnly
              value={referralUrl}
              className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-mono text-slate-800 dark:text-slate-200"
            />
            <button
              type="button"
              onClick={handleCopyRef}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 whitespace-nowrap"
            >
              {copiedRef ? <Check className="w-4 h-4 text-emerald-400 dark:text-emerald-700" /> : <Copy className="w-4 h-4" />}
              {copiedRef ? 'Copied!' : 'Copy Link'}
            </button>
          </div>
        )}

        {referralUrl && (
          <div className="flex flex-wrap gap-2">
            <a href={refShareUrls.telegram} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-semibold hover:bg-sky-700">
              <TelegramIcon className="w-3.5 h-3.5" /> Telegram
            </a>
            <a href={refShareUrls.whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700">
              <Share2 className="w-3.5 h-3.5" /> WhatsApp
            </a>
            <a href={refShareUrls.facebook} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700">
              <Share2 className="w-3.5 h-3.5" /> Facebook
            </a>
          </div>
        )}

        {refEvents.length > 0 && (
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Recent Referred Registrations</p>
            {refEvents.slice(0, 6).map((ev) => (
              <div key={ev.id} className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300">
                <span>{ev.referredName}</span>
                <span className="tabular-nums text-slate-500 dark:text-slate-400">
                  {ev.status} · {(ev.createdAtIso || '').slice(0, 10)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 3. Smart Tutor & Parent Match Opportunities */}
      {smartMatches.length > 0 && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <MapPin className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            Smart Tutor &amp; Parent Match Opportunities
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {smartMatches.map((m) => (
              <div key={m.key} className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                    {m.tutor.fullName} ↔ {m.parent.studentName || m.parent.parentFirstName}
                  </span>
                  <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 tabular-nums shrink-0">
                    {m.score}% match
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {m.parent.gradeLevel} · {m.parent.village || m.parent.city}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{m.reasons.join(' · ')}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
