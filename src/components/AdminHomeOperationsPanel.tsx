import React, { useMemo, useState } from 'react';
import {
  CalendarCheck2,
  CalendarClock,
  Download,
  GraduationCap,
  Search,
  Users,
} from 'lucide-react';
import type {
  AttendanceStatus,
  MatchAgreement,
  ParentRequest,
  SessionLog,
  TutorProfile,
} from '../types';
import { downloadCsv } from '../utils/csvExport';
import { PaginationBar } from './PaginationBar';

interface AdminHomeOperationsPanelProps {
  allParents: ParentRequest[];
  allTutors: TutorProfile[];
  allMatches: MatchAgreement[];
  allSessionLogs: SessionLog[];
}

type SubView = 'students' | 'attendance' | 'schedules';

const STATUS_BADGE: Record<string, string> = {
  open: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  matched: 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800',
  pending_review: 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  closed: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  present: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  late: 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  absent: 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800',
  cancelled: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700',
};

export const AdminHomeOperationsPanel: React.FC<AdminHomeOperationsPanelProps> = ({
  allParents,
  allTutors,
  allMatches,
  allSessionLogs,
}) => {
  const [subView, setSubView] = useState<SubView>('students');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const realParents = useMemo(() => allParents.filter((p) => !p.isSample), [allParents]);
  const realTutors = useMemo(() => allTutors.filter((t) => !t.isSample), [allTutors]);

  // KPIs
  const metrics = useMemo(() => {
    const activeHomeMatches = allMatches.filter(
      (m) => m.status === 'approved' && m.tutoringMethod !== 'online'
    );
    const scheduledSessions = allSessionLogs.filter((l) => l.attendanceStatus !== 'cancelled');
    const attended = scheduledSessions.filter(
      (l) => !l.attendanceStatus || l.attendanceStatus === 'present' || l.attendanceStatus === 'late'
    ).length;
    const attendanceRate =
      scheduledSessions.length > 0 ? Math.round((attended / scheduledSessions.length) * 100) : null;
    const confirmedHours = allSessionLogs
      .filter((l) => l.parentConfirmed && l.attendanceStatus !== 'absent' && l.attendanceStatus !== 'cancelled')
      .reduce((sum, l) => sum + (Number(l.hours) || 0), 0);
    const progressReportsCount = allSessionLogs.filter((l) => Boolean(l.progressNote)).length;
    return {
      totalStudents: realParents.length,
      activeHomeMatches: activeHomeMatches.length,
      totalTutors: realTutors.filter((t) => t.status === 'approved').length,
      attendanceRate,
      confirmedHours,
      progressReportsCount,
    };
  }, [realParents, realTutors, allMatches, allSessionLogs]);

  // Filtered rows
  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return realParents.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.studentName.toLowerCase().includes(q) ||
        p.parentFirstName.toLowerCase().includes(q) ||
        p.gradeLevel.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q) ||
        p.village.toLowerCase().includes(q) ||
        p.subjects.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [realParents, search, statusFilter]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...allSessionLogs]
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter((l) => {
        const eff: AttendanceStatus = l.attendanceStatus || 'present';
        if (statusFilter !== 'all' && statusFilter !== 'unconfirmed' && eff !== statusFilter) return false;
        if (statusFilter === 'unconfirmed' && l.parentConfirmed) return false;
        if (!q) return true;
        return (
          l.studentName.toLowerCase().includes(q) ||
          l.tutorDisplayName.toLowerCase().includes(q) ||
          l.topicNote.toLowerCase().includes(q) ||
          (l.progressNote || '').toLowerCase().includes(q) ||
          l.date.includes(q)
        );
      });
  }, [allSessionLogs, search, statusFilter]);

  const filteredSchedules = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allMatches
      .filter((m) => m.status === 'approved')
      .filter((m) => {
        if (!q) return true;
        return (
          m.studentName.toLowerCase().includes(q) ||
          m.tutorDisplayName.toLowerCase().includes(q) ||
          m.parentDisplayName.toLowerCase().includes(q) ||
          m.gradeLevel.toLowerCase().includes(q) ||
          m.village.toLowerCase().includes(q) ||
          (m.classDays || []).join(' ').toLowerCase().includes(q)
        );
      });
  }, [allMatches, search]);

  const currentListLen =
    subView === 'students'
      ? filteredStudents.length
      : subView === 'attendance'
      ? filteredLogs.length
      : filteredSchedules.length;

  const safePage = Math.min(page, Math.max(1, Math.ceil(currentListLen / pageSize)));
  const sliceStart = (safePage - 1) * pageSize;

  const handleExportActivityReport = () => {
    const today = new Date().toISOString().slice(0, 10);
    if (subView === 'students') {
      downloadCsv(
        `birhan-home-students-${today}.csv`,
        ['Student', 'Parent', 'Grade', 'Subjects', 'City', 'Neighborhood', 'Mode', 'Preferred Days', 'Time Slot', 'Status'],
        filteredStudents.map((p) => [
          p.studentName,
          p.parentFirstName,
          p.gradeLevel,
          p.subjects.join('; '),
          p.city,
          p.village,
          p.tutoringMethod || 'home',
          (p.preferredDays || []).join(', '),
          p.preferredTimeSlot || p.scheduleNote || '',
          p.status,
        ])
      );
    } else if (subView === 'attendance') {
      downloadCsv(
        `birhan-home-attendance-${today}.csv`,
        ['Date', 'Student', 'Tutor', 'Attendance', 'Homework', 'Hours', 'Confirmed', 'Topic', 'Progress Note'],
        filteredLogs.map((l) => [
          l.date,
          l.studentName,
          l.tutorDisplayName,
          l.attendanceStatus || 'present',
          l.homeworkStatus || 'none',
          l.hours,
          l.parentConfirmed ? 'Yes' : 'Pending',
          l.topicNote,
          l.progressNote || '',
        ])
      );
    } else {
      downloadCsv(
        `birhan-home-schedules-${today}.csv`,
        ['Student', 'Parent', 'Tutor', 'Grade', 'Location', 'Class Days', 'Class Time', 'Rate (ETB/hr)', 'Mode'],
        filteredSchedules.map((m) => [
          m.studentName,
          m.parentDisplayName,
          m.tutorDisplayName,
          m.gradeLevel,
          m.village,
          (m.classDays || []).join(', '),
          m.classTime || '',
          m.agreedHourlyRate,
          m.tutoringMethod || 'home',
        ])
      );
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Overview */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Parent-Managed Students</div>
          <div className="mt-1 font-display text-2xl font-bold font-mono-nums text-[#142C4F] dark:text-white">
            {metrics.totalStudents}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {metrics.activeHomeMatches} active home matches
          </div>
        </div>
        <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Approved Tutors</div>
          <div className="mt-1 font-display text-2xl font-bold font-mono-nums text-[#142C4F] dark:text-white">
            {metrics.totalTutors}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">ID &amp; CV verified</div>
        </div>
        <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Attendance Rate</div>
          <div className="mt-1 font-display text-2xl font-bold font-mono-nums text-emerald-700 dark:text-emerald-400">
            {metrics.attendanceRate === null ? '—' : `${metrics.attendanceRate}%`}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {metrics.confirmedHours} confirmed hrs
          </div>
        </div>
        <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Progress Notes Logged</div>
          <div className="mt-1 font-display text-2xl font-bold font-mono-nums text-[#142C4F] dark:text-white">
            {metrics.progressReportsCount}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            across {allSessionLogs.length} sessions
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        {/* Header Toolbar */}
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
              {(
                [
                  { id: 'students', label: `Student Records (${realParents.length})`, icon: GraduationCap },
                  { id: 'attendance', label: `Attendance & Progress (${allSessionLogs.length})`, icon: CalendarCheck2 },
                  { id: 'schedules', label: `Active Schedules (${filteredSchedules.length})`, icon: CalendarClock },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setSubView(id);
                    setStatusFilter('all');
                    setPage(1);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    subView === id
                      ? 'bg-white dark:bg-[#111827] text-[#142C4F] dark:text-[#F2B93B] shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleExportActivityReport}
              disabled={currentListLen === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl bg-[#142C4F] hover:bg-[#0B1F3A] text-white disabled:opacity-45"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Activity Report (CSV)</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={
                  subView === 'students'
                    ? 'Search student, parent, grade, subject, city...'
                    : subView === 'attendance'
                    ? 'Search student, tutor, topic, date...'
                    : 'Search student, tutor, neighborhood, day...'
                }
                className="w-full pl-8 pr-3 py-2 text-xs bg-[#F7F9FC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl"
              />
            </div>

            {subView === 'students' && (
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="px-3 py-2 text-xs bg-[#F7F9FC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl"
              >
                <option value="all">All statuses</option>
                <option value="pending_review">Pending Review</option>
                <option value="open">Open</option>
                <option value="matched">Matched</option>
                <option value="closed">Closed</option>
              </select>
            )}

            {subView === 'attendance' && (
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="px-3 py-2 text-xs bg-[#F7F9FC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl"
              >
                <option value="all">All records</option>
                <option value="present">Present</option>
                <option value="late">Late</option>
                <option value="absent">Absent</option>
                <option value="cancelled">Cancelled</option>
                <option value="unconfirmed">Awaiting Parent Confirmation</option>
              </select>
            )}
          </div>
        </div>

        {/* Table Content */}
        {subView === 'students' && (
          filteredStudents.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No student records match your current search or filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-[#F7F9FC] dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800 text-left text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-4 font-semibold">Student</th>
                    <th className="py-2.5 px-4 font-semibold">Parent Account</th>
                    <th className="py-2.5 px-4 font-semibold">Grade &amp; Subjects</th>
                    <th className="py-2.5 px-4 font-semibold">Location &amp; Schedule</th>
                    <th className="py-2.5 px-4 font-semibold">Assigned Tutor</th>
                    <th className="py-2.5 px-4 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredStudents.slice(sliceStart, sliceStart + pageSize).map((p) => {
                    const match = allMatches.find((m) => m.parentRequestId === p.id && m.status === 'approved');
                    return (
                      <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                        <td className="py-2.5 px-4 font-bold text-slate-900 dark:text-slate-100">{p.studentName}</td>
                        <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">{p.parentFirstName}</td>
                        <td className="py-2.5 px-4">
                          <div className="font-semibold text-slate-800 dark:text-slate-200">{p.gradeLevel}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">{p.subjects.join(', ')}</div>
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="text-slate-700 dark:text-slate-300">{p.city} — {p.village}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {(p.preferredDays || []).length > 0 ? p.preferredDays!.join(', ') : p.scheduleNote || 'Flexible'}
                          </div>
                        </td>
                        <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">
                          {match ? match.tutorDisplayName : <span className="text-slate-400">Unassigned</span>}
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <span className={`px-2 py-0.5 text-[11px] font-semibold rounded border ${STATUS_BADGE[p.status] || STATUS_BADGE.closed}`}>
                            {p.status.replace('_', ' ')}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        )}

        {subView === 'attendance' && (
          filteredLogs.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No attendance or progress records match your current filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-[#F7F9FC] dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800 text-left text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-4 font-semibold">Date</th>
                    <th className="py-2.5 px-4 font-semibold">Student / Tutor</th>
                    <th className="py-2.5 px-4 font-semibold">Attendance</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Hours</th>
                    <th className="py-2.5 px-4 font-semibold">Topic &amp; Progress Report</th>
                    <th className="py-2.5 px-4 font-semibold">Parent Confirm</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredLogs.slice(sliceStart, sliceStart + pageSize).map((l) => {
                    const st: AttendanceStatus = l.attendanceStatus || 'present';
                    return (
                      <tr key={l.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                        <td className="py-2.5 px-4 font-mono-nums whitespace-nowrap text-slate-700 dark:text-slate-300">{l.date}</td>
                        <td className="py-2.5 px-4">
                          <div className="font-bold text-slate-900 dark:text-slate-100">{l.studentName}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">{l.tutorDisplayName}</div>
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <span className={`px-2 py-0.5 text-[11px] font-semibold rounded border capitalize ${STATUS_BADGE[st]}`}>
                            {st}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-nums font-semibold text-slate-800 dark:text-slate-200">{l.hours}</td>
                        <td className="py-2.5 px-4 max-w-[300px]">
                          <div className="text-slate-800 dark:text-slate-200">{l.topicNote}</div>
                          {l.progressNote && (
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 italic mt-0.5">
                              Progress: {l.progressNote}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <span className={l.parentConfirmed ? 'text-emerald-700 dark:text-emerald-400 font-semibold' : 'text-amber-700 dark:text-amber-400 font-medium'}>
                            {l.parentConfirmed ? 'Confirmed' : 'Pending'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        )}

        {subView === 'schedules' && (
          filteredSchedules.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No active tutoring schedules found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-[#F7F9FC] dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800 text-left text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-4 font-semibold">Student</th>
                    <th className="py-2.5 px-4 font-semibold">Tutor</th>
                    <th className="py-2.5 px-4 font-semibold">Location &amp; Mode</th>
                    <th className="py-2.5 px-4 font-semibold">Scheduled Days</th>
                    <th className="py-2.5 px-4 font-semibold">Time</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredSchedules.slice(sliceStart, sliceStart + pageSize).map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                      <td className="py-2.5 px-4">
                        <div className="font-bold text-slate-900 dark:text-slate-100">{m.studentName}</div>
                        <div className="text-[11px] text-slate-500">{m.gradeLevel}</div>
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-800 dark:text-slate-200">{m.tutorDisplayName}</td>
                      <td className="py-2.5 px-4">
                        <div className="text-slate-700 dark:text-slate-300">{m.village}</div>
                        <div className="text-[11px] text-slate-500 capitalize">{m.tutoringMethod || 'home'} tutoring</div>
                      </td>
                      <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">
                        {(m.classDays || []).length > 0 ? m.classDays!.join(', ') : <span className="text-slate-400">Not set</span>}
                      </td>
                      <td className="py-2.5 px-4 font-mono-nums text-slate-700 dark:text-slate-300">
                        {m.classTime || <span className="text-slate-400">—</span>}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono-nums font-semibold text-[#142C4F] dark:text-[#F2B93B]">
                        {m.agreedHourlyRate} ETB/hr
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}

        <PaginationBar
          totalItems={currentListLen}
          page={safePage}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          label={subView}
        />
      </div>

      <p className="text-[11px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
        <Users className="w-3.5 h-3.5" />
        <span>All student records are managed under their parent accounts—no separate student login exists.</span>
      </p>
    </div>
  );
};
