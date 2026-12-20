import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  ArrowLeft,
  Lock,
  MessageSquare,
  Send,
  ShieldCheck,
  Trash2,
  UserCheck,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { type TranslationDict } from '../i18n/translations';
import {
  type ChatMessage,
  type ChatSenderRole,
  type ChatTarget,
  type Language,
  type ParentRequest,
  type SupportThread,
  type TutorProfile,
} from '../types';
import { generateSafeId } from '../utils/fileUpload';

interface ChatSectionProps {
  t: TranslationDict;
  lang: Language;
  user: User | null;
  isAdmin: boolean;
  myParentRequests: ParentRequest[];
  myTutorProfiles: TutorProfile[];
  allParents: ParentRequest[];
  allTutors: TutorProfile[];
  initialTarget: ChatTarget | null;
  onSignIn: () => void;
  onBack?: () => void;
}

function formatMessageTime(ts: unknown): string {
  if (!ts) return 'Sending...';
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts) {
    const d = (ts as { toDate: () => Date }).toDate();
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return '';
}

export const ChatSection: React.FC<ChatSectionProps> = ({
  t,
  user,
  isAdmin,
  myParentRequests,
  myTutorProfiles,
  allParents,
  allTutors,
  initialTarget,
  onSignIn,
  onBack,
}) => {
  const [selectedTarget, setSelectedTarget] = useState<ChatTarget | null>(initialTarget);
  const [supportThreads, setSupportThreads] = useState<SupportThread[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [draftText, setDraftText] = useState('');
  const [sending, setSending] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [recipientPickUid, setRecipientPickUid] = useState('');
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialTarget) {
      setSelectedTarget(initialTarget);
    }
    try {
      const prefill = sessionStorage.getItem('birhan_chat_prefill');
      if (prefill) {
        setDraftText(prefill.slice(0, 1200));
        sessionStorage.removeItem('birhan_chat_prefill');
      }
    } catch {
      // Ignore storage errors
    }
  }, [initialTarget]);

  // Default selection when logged in: Coordinator Support ONLY
  useEffect(() => {
    if (!user || !user.emailVerified) {
      setSelectedTarget(null);
      return;
    }
    if (!selectedTarget) {
      if (initialTarget) {
        setSelectedTarget(initialTarget);
        return;
      }
      if (isAdmin) {
        if (supportThreads.length > 0) {
          setSelectedTarget({
            kind: 'support',
            threadId: supportThreads[0].id,
            userDisplayName: supportThreads[0].userDisplayName,
            userRole: supportThreads[0].userRole,
          });
        }
      } else {
        setSelectedTarget({
          kind: 'support',
          threadId: user.uid,
          userDisplayName: user.displayName || user.email?.split('@')[0] || 'Member',
          userRole: myTutorProfiles.length > 0 && myParentRequests.length === 0 ? 'tutor' : 'parent',
        });
      }
    }
  }, [
    user,
    isAdmin,
    selectedTarget,
    initialTarget,
    supportThreads,
    myTutorProfiles.length,
    myParentRequests.length,
  ]);

  // Listen for supportThreads (Admin lists up to 60; regular user watches only their own thread doc)
  useEffect(() => {
    if (!user || !user.emailVerified) {
      setSupportThreads([]);
      return;
    }

    if (isAdmin) {
      const q = query(
        collection(db, 'supportThreads'),
        orderBy('updatedAt', 'desc'),
        limit(60)
      );
      const unsub = onSnapshot(
        q,
        (snap) => {
          setSupportThreads(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<SupportThread, 'id'>),
            }))
          );
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, 'supportThreads');
        }
      );
      return () => unsub();
    }

    const unsub = onSnapshot(
      doc(db, 'supportThreads', user.uid),
      (snap) => {
        if (snap.exists()) {
          setSupportThreads([
            {
              id: snap.id,
              ...(snap.data() as Omit<SupportThread, 'id'>),
            },
          ]);
        } else {
          setSupportThreads([]);
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, `supportThreads/${user.uid}`);
      }
    );
    return () => unsub();
  }, [user, isAdmin]);

  // Subscribe to real-time messages in active Coordinator Support thread
  useEffect(() => {
    if (!user || !user.emailVerified || !selectedTarget) {
      setMessages([]);
      return;
    }

    // Non-admins can ONLY access their own threadId == user.uid
    if (!isAdmin && selectedTarget.threadId !== user.uid) {
      setMessages([]);
      return;
    }

    setLoadingMessages(true);
    setActionError(null);
    setConfirmDeleteId(null);

    const path = `supportThreads/${selectedTarget.threadId}/messages`;
    const colRef = collection(db, 'supportThreads', selectedTarget.threadId, 'messages');
    const q = query(colRef, orderBy('createdAt', 'desc'), limit(100));

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ChatMessage, 'id'>),
          }))
          .reverse();
        setMessages(list);
        setLoadingMessages(false);
      },
      (err) => {
        setLoadingMessages(false);
        handleFirestoreError(err, OperationType.LIST, path);
      }
    );

    return () => unsub();
  }, [user, isAdmin, selectedTarget?.threadId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const knownContactsForAdmin = useMemo(() => {
    if (!isAdmin) return [];
    const map = new Map<
      string,
      { uid: string; label: string; role: 'parent' | 'tutor' }
    >();
    allParents.forEach((p) => {
      if (p.ownerId && !p.ownerId.startsWith('sample_')) {
        map.set(p.ownerId, {
          uid: p.ownerId,
          label: `${p.parentFirstName} (Parent · ${p.studentName})`,
          role: 'parent',
        });
      }
    });
    allTutors.forEach((tut) => {
      if (tut.ownerId && !tut.ownerId.startsWith('sample_')) {
        const existing = map.get(tut.ownerId);
        map.set(tut.ownerId, {
          uid: tut.ownerId,
          label: existing ? `${existing.label} / ${tut.fullName}` : `${tut.fullName} (Tutor)`,
          role: 'tutor',
        });
      }
    });
    return Array.from(map.values());
  }, [isAdmin, allParents, allTutors]);

  const activeSupportMeta =
    selectedTarget
      ? supportThreads.find((th) => th.id === selectedTarget.threadId) || null
      : null;

  const resolveSenderRole = (): ChatSenderRole => {
    if (isAdmin) return 'admin';
    if (myTutorProfiles.length > 0 && myParentRequests.length === 0) return 'tutor';
    return 'parent';
  };

  const resolveSenderName = (role: ChatSenderRole): string => {
    if (!user) return 'Member';
    if (isAdmin) return 'Endalamaw (Coordinator)';
    if (role === 'parent' && myParentRequests[0]?.parentFirstName) {
      return myParentRequests[0].parentFirstName.slice(0, 100);
    }
    if (role === 'tutor' && myTutorProfiles[0]?.fullName) {
      return myTutorProfiles[0].fullName.slice(0, 100);
    }
    return (
      user.displayName ||
      myParentRequests[0]?.parentFirstName ||
      myTutorProfiles[0]?.fullName ||
      user.email?.split('@')[0] ||
      'Member'
    ).slice(0, 100);
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!user || !user.emailVerified || !selectedTarget) return;
    if (!isAdmin && selectedTarget.threadId !== user.uid) return;

    const trimmed = draftText.trim();
    if (!trimmed || sending) return;

    const text = trimmed.slice(0, 1200);
    const msgId = generateSafeId('msg');
    const senderRole = resolveSenderRole();
    const senderName = resolveSenderName(senderRole);
    const threadId = selectedTarget.threadId;

    setSending(true);
    setActionError(null);
    setDraftText('');

    try {
      const batch = writeBatch(db);
      const threadRef = doc(db, 'supportThreads', threadId);
      const msgRef = doc(db, 'supportThreads', threadId, 'messages', msgId);

      const defaultName =
        activeSupportMeta?.userDisplayName ||
        selectedTarget.userDisplayName ||
        (threadId === user.uid
          ? user.displayName || user.email?.split('@')[0] || 'Member'
          : 'Applicant');

      const defaultRole =
        activeSupportMeta?.userRole ||
        selectedTarget.userRole ||
        (myTutorProfiles.length > 0 && myParentRequests.length === 0 ? 'tutor' : 'parent');

      if (activeSupportMeta) {
        batch.update(threadRef, {
          userDisplayName: defaultName.slice(0, 100),
          userRole: defaultRole,
          lastMessageText: text.slice(0, 240),
          lastSenderRole: senderRole,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(threadRef, {
          ownerId: threadId,
          userDisplayName: defaultName.slice(0, 100),
          userRole: defaultRole,
          lastMessageText: text.slice(0, 240),
          lastSenderRole: senderRole,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      batch.set(msgRef, {
        threadId,
        ownerId: threadId,
        senderUid: user.uid,
        senderName,
        senderRole,
        text,
        createdAt: serverTimestamp(),
      });

      await batch.commit();
    } catch (err) {
      setDraftText(trimmed);
      try {
        handleFirestoreError(
          err,
          OperationType.WRITE,
          `supportThreads/${threadId}/messages/${msgId}`
        );
      } catch (wrapped) {
        setActionError(wrapped instanceof Error ? wrapped.message : 'Failed to send message.');
      }
    } finally {
      setSending(false);
    }
  };

  const handleDeleteMessage = async (msg: ChatMessage) => {
    if (!user || !user.emailVerified || !selectedTarget) return;
    const canDelete =
      isAdmin || (msg.senderUid === user.uid && selectedTarget.threadId === user.uid);
    if (!canDelete || deletingId) return;

    const threadId = selectedTarget.threadId;
    setDeletingId(msg.id);
    setActionError(null);

    try {
      await deleteDoc(doc(db, 'supportThreads', threadId, 'messages', msg.id));
      setConfirmDeleteId(null);

      // Update sidebar preview if the deleted message was the latest one
      const isLatest =
        messages.length > 0 && messages[messages.length - 1].id === msg.id;
      if (isLatest && activeSupportMeta) {
        const remaining = messages.filter((m) => m.id !== msg.id);
        const prev = remaining[remaining.length - 1];
        const fallbackUserRole =
          activeSupportMeta.userRole === 'tutor' ? 'tutor' : 'parent';
        const nextSenderRole: ChatSenderRole =
          prev && (isAdmin || prev.senderRole !== 'admin')
            ? prev.senderRole
            : fallbackUserRole;

        try {
          await updateDoc(doc(db, 'supportThreads', threadId), {
            userDisplayName: activeSupportMeta.userDisplayName,
            userRole: activeSupportMeta.userRole,
            lastMessageText: prev ? prev.text.slice(0, 240) : '',
            lastSenderRole: nextSenderRole,
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Best-effort thread preview update
        }
      }
    } catch (err) {
      try {
        handleFirestoreError(
          err,
          OperationType.DELETE,
          `supportThreads/${threadId}/messages/${msg.id}`
        );
      } catch (wrapped) {
        setActionError(wrapped instanceof Error ? wrapped.message : 'Failed to delete message.');
      }
    } finally {
      setDeletingId(null);
    }
  };

  const roleBadge = (role: ChatSenderRole) => {
    if (role === 'admin') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#1D4ED8] text-white">
          <ShieldCheck className="w-3 h-3" />
          <span>{t.chatRoleAdmin}</span>
        </span>
      );
    }
    if (role === 'tutor') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-800 text-white">
          <span>{t.chatRoleTutor}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-100 dark:bg-amber-900/50 text-amber-900 dark:text-amber-200">
        <span>{t.chatRoleParent}</span>
      </span>
    );
  };

  return (
    <section id="messages" className="py-10 lg:py-14 bg-[#F8FAFC] dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {onBack && (
          <div className="pb-6 mb-6 border-b border-slate-200/80 dark:border-slate-800/80">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{t.backToHome}</span>
            </button>
          </div>
        )}

        <div className="space-y-2 mb-6">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 tracking-tight text-balance">
            {t.chatTitle}
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">{t.chatSubtitle}</p>
        </div>

        <div className="mb-6 p-3.5 bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-xl flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
          <Lock className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400 shrink-0" />
          <span>{t.chatPolicyBanner}</span>
        </div>

        {!user ? (
          <div className="p-6 bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-slate-700 dark:text-slate-300">{t.signInRequiredBanner}</p>
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] transition-colors"
            >
              {t.signIn}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Left Conversation Selector */}
            <aside className="lg:col-span-4 bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden flex flex-col">
              <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
                <span className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                  {isAdmin ? 'Parent & Tutor Inbox' : t.chatCoordinatorSupportTitle}
                </span>
                <span className="text-xs font-mono-nums text-slate-500 dark:text-slate-400">
                  {isAdmin ? supportThreads.length : 1}
                </span>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800/80 overflow-y-auto max-h-[560px]">
                {/* For Parent / Tutor: Pinned Direct Coordinator Support ONLY */}
                {!isAdmin && (
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedTarget({
                        kind: 'support',
                        threadId: user.uid,
                        userDisplayName: user.displayName || user.email?.split('@')[0] || 'Member',
                        userRole:
                          myTutorProfiles.length > 0 && myParentRequests.length === 0
                            ? 'tutor'
                            : 'parent',
                      })
                    }
                    className={`w-full text-left px-5 py-4 transition-colors flex items-start gap-3 ${
                      selectedTarget?.threadId === user.uid
                        ? 'bg-blue-50/90 dark:bg-blue-950/55 ring-1 ring-inset ring-[#1D4ED8]/25'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/80'
                    }`}
                  >
                    <div className="p-2 rounded-xl bg-[#1D4ED8]/10 dark:bg-blue-500/15 text-[#1D4ED8] dark:text-blue-400 shrink-0 mt-0.5">
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                        {t.chatCoordinatorSupportTitle}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {supportThreads[0]?.lastMessageText || t.chatCoordinatorSupportSub}
                      </p>
                    </div>
                  </button>
                )}

                {/* For Admin: Start New Direct Chat with any registered Parent or Tutor */}
                {isAdmin && knownContactsForAdmin.length > 0 && (
                  <div className="p-4 bg-[#F8FAFC] dark:bg-[#0B1120] space-y-2">
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Message Parent or Tutor Directly
                    </label>
                    <div className="flex gap-2">
                      <select
                        value={recipientPickUid}
                        onChange={(e) => setRecipientPickUid(e.target.value)}
                        className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:border-[#1D4ED8]"
                      >
                        <option value="">Select user...</option>
                        {knownContactsForAdmin.map((c) => (
                          <option key={c.uid} value={c.uid}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={!recipientPickUid}
                        onClick={() => {
                          const found = knownContactsForAdmin.find((c) => c.uid === recipientPickUid);
                          if (!found) return;
                          setSelectedTarget({
                            kind: 'support',
                            threadId: found.uid,
                            userDisplayName: found.label,
                            userRole: found.role,
                          });
                        }}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] disabled:opacity-40 shrink-0"
                      >
                        Open
                      </button>
                    </div>
                  </div>
                )}

                {/* Admin Support Inbox Threads */}
                {isAdmin &&
                  supportThreads.map((th) => {
                    const active = selectedTarget?.threadId === th.id;
                    return (
                      <button
                        key={th.id}
                        type="button"
                        onClick={() =>
                          setSelectedTarget({
                            kind: 'support',
                            threadId: th.id,
                            userDisplayName: th.userDisplayName,
                            userRole: th.userRole,
                          })
                        }
                        className={`w-full text-left px-5 py-4 transition-colors flex items-start gap-3 ${
                          active
                            ? 'bg-blue-50/90 dark:bg-blue-950/55 ring-1 ring-inset ring-[#1D4ED8]/25'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/80'
                        }`}
                      >
                        <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0 mt-0.5">
                          <UserCheck className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                              {th.userDisplayName}
                            </p>
                            <span className="text-[10px] font-semibold uppercase text-[#1D4ED8] dark:text-blue-400 shrink-0">
                              {th.userRole}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {th.lastMessageText || 'Direct support chat'}
                          </p>
                        </div>
                      </button>
                    );
                  })}
              </div>
            </aside>

            {/* Right Active Conversation Window */}
            <div className="lg:col-span-8 bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col min-h-[480px] max-h-[640px]">
              {!selectedTarget ? (
                <div className="flex-1 flex flex-col items-center justify-center p-10 text-center text-slate-500 dark:text-slate-400 gap-3">
                  <MessageSquare className="w-8 h-8 text-slate-300" />
                  <p className="text-sm max-w-md">{t.chatNoRooms}</p>
                </div>
              ) : (
                <>
                  {/* Conversation Header */}
                  <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                        {isAdmin
                          ? activeSupportMeta?.userDisplayName ||
                            selectedTarget.userDisplayName ||
                            'Direct Applicant Chat'
                          : t.chatCoordinatorSupportTitle}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {t.chatCoordinatorSupportSub}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/45 text-[#1D4ED8] dark:text-blue-400 border border-blue-200/80 dark:border-blue-800/80">
                      {t.chatDirectSupportBadge}
                    </span>
                  </div>

                  {/* Messages Feed */}
                  <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4 bg-[#F8FAFC]/60 dark:bg-slate-900/50">
                    {loadingMessages ? (
                      <div className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                        Loading messages...
                      </div>
                    ) : messages.length === 0 ? (
                      <div className="text-xs text-slate-500 dark:text-slate-400 py-12 text-center">
                        {t.chatEmptyMessages}
                      </div>
                    ) : (
                      messages.map((msg) => {
                        const mine = msg.senderUid === user.uid;
                        const canDelete =
                          isAdmin ||
                          (msg.senderUid === user.uid && selectedTarget.threadId === user.uid);
                        const isConfirming = confirmDeleteId === msg.id;
                        const isDeleting = deletingId === msg.id;

                        return (
                          <div
                            key={msg.id}
                            className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                          >
                            <div className="flex flex-wrap items-center gap-2 mb-1">
                              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                {msg.senderName}
                              </span>
                              {roleBadge(msg.senderRole)}
                              <span className="text-[11px] font-mono-nums text-slate-400 dark:text-slate-500">
                                {formatMessageTime(msg.createdAt)}
                              </span>

                              {canDelete && !isConfirming && (
                                <button
                                  type="button"
                                  disabled={isDeleting}
                                  onClick={() => setConfirmDeleteId(msg.id)}
                                  title={t.chatDeleteMsgBtn}
                                  aria-label={t.chatDeleteMsgBtn}
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-medium text-slate-400 dark:text-slate-500 hover:text-red-700 dark:hover:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-md transition-colors disabled:opacity-40"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>{t.chatDeleteMsgBtn}</span>
                                </button>
                              )}

                              {canDelete && isConfirming && (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={isDeleting}
                                    onClick={() => handleDeleteMessage(msg)}
                                    className="px-2 py-0.5 text-[11px] font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md transition-colors disabled:opacity-50"
                                  >
                                    {isDeleting ? '...' : t.chatConfirmDeleteBtn}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isDeleting}
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors"
                                  >
                                    {t.chatCancelBtn}
                                  </button>
                                </div>
                              )}
                            </div>

                            <div
                              className={`max-w-[85%] sm:max-w-[75%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap break-words ${
                                mine
                                  ? 'bg-[#1D4ED8] text-white rounded-tr-xs shadow-xs'
                                  : 'bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 rounded-tl-xs shadow-xs'
                              }`}
                            >
                              {msg.text}
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  {actionError && (
                    <div className="px-6 py-2 bg-red-50 dark:bg-red-950/45 border-t border-red-200 dark:border-red-900/70 text-xs text-red-800 dark:text-red-300">
                      {actionError}
                    </div>
                  )}

                  {/* Message Composer */}
                  <form
                    onSubmit={handleSendMessage}
                    className="p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] rounded-b-2xl flex items-end gap-3"
                  >
                    <textarea
                      rows={2}
                      maxLength={1200}
                      value={draftText}
                      onChange={(e) => setDraftText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleSendMessage();
                        }
                      }}
                      placeholder={t.chatInputPlaceholder}
                      className="flex-1 min-w-0 px-3.5 py-2.5 text-sm bg-[#F8FAFC] dark:bg-[#0B1120] focus:bg-white dark:focus:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 resize-none focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
                    />
                    <button
                      type="submit"
                      disabled={!draftText.trim() || sending}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] disabled:opacity-50 transition-colors shrink-0 h-[44px]"
                    >
                      <Send className="w-4 h-4" />
                      <span>{t.chatSendBtn}</span>
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
