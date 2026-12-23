import React, { useState } from 'react';
import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { db } from '../firebase';
import type { AgencySettings, MatchAgreement, PaymentReceipt } from '../types';
import {
  buildPaymentReference,
  calculateHomeCommission,
  DEFAULT_AGENCY_SETTINGS,
  getEffectiveAssignmentRef,
  getEffectiveTutoringMethod,
  getReceiptDocId,
  normalizeTransactionRefKey,
  RECEIPT_STATUS_META,
} from '../utils/commission';
import { sendTelegramAlert } from '../utils/telegramAlert';
import { formatFileSize } from '../utils/fileUpload';
import { createNotification } from '../utils/agencyActions';

interface TelebirrReceiptModalProps {
  user: User;
  match: MatchAgreement;
  payerRole: 'parent' | 'teacher';
  existingReceipt?: PaymentReceipt | null;
  settings?: AgencySettings | null;
  onClose: () => void;
  onSuccess: () => void;
}

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);
const MAX_RAW_BYTES = 3 * 1024 * 1024;
const MAX_INLINE_DATA_URL_CHARS = 245_000;

async function compressImageToDataUrl(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode receipt image.'));
      el.src = objectUrl;
    });
    const maxDim = 1280;
    let width = img.naturalWidth || 800;
    let height = img.naturalHeight || 800;
    if (width > maxDim || height > maxDim) {
      const ratio = Math.min(maxDim / width, maxDim / height);
      width = Math.max(1, Math.round(width * ratio));
      height = Math.max(1, Math.round(height * ratio));
    }
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable to optimize receipt image.');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const qualities = [0.78, 0.62, 0.48, 0.36];
    for (const q of qualities) {
      const dataUrl = canvas.toDataURL('image/jpeg', q);
      if (dataUrl.length <= MAX_INLINE_DATA_URL_CHARS) return dataUrl;
    }
    const scaled = document.createElement('canvas');
    scaled.width = Math.max(1, Math.round(width * 0.65));
    scaled.height = Math.max(1, Math.round(height * 0.65));
    const sctx = scaled.getContext('2d');
    if (!sctx) throw new Error('Could not resize receipt image.');
    sctx.fillStyle = '#FFFFFF';
    sctx.fillRect(0, 0, scaled.width, scaled.height);
    sctx.drawImage(canvas, 0, 0, scaled.width, scaled.height);
    return scaled.toDataURL('image/jpeg', 0.5);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function readPdfAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read PDF file.'));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
}

export const TelebirrReceiptModal: React.FC<TelebirrReceiptModalProps> = ({
  user,
  match,
  payerRole,
  existingReceipt,
  settings,
  onClose,
  onSuccess,
}) => {
  const effectiveSettings = settings || DEFAULT_AGENCY_SETTINGS;
  const method = getEffectiveTutoringMethod(match);
  const assignmentRef = getEffectiveAssignmentRef(match);
  const paymentRefCode = buildPaymentReference(assignmentRef, payerRole);
  const calc = calculateHomeCommission({
    agreedHourlyRate: match.agreedHourlyRate,
    tutoringMethod: method,
    settings: effectiveSettings,
  });

  const expectedAmountEtb =
    payerRole === 'parent'
      ? match.parentCommissionEtb ?? calc.parentCommissionEtb
      : match.teacherCommissionEtb ?? calc.teacherCommissionEtb;
  const referenceHours = match.commissionRefHours ?? calc.referenceHours;
  const commissionPercent =
    payerRole === 'parent'
      ? match.commissionPercentParent ?? calc.parentPercent
      : match.commissionPercentTeacher ?? calc.teacherPercent;

  const isResubmit =
    existingReceipt?.status === 'rejected' ||
    existingReceipt?.status === 'resubmission_required';
  const isLocked =
    existingReceipt?.status === 'approved' ||
    existingReceipt?.status === 'pending_verification';

  const [transactionRef, setTransactionRef] = useState(existingReceipt?.transactionRef || '');
  const [transactionDate, setTransactionDate] = useState(
    existingReceipt?.transactionDate || new Date().toISOString().slice(0, 10)
  );
  const [amountPaid, setAmountPaid] = useState<number>(
    existingReceipt?.amountPaidEtb || expectedAmountEtb
  );
  const [paymentDescription, setPaymentDescription] = useState(
    existingReceipt?.paymentDescription || ''
  );
  const [receiptFileName, setReceiptFileName] = useState(existingReceipt?.receiptFileName || '');
  const [receiptMimeType, setReceiptMimeType] = useState(existingReceipt?.receiptMimeType || '');
  const [receiptDataUrl, setReceiptDataUrl] = useState(existingReceipt?.receiptDataUrl || '');
  const [fileInfo, setFileInfo] = useState('');
  const [copiedKey, setCopiedKey] = useState<'phone' | 'ref' | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedInfo, setSubmittedInfo] = useState<{
    transactionRef: string;
    amountPaidEtb: number;
    submittedAtIso: string;
  } | null>(null);

  const handleCopy = (text: string, key: 'phone' | 'ref') => {
    if (!text) return;
    navigator.clipboard?.writeText(text).catch(() => undefined);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    const mime = file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : '');
    if (!ALLOWED_MIMES.has(mime)) {
      setErrorMsg('Please upload a JPEG, PNG, WEBP image, or a PDF receipt.');
      return;
    }
    if (file.size > MAX_RAW_BYTES) {
      setErrorMsg('File is larger than 3 MB. Please upload a smaller screenshot or PDF.');
      return;
    }
    try {
      let dataUrl = '';
      let finalMime = mime;
      if (mime === 'application/pdf') {
        dataUrl = await readPdfAsDataUrl(file);
        if (dataUrl.length > MAX_INLINE_DATA_URL_CHARS) {
          setErrorMsg(
            'PDF exceeds compact receipt limit (~180 KB). Please take a clear screenshot of the receipt and upload it as an image.'
          );
          return;
        }
      } else {
        dataUrl = await compressImageToDataUrl(file);
        finalMime = 'image/jpeg';
        if (dataUrl.length > MAX_INLINE_DATA_URL_CHARS) {
          setErrorMsg('Image is still too large after compression. Please crop the screenshot.');
          return;
        }
      }
      setReceiptFileName(file.name.slice(0, 160));
      setReceiptMimeType(finalMime);
      setReceiptDataUrl(dataUrl);
      setFileInfo(`${file.name} (${formatFileSize(file.size)})`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to process receipt file.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked) return;
    setErrorMsg(null);

    const refClean = transactionRef.trim();
    const refKey = normalizeTransactionRefKey(refClean);
    if (refKey.length < 3) {
      setErrorMsg('Please enter a valid Telebirr transaction reference (at least 3 letters/digits).');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(transactionDate)) {
      setErrorMsg('Please select a valid transaction date.');
      return;
    }
    const amt = Number(amountPaid);
    if (!Number.isFinite(amt) || amt <= 0) {
      setErrorMsg('Please enter the amount paid in ETB.');
      return;
    }
    if (!receiptDataUrl || !receiptFileName) {
      setErrorMsg('Please upload a clear Telebirr payment screenshot or PDF receipt.');
      return;
    }

    setBusy(true);
    const receiptId = getReceiptDocId(match.id, payerRole);
    try {
      const refDocRef = doc(db, 'usedTransactionRefs', refKey);
      const refSnap = await getDoc(refDocRef);
      if (refSnap.exists() && refSnap.data()?.receiptId !== receiptId) {
        setErrorMsg(
          'This Telebirr transaction reference has already been submitted. Duplicate references are blocked. Please double-check your transaction ID.'
        );
        setBusy(false);
        return;
      }

      const batch = writeBatch(db);
      if (!refSnap.exists()) {
        batch.set(refDocRef, {
          payerUid: user.uid,
          receiptId,
          createdAt: serverTimestamp(),
        });
      }

      const receiptDocRef = doc(db, 'paymentReceipts', receiptId);
      if (isResubmit && existingReceipt) {
        batch.update(receiptDocRef, {
          amountPaidEtb: Math.min(100000, Math.round(amt)),
          transactionRef: refClean.slice(0, 80),
          transactionRefKey: refKey,
          transactionDate,
          paymentDescription: paymentDescription.trim().slice(0, 300),
          receiptFileName,
          receiptMimeType,
          receiptDataUrl,
          status: 'pending_verification',
          rejectionReason: '',
          verifiedByUid: '',
          verifiedByEmail: '',
          verifiedAtIso: '',
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(receiptDocRef, {
          matchId: match.id,
          assignmentRef,
          payerUid: user.uid,
          payerRole,
          payerName: (payerRole === 'parent' ? match.parentDisplayName : match.tutorDisplayName).slice(0, 100),
          counterpartyName: (payerRole === 'parent' ? match.tutorDisplayName : match.parentDisplayName).slice(0, 100),
          expectedAmountEtb: Math.max(0, Math.round(expectedAmountEtb)),
          amountPaidEtb: Math.min(100000, Math.round(amt)),
          agreedHourlyRate: Math.max(50, Math.round(match.agreedHourlyRate)),
          referenceHours: Math.max(1, Math.round(referenceHours)),
          commissionPercent,
          transactionRef: refClean.slice(0, 80),
          transactionRefKey: refKey,
          transactionDate,
          paymentDescription: paymentDescription.trim().slice(0, 300),
          receiptFileName,
          receiptMimeType,
          receiptDataUrl,
          status: 'pending_verification',
          adminNote: '',
          rejectionReason: '',
          verifiedByUid: '',
          verifiedByEmail: '',
          verifiedAtIso: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();

      await createNotification(db, {
        recipientUid: user.uid,
        title: 'Receipt Submitted — Pending Verification',
        message: `Your Telebirr receipt (${refClean}) for assignment ${assignmentRef} (${Math.round(amt).toLocaleString()} ETB) has been uploaded and is pending verification by Finance Admin.`,
        category: 'receipt',
        relatedId: receiptId,
        createdByUid: user.uid,
      });

      const cleanAmount = Math.min(100000, Math.round(amt));
      void sendTelegramAlert(user, 'receipt_uploaded', {
        payerRole,
        amountPaidEtb: cleanAmount,
        expectedAmountEtb: Math.max(0, Math.round(expectedAmountEtb)),
        assignmentRef,
        refHint: refClean.length > 4 ? `***${refClean.slice(-4)}` : 'submitted',
      });
      setSubmittedInfo({
        transactionRef: refClean.slice(0, 80),
        amountPaidEtb: cleanAmount,
        submittedAtIso: new Date().toISOString(),
      });
      onSuccess();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not upload receipt. Please verify your connection and try again.'
      );
    } finally {
      setBusy(false);
    }
  };

  const hasTelebirrConfigured = Boolean(
    effectiveSettings.telebirrPhone.trim() && effectiveSettings.telebirrAccountName.trim()
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-5">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8] dark:text-blue-400">
              <ShieldCheck className="w-3.5 h-3.5" />
              One-Time Home Tutoring Commission (Telebirr)
            </span>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 mt-1">
              {payerRole === 'parent' ? 'Parent' : 'Teacher'} Commission Receipt · {assignmentRef}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              First month only · No recurring monthly agency commission after verification
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {submittedInfo ? (
          <div className="space-y-4 py-2">
            <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/35 p-5 text-center space-y-2.5">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 dark:text-emerald-400 mx-auto" />
              <h4 className="font-display text-base font-bold text-emerald-900 dark:text-emerald-200">
                Receipt Submitted — Awaiting Verification
              </h4>
              <p className="text-xs sm:text-sm text-emerald-900/90 dark:text-emerald-100 leading-relaxed">
                Your payment receipt has been submitted successfully and is awaiting administrator verification.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B1120] p-4 grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Assignment Ref</span>
                <span className="font-mono-nums font-bold text-slate-900 dark:text-slate-100">{assignmentRef}</span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Telebirr Transaction ID</span>
                <span className="font-mono-nums font-bold text-[#1D4ED8] dark:text-blue-400">
                  {submittedInfo.transactionRef}
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Amount Submitted</span>
                <span className="font-mono-nums font-bold text-slate-900 dark:text-slate-100">
                  {submittedInfo.amountPaidEtb.toLocaleString()} ETB
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Status</span>
                <span className="font-semibold text-amber-700 dark:text-amber-300">Pending Verification</span>
              </div>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center">
              Your commission is never automatically marked as paid. You will receive a notification once Finance Admin reviews your receipt.
            </p>
            <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 text-xs font-semibold rounded-xl bg-[#1D4ED8] text-white hover:bg-[#1E40AF]"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
        <>
        {/* Status banner if receipt already exists */}
        {existingReceipt && (
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1120] space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Current Status</span>
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded border font-semibold ${
                  RECEIPT_STATUS_META[existingReceipt.status].badgeClass
                }`}
              >
                {RECEIPT_STATUS_META[existingReceipt.status].label}
              </span>
            </div>
            {existingReceipt.rejectionReason && (
              <p className="text-rose-700 dark:text-rose-300">
                <strong>Admin message:</strong> {existingReceipt.rejectionReason}
              </p>
            )}
            {existingReceipt.status === 'pending_verification' && (
              <p className="text-amber-700 dark:text-amber-300">
                Your receipt ({existingReceipt.transactionRef}) is awaiting manual verification by our Finance Admin.
              </p>
            )}
            {existingReceipt.status === 'approved' && (
              <p className="text-emerald-700 dark:text-emerald-300">
                Verified &amp; paid ({existingReceipt.verifiedAtIso.slice(0, 10)}). No further commission is due for this assignment.
              </p>
            )}
          </div>
        )}

        {/* Transparent calculation breakdown */}
        <div className="rounded-xl border border-blue-200 dark:border-blue-900/70 bg-blue-50/60 dark:bg-blue-950/30 p-4 space-y-2 text-xs">
          <div className="font-bold text-[#1D4ED8] dark:text-blue-300">
            Commission Calculation Breakdown
          </div>
          <div className="grid grid-cols-2 gap-2 text-slate-700 dark:text-slate-300">
            <span>Agreed hourly rate:</span>
            <span className="font-mono-nums font-semibold text-right">
              {match.agreedHourlyRate.toLocaleString()} ETB / hr
            </span>
            <span>First-month reference hours:</span>
            <span className="font-mono-nums font-semibold text-right">{referenceHours} hrs</span>
            <span>Reference salary base:</span>
            <span className="font-mono-nums font-semibold text-right">
              {(match.agreedHourlyRate * referenceHours).toLocaleString()} ETB
            </span>
            <span>Your commission rate ({payerRole}):</span>
            <span className="font-mono-nums font-semibold text-right">{commissionPercent}%</span>
          </div>
          <div className="pt-2 border-t border-blue-200/80 dark:border-blue-900 flex items-center justify-between">
            <span className="font-bold text-slate-900 dark:text-slate-100">Exact Amount to Pay:</span>
            <span className="font-mono-nums text-lg font-extrabold text-[#1D4ED8] dark:text-blue-300">
              {expectedAmountEtb.toLocaleString()} ETB
            </span>
          </div>
        </div>

        {/* Dynamic Agency Telebirr Destination (configured by Super Admin) */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B1120] p-4 space-y-3 text-xs">
          <div className="font-bold text-slate-900 dark:text-slate-100">
            Send via Telebirr to Agency Account
          </div>
          {!hasTelebirrConfigured ? (
            <div className="flex items-start gap-2 text-amber-800 dark:text-amber-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <p>
                The Super Admin has not yet configured the agency Telebirr account number in Website Settings. Please contact the coordinator before sending funds.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Account Holder</span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {effectiveSettings.telebirrAccountName}
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 px-3 py-2">
                <div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                    Telebirr Phone Number
                  </span>
                  <span className="font-mono-nums text-sm font-bold text-slate-900 dark:text-slate-100">
                    {effectiveSettings.telebirrPhone}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(effectiveSettings.telebirrPhone, 'phone')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-[#1D4ED8] dark:text-blue-300 font-semibold border border-blue-200 dark:border-blue-800 hover:bg-blue-100"
                >
                  {copiedKey === 'phone' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'phone' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 px-3 py-2">
                <div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                    Unique Payment Reference (Purpose)
                  </span>
                  <span className="font-mono-nums text-sm font-bold text-[#1D4ED8] dark:text-blue-300">
                    {paymentRefCode}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(paymentRefCode, 'ref')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-200"
                >
                  {copiedKey === 'ref' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'ref' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                {effectiveSettings.paymentInstructions}
              </p>
              {effectiveSettings.referenceInstructions && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  {effectiveSettings.referenceInstructions}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Submission Form */}
        {!isLocked && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Telebirr Transaction Reference *
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={transactionRef}
                  onChange={(e) => setTransactionRef(e.target.value)}
                  placeholder="e.g. BL94X72K1M"
                  className="w-full px-3 py-2 text-xs font-mono-nums bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Transaction Date *
                </label>
                <input
                  type="date"
                  required
                  value={transactionDate}
                  onChange={(e) => setTransactionDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono-nums bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Amount Paid (ETB) *
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={100000}
                  value={amountPaid}
                  onChange={(e) => setAmountPaid(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs font-mono-nums bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Optional Note
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={paymentDescription}
                  onChange={(e) => setPaymentDescription(e.target.value)}
                  placeholder="Sender name or note"
                  className="w-full px-3 py-2 text-xs bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Upload Payment Receipt (Screenshot or PDF) *
              </label>
              <label className="flex flex-col items-center justify-center gap-2 p-4 rounded-xl border-2 border-dashed border-blue-200 dark:border-blue-800/80 bg-blue-50/40 dark:bg-blue-950/20 hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer transition-colors text-center">
                <Upload className="w-5 h-5 text-[#1D4ED8] dark:text-blue-400" />
                <span className="text-xs font-semibold text-[#1D4ED8] dark:text-blue-300">
                  {receiptFileName ? 'Replace Receipt File' : 'Click to Upload Telebirr Receipt'}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  JPEG, PNG, WEBP or PDF · Max 3 MB
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
              {receiptDataUrl && (
                <div className="mt-3 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1120] space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300">
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <FileText className="w-4 h-4 text-[#1D4ED8]" />
                      <span className="truncate font-medium">{fileInfo || receiptFileName}</span>
                    </span>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  </div>
                  {receiptMimeType.startsWith('image/') && (
                    <img
                      src={receiptDataUrl}
                      alt="Telebirr receipt preview"
                      className="max-h-56 w-auto mx-auto rounded-lg border border-slate-200 dark:border-slate-700 object-contain"
                    />
                  )}
                </div>
              )}
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Receipt upload submits your payment as <strong>Pending Verification</strong>. Your commission is never marked as paid until verified by our Finance Admin.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#1D4ED8] text-white hover:bg-[#1E40AF] disabled:opacity-50"
              >
                {busy
                  ? 'Uploading...'
                  : isResubmit
                    ? 'Resubmit Receipt for Verification'
                    : 'Upload Payment Receipt'}
              </button>
            </div>
          </form>
        )}

        {isLocked && (
          <div className="space-y-3">
            {existingReceipt?.receiptDataUrl && existingReceipt.receiptMimeType.startsWith('image/') && (
              <img
                src={existingReceipt.receiptDataUrl}
                alt="Uploaded Telebirr receipt"
                className="max-h-60 w-auto mx-auto rounded-lg border border-slate-200 dark:border-slate-700 object-contain"
              />
            )}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#1D4ED8] text-white"
              >
                Close
              </button>
            </div>
          </div>
        )}
        </>
        )}
      </div>
    </div>
  );
};
