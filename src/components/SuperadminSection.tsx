import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  History,
  KeyRound,
  LayoutDashboard,
  MessageSquare,
  Power,
  RefreshCw,
  Save,
  Search,
  Settings2,
  ShieldCheck,
  Tag,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  Wallet,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { db } from '../firebase';
import type {
  AdminMember,
  AdminPermissionKey,
  AdminRole,
  AgencyComplaint,
  AgencySettings,
  AuditLogEntry,
  MatchAgreement,
  ParentRequest,
  PaymentReceipt,
  PromoCode,
  SessionLog,
  TutorProfile,
} from '../types';
import {
  ADMIN_PERMISSION_META,
  ADMIN_ROLE_LIST,
  ADMIN_ROLE_META,
  ALL_ADMIN_PERMISSION_KEYS,
  resolveEffectiveAdminPermissions,
  roleToPermissionKeys,
} from '../utils/adminRoles';
import { writeAuditLog } from '../utils/agencyActions';
import { sendTelegramAlert } from '../utils/telegramAlert';
import { AgencySettingsPanel } from './AgencySettingsPanel';
import { AuditLogPanel } from './AuditLogPanel';
import { TelegramPreferencesCard } from './TelegramPreferencesCard';

type SuperadminSubTab = 'overview' | 'admins' | 'activity' | 'config' | 'audit';

interface ExtraCollectionCounts {
  learnerFeedback: number | null;
  referralEvents: number | null;
  onlineSubscriptions: number | null;
  subscriptionPayments: number | null;
  freeResources: number | null;
  academicRecords: number | null;
  examinationResults: number | null;
}

export interface SuperadminSectionProps {
  user: User;
  isSuperAdmin: boolean;
  effectiveRole: AdminRole;
  adminMembers: AdminMember[];
  loadingAdmins: boolean;
  onReloadAdmins: () => Promise<void> | void;
  allParents: ParentRequest[];
  allTutors: TutorProfile[];
  allMatches: MatchAgreement[];
  allSessionLogs: SessionLog[];
  allReceipts: PaymentReceipt[];
  allComplaints: AgencyComplaint[];
  promoCodes: PromoCode[];
  auditLogs: AuditLogEntry[];
  agencySettings: AgencySettings | null;
  onSettingsSaved?: (next: AgencySettings) => void;
  onRefresh: () => void;
  onNavigateTab?: (
    tab: 'promos' | 'free-resources' | 'quotas' | 'sub-finance' | 'exams' | 'feedback' | 'academic-reports'
  ) => void;
}

const PRIMARY_OWNER_EMAIL = 'nbrete2013@gmail.com';
const ASSIGNABLE_ROLES: AdminRole[] = ADMIN_ROLE_LIST.filter((r) => r !== 'super_admin');
const ASSIGNABLE_PERMISSION_KEYS: AdminPermissionKey[] = ALL_ADMIN_PERMISSION_KEYS.filter(
  (k) => k !== 'manage_admins' && k !== 'manage_settings'
);

function parseTimestampMs(value: unknown): number | null {
  if (!value) return null;
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'object' && value !== null) {
    const maybe = value as { toDate?: () => Date; seconds?: number };
    if (typeof maybe.toDate === 'function') return maybe.toDate().getTime();
    if (typeof maybe.seconds === 'number') return maybe.seconds * 1000;
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const ms = new Date(value).getTime();
    return Number.isNaN(ms) ? null : ms;
  }
  return null;
}

function formatShortDate(value: unknown): string {
  const ms = parseTimestampMs(value);
  if (!ms) return '—';
  return new Date(ms).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function memberEffectiveKeys(member: AdminMember): AdminPermissionKey[] {
  if (member.role === 'super_admin' || member.email.toLowerCase() === PRIMARY_OWNER_EMAIL) {
    return [...ALL_ADMIN_PERMISSION_KEYS];
  }
  if (Array.isArray(member.permissions)) {
    return member.permissions.filter((k) => k !== 'manage_admins' && k !== 'manage_settings');
  }
  return roleToPermissionKeys(member.role || 'admin').filter(
    (k) => k !== 'manage_admins' && k !== 'manage_settings'
  );
}

const inputCls =
  'w-full px-3 py-2 text-xs bg-[#F7F9FC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#142C4F]/20 dark:focus:ring-[#F2B93B]/30';

export const SuperadminSection: React.FC<SuperadminSectionProps> = ({
  user,
  isSuperAdmin,
  effectiveRole,
  adminMembers,
  loadingAdmins,
  onReloadAdmins,
  allParents,
  allTutors,
  allMatches,
  allSessionLogs,
  allReceipts,
  allComplaints,
  promoCodes,
  auditLogs,
  agencySettings,
  onSettingsSaved,
  onRefresh,
  onNavigateTab,
}) => {
  const [subTab, setSubTab] = useState<SuperadminSubTab>('overview');
  const [auditActorFilter, setAuditActorFilter] = useState('');
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Create admin form
  const [showCreateForm, setShowCreateForm] = useState(true);
  const [newUid, setNewUid] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newRole, setNewRole] = useState<AdminRole>('operations_admin');
  const [newNotes, setNewNotes] = useState('');
  const [newPermissions, setNewPermissions] = useState<AdminPermissionKey[]>(() =>
    roleToPermissionKeys('operations_admin').filter((k) => k !== 'manage_admins' && k !== 'manage_settings')
  );

  // Admin list filter & inline edit
  const [adminSearch, setAdminSearch] = useState('');
  const [adminStatusFilter, setAdminStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [editingMemberUid, setEditingMemberUid] = useState<string | null>(null);
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editRole, setEditRole] = useState<AdminRole>('operations_admin');
  const [editNotes, setEditNotes] = useState('');
  const [editPermissions, setEditPermissions] = useState<AdminPermissionKey[]>([]);
  const [confirmDeleteUid, setConfirmDeleteUid] = useState<string | null>(null);

  // Live extra collection counts via getCountFromServer
  const [extraCounts, setExtraCounts] = useState<ExtraCollectionCounts>({
    learnerFeedback: null,
    referralEvents: null,
    onlineSubscriptions: null,
    subscriptionPayments: null,
    freeResources: null,
    academicRecords: null,
    examinationResults: null,
  });
  const [loadingCounts, setLoadingCounts] = useState(false);

  const loadExtraCounts = useCallback(async () => {
    if (!isSuperAdmin) return;
    setLoadingCounts(true);
    const countCol = async (name: string): Promise<number | null> => {
      try {
        const snap = await getCountFromServer(collection(db, name));
        return snap.data().count;
      } catch {
        return null;
      }
    };
    try {
      const [
        learnerFeedback,
        referralEvents,
        onlineSubscriptions,
        subscriptionPayments,
        freeResources,
        academicRecords,
        examinationResults,
      ] = await Promise.all([
        countCol('learnerFeedback'),
        countCol('referralEvents'),
        countCol('onlineSubscriptions'),
        countCol('subscriptionPayments'),
        countCol('freeResources'),
        countCol('academicRecords'),
        countCol('examinationResults'),
      ]);
      setExtraCounts({
        learnerFeedback,
        referralEvents,
        onlineSubscriptions,
        subscriptionPayments,
        freeResources,
        academicRecords,
        examinationResults,
      });
    } finally {
      setLoadingCounts(false);
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    if (isSuperAdmin && subTab === 'overview') {
      loadExtraCounts();
    }
  }, [isSuperAdmin, subTab, loadExtraCounts]);

  const handleRolePresetChange = (nextRole: AdminRole) => {
    setNewRole(nextRole);
    setNewPermissions(
      roleToPermissionKeys(nextRole).filter((k) => k !== 'manage_admins' && k !== 'manage_settings')
    );
  };

  const toggleNewPermission = (key: AdminPermissionKey) => {
    setNewPermissions((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const toggleEditPermission = (key: AdminPermissionKey) => {
    setEditPermissions((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    const cleanUid = newUid.trim();
    const cleanEmail = newEmail.trim().toLowerCase();
    const cleanName = newDisplayName.trim().slice(0, 100);
    const cleanNotes = newNotes.trim().slice(0, 240);

    if (!/^[a-zA-Z0-9_-]{6,128}$/.test(cleanUid)) {
      setNotice({
        kind: 'err',
        text: 'Enter a valid Firebase User UID (6–128 alphanumeric characters, visible on their Admin tab).',
      });
      return;
    }
    if (!cleanEmail || !cleanEmail.includes('@') || cleanEmail.length > 120) {
      setNotice({ kind: 'err', text: 'Enter a valid Google email address.' });
      return;
    }
    if (cleanEmail === PRIMARY_OWNER_EMAIL) {
      setNotice({ kind: 'err', text: 'The primary Super Admin account is already permanently configured.' });
      return;
    }

    setBusyId('create_admin');
    setNotice(null);
    try {
      const sanitizedPerms = newPermissions.filter((k) =>
        ASSIGNABLE_PERMISSION_KEYS.includes(k)
      );
      await setDoc(doc(db, 'admins', cleanUid), {
        email: cleanEmail,
        displayName: cleanName,
        role: newRole,
        active: true,
        permissions: sanitizedPerms,
        notes: cleanNotes,
        addedByEmail: (user.email || PRIMARY_OWNER_EMAIL).slice(0, 120),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog(db, {
        actorUid: user.uid,
        actorEmail: user.email || PRIMARY_OWNER_EMAIL,
        actorRole: effectiveRole,
        action: 'admin_created',
        targetType: 'admin',
        targetId: cleanUid,
        summary: `Created admin ${cleanEmail} (${ADMIN_ROLE_META[newRole].label}) with ${sanitizedPerms.length} permissions.`,
        newValue: `${newRole} | active | ${sanitizedPerms.length} perms`,
      });
      void sendTelegramAlert(
        user,
        'admin_created',
        { role: newRole, permissionsCount: sanitizedPerms.length },
        { dedupeKey: `adm_new_${cleanUid}` }
      );
      setNewUid('');
      setNewEmail('');
      setNewDisplayName('');
      setNewNotes('');
      setNewRole('operations_admin');
      setNewPermissions(
        roleToPermissionKeys('operations_admin').filter((k) => k !== 'manage_admins' && k !== 'manage_settings')
      );
      setNotice({
        kind: 'ok',
        text: `Administrator created: ${cleanEmail} (${ADMIN_ROLE_META[newRole].label}, ${sanitizedPerms.length} permissions).`,
      });
      await onReloadAdmins();
    } catch (err) {
      setNotice({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed to create administrator account.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleActive = async (member: AdminMember) => {
    if (!isSuperAdmin || member.email.toLowerCase() === PRIMARY_OWNER_EMAIL) return;
    const currentlyActive = member.active !== false;
    const nextActive = !currentlyActive;
    setBusyId(`toggle_${member.uid}`);
    setNotice(null);
    try {
      await updateDoc(doc(db, 'admins', member.uid), {
        active: nextActive,
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog(db, {
        actorUid: user.uid,
        actorEmail: user.email || PRIMARY_OWNER_EMAIL,
        actorRole: effectiveRole,
        action: nextActive ? 'admin_activated' : 'admin_deactivated',
        targetType: 'admin',
        targetId: member.uid,
        summary: `${nextActive ? 'Activated' : 'Deactivated'} administrator ${member.email}.`,
        previousValue: currentlyActive ? 'active' : 'inactive',
        newValue: nextActive ? 'active' : 'inactive',
      });
      void sendTelegramAlert(
        user,
        'admin_activity',
        {
          action: nextActive ? 'admin_activated' : 'admin_deactivated',
          area: 'admin_accounts',
        },
        { dedupeKey: `adm_act_${member.uid}_${nextActive ? 'on' : 'off'}` }
      );
      setNotice({
        kind: 'ok',
        text: `${member.email} is now ${nextActive ? 'Active' : 'Deactivated'}.`,
      });
      await onReloadAdmins();
    } catch (err) {
      setNotice({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Could not update administrator status.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const openEditMember = (member: AdminMember) => {
    setEditingMemberUid(member.uid);
    setEditDisplayName(member.displayName || '');
    setEditRole(member.role && member.role !== 'super_admin' ? member.role : 'operations_admin');
    setEditNotes(member.notes || '');
    setEditPermissions(memberEffectiveKeys(member));
    setConfirmDeleteUid(null);
  };

  const handleSaveMemberEdit = async (member: AdminMember) => {
    if (!isSuperAdmin || member.email.toLowerCase() === PRIMARY_OWNER_EMAIL) return;
    setBusyId(`save_${member.uid}`);
    setNotice(null);
    try {
      const sanitizedPerms = editPermissions.filter((k) =>
        ASSIGNABLE_PERMISSION_KEYS.includes(k)
      );
      const prevPermsCount = memberEffectiveKeys(member).length;
      const prevRole = member.role || 'admin';
      await updateDoc(doc(db, 'admins', member.uid), {
        displayName: editDisplayName.trim().slice(0, 100),
        role: editRole,
        permissions: sanitizedPerms,
        notes: editNotes.trim().slice(0, 240),
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog(db, {
        actorUid: user.uid,
        actorEmail: user.email || PRIMARY_OWNER_EMAIL,
        actorRole: effectiveRole,
        action: 'admin_permissions_updated',
        targetType: 'admin',
        targetId: member.uid,
        summary: `Updated role and permissions for ${member.email}.`,
        previousValue: `${prevRole} (${prevPermsCount} perms)`,
        newValue: `${editRole} (${sanitizedPerms.length} perms)`,
      });
      void sendTelegramAlert(
        user,
        'admin_activity',
        {
          action: 'admin_permissions_updated',
          area: 'admin_permissions',
        },
        { dedupeKey: `adm_perm_${member.uid}_${editRole}_${sanitizedPerms.length}` }
      );
      setEditingMemberUid(null);
      setNotice({
        kind: 'ok',
        text: `Saved role and ${sanitizedPerms.length} permissions for ${member.email}.`,
      });
      await onReloadAdmins();
    } catch (err) {
      setNotice({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed to save administrator permissions.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteAdmin = async (member: AdminMember) => {
    if (!isSuperAdmin || member.email.toLowerCase() === PRIMARY_OWNER_EMAIL) return;
    setBusyId(`rm_${member.uid}`);
    setNotice(null);
    try {
      await deleteDoc(doc(db, 'admins', member.uid));
      await writeAuditLog(db, {
        actorUid: user.uid,
        actorEmail: user.email || PRIMARY_OWNER_EMAIL,
        actorRole: effectiveRole,
        action: 'admin_removed',
        targetType: 'admin',
        targetId: member.uid,
        summary: `Removed administrator account ${member.email}.`,
        previousValue: `${member.role || 'admin'} (${member.active === false ? 'inactive' : 'active'})`,
      });
      void sendTelegramAlert(
        user,
        'admin_activity',
        {
          action: 'admin_removed',
          area: 'admin_accounts',
        },
        { dedupeKey: `adm_rm_${member.uid}` }
      );
      setConfirmDeleteUid(null);
      if (editingMemberUid === member.uid) setEditingMemberUid(null);
      setNotice({ kind: 'ok', text: `Removed administrator: ${member.email}.` });
      await onReloadAdmins();
    } catch (err) {
      setNotice({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed to remove administrator.',
      });
    } finally {
      setBusyId(null);
    }
  };

  // Filtered staff list (excluding primary owner which is pinned separately)
  const staffMembers = useMemo(
    () => adminMembers.filter((m) => m.email.toLowerCase() !== PRIMARY_OWNER_EMAIL),
    [adminMembers]
  );

  const filteredStaff = useMemo(() => {
    const q = adminSearch.trim().toLowerCase();
    return staffMembers.filter((m) => {
      const isActive = m.active !== false;
      if (adminStatusFilter === 'active' && !isActive) return false;
      if (adminStatusFilter === 'inactive' && isActive) return false;
      if (!q) return true;
      return (
        m.email.toLowerCase().includes(q) ||
        (m.displayName || '').toLowerCase().includes(q) ||
        (m.role || '').toLowerCase().includes(q) ||
        (m.notes || '').toLowerCase().includes(q) ||
        m.uid.toLowerCase().includes(q)
      );
    });
  }, [staffMembers, adminSearch, adminStatusFilter]);

  // System-wide KPIs from live Firestore props
  const systemStats = useMemo(() => {
    const activeStaff = staffMembers.filter((m) => m.active !== false).length;
    const inactiveStaff = staffMembers.length - activeStaff;
    const approvedTutors = allTutors.filter((t) => t.status === 'approved' && !t.isSample).length;
    const pendingTutors = allTutors.filter((t) => t.status === 'pending_review').length;
    const openParents = allParents.filter((p) => p.status === 'open').length;
    const pendingParents = allParents.filter((p) => p.status === 'pending_review').length;
    const activeMatches = allMatches.filter(
      (m) => m.status === 'approved' || m.workflowStatus === 'active'
    ).length;
    const pendingReceipts = allReceipts.filter(
      (r) => r.status === 'pending_verification' || r.status === 'receipt_uploaded'
    ).length;
    const approvedReceipts = allReceipts.filter((r) => r.status === 'approved');
    const approvedReceiptVolume = approvedReceipts.reduce(
      (sum, r) => sum + (Number(r.amountPaidEtb) || 0),
      0
    );
    const openComplaints = allComplaints.filter((c) =>
      ['open', 'submitted', 'under_review', 'under_investigation', 'awaiting_response'].includes(c.status)
    ).length;
    const activePromos = promoCodes.filter((p) => p.active !== false).length;
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const logsLast7d = auditLogs.filter((l) => {
      const ms = parseTimestampMs(l.createdAt);
      return ms !== null && ms >= sevenDaysAgo;
    }).length;
    const securityChanges = auditLogs.filter((l) => l.targetType === 'admin' || l.targetType === 'settings').length;

    return {
      totalAdmins: 1 + staffMembers.length,
      activeAdmins: 1 + activeStaff,
      inactiveAdmins: inactiveStaff,
      approvedTutors,
      pendingTutors,
      openParents,
      pendingParents,
      activeMatches,
      totalMatches: allMatches.length,
      totalSessions: allSessionLogs.length,
      pendingReceipts,
      approvedReceiptCount: approvedReceipts.length,
      approvedReceiptVolume,
      openComplaints,
      totalComplaints: allComplaints.length,
      activePromos,
      totalPromos: promoCodes.length,
      totalAuditLogs: auditLogs.length,
      logsLast7d,
      securityChanges,
    };
  }, [staffMembers, allTutors, allParents, allMatches, allSessionLogs, allReceipts, allComplaints, promoCodes, auditLogs]);

  // Activity monitoring aggregation per admin
  const activitySummaries = useMemo(() => {
    const map = new Map<
      string,
      {
        email: string;
        displayName: string;
        role: string;
        status: 'protected' | 'active' | 'inactive' | 'external';
        totalActions: number;
        actionsLast7d: number;
        lastActionAt: unknown;
        lastActionMs: number;
        lastSummary: string;
        actionCounts: Record<string, number>;
      }
    >();

    // Seed Primary Super Admin
    map.set(PRIMARY_OWNER_EMAIL, {
      email: PRIMARY_OWNER_EMAIL,
      displayName: 'Primary Super Admin',
      role: 'super_admin',
      status: 'protected',
      totalActions: 0,
      actionsLast7d: 0,
      lastActionAt: null,
      lastActionMs: 0,
      lastSummary: 'No recorded actions yet.',
      actionCounts: {},
    });

    // Seed all registered staff admins so idle admins are visible too
    staffMembers.forEach((m) => {
      const key = m.email.toLowerCase();
      map.set(key, {
        email: m.email,
        displayName: m.displayName || m.email,
        role: m.role || 'admin',
        status: m.active === false ? 'inactive' : 'active',
        totalActions: 0,
        actionsLast7d: 0,
        lastActionAt: null,
        lastActionMs: 0,
        lastSummary: 'No recorded actions yet.',
        actionCounts: {},
      });
    });

    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

    auditLogs.forEach((log) => {
      const key = (log.actorEmail || 'unknown').toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          email: log.actorEmail || 'unknown',
          displayName: log.actorEmail || 'Unknown',
          role: log.actorRole || 'admin',
          status: 'external',
          totalActions: 0,
          actionsLast7d: 0,
          lastActionAt: null,
          lastActionMs: 0,
          lastSummary: '—',
          actionCounts: {},
        });
      }
      const entry = map.get(key)!;
      entry.totalActions += 1;
      const ms = parseTimestampMs(log.createdAt) || 0;
      if (ms >= sevenDaysAgo) entry.actionsLast7d += 1;
      if (ms >= entry.lastActionMs) {
        entry.lastActionMs = ms;
        entry.lastActionAt = log.createdAt;
        entry.lastSummary = log.summary;
      }
      entry.actionCounts[log.action] = (entry.actionCounts[log.action] || 0) + 1;
    });

    return Array.from(map.values()).sort((a, b) => {
      if (b.lastActionMs !== a.lastActionMs) return b.lastActionMs - a.lastActionMs;
      return b.totalActions - a.totalActions;
    });
  }, [staffMembers, auditLogs]);

  const jumpToActorLogs = (email: string) => {
    setAuditActorFilter(email);
    setSubTab('audit');
  };

  const renderCount = (value: number | null) =>
    value === null ? (loadingCounts ? '…' : '—') : value.toLocaleString();

  if (!isSuperAdmin) {
    return (
      <div className="bg-white dark:bg-[#111827] border border-red-200 dark:border-red-900/60 rounded-2xl p-6 text-sm text-red-700 dark:text-red-300">
        Superadmin privileges are required to access this control center.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Executive Header Banner */}
      <div className="rounded-2xl bg-gradient-to-br from-[#0B1F3A] via-[#142C4F] to-[#1D3E6E] text-white p-6 sm:p-7 border border-[#F2B93B]/25 shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider uppercase text-[#F2B93B]">
              <ShieldCheck className="w-4 h-4" />
              <span>Birhan Tutors Governance &amp; Control</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Superadmin Control Center
            </h2>
            <p className="text-sm text-slate-200/90 leading-relaxed">
              Manage administrator accounts, toggle active access, assign granular permissions, monitor staff activity, inspect system-wide statistics, configure platform policies, and review immutable audit logs.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                onReloadAdmins();
                loadExtraCounts();
                onRefresh();
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingAdmins || loadingCounts ? 'animate-spin' : ''}`} />
              <span>Refresh Data</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSubTab('admins');
                setShowCreateForm(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl bg-[#F2B93B] hover:bg-[#e5aa2b] text-[#0B1F3A] transition-colors shadow-sm"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Create Admin</span>
            </button>
          </div>
        </div>

        {/* Sub-navigation */}
        <div className="mt-6 pt-4 border-t border-white/15 flex flex-wrap gap-1.5">
          {(
            [
              { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
              { id: 'admins', label: `Admins & Permissions (${systemStats.totalAdmins})`, icon: Users },
              { id: 'activity', label: 'Activity Monitor', icon: Activity },
              { id: 'config', label: 'System Config', icon: Settings2 },
              { id: 'audit', label: `Audit Logs (${systemStats.totalAuditLogs})`, icon: History },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl transition-all whitespace-nowrap ${
                subTab === id
                  ? 'bg-white text-[#0B1F3A] shadow-sm'
                  : 'text-slate-200 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Feedback Banner */}
      {notice && (
        <div
          className={`flex items-start justify-between gap-3 px-4 py-3 rounded-xl border text-xs font-medium ${
            notice.kind === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-800 dark:text-red-200'
          }`}
        >
          <div className="flex items-start gap-2">
            {notice.kind === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{notice.text}</span>
          </div>
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss notice">
            <X className="w-3.5 h-3.5 opacity-70 hover:opacity-100" />
          </button>
        </div>
      )}

      {/* ==================== 1. DASHBOARD & SYSTEM STATS ==================== */}
      {subTab === 'overview' && (
        <div className="space-y-6">
          {/* Primary Executive KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                <span>Administrator Accounts</span>
                <Users className="w-4 h-4 text-[#142C4F] dark:text-[#F2B93B]" />
              </div>
              <div className="mt-2 font-display text-3xl font-bold font-mono-nums text-slate-900 dark:text-white">
                {systemStats.totalAdmins}
              </div>
              <div className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                <span className="font-semibold text-emerald-700 dark:text-emerald-400 font-mono-nums">
                  {systemStats.activeAdmins}
                </span>{' '}
                active ·{' '}
                <span className="font-semibold text-slate-700 dark:text-slate-300 font-mono-nums">
                  {systemStats.inactiveAdmins}
                </span>{' '}
                deactivated
              </div>
            </div>

            <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                <span>Tutors &amp; Families</span>
                <UserCheck className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              </div>
              <div className="mt-2 font-display text-3xl font-bold font-mono-nums text-slate-900 dark:text-white">
                {systemStats.approvedTutors + systemStats.openParents}
              </div>
              <div className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                <span className="font-mono-nums font-semibold">{systemStats.approvedTutors}</span> tutors ·{' '}
                <span className="font-mono-nums font-semibold">{systemStats.openParents}</span> open families ·{' '}
                <span className="font-mono-nums font-semibold text-amber-700 dark:text-amber-400">
                  {systemStats.pendingTutors + systemStats.pendingParents}
                </span>{' '}
                pending
              </div>
            </div>

            <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                <span>Verified Receipts Volume</span>
                <Wallet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div className="mt-2 font-display text-3xl font-bold font-mono-nums text-slate-900 dark:text-white">
                {systemStats.approvedReceiptVolume.toLocaleString()}{' '}
                <span className="text-sm font-semibold text-slate-500">ETB</span>
              </div>
              <div className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                <span className="font-mono-nums font-semibold">{systemStats.approvedReceiptCount}</span> approved ·{' '}
                <span className="font-mono-nums font-semibold text-amber-700 dark:text-amber-400">
                  {systemStats.pendingReceipts}
                </span>{' '}
                pending review
              </div>
            </div>

            <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                <span>Audit &amp; Activity Events</span>
                <History className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              </div>
              <div className="mt-2 font-display text-3xl font-bold font-mono-nums text-slate-900 dark:text-white">
                {systemStats.totalAuditLogs}
              </div>
              <div className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                <span className="font-mono-nums font-semibold">{systemStats.logsLast7d}</span> in last 7 days ·{' '}
                <span className="font-mono-nums font-semibold">{systemStats.securityChanges}</span> security changes
              </div>
            </div>
          </div>

          {/* System-wide Breakdown Grids */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Operations & Quality */}
            <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-[#142C4F] dark:text-[#F2B93B]" />
                  <span>Operations &amp; Matching Statistics</span>
                </h3>
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Live records</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                {[
                  { label: 'Active Matches', val: systemStats.activeMatches, sub: `${systemStats.totalMatches} total` },
                  { label: 'Session Logs', val: systemStats.totalSessions, sub: 'attendance entries' },
                  { label: 'Open Complaints', val: systemStats.openComplaints, sub: `${systemStats.totalComplaints} total` },
                  { label: 'Active Promos', val: systemStats.activePromos, sub: `${systemStats.totalPromos} total` },
                  { label: 'Pending Tutors', val: systemStats.pendingTutors, sub: 'awaiting review' },
                  { label: 'Pending Families', val: systemStats.pendingParents, sub: 'awaiting review' },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="p-3 rounded-xl bg-[#F7F9FC] dark:bg-[#0B1120] border border-slate-200/70 dark:border-slate-800"
                  >
                    <div className="text-slate-500 dark:text-slate-400">{item.label}</div>
                    <div className="mt-1 font-display text-xl font-bold font-mono-nums text-slate-900 dark:text-slate-100">
                      {item.val}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{item.sub}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Nationwide Learning & Growth (from getCountFromServer) */}
            <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#142C4F] dark:text-[#F2B93B]" />
                  <span>Learning Platform &amp; Growth</span>
                </h3>
                <button
                  type="button"
                  onClick={loadExtraCounts}
                  className="text-[11px] font-semibold text-[#142C4F] dark:text-[#F2B93B] hover:underline"
                >
                  {loadingCounts ? 'Refreshing…' : 'Refresh counts'}
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                {[
                  { label: 'Free Resources', val: renderCount(extraCounts.freeResources), tab: 'free-resources' as const },
                  { label: 'Academic Records', val: renderCount(extraCounts.academicRecords), tab: 'academic-reports' as const },
                  { label: 'Entrance Exams', val: renderCount(extraCounts.examinationResults), tab: 'exams' as const },
                  { label: 'Learner Feedback', val: renderCount(extraCounts.learnerFeedback), tab: 'feedback' as const },
                  { label: 'Online Subscriptions', val: renderCount(extraCounts.onlineSubscriptions), tab: 'sub-finance' as const },
                  { label: 'Sub. Payments', val: renderCount(extraCounts.subscriptionPayments), tab: 'sub-finance' as const },
                  { label: 'Referral Signups', val: renderCount(extraCounts.referralEvents), tab: undefined },
                ].map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    disabled={!item.tab || !onNavigateTab}
                    onClick={() => item.tab && onNavigateTab?.(item.tab)}
                    className="text-left p-3 rounded-xl bg-[#F7F9FC] dark:bg-[#0B1120] border border-slate-200/70 dark:border-slate-800 hover:border-[#142C4F]/40 dark:hover:border-[#F2B93B]/40 transition-colors disabled:hover:border-slate-200/70 disabled:cursor-default"
                  >
                    <div className="text-slate-500 dark:text-slate-400">{item.label}</div>
                    <div className="mt-1 font-display text-xl font-bold font-mono-nums text-slate-900 dark:text-slate-100">
                      {item.val}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Recent Admin Activity Snapshot */}
          <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                  Recent Administrator Actions
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Latest security and operational changes across all admin accounts.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubTab('audit')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#142C4F] dark:text-[#F2B93B] hover:underline"
              >
                <span>Open full audit log</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            {auditLogs.length === 0 ? (
              <div className="p-6 text-xs text-slate-500 dark:text-slate-400 text-center">
                No audit entries recorded yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {auditLogs.slice(0, 6).map((entry) => (
                  <div
                    key={entry.id}
                    className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs hover:bg-slate-50/70 dark:hover:bg-slate-900/40"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-nums font-semibold text-[#142C4F] dark:text-[#F2B93B]">
                          {entry.action}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-700 dark:text-slate-200 font-medium">
                          {entry.actorEmail}
                        </span>
                      </div>
                      <p className="text-slate-600 dark:text-slate-400 mt-0.5 truncate">
                        {entry.summary}
                      </p>
                    </div>
                    <span className="font-mono-nums text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatShortDate(entry.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== 2, 3, 4. ADMINS, STATUS & PERMISSIONS ==================== */}
      {subTab === 'admins' && (
        <div className="space-y-6">
          {/* Create Admin Form */}
          <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <button
              type="button"
              onClick={() => setShowCreateForm((v) => !v)}
              className="w-full px-6 py-4 flex items-center justify-between gap-3 text-left border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition-colors"
            >
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-[#142C4F] dark:text-[#F2B93B]" />
                  <span>Create Administrator Account</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Grant a verified staff member admin access using their Firebase User UID (visible on their Admin tab after signing in with Google).
                </p>
              </div>
              <span className="text-xs font-semibold text-[#142C4F] dark:text-[#F2B93B]">
                {showCreateForm ? 'Hide' : 'Expand'}
              </span>
            </button>

            {showCreateForm && (
              <form onSubmit={handleCreateAdmin} className="p-6 space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <label className="space-y-1">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Firebase User UID *
                    </span>
                    <input
                      type="text"
                      required
                      value={newUid}
                      onChange={(e) => setNewUid(e.target.value)}
                      placeholder="e.g. aBc123xyz..."
                      className={`${inputCls} font-mono-nums`}
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Google Email *
                    </span>
                    <input
                      type="email"
                      required
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      placeholder="staff@example.com"
                      className={inputCls}
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Display Name
                    </span>
                    <input
                      type="text"
                      maxLength={100}
                      value={newDisplayName}
                      onChange={(e) => setNewDisplayName(e.target.value)}
                      placeholder="Full name"
                      className={inputCls}
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Role Preset
                    </span>
                    <select
                      value={newRole}
                      onChange={(e) => handleRolePresetChange(e.target.value as AdminRole)}
                      aria-label="Administrator role preset"
                      className={inputCls}
                    >
                      {ASSIGNABLE_ROLES.map((role) => (
                        <option key={role} value={role}>
                          {ADMIN_ROLE_META[role].label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                    Internal Notes (optional, max 240 chars)
                  </span>
                  <input
                    type="text"
                    maxLength={240}
                    value={newNotes}
                    onChange={(e) => setNewNotes(e.target.value)}
                    placeholder="Department, branch office, or assignment scope"
                    className={inputCls}
                  />
                </label>

                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 text-[#142C4F] dark:text-[#F2B93B]" />
                      <span>Assigned Permissions ({newPermissions.length} of {ASSIGNABLE_PERMISSION_KEYS.length})</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRolePresetChange(newRole)}
                      className="text-[11px] font-semibold text-[#142C4F] dark:text-[#F2B93B] hover:underline"
                    >
                      Reset to {ADMIN_ROLE_META[newRole].shortLabel} defaults
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {ASSIGNABLE_PERMISSION_KEYS.map((key) => {
                      const meta = ADMIN_PERMISSION_META[key];
                      const checked = newPermissions.includes(key);
                      return (
                        <label
                          key={key}
                          className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-colors ${
                            checked
                              ? 'bg-[#142C4F]/5 dark:bg-[#F2B93B]/10 border-[#142C4F]/30 dark:border-[#F2B93B]/40'
                              : 'bg-[#F7F9FC] dark:bg-[#0B1120] border-slate-200 dark:border-slate-800 hover:border-slate-300'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleNewPermission(key)}
                            className="mt-0.5 rounded border-slate-300 text-[#142C4F] focus:ring-[#142C4F]"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                              {meta.label}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                              {meta.description}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Note: Admin management and System Settings remain reserved for Super Admin accounts.
                  </p>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={busyId === 'create_admin'}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-[#142C4F] hover:bg-[#0B1F3A] disabled:opacity-50 rounded-xl transition-colors"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>{busyId === 'create_admin' ? 'Creating…' : 'Create Admin Account'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Admin Roster */}
          <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Administrator Roster
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Deactivating an administrator immediately revokes their backend Firestore permissions.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={adminSearch}
                    onChange={(e) => setAdminSearch(e.target.value)}
                    placeholder="Search admins..."
                    className="pl-8 pr-3 py-1.5 text-xs bg-[#F7F9FC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl"
                  />
                </div>
                <select
                  value={adminStatusFilter}
                  onChange={(e) => setAdminStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
                  aria-label="Filter administrators by status"
                  className="px-3 py-1.5 text-xs bg-[#F7F9FC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl"
                >
                  <option value="all">All statuses</option>
                  <option value="active">Active only</option>
                  <option value="inactive">Deactivated only</option>
                </select>
              </div>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {/* Pinned Primary Super Admin */}
              <div className="p-5 bg-[#142C4F]/[0.04] dark:bg-[#F2B93B]/[0.06] flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Primary Super Admin
                    </span>
                    <span className="text-[11px] font-bold uppercase tracking-wide px-2 py-0.5 rounded bg-[#142C4F] text-[#F2B93B]">
                      Super Admin
                    </span>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
                      Active
                    </span>
                  </div>
                  <div className="text-xs font-mono-nums text-slate-600 dark:text-slate-400">
                    {PRIMARY_OWNER_EMAIL} · Full unrestricted access (12/12 permissions)
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => jumpToActorLogs(PRIMARY_OWNER_EMAIL)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#142C4F] dark:text-[#F2B93B] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50"
                  >
                    <History className="w-3.5 h-3.5" />
                    <span>Activity</span>
                  </button>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 px-2">
                    Protected
                  </span>
                </div>
              </div>

              {loadingAdmins ? (
                <div className="p-6 text-xs text-slate-500 dark:text-slate-400 text-center">
                  Loading administrator records…
                </div>
              ) : filteredStaff.length === 0 ? (
                <div className="p-8 text-xs text-slate-500 dark:text-slate-400 text-center">
                  {staffMembers.length === 0
                    ? 'No additional staff administrators added yet. Use the form above to add one.'
                    : 'No administrators match your current search/filter.'}
                </div>
              ) : (
                filteredStaff.map((member) => {
                  const isActive = member.active !== false;
                  const roleMeta = ADMIN_ROLE_META[member.role || 'admin'] || ADMIN_ROLE_META.admin;
                  const effectiveKeys = memberEffectiveKeys(member);
                  const isEditing = editingMemberUid === member.uid;
                  const isConfirmingDelete = confirmDeleteUid === member.uid;
                  const effectiveObj = resolveEffectiveAdminPermissions(
                    member.role || 'admin',
                    member.permissions
                  );
                  const enabledCount = ALL_ADMIN_PERMISSION_KEYS.filter(
                    (k) => effectiveObj[ADMIN_PERMISSION_META[k].field]
                  ).length;

                  return (
                    <div key={member.uid} className="p-5 space-y-4">
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                              {member.displayName || member.email}
                            </span>
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                              {roleMeta.shortLabel}
                            </span>
                            <span
                              className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                                isActive
                                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                                  : 'bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-300'
                              }`}
                            >
                              {isActive ? 'Active' : 'Deactivated'}
                            </span>
                          </div>
                          <div className="text-xs font-mono-nums text-slate-600 dark:text-slate-400 break-all">
                            {member.email} · UID: {member.uid}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-3 gap-y-0.5">
                            <span>
                              <span className="font-mono-nums font-semibold text-slate-700 dark:text-slate-200">
                                {enabledCount}
                              </span>{' '}
                              permissions enabled
                              {Array.isArray(member.permissions) ? ' (custom)' : ' (role default)'}
                            </span>
                            {member.addedByEmail && <span>Added by {member.addedByEmail}</span>}
                            {member.notes && <span className="italic">Note: {member.notes}</span>}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={busyId === `toggle_${member.uid}`}
                            onClick={() => handleToggleActive(member)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors disabled:opacity-50 ${
                              isActive
                                ? 'text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 hover:bg-amber-100'
                                : 'text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100'
                            }`}
                          >
                            {isActive ? <UserX className="w-3.5 h-3.5" /> : <Power className="w-3.5 h-3.5" />}
                            <span>{isActive ? 'Deactivate' : 'Activate'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => (isEditing ? setEditingMemberUid(null) : openEditMember(member))}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#142C4F] dark:text-[#F2B93B] bg-[#142C4F]/5 dark:bg-[#F2B93B]/10 border border-[#142C4F]/20 dark:border-[#F2B93B]/30 rounded-xl hover:bg-[#142C4F]/10"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>{isEditing ? 'Close' : 'Permissions'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => jumpToActorLogs(member.email)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700"
                          >
                            <History className="w-3.5 h-3.5" />
                            <span>Logs</span>
                          </button>

                          {!isConfirmingDelete ? (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteUid(member.uid)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-xl hover:bg-red-100"
                              aria-label={`Remove ${member.email}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busyId === `rm_${member.uid}`}
                                onClick={() => handleDeleteAdmin(member)}
                                className="px-2.5 py-1.5 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl disabled:opacity-50"
                              >
                                Confirm Remove
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteUid(null)}
                                className="px-2 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:underline"
                              >
                                Cancel
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Inline Permission & Role Editor */}
                      {isEditing && (
                        <div className="p-4 rounded-xl bg-[#F7F9FC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 space-y-4">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <label className="space-y-1">
                              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                                Display Name
                              </span>
                              <input
                                type="text"
                                maxLength={100}
                                value={editDisplayName}
                                onChange={(e) => setEditDisplayName(e.target.value)}
                                className={inputCls}
                              />
                            </label>
                            <label className="space-y-1">
                              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                                Role Preset
                              </span>
                              <select
                                value={editRole}
                                onChange={(e) => setEditRole(e.target.value as AdminRole)}
                                className={inputCls}
                              >
                                {ASSIGNABLE_ROLES.map((r) => (
                                  <option key={r} value={r}>
                                    {ADMIN_ROLE_META[r].label}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label className="space-y-1">
                              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                                Internal Notes
                              </span>
                              <input
                                type="text"
                                maxLength={240}
                                value={editNotes}
                                onChange={(e) => setEditNotes(e.target.value)}
                                className={inputCls}
                              />
                            </label>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                              Granular Permissions ({editPermissions.length}/{ASSIGNABLE_PERMISSION_KEYS.length})
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setEditPermissions(
                                  roleToPermissionKeys(editRole).filter(
                                    (k) => k !== 'manage_admins' && k !== 'manage_settings'
                                  )
                                )
                              }
                              className="text-[11px] font-semibold text-[#142C4F] dark:text-[#F2B93B] hover:underline"
                            >
                              Apply {ADMIN_ROLE_META[editRole].shortLabel} defaults
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                            {ASSIGNABLE_PERMISSION_KEYS.map((key) => {
                              const meta = ADMIN_PERMISSION_META[key];
                              const checked = editPermissions.includes(key);
                              return (
                                <label
                                  key={key}
                                  className={`flex items-start gap-2 p-2 rounded-lg border cursor-pointer text-xs ${
                                    checked
                                      ? 'bg-white dark:bg-[#111827] border-[#142C4F]/40 dark:border-[#F2B93B]/40'
                                      : 'bg-transparent border-slate-200 dark:border-slate-800'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleEditPermission(key)}
                                    className="mt-0.5 rounded border-slate-300 text-[#142C4F]"
                                  />
                                  <span>
                                    <span className="font-semibold text-slate-800 dark:text-slate-100 block">
                                      {meta.label}
                                    </span>
                                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                      {meta.description}
                                    </span>
                                  </span>
                                </label>
                              );
                            })}
                          </div>

                          <div className="flex items-center justify-end gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => setEditingMemberUid(null)}
                              className="px-3.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-xl"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={busyId === `save_${member.uid}`}
                              onClick={() => handleSaveMemberEdit(member)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#142C4F] hover:bg-[#0B1F3A] disabled:opacity-50 rounded-xl"
                            >
                              <Save className="w-3.5 h-3.5" />
                              <span>{busyId === `save_${member.uid}` ? 'Saving…' : 'Save Changes'}</span>
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Compact read-only permission tags */}
                      {!isEditing && effectiveKeys.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {effectiveKeys.map((k) => (
                            <span
                              key={k}
                              className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300"
                            >
                              {ADMIN_PERMISSION_META[k].label}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== 5. MONITOR ADMIN ACTIVITIES ==================== */}
      {subTab === 'activity' && (
        <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#142C4F] dark:text-[#F2B93B]" />
                <span>Administrator Activity Monitor</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Per-administrator workload, recency, and top action types computed from the immutable audit log.
              </p>
            </div>
            <span className="text-xs font-mono-nums text-slate-500 dark:text-slate-400">
              {activitySummaries.length} accounts tracked · {auditLogs.length} total logs
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#F7F9FC] dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800 text-left text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 font-semibold">Administrator</th>
                  <th className="py-3 px-4 font-semibold">Role / Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Total</th>
                  <th className="py-3 px-4 font-semibold text-right">Last 7d</th>
                  <th className="py-3 px-4 font-semibold">Top Actions</th>
                  <th className="py-3 px-4 font-semibold">Last Action</th>
                  <th className="py-3 px-4 font-semibold text-right">Logs</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {activitySummaries.map((row) => {
                  const topActions = Object.entries(row.actionCounts)
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 2);
                  return (
                    <tr key={row.email} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 dark:text-slate-100">
                          {row.displayName}
                        </div>
                        <div className="font-mono-nums text-[11px] text-slate-500 dark:text-slate-400">
                          {row.email}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="text-slate-700 dark:text-slate-200 font-medium">
                          {ADMIN_ROLE_META[row.role as AdminRole]?.shortLabel || row.role}
                        </div>
                        <div
                          className={`text-[11px] font-semibold ${
                            row.status === 'inactive'
                              ? 'text-red-600 dark:text-red-400'
                              : row.status === 'protected'
                              ? 'text-[#142C4F] dark:text-[#F2B93B]'
                              : row.status === 'active'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-500'
                          }`}
                        >
                          {row.status === 'protected'
                            ? 'Protected Owner'
                            : row.status === 'active'
                            ? 'Active'
                            : row.status === 'inactive'
                            ? 'Deactivated'
                            : 'Historical Actor'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-nums font-bold text-slate-900 dark:text-slate-100">
                        {row.totalActions}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-nums font-semibold text-[#142C4F] dark:text-[#F2B93B]">
                        {row.actionsLast7d}
                      </td>
                      <td className="py-3 px-4">
                        {topActions.length === 0 ? (
                          <span className="text-slate-400">None yet</span>
                        ) : (
                          <div className="space-y-0.5">
                            {topActions.map(([act, count]) => (
                              <div key={act} className="font-mono-nums text-[11px] text-slate-600 dark:text-slate-300">
                                {act} <span className="text-slate-400">({count})</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 max-w-[260px]">
                        <div className="font-mono-nums text-[11px] text-slate-500 dark:text-slate-400">
                          {formatShortDate(row.lastActionAt)}
                        </div>
                        <div className="text-slate-700 dark:text-slate-300 truncate">
                          {row.lastSummary}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => jumpToActorLogs(row.email)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-[#142C4F] dark:text-[#F2B93B] bg-[#142C4F]/5 dark:bg-[#F2B93B]/10 rounded-lg hover:bg-[#142C4F]/15"
                        >
                          <span>View Logs</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================== 7. SYSTEM CONFIGURATIONS ==================== */}
      {subTab === 'config' && (
        <div className="space-y-6">
          <AgencySettingsPanel
            user={user}
            isSuperAdmin={isSuperAdmin}
            settings={agencySettings}
            onSaved={(next) => {
              onSettingsSaved?.(next);
              onRefresh();
            }}
          />

          <TelegramPreferencesCard
            user={user}
            isSuperAdmin={isSuperAdmin}
            settings={agencySettings}
            onSaved={(next) => {
              onSettingsSaved?.(next);
              onRefresh();
            }}
          />

          {onNavigateTab && (
            <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <h4 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                Related System Configuration Modules
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  {
                    tab: 'promos' as const,
                    label: 'Promo Codes',
                    desc: `${systemStats.activePromos} active promotional codes`,
                    icon: Tag,
                  },
                  {
                    tab: 'free-resources' as const,
                    label: 'Free Resources Library',
                    desc: 'Grades 1–12 public study links',
                    icon: BookOpen,
                  },
                  {
                    tab: 'quotas' as const,
                    label: 'Usage Quotas',
                    desc: 'Manage assistant & upload limits',
                    icon: ClipboardCheck,
                  },
                  {
                    tab: 'feedback' as const,
                    label: 'Learner Feedback',
                    desc: 'Review reports & suggestions',
                    icon: MessageSquare,
                  },
                ].map(({ tab, label, desc, icon: Icon }) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => onNavigateTab(tab)}
                    className="text-left p-4 rounded-xl bg-[#F7F9FC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 hover:border-[#142C4F]/40 dark:hover:border-[#F2B93B]/40 transition-colors flex items-start gap-3"
                  >
                    <Icon className="w-4 h-4 text-[#142C4F] dark:text-[#F2B93B] mt-0.5 shrink-0" />
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{label}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{desc}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== 8. AUDIT LOGS ==================== */}
      {subTab === 'audit' && (
        <AuditLogPanel
          logs={auditLogs}
          initialActorFilter={auditActorFilter}
          title="Superadmin Audit Log Explorer"
          subtitle="Immutable append-only history of admin actions, permission changes, and system configurations."
        />
      )}
    </div>
  );
};
