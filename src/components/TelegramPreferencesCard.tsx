import React, { useEffect, useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { AlertCircle, BellRing, CheckCircle2, Save, Send, ShieldCheck } from 'lucide-react';
import type { User } from 'firebase/auth';
import { db } from '../firebase';
import type { AgencySettings } from '../types';
import { DEFAULT_AGENCY_SETTINGS } from '../utils/commission';
import { writeAuditLog } from '../utils/agencyActions';
import {
  getTelegramAlertStatus,
  sendTelegramAlert,
  sendTelegramTestAlert,
  TELEGRAM_EVENT_CATALOG,
  type TelegramAlertStatus,
} from '../utils/telegramAlert';

interface TelegramPreferencesCardProps {
  user: User;
  isSuperAdmin: boolean;
  settings: AgencySettings | null;
  onSaved?: (next: AgencySettings) => void;
}

export const TelegramPreferencesCard: React.FC<TelegramPreferencesCardProps> = ({
  user,
  isSuperAdmin,
  settings,
  onSaved,
}) => {
  const [masterEnabled, setMasterEnabled] = useState<boolean>(settings?.telegramAlertsEnabled !== false);
  const [prefs, setPrefs] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    TELEGRAM_EVENT_CATALOG.forEach((ev) => {
      initial[ev.key] = settings?.telegramNotificationPrefs?.[ev.key] !== false;
    });
    return initial;
  });
  const [tgStatus, setTgStatus] = useState<TelegramAlertStatus | null>(null);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setMasterEnabled(settings?.telegramAlertsEnabled !== false);
    const next: Record<string, boolean> = {};
    TELEGRAM_EVENT_CATALOG.forEach((ev) => {
      next[ev.key] = settings?.telegramNotificationPrefs?.[ev.key] !== false;
    });
    setPrefs(next);
  }, [settings]);

  useEffect(() => {
    if (!isSuperAdmin) return;
    let cancelled = false;
    getTelegramAlertStatus(user).then((res) => {
      if (!cancelled) setTgStatus(res);
    });
    return () => {
      cancelled = true;
    };
  }, [isSuperAdmin, user]);

  const toggleEvent = (key: string) => {
    setPrefs((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const setGroup = (category: 'home_tutoring' | 'admin' | 'platform', value: boolean) => {
    setPrefs((prev) => {
      const next = { ...prev };
      TELEGRAM_EVENT_CATALOG.filter((e) => e.category === category).forEach((e) => {
        next[e.key] = value;
      });
      return next;
    });
  };

  const handleSave = async () => {
    if (!isSuperAdmin) return;
    setSaving(true);
    setMsg(null);
    const base = settings || DEFAULT_AGENCY_SETTINGS;
    const payload = {
      telebirrAccountName: base.telebirrAccountName,
      telebirrPhone: base.telebirrPhone,
      paymentInstructions: base.paymentInstructions,
      referenceInstructions: base.referenceInstructions,
      commissionEnabled: base.commissionEnabled,
      parentCommissionPercent: base.parentCommissionPercent,
      teacherCommissionPercent: base.teacherCommissionPercent,
      referenceHours: base.referenceHours,
      homeOnly: base.homeOnly,
      firstMonthOnly: base.firstMonthOnly,
      ...(base.officialTelegramUrl ? { officialTelegramUrl: base.officialTelegramUrl } : {}),
      ...(base.officialTelegramHandle ? { officialTelegramHandle: base.officialTelegramHandle } : {}),
      ...(base.subscriptionAmountEtb !== undefined ? { subscriptionAmountEtb: base.subscriptionAmountEtb } : {}),
      ...(base.subscriptionDurationDays !== undefined ? { subscriptionDurationDays: base.subscriptionDurationDays } : {}),
      ...(base.freeTrialDays !== undefined ? { freeTrialDays: base.freeTrialDays } : {}),
      ...(base.subscriptionInstructions ? { subscriptionInstructions: base.subscriptionInstructions } : {}),
      telegramAlertsEnabled: masterEnabled,
      telegramNotificationPrefs: prefs,
      updatedByUid: user.uid,
      updatedByEmail: (user.email || 'nbrete2013@gmail.com').slice(0, 120),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'agencySettings', 'config'), payload);
      const enabledCount = Object.values(prefs).filter(Boolean).length;
      await writeAuditLog(db, {
        actorUid: user.uid,
        actorEmail: user.email || '',
        actorRole: 'super_admin',
        action: 'telegram_prefs_updated',
        targetType: 'settings',
        targetId: 'config',
        summary: `Updated Telegram notification preferences (master: ${masterEnabled ? 'on' : 'off'}, ${enabledCount} events enabled).`,
      });
      void sendTelegramAlert(
        user,
        'admin_activity',
        { action: 'telegram_prefs_updated', area: 'notifications' },
        { dedupeKey: `tg_prefs_${Date.now()}` }
      );
      onSaved?.({ ...base, telegramAlertsEnabled: masterEnabled, telegramNotificationPrefs: prefs, updatedByUid: user.uid, updatedByEmail: payload.updatedByEmail });
      setMsg({
        kind: 'ok',
        text: `Saved Telegram notification preferences (${masterEnabled ? `${enabledCount} events enabled` : 'Master switch OFF'}).`,
      });
    } catch (err) {
      setMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed to save Telegram preferences.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setMsg(null);
    const res = await sendTelegramTestAlert(user);
    setTesting(false);
    if (res.ok) {
      setTgStatus({ configured: true, hasToken: true, hasChatId: true });
      setMsg({ kind: 'ok', text: 'Test alert sent to your configured Telegram channel.' });
    } else {
      setMsg({
        kind: 'err',
        text: res.error || 'Could not send test alert. Verify TELEGRAM_BOT_TOKEN and TELEGRAM_ADMIN_CHAT_ID secrets.',
      });
    }
  };

  const enabledCount = TELEGRAM_EVENT_CATALOG.filter((e) => prefs[e.key]).length;
  const groups: Array<{ id: 'home_tutoring' | 'admin' | 'platform'; title: string; subtitle: string }> = [
    { id: 'home_tutoring', title: 'Home-to-Home Tutoring Events', subtitle: 'Requests, assignments, attendance, progress, complaints & feedback.' },
    { id: 'admin', title: 'Administrative & Security Events', subtitle: 'Admin account creation, status updates & permission changes.' },
    { id: 'platform', title: 'Other Platform Alerts', subtitle: 'Existing exam, online learning & referral alerts.' },
  ];

  return (
    <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h4 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
            <BellRing className="w-4 h-4 text-[#142C4F] dark:text-[#F2B93B]" />
            <span>Telegram Notification Event Controls</span>
          </h4>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-2xl">
            Enable or disable individual automatic Telegram alerts sent after successful database operations. Children&apos;s names, exact residential addresses, phone numbers, IDs, and CVs are never sent.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold ${
              tgStatus?.configured
                ? 'bg-emerald-50 dark:bg-emerald-950/45 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                : 'bg-amber-50 dark:bg-amber-950/45 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300'
            }`}
          >
            {tgStatus ? (tgStatus.configured ? 'Bot Connected' : 'Env Secrets Needed') : 'Checking…'}
          </span>
          <button
            type="button"
            onClick={handleTest}
            disabled={testing}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-[#229ED9] hover:bg-[#1a89bf] text-white disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{testing ? 'Sending…' : 'Test Connection'}</span>
          </button>
        </div>
      </div>

      <div className="p-5 space-y-5">
        {/* Master switch */}
        <label className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-[#F7F9FC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 cursor-pointer">
          <div>
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Enable Automatic Telegram Alerts (Master Switch)
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {enabledCount} of {TELEGRAM_EVENT_CATALOG.length} events selected · Server status:{' '}
              {tgStatus
                ? `Token ${tgStatus.hasToken ? 'Set' : 'Missing'}, Chat ID ${tgStatus.hasChatId ? 'Set' : 'Missing'}`
                : 'Checking…'}
            </div>
          </div>
          <input
            type="checkbox"
            checked={masterEnabled}
            onChange={(e) => setMasterEnabled(e.target.checked)}
            className="w-5 h-5 rounded border-slate-300 text-[#142C4F] focus:ring-[#142C4F]"
          />
        </label>

        {/* Event Groups */}
        <div className={`space-y-5 ${masterEnabled ? '' : 'opacity-50 pointer-events-none'}`}>
          {groups.map((group) => {
            const items = TELEGRAM_EVENT_CATALOG.filter((e) => e.category === group.id);
            return (
              <div key={group.id} className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h5 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                      {group.title}
                    </h5>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{group.subtitle}</p>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => setGroup(group.id, true)}
                      className="text-[#142C4F] dark:text-[#F2B93B] hover:underline"
                    >
                      Enable all
                    </button>
                    <span className="text-slate-300 dark:text-slate-700">|</span>
                    <button
                      type="button"
                      onClick={() => setGroup(group.id, false)}
                      className="text-slate-500 dark:text-slate-400 hover:underline"
                    >
                      Disable all
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {items.map((ev) => {
                    const checked = Boolean(prefs[ev.key]);
                    return (
                      <label
                        key={ev.key}
                        className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
                          checked
                            ? 'bg-[#142C4F]/[0.04] dark:bg-[#F2B93B]/[0.08] border-[#142C4F]/30 dark:border-[#F2B93B]/35'
                            : 'bg-white dark:bg-[#0B1120] border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleEvent(ev.key)}
                          className="mt-0.5 rounded border-slate-300 text-[#142C4F] focus:ring-[#142C4F]"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">{ev.label}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                            {ev.description}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-start gap-2 p-3 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <span>
            Privacy &amp; reliability guaranteed: secrets live strictly in server environment variables (`TELEGRAM_BOT_TOKEN`, `TELEGRAM_ADMIN_CHAT_ID`), duplicate events are suppressed automatically, and Telegram outages never interrupt parent, tutor, or admin actions.
          </span>
        </div>

        {msg && (
          <div
            className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
              msg.kind === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-800 dark:text-red-200'
            }`}
          >
            {msg.kind === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            <span>{msg.text}</span>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-[#142C4F] hover:bg-[#0B1F3A] text-white disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving…' : 'Save Notification Preferences'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
