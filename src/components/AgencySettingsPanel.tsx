import React, { useEffect, useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { AlertCircle, CheckCircle2, Info, Save, Send, Settings2, ShieldCheck } from 'lucide-react';
import type { User } from 'firebase/auth';
import { db } from '../firebase';
import type { AgencySettings } from '../types';
import { calculateHomeCommission, DEFAULT_AGENCY_SETTINGS } from '../utils/commission';
import { writeAuditLog } from '../utils/agencyActions';
import {
  getTelegramAlertStatus,
  sendTelegramTestAlert,
  type TelegramAlertStatus,
} from '../utils/telegramAlert';
import {
  DEFAULT_FREE_TRIAL_DAYS,
  DEFAULT_SUBSCRIPTION_AMOUNT_ETB,
  DEFAULT_SUBSCRIPTION_DURATION_DAYS,
  DEFAULT_TELEGRAM_HANDLE,
  DEFAULT_TELEGRAM_URL,
  isSafeExternalHttpsUrl,
} from '../utils/platformConfig';

interface AgencySettingsPanelProps {
  user: User;
  isSuperAdmin: boolean;
  settings: AgencySettings | null;
  onSaved: (next: AgencySettings) => void;
}

export const AgencySettingsPanel: React.FC<AgencySettingsPanelProps> = ({
  user,
  isSuperAdmin,
  settings,
  onSaved,
}) => {
  const base = settings || DEFAULT_AGENCY_SETTINGS;
  const [telebirrAccountName, setTelebirrAccountName] = useState(base.telebirrAccountName);
  const [telebirrPhone, setTelebirrPhone] = useState(base.telebirrPhone);
  const [paymentInstructions, setPaymentInstructions] = useState(base.paymentInstructions);
  const [referenceInstructions, setReferenceInstructions] = useState(base.referenceInstructions);
  const [commissionEnabled, setCommissionEnabled] = useState(base.commissionEnabled);
  const [parentPercent, setParentPercent] = useState(base.parentCommissionPercent);
  const [teacherPercent, setTeacherPercent] = useState(base.teacherCommissionPercent);
  const [referenceHours, setReferenceHours] = useState(base.referenceHours);
  const [officialTelegramUrl, setOfficialTelegramUrl] = useState(base.officialTelegramUrl || DEFAULT_TELEGRAM_URL);
  const [officialTelegramHandle, setOfficialTelegramHandle] = useState(base.officialTelegramHandle || DEFAULT_TELEGRAM_HANDLE);
  const [subscriptionAmountEtb, setSubscriptionAmountEtb] = useState(base.subscriptionAmountEtb ?? DEFAULT_SUBSCRIPTION_AMOUNT_ETB);
  const [subscriptionDurationDays, setSubscriptionDurationDays] = useState(base.subscriptionDurationDays ?? DEFAULT_SUBSCRIPTION_DURATION_DAYS);
  const [freeTrialDays, setFreeTrialDays] = useState(base.freeTrialDays ?? DEFAULT_FREE_TRIAL_DAYS);
  const [subscriptionInstructions, setSubscriptionInstructions] = useState(
    base.subscriptionInstructions ||
      'Send the subscription fee via Telebirr to the agency phone number above, take a screenshot of the confirmation receipt, and upload it in your dashboard for manual admin verification.'
  );
  const [sampleRate, setSampleRate] = useState(200);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [tgStatus, setTgStatus] = useState<TelegramAlertStatus | null>(null);
  const [tgTesting, setTgTesting] = useState(false);
  const [tgMsg, setTgMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    const s = settings || DEFAULT_AGENCY_SETTINGS;
    setTelebirrAccountName(s.telebirrAccountName);
    setTelebirrPhone(s.telebirrPhone);
    setPaymentInstructions(s.paymentInstructions);
    setReferenceInstructions(s.referenceInstructions);
    setCommissionEnabled(s.commissionEnabled);
    setParentPercent(s.parentCommissionPercent);
    setTeacherPercent(s.teacherCommissionPercent);
    setReferenceHours(s.referenceHours);
    setOfficialTelegramUrl(s.officialTelegramUrl || DEFAULT_TELEGRAM_URL);
    setOfficialTelegramHandle(s.officialTelegramHandle || DEFAULT_TELEGRAM_HANDLE);
    setSubscriptionAmountEtb(s.subscriptionAmountEtb ?? DEFAULT_SUBSCRIPTION_AMOUNT_ETB);
    setSubscriptionDurationDays(s.subscriptionDurationDays ?? DEFAULT_SUBSCRIPTION_DURATION_DAYS);
    setFreeTrialDays(s.freeTrialDays ?? DEFAULT_FREE_TRIAL_DAYS);
    if (s.subscriptionInstructions) setSubscriptionInstructions(s.subscriptionInstructions);
  }, [settings]);

  useEffect(() => {
    if (!isSuperAdmin) return;
    let active = true;
    void getTelegramAlertStatus(user).then((res) => {
      if (active) setTgStatus(res);
    });
    return () => {
      active = false;
    };
  }, [isSuperAdmin, user]);

  const handleTelegramTest = async () => {
    setTgTesting(true);
    setTgMsg(null);
    const result = await sendTelegramTestAlert(user);
    if (result.ok) {
      setTgStatus({ configured: true, hasToken: true, hasChatId: true });
      setTgMsg({ type: 'ok', text: 'Test alert sent! Check your Telegram admin chat/channel.' });
    } else {
      if (result.configured === false) {
        setTgStatus({ configured: false, hasToken: false, hasChatId: false });
      }
      setTgMsg({ type: 'err', text: result.error || 'Could not send test alert.' });
    }
    setTgTesting(false);
  };

  const preview = calculateHomeCommission({
    agreedHourlyRate: sampleRate,
    tutoringMethod: 'home',
    settings: {
      commissionEnabled,
      parentCommissionPercent: parentPercent,
      teacherCommissionPercent: teacherPercent,
      referenceHours,
    },
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    setMsg(null);
    setSaving(true);
    try {
      const safeTgUrl = isSafeExternalHttpsUrl(officialTelegramUrl)
        ? officialTelegramUrl.trim().slice(0, 240)
        : DEFAULT_TELEGRAM_URL;
      const safeTgHandle = (officialTelegramHandle.trim() || DEFAULT_TELEGRAM_HANDLE).slice(0, 80);
      const safeSubAmt = Math.max(0, Math.min(50000, Number(subscriptionAmountEtb) || 0));
      const safeSubDays = Math.max(1, Math.min(365, Math.round(Number(subscriptionDurationDays) || 30)));
      const safeTrialDays = Math.max(0, Math.min(30, Math.round(Number(freeTrialDays) || 3)));

      const payload = {
        telebirrAccountName: telebirrAccountName.trim().slice(0, 120),
        telebirrPhone: telebirrPhone.trim().slice(0, 30),
        paymentInstructions: paymentInstructions.trim().slice(0, 800),
        referenceInstructions: referenceInstructions.trim().slice(0, 400),
        commissionEnabled: Boolean(commissionEnabled),
        parentCommissionPercent: Math.max(0, Math.min(50, Number(parentPercent) || 0)),
        teacherCommissionPercent: Math.max(0, Math.min(50, Number(teacherPercent) || 0)),
        referenceHours: Math.max(1, Math.min(200, Math.round(Number(referenceHours) || 12))),
        homeOnly: true,
        firstMonthOnly: true,
        officialTelegramUrl: safeTgUrl,
        officialTelegramHandle: safeTgHandle,
        subscriptionAmountEtb: safeSubAmt,
        subscriptionDurationDays: safeSubDays,
        freeTrialDays: safeTrialDays,
        subscriptionInstructions: subscriptionInstructions.trim().slice(0, 800),
        ...(settings?.telegramAlertsEnabled !== undefined
          ? { telegramAlertsEnabled: settings.telegramAlertsEnabled }
          : {}),
        ...(settings?.telegramNotificationPrefs
          ? { telegramNotificationPrefs: settings.telegramNotificationPrefs }
          : {}),
        updatedByUid: user.uid,
        updatedByEmail: (user.email || '').slice(0, 120),
        updatedAt: serverTimestamp(),
      };
      await Promise.all([
        setDoc(doc(db, 'agencySettings', 'config'), payload),
        setDoc(doc(db, 'publicSiteConfig', 'config'), {
          officialTelegramUrl: safeTgUrl,
          officialTelegramHandle: safeTgHandle,
          subscriptionAmountEtb: safeSubAmt,
          subscriptionDurationDays: safeSubDays,
          freeTrialDays: safeTrialDays,
          updatedByUid: user.uid,
          updatedAt: serverTimestamp(),
        }),
      ]);
      await writeAuditLog(db, {
        actorUid: user.uid,
        actorEmail: user.email || '',
        actorRole: 'super_admin',
        action: 'update_agency_settings',
        targetType: 'agencySettings',
        targetId: 'config',
        summary: `Updated Telebirr (${payload.telebirrPhone || 'unset'}), Telegram (${safeTgUrl}), Subscription (${safeSubAmt} ETB / ${safeSubDays}d, ${safeTrialDays}d trial), and Home Commission.`,
      });
      onSaved({ id: 'config', ...payload });
      setMsg({ type: 'ok', text: 'Agency Telebirr, Telegram link, and subscription settings saved live.' });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Failed to save settings.' });
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full px-3.5 py-2 text-sm bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]';

  return (
    <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h3 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
            <Settings2 className="w-5 h-5 text-[#1D4ED8] dark:text-blue-400" />
            Telebirr Receipt &amp; Commission Policy Settings
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
            Configure your agency Telebirr phone number (for display only — no online payment integration) and first-month home-to-home commission rules. Online tutoring is strictly exempt.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/45 border border-blue-200 dark:border-blue-800 text-[11px] font-bold text-[#1D4ED8] dark:text-blue-300">
          <ShieldCheck className="w-3.5 h-3.5" />
          Super Admin Only
        </span>
      </div>

      {!isSuperAdmin ? (
        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
          Only the Super Administrator can modify Telebirr payment accounts and commission policies.
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-6">
          {/* Telebirr Account Settings */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Agency Telebirr Account Holder Name
              </label>
              <input
                type="text"
                maxLength={120}
                value={telebirrAccountName}
                onChange={(e) => setTelebirrAccountName(e.target.value)}
                placeholder="e.g. Birhan Tutors / Owner Full Name"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Agency Telebirr Phone Number
              </label>
              <input
                type="tel"
                maxLength={30}
                value={telebirrPhone}
                onChange={(e) => setTelebirrPhone(e.target.value)}
                placeholder="e.g. 09XXXXXXXX"
                className={`${inputClass} font-mono-nums`}
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Payment Instructions
              </label>
              <textarea
                rows={2}
                maxLength={800}
                value={paymentInstructions}
                onChange={(e) => setPaymentInstructions(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Payment Reference Instructions
              </label>
              <textarea
                rows={2}
                maxLength={400}
                value={referenceInstructions}
                onChange={(e) => setReferenceInstructions(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          {/* Commission Rules */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Home-to-Home First-Month Commission Rules
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  One-time payment for Month 1 only. Online tutoring is automatically exempt (0 ETB).
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={commissionEnabled}
                  onChange={(e) => setCommissionEnabled(e.target.checked)}
                  className="w-4 h-4 rounded text-[#1D4ED8]"
                />
                <span>Commission Enabled</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Parent Commission (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  step="0.5"
                  value={parentPercent}
                  onChange={(e) => setParentPercent(Number(e.target.value))}
                  className={`${inputClass} font-mono-nums`}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Teacher Commission (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  step="0.5"
                  value={teacherPercent}
                  onChange={(e) => setTeacherPercent(Number(e.target.value))}
                  className={`${inputClass} font-mono-nums`}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Reference Hours (Month 1)
                </label>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={referenceHours}
                  onChange={(e) => setReferenceHours(Number(e.target.value))}
                  className={`${inputClass} font-mono-nums`}
                />
              </div>
            </div>

            {/* Live Calculation Preview */}
            <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/50 dark:bg-blue-950/25 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#1D4ED8] dark:text-blue-300">
                  Live Commission Formula Preview
                </span>
                <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                  <span>Test Hourly Rate (ETB):</span>
                  <input
                    type="number"
                    min={50}
                    max={10000}
                    value={sampleRate}
                    onChange={(e) => setSampleRate(Number(e.target.value) || 0)}
                    className="w-24 px-2 py-1 text-xs font-mono-nums rounded-lg bg-white dark:bg-[#111827] border border-blue-200 dark:border-blue-800 text-slate-900 dark:text-slate-100"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-2.5 rounded-lg bg-white dark:bg-[#111827] border border-blue-100 dark:border-slate-800">
                  <div className="text-slate-500 dark:text-slate-400">{referenceHours}-hr Base Salary</div>
                  <div className="font-mono-nums text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                    {preview.baseSalaryEtb.toLocaleString()} ETB
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-white dark:bg-[#111827] border border-blue-100 dark:border-slate-800">
                  <div className="text-slate-500 dark:text-slate-400">Parent Fee ({parentPercent}%)</div>
                  <div className="font-mono-nums text-sm font-bold text-[#1D4ED8] dark:text-blue-400 mt-0.5">
                    {preview.parentCommissionEtb.toLocaleString()} ETB
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-white dark:bg-[#111827] border border-blue-100 dark:border-slate-800">
                  <div className="text-slate-500 dark:text-slate-400">Teacher Fee ({teacherPercent}%)</div>
                  <div className="font-mono-nums text-sm font-bold text-[#1D4ED8] dark:text-blue-400 mt-0.5">
                    {preview.teacherCommissionEtb.toLocaleString()} ETB
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-white dark:bg-[#111827] border border-blue-100 dark:border-slate-800">
                  <div className="text-slate-500 dark:text-slate-400">Total Agency Fee</div>
                  <div className="font-mono-nums text-sm font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">
                    {preview.totalCommissionEtb.toLocaleString()} ETB
                  </div>
                </div>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                Online Tutoring Assignments: <strong>0 ETB (Exempt)</strong> · Recurring Month 2+ Commission: <strong>0 ETB (None)</strong>
              </p>
            </div>
          </div>

          {/* Official Telegram & Online Subscription Settings */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Official Telegram Page &amp; Online Tutoring Subscription
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Public Telegram link updates immediately across the header, footer, and Telegram section. Subscription payments use manual Telebirr verification only.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Official Telegram URL (https://t.me/...)
                </label>
                <input
                  type="url"
                  maxLength={240}
                  value={officialTelegramUrl}
                  onChange={(e) => setOfficialTelegramUrl(e.target.value)}
                  placeholder="https://t.me/yourchannel"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Telegram Display Name / Handle
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={officialTelegramHandle}
                  onChange={(e) => setOfficialTelegramHandle(e.target.value)}
                  placeholder="Birhan Tutors Official"
                  className={inputClass}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Subscription Fee (ETB)
                </label>
                <input
                  type="number"
                  min={0}
                  max={50000}
                  value={subscriptionAmountEtb}
                  onChange={(e) => setSubscriptionAmountEtb(Number(e.target.value))}
                  className={`${inputClass} font-mono-nums`}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Subscription Duration (Days)
                </label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={subscriptionDurationDays}
                  onChange={(e) => setSubscriptionDurationDays(Number(e.target.value))}
                  className={`${inputClass} font-mono-nums`}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Free Trial Length (Days)
                </label>
                <input
                  type="number"
                  min={0}
                  max={30}
                  value={freeTrialDays}
                  onChange={(e) => setFreeTrialDays(Number(e.target.value))}
                  className={`${inputClass} font-mono-nums`}
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Manual Telebirr Subscription Instructions
              </label>
              <textarea
                rows={2}
                maxLength={800}
                value={subscriptionInstructions}
                onChange={(e) => setSubscriptionInstructions(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1120] p-4 flex items-start gap-2.5 text-[11px] text-slate-600 dark:text-slate-400">
            <Info className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" />
            <div>
              <strong>Receipt-Only Verification (No Payment Integration):</strong> Birhan Tutors does not process online payments or connect to a Telebirr payment gateway. Parents and teachers transfer the one-time first-month home tutoring fee directly via Telebirr to your phone number above and upload the receipt screenshot or PDF for manual administrator verification.
            </div>
          </div>

          {msg && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                msg.type === 'ok'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                  : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200'
              }`}
            >
              {msg.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
              <span>{msg.text}</span>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-[#1D4ED8] text-white hover:bg-[#1E40AF] disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Receipt & Commission Settings'}</span>
            </button>
          </div>
        </form>
      )}

      {isSuperAdmin && (
        <div className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h4 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
                <Send className="w-4 h-4 text-[#229ED9]" />
                Server-Side Telegram Admin Alerts
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
                Receive instant private alerts in your Telegram admin chat or channel whenever families submit requests, tutors apply, Telebirr receipts are uploaded, matches are proposed, or replacement requests arrive. Fayda IDs, CVs, phone numbers, exact addresses, and receipt images are never sent.
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold ${
                tgStatus?.configured
                  ? 'bg-emerald-50 dark:bg-emerald-950/45 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300'
              }`}
            >
              {tgStatus?.configured ? 'Configured' : 'Not Configured Yet'}
            </span>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1120] p-4 space-y-2 text-xs text-slate-600 dark:text-slate-400">
            <p className="font-semibold text-slate-800 dark:text-slate-200">
              How to enable (keys stay strictly on the server):
            </p>
            <ol className="list-decimal list-inside space-y-1">
              <li>Create a bot via <strong>@BotFather</strong> in Telegram and copy its bot token.</li>
              <li>Send a message to your bot (or add it as admin in your private channel) and copy the numeric chat ID.</li>
              <li>Add <code className="font-mono text-[11px] text-slate-900 dark:text-slate-100">TELEGRAM_BOT_TOKEN</code> and <code className="font-mono text-[11px] text-slate-900 dark:text-slate-100">TELEGRAM_ADMIN_CHAT_ID</code> in AI Studio Secrets or Netlify Environment Variables.</li>
            </ol>
            <div className="pt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Active triggers: Parent requests · Tutor applications · Same-village matches · Telebirr receipts · Match proposals · Complaints &amp; replacements.
            </div>
          </div>

          {tgMsg && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                tgMsg.type === 'ok'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                  : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200'
              }`}
            >
              {tgMsg.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
              <span>{tgMsg.text}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {tgStatus
                ? `Token: ${tgStatus.hasToken ? 'Set' : 'Missing'} · Chat ID: ${tgStatus.hasChatId ? 'Set' : 'Missing'}`
                : 'Checking server configuration...'}
            </span>
            <button
              type="button"
              onClick={handleTelegramTest}
              disabled={tgTesting}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-[#229ED9] text-white hover:bg-[#1b86b8] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{tgTesting ? 'Sending...' : 'Send Test Alert'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
