import type {
  AgencySettings,
  AssignmentWorkflowStatus,
  MatchAgreement,
  ReceiptStatus,
} from '../types';

export const DEFAULT_AGENCY_SETTINGS: AgencySettings = {
  id: 'config',
  telebirrAccountName: '',
  telebirrPhone: '',
  paymentInstructions:
    'Send the exact one-time first-month commission via Telebirr to the agency account listed above. Include your unique Payment Reference in the Telebirr note if supported, then upload a clear screenshot or PDF receipt below.',
  referenceInstructions:
    'Copy your unique Assignment & Party Payment Reference (e.g., BT-XXXXXX-P for Parent or BT-XXXXXX-T for Teacher) and paste the Telebirr transaction ID after sending payment.',
  commissionEnabled: true,
  parentCommissionPercent: 10,
  teacherCommissionPercent: 10,
  referenceHours: 12,
  homeOnly: true,
  firstMonthOnly: true,
  updatedByUid: '',
  updatedByEmail: '',
};

export interface CommissionBreakdown {
  isCommissionApplicable: boolean;
  exemptReason: string;
  agreedHourlyRate: number;
  referenceHours: number;
  baseSalaryEtb: number;
  parentPercent: number;
  teacherPercent: number;
  parentCommissionEtb: number;
  teacherCommissionEtb: number;
  totalCommissionEtb: number;
}

export function calculateHomeCommission(params: {
  agreedHourlyRate: number;
  tutoringMethod: 'home' | 'online';
  settings?: Partial<AgencySettings> | null;
}): CommissionBreakdown {
  const rate = Math.max(0, Math.round(Number(params.agreedHourlyRate) || 0));
  const settings = { ...DEFAULT_AGENCY_SETTINGS, ...(params.settings || {}) };
  const referenceHours = Math.max(1, Math.min(200, Math.round(Number(settings.referenceHours) || 12)));
  const parentPercent = Math.max(0, Math.min(50, Number(settings.parentCommissionPercent ?? 10)));
  const teacherPercent = Math.max(0, Math.min(50, Number(settings.teacherCommissionPercent ?? 10)));
  const baseSalaryEtb = rate * referenceHours;

  if (params.tutoringMethod === 'online') {
    return {
      isCommissionApplicable: false,
      exemptReason: 'Online tutoring is exempt from the home-to-home first-month commission.',
      agreedHourlyRate: rate,
      referenceHours,
      baseSalaryEtb,
      parentPercent: 0,
      teacherPercent: 0,
      parentCommissionEtb: 0,
      teacherCommissionEtb: 0,
      totalCommissionEtb: 0,
    };
  }

  if (!settings.commissionEnabled) {
    return {
      isCommissionApplicable: false,
      exemptReason: 'Home tutoring commission is currently paused by Super Admin.',
      agreedHourlyRate: rate,
      referenceHours,
      baseSalaryEtb,
      parentPercent: 0,
      teacherPercent: 0,
      parentCommissionEtb: 0,
      teacherCommissionEtb: 0,
      totalCommissionEtb: 0,
    };
  }

  const parentCommissionEtb = Math.round((baseSalaryEtb * parentPercent) / 100);
  const teacherCommissionEtb = Math.round((baseSalaryEtb * teacherPercent) / 100);

  return {
    isCommissionApplicable: true,
    exemptReason: '',
    agreedHourlyRate: rate,
    referenceHours,
    baseSalaryEtb,
    parentPercent,
    teacherPercent,
    parentCommissionEtb,
    teacherCommissionEtb,
    totalCommissionEtb: parentCommissionEtb + teacherCommissionEtb,
  };
}

export function buildAssignmentRef(matchId: string): string {
  const clean = matchId.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const suffix = clean.slice(-6).padStart(6, '0');
  const year = new Date().getFullYear();
  return `BT-${year}-${suffix}`;
}

export function buildPaymentReference(assignmentRef: string, payerRole: 'parent' | 'teacher'): string {
  return `${assignmentRef}-${payerRole === 'parent' ? 'P' : 'T'}`;
}

export function normalizeTransactionRefKey(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 64);
}

export function getReceiptDocId(matchId: string, payerRole: 'parent' | 'teacher'): string {
  const safeMatch = matchId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 96);
  return `rcpt_${safeMatch}_${payerRole}`;
}

export function getEffectiveTutoringMethod(match: MatchAgreement): 'home' | 'online' {
  return match.tutoringMethod === 'online' ? 'online' : 'home';
}

export function getEffectiveAssignmentRef(match: MatchAgreement): string {
  return match.assignmentRef && match.assignmentRef.trim()
    ? match.assignmentRef
    : buildAssignmentRef(match.id);
}

export const WORKFLOW_STATUS_META: Record<
  AssignmentWorkflowStatus,
  { label: string; badgeClass: string; order: number }
> = {
  request_submitted: {
    label: 'Request Submitted',
    badgeClass: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
    order: 1,
  },
  under_review: {
    label: 'Under Review',
    badgeClass: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
    order: 2,
  },
  teacher_matching: {
    label: 'Teacher Matching',
    badgeClass: 'bg-indigo-50 dark:bg-indigo-950/45 text-indigo-800 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
    order: 3,
  },
  teacher_selected: {
    label: 'Teacher Selected',
    badgeClass: 'bg-indigo-50 dark:bg-indigo-950/45 text-indigo-800 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
    order: 4,
  },
  tutor_assigned: {
    label: 'Tutor Assigned',
    badgeClass: 'bg-blue-50 dark:bg-blue-950/45 text-[#1D4ED8] dark:text-blue-300 border-blue-200 dark:border-blue-800',
    order: 5,
  },
  payment_pending: {
    label: 'Payment Pending',
    badgeClass: 'bg-amber-50 dark:bg-amber-950/45 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
    order: 6,
  },
  payment_verification: {
    label: 'Payment Verification',
    badgeClass: 'bg-amber-50 dark:bg-amber-950/45 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
    order: 7,
  },
  awaiting_final_confirmation: {
    label: 'Awaiting Final Confirmation',
    badgeClass: 'bg-sky-50 dark:bg-sky-950/45 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-800',
    order: 8,
  },
  active: {
    label: 'Active',
    badgeClass: 'bg-emerald-50 dark:bg-emerald-950/45 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
    order: 9,
  },
  on_hold: {
    label: 'On Hold',
    badgeClass: 'bg-orange-50 dark:bg-orange-950/45 text-orange-800 dark:text-orange-300 border-orange-200 dark:border-orange-800',
    order: 10,
  },
  teacher_replacement_requested: {
    label: 'Replacement Requested',
    badgeClass: 'bg-rose-50 dark:bg-rose-950/45 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800',
    order: 11,
  },
  completed: {
    label: 'Completed',
    badgeClass: 'bg-teal-50 dark:bg-teal-950/45 text-teal-800 dark:text-teal-300 border-teal-200 dark:border-teal-800',
    order: 12,
  },
  cancelled: {
    label: 'Cancelled',
    badgeClass: 'bg-red-50 dark:bg-red-950/45 text-red-800 dark:text-red-300 border-red-200 dark:border-red-800',
    order: 13,
  },
};

export const WORKFLOW_STATUS_LIST: AssignmentWorkflowStatus[] = [
  'request_submitted',
  'under_review',
  'teacher_matching',
  'teacher_selected',
  'tutor_assigned',
  'payment_pending',
  'payment_verification',
  'awaiting_final_confirmation',
  'active',
  'on_hold',
  'teacher_replacement_requested',
  'completed',
  'cancelled',
];

export const RECEIPT_STATUS_META: Record<ReceiptStatus, { label: string; badgeClass: string }> = {
  payment_required: {
    label: 'Payment Required',
    badgeClass: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  },
  receipt_uploaded: {
    label: 'Receipt Uploaded',
    badgeClass: 'bg-sky-50 dark:bg-sky-950/45 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-800',
  },
  pending_verification: {
    label: 'Pending Verification',
    badgeClass: 'bg-amber-50 dark:bg-amber-950/45 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  },
  approved: {
    label: 'Approved',
    badgeClass: 'bg-emerald-50 dark:bg-emerald-950/45 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  },
  rejected: {
    label: 'Rejected',
    badgeClass: 'bg-red-50 dark:bg-red-950/45 text-red-800 dark:text-red-300 border-red-200 dark:border-red-800',
  },
  resubmission_required: {
    label: 'Resubmission Required',
    badgeClass: 'bg-orange-50 dark:bg-orange-950/45 text-orange-800 dark:text-orange-300 border-orange-200 dark:border-orange-800',
  },
};
