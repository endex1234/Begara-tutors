import React, { useMemo, useState } from 'react';
import { History, Search } from 'lucide-react';
import type { AuditLogEntry } from '../types';

interface AuditLogPanelProps {
  logs: AuditLogEntry[];
}

export const AuditLogPanel: React.FC<AuditLogPanelProps> = ({ logs }) => {
  const [term, setTerm] = useState('');

  const filtered = useMemo(() => {
    const q = term.trim().toLowerCase();
    return logs.filter((l) => {
      if (!q) return true;
      return (
        l.action.toLowerCase().includes(q) ||
        l.actorEmail.toLowerCase().includes(q) ||
        l.summary.toLowerCase().includes(q) ||
        l.targetId.toLowerCase().includes(q)
      );
    });
  }, [logs, term]);

  return (
    <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden">
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
            <History className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400" />
            Immutable Admin Audit Log
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Append-only security record (cannot be edited or deleted).
          </p>
        </div>
        <div className="relative min-w-[220px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Filter logs..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          No audit entries recorded yet.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#F8FAFC] dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800 text-left text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4 font-semibold">Action</th>
                <th className="py-2.5 px-4 font-semibold">Actor</th>
                <th className="py-2.5 px-4 font-semibold">Role</th>
                <th className="py-2.5 px-4 font-semibold">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((l) => (
                <tr key={l.id}>
                  <td className="py-2.5 px-4 font-mono-nums font-semibold text-[#1D4ED8] dark:text-blue-400 whitespace-nowrap">
                    {l.action}
                  </td>
                  <td className="py-2.5 px-4 text-slate-800 dark:text-slate-200 whitespace-nowrap">
                    {l.actorEmail}
                  </td>
                  <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {l.actorRole}
                  </td>
                  <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">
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
                          <span className="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 text-[#1D4ED8] dark:text-blue-300 font-semibold">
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
