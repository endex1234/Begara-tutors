import type { AdminPermissionKey, AdminRole } from '../types';

export interface AdminRoleMeta {
  id: AdminRole;
  label: string;
  shortLabel: string;
  description: string;
  badgeClass: string;
}

export const ALL_ADMIN_PERMISSION_KEYS: AdminPermissionKey[] = [
  'manage_admins',
  'manage_settings',
  'verify_teachers',
  'verify_parents',
  'assign_tutors',
  'verify_payments',
  'view_reports',
  'manage_complaints',
  'manage_courses',
  'manage_promos',
  'manage_quotas',
  'view_audit_logs',
];

export const ADMIN_PERMISSION_META: Record<
  AdminPermissionKey,
  { key: AdminPermissionKey; label: string; description: string; field: keyof AdminPermissions }
> = {
  manage_admins: {
    key: 'manage_admins',
    label: 'Manage Admins',
    description: 'Create, activate/deactivate, and update administrator accounts.',
    field: 'canManageAdmins',
  },
  manage_settings: {
    key: 'manage_settings',
    label: 'System Settings',
    description: 'Edit Telebirr account, Telegram group link, commission, and subscription rules.',
    field: 'canManageSettings',
  },
  verify_teachers: {
    key: 'verify_teachers',
    label: 'Verify Teachers',
    description: 'Review tutor CVs, IDs, entrance exams, and approve listings.',
    field: 'canVerifyTeachers',
  },
  verify_parents: {
    key: 'verify_parents',
    label: 'Verify Parents',
    description: 'Review parent registrations and guardian ID documents.',
    field: 'canVerifyParents',
  },
  assign_tutors: {
    key: 'assign_tutors',
    label: 'Assign & Match Tutors',
    description: 'Propose matches, assign tutors, and handle replacements.',
    field: 'canAssignTutors',
  },
  verify_payments: {
    key: 'verify_payments',
    label: 'Verify Payments',
    description: 'Approve or reject manual Telebirr receipts and subscription payments.',
    field: 'canVerifyPayments',
  },
  view_reports: {
    key: 'view_reports',
    label: 'View Reports & Analytics',
    description: 'Inspect financial summaries, revenue reports, and platform KPIs.',
    field: 'canViewReports',
  },
  manage_complaints: {
    key: 'manage_complaints',
    label: 'Complaints & Feedback',
    description: 'Resolve family/tutor complaints and review learner feedback.',
    field: 'canManageComplaints',
  },
  manage_courses: {
    key: 'manage_courses',
    label: 'Courses & Free Library',
    description: 'Manage online courses and Grades 1–12 free educational resources.',
    field: 'canManageCourses',
  },
  manage_promos: {
    key: 'manage_promos',
    label: 'Promo Codes',
    description: 'Create, activate, or expire promotional codes.',
    field: 'canManagePromos',
  },
  manage_quotas: {
    key: 'manage_quotas',
    label: 'Usage Quotas',
    description: 'Inspect and reset user AI assistant and study upload quotas.',
    field: 'canManageQuotas',
  },
  view_audit_logs: {
    key: 'view_audit_logs',
    label: 'View Audit Logs',
    description: 'Inspect immutable admin activity and security records.',
    field: 'canViewAuditLogs',
  },
};

export const ADMIN_ROLE_LIST: AdminRole[] = [
  'super_admin',
  'operations_admin',
  'teacher_admin',
  'parent_support_admin',
  'finance_admin',
  'monitoring_admin',
];

export const ADMIN_ROLE_META: Record<AdminRole, AdminRoleMeta> = {
  super_admin: {
    id: 'super_admin',
    label: 'Super Admin',
    shortLabel: 'Super Admin',
    description: 'Full operational control, admin management, financial policies, and Telebirr settings.',
    badgeClass: 'bg-[#1D4ED8] text-white border-[#1D4ED8]',
  },
  operations_admin: {
    id: 'operations_admin',
    label: 'Operations Admin',
    shortLabel: 'Operations',
    description: 'Manage tutoring requests, evaluate candidates, assign/replace tutors, and update schedules.',
    badgeClass: 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
  },
  teacher_admin: {
    id: 'teacher_admin',
    label: 'Teacher Management Admin',
    shortLabel: 'Teachers',
    description: 'Review teacher applications, inspect CVs/degrees, and verify teacher profiles.',
    badgeClass: 'bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 border-teal-200 dark:border-teal-800',
  },
  parent_support_admin: {
    id: 'parent_support_admin',
    label: 'Parent Support Admin',
    shortLabel: 'Parents',
    description: 'Review parent requests, verify guardian IDs, support inquiries, and handle complaints.',
    badgeClass: 'bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-800',
  },
  finance_admin: {
    id: 'finance_admin',
    label: 'Finance Admin',
    shortLabel: 'Finance',
    description: 'Verify Telebirr payment receipts, monitor home tutoring commissions, and export financial reports.',
    badgeClass: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  },
  monitoring_admin: {
    id: 'monitoring_admin',
    label: 'Monitoring Admin',
    shortLabel: 'Monitoring',
    description: 'Monitor attendance logs, tutoring progress, complaints, and quality reports.',
    badgeClass: 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  },
  admin: {
    id: 'admin',
    label: 'Coordinator Admin',
    shortLabel: 'Admin',
    description: 'General coordinator access (legacy admin role).',
    badgeClass: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  },
};

export interface AdminPermissions {
  canManageAdmins: boolean;
  canManageSettings: boolean;
  canVerifyTeachers: boolean;
  canVerifyParents: boolean;
  canAssignTutors: boolean;
  canVerifyPayments: boolean;
  canViewReports: boolean;
  canManageComplaints: boolean;
  canManageCourses: boolean;
  canManagePromos: boolean;
  canManageQuotas: boolean;
  canViewAuditLogs: boolean;
}

export function getAdminPermissions(role: AdminRole | null | undefined): AdminPermissions {
  if (!role) {
    return {
      canManageAdmins: false,
      canManageSettings: false,
      canVerifyTeachers: false,
      canVerifyParents: false,
      canAssignTutors: false,
      canVerifyPayments: false,
      canViewReports: false,
      canManageComplaints: false,
      canManageCourses: false,
      canManagePromos: false,
      canManageQuotas: false,
      canViewAuditLogs: false,
    };
  }
  const isSuper = role === 'super_admin';
  const isLegacy = role === 'admin';
  return {
    canManageAdmins: isSuper,
    canManageSettings: isSuper,
    canVerifyTeachers: isSuper || isLegacy || role === 'teacher_admin' || role === 'operations_admin',
    canVerifyParents: isSuper || isLegacy || role === 'parent_support_admin' || role === 'operations_admin',
    canAssignTutors: isSuper || isLegacy || role === 'operations_admin',
    canVerifyPayments: isSuper || isLegacy || role === 'finance_admin',
    canViewReports:
      isSuper ||
      isLegacy ||
      role === 'finance_admin' ||
      role === 'operations_admin' ||
      role === 'monitoring_admin',
    canManageComplaints:
      isSuper ||
      isLegacy ||
      role === 'monitoring_admin' ||
      role === 'parent_support_admin' ||
      role === 'operations_admin',
    canManageCourses: isSuper || isLegacy || role === 'operations_admin' || role === 'teacher_admin',
    canManagePromos: isSuper || isLegacy || role === 'finance_admin',
    canManageQuotas: isSuper || isLegacy || role === 'operations_admin',
    canViewAuditLogs: isSuper || isLegacy || role === 'finance_admin' || role === 'monitoring_admin',
  };
}

export function roleToPermissionKeys(role: AdminRole | null | undefined): AdminPermissionKey[] {
  const perms = getAdminPermissions(role);
  return ALL_ADMIN_PERMISSION_KEYS.filter((key) => perms[ADMIN_PERMISSION_META[key].field]);
}

export function resolveEffectiveAdminPermissions(
  role: AdminRole | null | undefined,
  customPermissions?: AdminPermissionKey[] | null
): AdminPermissions {
  if (role === 'super_admin') return getAdminPermissions('super_admin');
  if (!customPermissions || !Array.isArray(customPermissions)) {
    return getAdminPermissions(role);
  }
  const allowed = new Set<AdminPermissionKey>(customPermissions);
  const out = getAdminPermissions(null);
  for (const key of ALL_ADMIN_PERMISSION_KEYS) {
    if (key === 'manage_admins' || key === 'manage_settings') continue;
    out[ADMIN_PERMISSION_META[key].field] = allowed.has(key);
  }
  return out;
}
