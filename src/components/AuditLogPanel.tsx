import React, { useEffect, useMemo, useState } from 'react';
import { Download, History, RotateCcw, Search } from 'lucide-react';
import type { AuditLogEntry } from '../types';

interface AuditLogPanelProps {
  logs: AuditLogEntry[];
  initialActorFilter?: string;
  title?: string;
  subtitle?: string;
}

function formatAuditDate(value: unknown): string {
  if (!value) return '—';
  let date: Date | null = null;
  if (value instanceof Date) {
    date = value;
  } else if (typeof value === 'object' && value !== null) {
    const maybe = value as { toDate?: () => Date; seconds?: number };
    if (typeof maybe.toDate === 'function') {
      date = maybe.toDate();
    } else if (typeof maybe.seconds === 'number') {
      date = new Date(maybe.seconds * 1000);
    }
  } else if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) date = parsed;
  }
  if (!date || Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function csvSafeCell(raw: string): string {
  const str = String(raw ?? '');
  const trimmed = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${trimmed.replace(/"/g, '""')}"`;
}

export const AuditLogPanel: React.FC<AuditLogPanelProps> = ({
  logs,
  initialActorFilter = '',
  title = 'Immutable Admin Audit Log',
  subtitle = 'Append-only security record (cannot be edited or deleted).',
}) => {
  const [term, setTerm] = useState('');
  const [actorFilter, setActorFilter] = useState(initialActorFilter);
  const [actionFilter, setActionFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  useEffect(() => {
    setActorFilter(initialActorFilter);
  }, [initialActorFilter]);

  const actorOptions = useMemo(() => {
    const set = new Set<string>();
    logs.forEach((l) => {
      if (l.actorEmail) set.add(l.actorEmail);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [logs]);

  const actionOptions = useMemo(() => {
    const set = new Set<string>();
    logs.forEach((l) => {
      if (l.action) set.add(l.action);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [logs]);

  const roleOptions = useMemo(() => {
    const set = new Set<string>();
    logs.forEach((l) => {
      if (l.actorRole) set.add(l.actorRole);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [logs]);

  const filtered = useMemo(() => {
    const q = term.trim().toLowerCase();
    return logs.filter((l) => {
      if (actorFilter && l.actorEmail.toLowerCase() !== actorFilter.toLowerCase()) return false;
      if (actionFilter && l.action !== actionFilter) return false;
      if (roleFilter && l.actorRole !== roleFilter) return false;
      if (!q) return true;
      return (
        l.action.toLowerCase().includes(q) ||
        l.actorEmail.toLowerCase().includes(q) ||
        l.actorRole.toLowerCase().includes(q) ||
        l.summary.toLowerCase().includes(q) ||
        l.targetId.toLowerCase().includes(q) ||
        l.targetType.toLowerCase().includes(q)
      );
    });
  }, [logs, term, actorFilter, actionFilter, roleFilter]);

  const hasFilters = Boolean(term || actorFilter || actionFilter || roleFilter);

  const handleExportCsv = () => {
    const headers = ['Timestamp', 'Action', 'Actor Email', 'Role', 'Target Type', 'Target ID', 'Summary', 'Previous Value', 'New Value'];
    const rows = filtered.map((l) => [
      formatAuditDate(l.createdAt),
      l.action,
      l.actorEmail,
      l.actorRole,
      l.targetType,
      l.targetId,
      l.summary,
      l.previousValue || '',
      l.newValue || '',
    ]);
    const csv = [headers, ...rows].map((row) => row.map(csvSafeCell).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `birhan-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const resetFilters = () => {
    setTerm('');
    setActorFilter('');
    setActionFilter('');
    setRoleFilter('');
  };

  return (
    <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
              <History className="w-4 h-4 text-[#142C4F] dark:text-[#F2B93B]" />
              {title}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {subtitle} Showing{' '}
              <span className="font-mono-nums font-semibold text-slate-700 dark:text-slate-200">
                {filtered.length}
              </span>{' '}
              of{' '}
              <span className="font-mono-nums font-semibold text-slate-700 dark:text-slate-200">
                {logs.length}
              </span>{' '}
              entries.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#142C4F] hover:bg-[#0B1F3A] disabled:opacity-45 rounded-xl transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder="Search summary, target ID..."
              className="w-full pl-8 pr-3 py-2 text-xs bg-[#F7F9FC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#142C4F]/20 dark:focus:ring-[#F2B93B]/30"
            />
          </div>

          <select
            value={actorFilter}
            onChange={(e) => setActorFilter(e.target.value)}
            aria-label="Filter by administrator email"
            className="w-full px-3 py-2 text-xs bg-[#F7F9FC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#142C4F]/20"
          >
            <option value="">All administrators</option>
            {actorOptions.map((actor) => (
              <option key={actor} value={actor}>
                {actor}
              </option>
            ))}
          </select>

          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            aria-label="Filter by action type"
            className="w-full px-3 py-2 text-xs bg-[#F7F9FC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#142C4F]/20"
          >
            <option value="">All actions</option>
            {actionOptions.map((action) => (
              <option key={action} value={action}>
                {action}
              </option>
            ))}
          </select>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            aria-label="Filter by role"
            className="w-full px-3 py-2 text-xs bg-[#F7F9FC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#142C4F]/20"
          >
            <option value="">All roles</option>
            {roleOptions.map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          {logs.length === 0
            ? 'No audit entries recorded yet.'
            : 'No audit entries match the current filters.'}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#F7F9FC] dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800 text-left text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4 font-semibold whitespace-nowrap">Timestamp</th>
                <th className="py-2.5 px-4 font-semibold whitespace-nowrap">Action</th>
                <th className="py-2.5 px-4 font-semibold whitespace-nowrap">Actor</th>
                <th className="py-2.5 px-4 font-semibold whitespace-nowrap">Role</th>
                <th className="py-2.5 px-4 font-semibold whitespace-nowrap">Target</th>
                <th className="py-2.5 px-4 font-semibold">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((l) => (
                <tr key={l.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition-colors">
                  <td className="py-2.5 px-4 font-mono-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {formatAuditDate(l.createdAt)}
                  </td>
                  <td className="py-2.5 px-4 font-mono-nums font-semibold text-[#142C4F] dark:text-[#F2B93B] whitespace-nowrap">
                    {l.action}
                  </td>
                  <td className="py-2.5 px-4 text-slate-800 dark:text-slate-200 whitespace-nowrap">
                    {l.actorEmail}
                  </td>
                  <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {l.actorRole}
                  </td>
                  <td className="py-2.5 px-4 font-mono-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {l.targetType}
                    {l.targetId ? `:${l.targetId.slice(0, 10)}` : ''}
                  </td>
                  <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300 min-w-[240px]">
                    <div>{l.summary}</div>
                    {(l.previousValue || l.newValue) && (
                      <div className="mt-1 inline-flex flex-wrap items-center gap-1.5 text-[10px] font-mono-nums">
                        {l.previousValue && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                            {l.previousValue}
                          </span>
                        )}
                        {l.previousValue && l.newValue && <span className="text-slate-400">→</span>}
                        {l.newValue && (
                          <span className="px-1.5 py-0.5 rounded bg-[#142C4F]/10 dark:bg-[#F2B93B]/15 text-[#142C4F] dark:text-[#F2B93B] font-semibold">
                            {l.newValue}
                          </span>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
