import type { User } from 'firebase/auth';

export type TelegramAlertEvent =
  | 'parent_request'
  | 'tutor_application'
  | 'request_decision'
  | 'tutor_assigned'
  | 'tutor_assignment_response'
  | 'progress_report'
  | 'attendance_updated'
  | 'complaint_submitted'
  | 'feedback_submitted'
  | 'admin_created'
  | 'admin_activity'
  | 'receipt_uploaded'
  | 'match_proposed'
  | 'same_location_match'
  | 'exam_submitted'
  | 'learner_feedback'
  | 'subscription_payment'
  | 'trial_completed'
  | 'online_tutoring_request'
  | 'referral_registered';

export interface TelegramEventMeta {
  key: TelegramAlertEvent;
  label: string;
  description: string;
  category: 'home_tutoring' | 'admin' | 'platform';
}

export const TELEGRAM_EVENT_CATALOG: TelegramEventMeta[] = [
  {
    key: 'parent_request',
    label: 'New Parent Tutoring Request',
    description: 'Sent when a parent registers a tutoring request (grade, subjects, city only).',
    category: 'home_tutoring',
  },
  {
    key: 'tutor_application',
    label: 'New Tutor Registration',
    description: 'Sent when a tutor submits an application profile.',
    category: 'home_tutoring',
  },
  {
    key: 'request_decision',
    label: 'Request Approved / Rejected',
    description: 'Sent when an admin approves or closes a parent tutoring request.',
    category: 'home_tutoring',
  },
  {
    key: 'tutor_assigned',
    label: 'Tutor Assignment',
    description: 'Sent when an admin assigns a tutor to a family.',
    category: 'home_tutoring',
  },
  {
    key: 'tutor_assignment_response',
    label: 'Tutor Accepted / Rejected Assignment',
    description: 'Sent when a tutor accepts or declines a proposed home assignment.',
    category: 'home_tutoring',
  },
  {
    key: 'attendance_updated',
    label: 'Attendance Updates',
    description: 'Sent when lesson attendance is logged or confirmed.',
    category: 'home_tutoring',
  },
  {
    key: 'progress_report',
    label: 'Progress Report Submitted',
    description: 'Sent when a tutor records a student progress report.',
    category: 'home_tutoring',
  },
  {
    key: 'complaint_submitted',
    label: 'Parent Complaints & Replacements',
    description: 'Sent when a complaint or tutor replacement request is submitted.',
    category: 'home_tutoring',
  },
  {
    key: 'feedback_submitted',
    label: 'Feedback & Tutor Reviews',
    description: 'Sent when a parent submits tutor feedback or ratings.',
    category: 'home_tutoring',
  },
  {
    key: 'same_location_match',
    label: 'Same-Location Match Found',
    description: 'Sent when a tutor and family share the same neighborhood.',
    category: 'home_tutoring',
  },
  {
    key: 'match_proposed',
    label: 'Match Proposal',
    description: 'Sent when a match or trial proposal is initiated.',
    category: 'home_tutoring',
  },
  {
    key: 'receipt_uploaded',
    label: 'Telebirr Receipt Uploaded',
    description: 'Sent when a manual Telebirr receipt awaits verification.',
    category: 'home_tutoring',
  },
  {
    key: 'admin_created',
    label: 'New Admin Account Created',
    description: 'Sent when the Superadmin provisions a new administrator.',
    category: 'admin',
  },
  {
    key: 'admin_activity',
    label: 'Important Administrative Activity',
    description: 'Sent on admin status changes, permission updates, or key config changes.',
    category: 'admin',
  },
  {
    key: 'exam_submitted',
    label: 'Entrance Exam Submitted',
    description: 'Sent when a teacher completes the English entrance examination.',
    category: 'platform',
  },
  {
    key: 'learner_feedback',
    label: 'Online Learner Feedback',
    description: 'Sent when public/online learner feedback is submitted.',
    category: 'platform',
  },
  {
    key: 'subscription_payment',
    label: 'Online Subscription Payment',
    description: 'Sent when an online subscription receipt is uploaded.',
    category: 'platform',
  },
  {
    key: 'referral_registered',
    label: 'Referral Signup',
    description: 'Sent when a new member registers via a referral code.',
    category: 'platform',
  },
];

export interface TelegramAlertStatus {
  configured: boolean;
  hasToken: boolean;
  hasChatId: boolean;
}

/**
 * Non-blocking helper that triggers a server-side Telegram admin alert.
 * Never includes private PII (children's names, exact addresses, phone numbers, Fayda IDs, CVs, or receipt images).
 * Includes an optional dedupeKey so retries/double-clicks do not spam the channel.
 */
export async function sendTelegramAlert(
  user: User | null,
  eventType: TelegramAlertEvent,
  summary: Record<string, string | number | boolean>,
  options?: { dedupeKey?: string }
): Promise<{ ok: boolean; configured?: boolean; skipped?: boolean; duplicate?: boolean }> {
  if (!user) return { ok: false };
  try {
    const idToken = await user.getIdToken();
    const res = await fetch('/api/notify/telegram', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        eventType,
        summary,
        ...(options?.dedupeKey ? { dedupeKey: options.dedupeKey.slice(0, 120) } : {}),
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      configured?: boolean;
      skipped?: boolean;
      duplicate?: boolean;
    };
    return {
      ok: Boolean(res.ok && data.ok),
      configured: data.configured,
      skipped: data.skipped,
      duplicate: data.duplicate,
    };
  } catch {
    return { ok: false };
  }
}

export async function getTelegramAlertStatus(user: User): Promise<TelegramAlertStatus | null> {
  try {
    const idToken = await user.getIdToken();
    const res = await fetch('/api/notify/telegram/status', {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<TelegramAlertStatus>;
    return {
      configured: Boolean(data.configured),
      hasToken: Boolean(data.hasToken),
      hasChatId: Boolean(data.hasChatId),
    };
  } catch {
    return null;
  }
}

export async function sendTelegramTestAlert(
  user: User
): Promise<{ ok: boolean; configured?: boolean; error?: string }> {
  try {
    const idToken = await user.getIdToken();
    const res = await fetch('/api/notify/telegram', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ eventType: 'test', summary: {} }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      configured?: boolean;
      error?: string;
    };
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        configured: data.configured,
        error: data.error || 'Could not send test alert.',
      };
    }
    return { ok: true, configured: true };
  } catch {
    return { ok: false, error: 'Network error while reaching alert server.' };
  }
}
