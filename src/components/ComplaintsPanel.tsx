import React, { useState } from 'react';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  AlertCircle,
  CheckCircle2,
  Flag,
  Lock,
  MessageSquareWarning,
  UserPlus,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { db } from '../firebase';
import type {
  AdminRole,
  AgencyComplaint,
  ComplaintCategory,
  ComplaintNote,
  ComplaintStatus,
  MatchAgreement,
} from '../types';
import { createNotification, writeAuditLog } from '../utils/agencyActions';
import { generateSafeId } from '../utils/fileUpload';
import { getEffectiveAssignmentRef } from '../utils/commission';
import { sendTelegramAlert } from '../utils/telegramAlert';

interface ComplaintsPanelProps {
  user: User;
  mode: 'user' | 'admin';
  adminRole?: AdminRole;
  canManage?: boolean;
  complaints: AgencyComplaint[];
  complaintNotes?: ComplaintNote[];
  myMatches?: MatchAgreement[];
  defaultReporterRole?: 'parent' | 'tutor';
  onRequestReplacement?: (parentRequestId: string, complaintId: string) => void;
  onRefresh: () => void;
}

const STATUS_CLASS: Record<ComplaintStatus, string> = {
  open: 'bg-rose-50 dark:bg-rose-950/45 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800',
  submitted: 'bg-rose-50 dark:bg-rose-950/45 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800',
  under_review: 'bg-amber-50 dark:bg-amber-950/45 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  under_investigation: 'bg-amber-50 dark:bg-amber-950/45 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  awaiting_response: 'bg-sky-50 dark:bg-sky-950/45 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-800',
  resolved: 'bg-emerald-50 dark:bg-emerald-950/45 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  rejected: 'bg-red-50 dark:bg-red-950/45 text-red-800 dark:text-red-300 border-red-200 dark:border-red-800',
  closed: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700',
};

const STATUS_LABEL: Record<ComplaintStatus, string> = {
  open: 'Open',
  submitted: 'Submitted',
  under_review: 'Under Review',
  under_investigation: 'Under Investigation',
  awaiting_response: 'Awaiting Response',
  resolved: 'Resolved',
  rejected: 'Rejected',
  closed: 'Closed',
};

const CATEGORY_LABEL: Record<ComplaintCategory, string> = {
  tutor_replacement: 'Tutor Replacement Request',
  attendance: 'Teacher Attendance Problem',
  teaching_quality: 'Teaching Quality Concern',
  parent_issue: 'Parent-Related Problem',
  assignment_change: 'Assignment Change Request',
  schedule: 'Scheduling Conflict',
  payment: 'Payment / Commission Inquiry',
  behavior_safety: 'Behavior / Safety Concern',
  other: 'Other Issue',
};

function formatNoteTime(raw: unknown): string {
  if (!raw) return '';
  try {
    if (typeof raw === 'object' && raw !== null && 'toDate' in raw && typeof (raw as { toDate: () => Date }).toDate === 'function') {
      return (raw as { toDate: () => Date }).toDate().toISOString().slice(0, 16).replace('T', ' ');
    }
  } catch {
    // ignore
  }
  return '';
}

export const ComplaintsPanel: React.FC<ComplaintsPanelProps> = ({
  user,
  mode,
  adminRole = 'admin',
  canManage = false,
  complaints,
  complaintNotes = [],
  myMatches = [],
  defaultReporterRole = 'parent',
  onRequestReplacement,
  onRefresh,
}) => {
  const [matchId, setMatchId] = useState(myMatches[0]?.id || '');
  const [category, setCategory] = useState<ComplaintCategory>('tutor_replacement');
  const [reporterRole, setReporterRole] = useState<'parent' | 'tutor'>(defaultReporterRole);
  const [subject, setSubject] = useState('');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [draftResponses, setDraftResponses] = useState<Record<string, { status: ComplaintStatus; text: string }>>({});
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (subject.trim().length < 3 || details.trim().length < 10) {
      setMsg({ type: 'err', text: 'Please enter a subject (3+ chars) and details (10+ chars).' });
      return;
    }
    setBusy(true);
    setMsg(null);
    const id = generateSafeId('cmp');
    const selectedMatch = myMatches.find((m) => m.id === matchId);
    try {
      await setDoc(doc(db, 'complaints', id), {
        ownerId: user.uid,
        reporterName: (user.displayName || user.email?.split('@')[0] || 'User').slice(0, 100),
        reporterRole,
        matchId: selectedMatch?.id || '',
        assignmentRef: selectedMatch ? getEffectiveAssignmentRef(selectedMatch) : '',
        category,
        subject: subject.trim().slice(0, 160),
        details: details.trim().slice(0, 1500),
        status: 'submitted',
        adminResponse: '',
        handledByUid: '',
        handledByEmail: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void sendTelegramAlert(user, 'complaint_submitted', {
        reporterRole,
        category,
        subject: subject.trim().slice(0, 100),
      });
      setSubject('');
      setDetails('');
      setMsg({ type: 'ok', text: 'Report submitted to agency administrators for review.' });
      onRefresh();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Failed to submit report.' });
    } finally {
      setBusy(false);
    }
  };

  const handleUpdate = async (c: AgencyComplaint) => {
    if (!canManage) return;
    const draft = draftResponses[c.id] || { status: c.status, text: c.adminResponse || '' };
    setBusy(true);
    setMsg(null);
    try {
      await updateDoc(doc(db, 'complaints', c.id), {
        status: draft.status,
        adminResponse: draft.text.trim().slice(0, 800),
        handledByUid: user.uid,
        handledByEmail: (user.email || '').slice(0, 120),
        updatedAt: serverTimestamp(),
      });

      await createNotification(db, {
        recipientUid: c.ownerId,
        title: `Update on Report: ${c.subject}`,
        message: `Status changed to ${STATUS_LABEL[draft.status]}.${draft.text.trim() ? ` Admin response: ${draft.text.trim()}` : ''}`,
        category: 'complaint',
        relatedId: c.id,
        createdByUid: user.uid,
      });

      await writeAuditLog(db, {
        actorUid: user.uid,
        actorEmail: user.email || '',
        actorRole: adminRole,
        action: 'update_complaint',
        targetType: 'complaints',
        targetId: c.id,
        summary: `Updated complaint "${c.subject}" to ${STATUS_LABEL[draft.status]}.`,
        previousValue: c.status,
        newValue: draft.status,
      });

      setMsg({ type: 'ok', text: `Updated report "${c.subject}".` });
      onRefresh();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Failed to update report.' });
    } finally {
      setBusy(false);
    }
  };

  const handleAddPrivateNote = async (c: AgencyComplaint) => {
    if (!canManage || mode !== 'admin') return;
    const noteText = (noteDrafts[c.id] || '').trim();
    if (!noteText) return;
    setBusy(true);
    setMsg(null);
    const noteId = generateSafeId('cnote');
    const authorEmail = (user.email || 'admin@birhan.local').slice(0, 120);
    try {
      await setDoc(doc(db, 'complaintNotes', noteId), {
        complaintId: c.id,
        authorUid: user.uid,
        authorEmail,
        authorRole: adminRole,
        note: noteText.slice(0, 1000),
        createdAt: serverTimestamp(),
      });

      await writeAuditLog(db, {
        actorUid: user.uid,
        actorEmail: authorEmail,
        actorRole: adminRole,
        action: 'add_complaint_note',
        targetType: 'complaintNotes',
        targetId: noteId,
        summary: `Added private investigation note on complaint "${c.subject}".`,
      });

      setNoteDrafts((prev) => ({ ...prev, [c.id]: '' }));
      setMsg({ type: 'ok', text: 'Private admin investigation note saved (hidden from parents/teachers).' });
      onRefresh();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Failed to save private note.' });
    } finally {
      setBusy(false);
    }
  };

  const handleAssignReplacement = async (c: AgencyComplaint) => {
    if (!canManage || mode !== 'admin' || !c.matchId) return;
    const linkedMatch = myMatches.find((m) => m.id === c.matchId);
    if (!linkedMatch) return;
    setBusy(true);
    setMsg(null);
    try {
      await updateDoc(doc(db, 'matchAgreements', linkedMatch.id), {
        workflowStatus: 'teacher_replacement_requested',
        updatedAt: serverTimestamp(),
      });

      await writeAuditLog(db, {
        actorUid: user.uid,
        actorEmail: user.email || '',
        actorRole: adminRole,
        action: 'request_replacement_tutor',
        targetType: 'matchAgreements',
        targetId: linkedMatch.id,
        summary: `Flagged ${getEffectiveAssignmentRef(linkedMatch)} for replacement tutor from complaint "${c.subject}".`,
        previousValue: linkedMatch.workflowStatus || 'active',
        newValue: 'teacher_replacement_requested',
      });

      onRefresh();
      onRequestReplacement?.(linkedMatch.parentRequestId, c.id);
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Could not initiate replacement.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {mode === 'user' && (
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
            <Flag className="w-4 h-4 text-rose-600" />
            <span>Submit Complaint / Request Tutor Replacement</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={reporterRole}
              onChange={(e) => setReporterRole(e.target.value as 'parent' | 'tutor')}
              className="px-3 py-2 text-xs bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl"
            >
              <option value="parent">I am a Parent</option>
              <option value="tutor">I am a Teacher</option>
            </select>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
              className="px-3 py-2 text-xs bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl"
            >
              {Object.entries(CATEGORY_LABEL).map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
            <select
              value={matchId}
              onChange={(e) => setMatchId(e.target.value)}
              className="px-3 py-2 text-xs bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl"
            >
              <option value="">General (no assignment)</option>
              {myMatches.map((m) => (
                <option key={m.id} value={m.id}>
                  {getEffectiveAssignmentRef(m)} · {m.studentName}
                </option>
              ))}
            </select>
          </div>
          <input
            type="text"
            required
            maxLength={160}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Brief subject (e.g. Request replacement tutor for Mathematics)"
            className="w-full px-3 py-2 text-xs bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl"
          />
          <textarea
            rows={3}
            required
            maxLength={1500}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="Describe what happened clearly so our Monitoring & Support Admin can act promptly..."
            className="w-full px-3 py-2 text-xs bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#1D4ED8] text-white hover:bg-[#1E40AF] disabled:opacity-50"
            >
              {busy ? 'Submitting...' : 'Submit Report to Admin'}
            </button>
          </div>
        </form>
      )}

      {msg && (
        <div
          className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
            msg.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
          }`}
        >
          {msg.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{msg.text}</span>
        </div>
      )}

      <div className="space-y-3">
        {complaints.length === 0 ? (
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            <MessageSquareWarning className="w-7 h-7 mx-auto mb-2 opacity-35" />
            No complaints or replacement requests submitted yet.
          </div>
        ) : (
          complaints.map((c) => {
            const draft = draftResponses[c.id] || { status: c.status, text: c.adminResponse || '' };
            const privateNotes = complaintNotes.filter((n) => n.complaintId === c.id);
            const linkedMatch = c.matchId ? myMatches.find((m) => m.id === c.matchId) : undefined;
            const showReplacementBtn =
              mode === 'admin' &&
              canManage &&
              linkedMatch &&
              (c.category === 'tutor_replacement' || c.category === 'assignment_change');

            return (
              <div
                key={c.id}
                className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100">{c.subject}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {c.reporterName} ({c.reporterRole}) · {CATEGORY_LABEL[c.category] || c.category.replace('_', ' ')}
                      {c.assignmentRef ? ` · Ref: ${c.assignmentRef}` : ''}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${
                      STATUS_CLASS[c.status] || STATUS_CLASS.open
                    }`}
                  >
                    {STATUS_LABEL[c.status] || c.status.replace('_', ' ')}
                  </span>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">{c.details}</p>

                {c.adminResponse && mode === 'user' && (
                  <div className="p-3 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 text-xs text-slate-800 dark:text-slate-200">
                    <strong>Admin Response:</strong> {c.adminResponse}
                  </div>
                )}

                {mode === 'admin' && canManage && (
                  <>
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
                      <select
                        value={draft.status}
                        onChange={(e) =>
                          setDraftResponses((prev) => ({
                            ...prev,
                            [c.id]: { ...draft, status: e.target.value as ComplaintStatus },
                          }))
                        }
                        className="px-2.5 py-1.5 text-xs bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg"
                      >
                        <option value="submitted">Submitted</option>
                        <option value="open">Open (Legacy)</option>
                        <option value="under_investigation">Under Investigation</option>
                        <option value="under_review">Under Review (Legacy)</option>
                        <option value="awaiting_response">Awaiting Response</option>
                        <option value="resolved">Resolved</option>
                        <option value="rejected">Rejected</option>
                        <option value="closed">Closed</option>
                      </select>
                      <input
                        type="text"
                        maxLength={800}
                        value={draft.text}
                        onChange={(e) =>
                          setDraftResponses((prev) => ({
                            ...prev,
                            [c.id]: { ...draft, text: e.target.value },
                          }))
                        }
                        placeholder="Public admin response (visible to reporter)..."
                        className="flex-1 min-w-[200px] px-3 py-1.5 text-xs bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleUpdate(c)}
                        className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#1D4ED8] text-white hover:bg-[#1E40AF] disabled:opacity-50"
                      >
                        Save Update
                      </button>
                      {showReplacementBtn && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleAssignReplacement(c)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Assign Replacement Teacher</span>
                        </button>
                      )}
                    </div>

                    {/* Isolated Admin-Only Private Investigation Notes */}
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0B1120] p-3 space-y-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-300">
                        <Lock className="w-3 h-3 text-slate-500" />
                        <span>Private Admin Investigation Notes ({privateNotes.length}) — Never visible to users</span>
                      </div>
                      {privateNotes.length > 0 && (
                        <div className="space-y-1.5">
                          {privateNotes.map((n) => (
                            <div
                              key={n.id}
                              className="text-[11px] rounded-lg bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 px-2.5 py-1.5"
                            >
                              <div className="text-slate-800 dark:text-slate-200">{n.note}</div>
                              <div className="text-[10px] text-slate-400 mt-0.5">
                                {n.authorEmail} ({n.authorRole}) {formatNoteTime(n.createdAt) ? `· ${formatNoteTime(n.createdAt)}` : ''}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          maxLength={1000}
                          value={noteDrafts[c.id] || ''}
                          onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))}
                          placeholder="Add confidential investigation note..."
                          className="flex-1 px-2.5 py-1.5 text-[11px] bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 rounded-lg"
                        />
                        <button
                          type="button"
                          disabled={busy || !(noteDrafts[c.id] || '').trim()}
                          onClick={() => handleAddPrivateNote(c)}
                          className="px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-800 dark:bg-slate-700 text-white hover:bg-slate-700 disabled:opacity-40"
                        >
                          Add Note
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
