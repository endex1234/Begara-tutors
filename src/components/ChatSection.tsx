import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import {
  ArrowLeft,
  MessageSquare,
  Send,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { formatGradeLabel, type TranslationDict } from '../i18n/translations';
import type {
  ChatMessage,
  ChatSenderRole,
  ChatTarget,
  Language,
  MatchAgreement,
  ParentRequest,
  SupportThread,
  TutorProfile,
} from '../types';
import { generateSafeId } from '../utils/fileUpload';

interface ChatSectionProps {
  t: TranslationDict;
  lang: Language;
  user: User | null;
  isAdmin: boolean;
  myParentRequests: ParentRequest[];
  myTutorProfiles: TutorProfile[];
  myMatches: MatchAgreement[];
  allParents: ParentRequest[];
  allTutors: TutorProfile[];
  allMatches: MatchAgreement[];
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
  lang,
  user,
  isAdmin,
  myParentRequests,
  myTutorProfiles,
  myMatches,
  allParents,
  allTutors,
  allMatches,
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
  const [sendError, setSendError] = useState<string | null>(null);
  const [recipientPickUid, setRecipientPickUid] = useState('');
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialTarget) {
      setSelectedTarget(initialTarget);
    }
  }, [initialTarget]);

  const visibleMatches = useMemo(() => {
    if (!isAdmin) return myMatches;
    const merged = new Map<string, MatchAgreement>();
    allMatches.forEach((m) => merged.set(m.id, m));
    myMatches.forEach((m) => merged.set(m.id, m));
    return Array.from(merged.values());
  }, [isAdmin, allMatches, myMatches]);

  // Default selection when logged in
  useEffect(() => {
    if (!user || !user.emailVerified) {
      setSelectedTarget(null);
      return;
    }
    if (!selectedTarget) {
      if (isAdmin) {
        if (visibleMatches.length > 0) {
          setSelectedTarget({ kind: 'match', matchId: visibleMatches[0].id });
        } else if (supportThreads.length > 0) {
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
    visibleMatches,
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

  // Subscribe to real-time messages in active chat room
  useEffect(() => {
    if (!user || !user.emailVerified || !selectedTarget) {
      setMessages([]);
      return;
    }

    setLoadingMessages(true);
    setSendError(null);

    const path =
      selectedTarget.kind === 'match'
        ? `matchAgreements/${selectedTarget.matchId}/messages`
        : `supportThreads/${selectedTarget.threadId}/messages`;

    const colRef =
      selectedTarget.kind === 'match'
        ? collection(db, 'matchAgreements', selectedTarget.matchId, 'messages')
        : collection(db, 'supportThreads', selectedTarget.threadId, 'messages');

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
  }, [
    user,
    selectedTarget?.kind,
    selectedTarget?.kind === 'match' ? selectedTarget.matchId : selectedTarget?.threadId,
  ]);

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

  const activeMatch =
    selectedTarget?.kind === 'match'
      ? visibleMatches.find((m) => m.id === selectedTarget.matchId) || null
      : null;

  const activeSupportMeta =
    selectedTarget?.kind === 'support'
      ? supportThreads.find((th) => th.id === selectedTarget.threadId) || null
      : null;

  const resolveSenderName = (): string => {
    if (!user) return 'Member';
    if (isAdmin) return 'Endalamaw (Coordinator)';
    if (activeMatch) {
      if (activeMatch.parentOwnerId === user.uid) return activeMatch.parentDisplayName;
      if (activeMatch.tutorOwnerId === user.uid) return activeMatch.tutorDisplayName;
    }
    return (
      user.displayName ||
      myParentRequests[0]?.parentFirstName ||
      myTutorProfiles[0]?.fullName ||
      user.email?.split('@')[0] ||
      'Member'
    ).slice(0, 100);
  };

  const resolveSenderRole = (): ChatSenderRole => {
    if (isAdmin) return 'admin';
    if (activeMatch && user) {
      if (activeMatch.parentOwnerId === user.uid) return 'parent';
      if (activeMatch.tutorOwnerId === user.uid) return 'tutor';
    }
    if (myTutorProfiles.length > 0 && myParentRequests.length === 0) return 'tutor';
    return 'parent';
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!user || !user.emailVerified || !selectedTarget) return;

    const trimmed = draftText.trim();
    if (!trimmed || sending) return;

    const text = trimmed.slice(0, 1200);
    const msgId = generateSafeId('msg');
    const senderName = resolveSenderName();
    const senderRole = resolveSenderRole();

    setSending(true);
    setSendError(null);
    setDraftText('');

    try {
      const batch = writeBatch(db);

      if (selectedTarget.kind === 'match') {
        const msgRef = doc(
          db,
          'matchAgreements',
          selectedTarget.matchId,
          'messages',
          msgId
        );
        batch.set(msgRef, {
          matchId: selectedTarget.matchId,
          senderUid: user.uid,
          senderName,
          senderRole,
          text,
          createdAt: serverTimestamp(),
        });
      } else {
        const threadId = selectedTarget.threadId;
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
      }

      await batch.commit();
    } catch (err) {
      setDraftText(trimmed);
      try {
        handleFirestoreError(
          err,
          OperationType.WRITE,
          selectedTarget.kind === 'match'
            ? `matchAgreements/${selectedTarget.matchId}/messages/${msgId}`
            : `supportThreads/${selectedTarget.threadId}/messages/${msgId}`
        );
      } catch (wrapped) {
        setSendError(wrapped instanceof Error ? wrapped.message : 'Failed to send message.');
      }
    } finally {
      setSending(false);
    }
  };

  const roleBadge = (role: ChatSenderRole) => {
    if (role === 'admin') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#0F766E] text-white">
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
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-100 text-amber-900">
        <span>{t.chatRoleParent}</span>
      </span>
    );
  };

  return (
    <section id="messages" className="py-10 lg:py-14 bg-[#F8FAFC] border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {onBack && (
          <div className="pb-6 mb-6 border-b border-slate-200/80">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{t.backToHome}</span>
            </button>
          </div>
        )}

        <div className="space-y-2 mb-8">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight text-balance">
            {t.chatTitle}
          </h2>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">{t.chatSubtitle}</p>
        </div>

        {!user ? (
          <div className="p-6 bg-white border border-slate-200/90 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-slate-700">{t.signInRequiredBanner}</p>
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-xl hover:bg-[#115E59] transition-colors"
            >
              {t.signIn}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Left Conversation Selector */}
            <aside className="lg:col-span-4 bg-white border border-slate-200/90 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden flex flex-col">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <span className="font-display text-sm font-bold text-slate-900">
                  Conversations
                </span>
                <span className="text-xs font-mono-nums text-slate-500">
                  {visibleMatches.length + (isAdmin ? supportThreads.length : 1)}
                </span>
              </div>

              <div className="divide-y divide-slate-100 overflow-y-auto max-h-[540px]">
                {/* For Parent / Tutor: Pinned Direct Coordinator Support */}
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
                      selectedTarget?.kind === 'support' && selectedTarget.threadId === user.uid
                        ? 'bg-emerald-50/80 border-l-4 border-[#0F766E]'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="p-2 rounded-xl bg-[#0F766E]/10 text-[#0F766E] shrink-0 mt-0.5">
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-900 truncate">
                        {t.chatCoordinatorSupportTitle}
                      </p>
                      <p className="text-xs text-slate-500 truncate mt-0.5">
                        {supportThreads[0]?.lastMessageText || t.chatCoordinatorSupportSub}
                      </p>
                    </div>
                  </button>
                )}

                {/* For Admin: Start New Direct Chat with any registered Parent or Tutor */}
                {isAdmin && knownContactsForAdmin.length > 0 && (
                  <div className="p-4 bg-[#F8FAFC] space-y-2">
                    <label className="block text-[11px] font-semibold text-slate-600">
                      Message Parent or Tutor Directly
                    </label>
                    <div className="flex gap-2">
                      <select
                        value={recipientPickUid}
                        onChange={(e) => setRecipientPickUid(e.target.value)}
                        className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-[#0F766E]"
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
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] disabled:opacity-40 shrink-0"
                      >
                        Open
                      </button>
                    </div>
                  </div>
                )}

                {/* Admin Support Inbox Threads */}
                {isAdmin &&
                  supportThreads.map((th) => {
                    const active =
                      selectedTarget?.kind === 'support' && selectedTarget.threadId === th.id;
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
                          active ? 'bg-emerald-50/80 border-l-4 border-[#0F766E]' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="p-2 rounded-xl bg-slate-100 text-slate-700 shrink-0 mt-0.5">
                          <UserCheck className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-bold text-slate-900 truncate">
                              {th.userDisplayName}
                            </p>
                            <span className="text-[10px] font-semibold uppercase text-[#0F766E] shrink-0">
                              {th.userRole}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 truncate mt-0.5">
                            {th.lastMessageText || 'Direct support chat'}
                          </p>
                        </div>
                      </button>
                    );
                  })}

                {/* 3-Way Match Group Chats */}
                {visibleMatches.map((m) => {
                  const active =
                    selectedTarget?.kind === 'match' && selectedTarget.matchId === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSelectedTarget({ kind: 'match', matchId: m.id })}
                      className={`w-full text-left px-5 py-4 transition-colors flex items-start gap-3 ${
                        active ? 'bg-emerald-50/80 border-l-4 border-[#0F766E]' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="p-2 rounded-xl bg-amber-50 text-amber-800 shrink-0 mt-0.5">
                        <Users className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {m.parentDisplayName} ↔ {m.tutorDisplayName}
                        </p>
                        <p className="text-xs text-slate-600 truncate mt-0.5">
                          {m.studentName} · {formatGradeLabel(m.gradeLevel, lang)} · {m.village}
                        </p>
                        <p className="text-[11px] font-medium text-[#0F766E] mt-1">
                          {t.chatMatchGroupBadge} · {m.status}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Right Active Conversation Window */}
            <div className="lg:col-span-8 bg-white border border-slate-200/90 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col min-h-[480px] max-h-[640px]">
              {!selectedTarget ? (
                <div className="flex-1 flex flex-col items-center justify-center p-10 text-center text-slate-500 gap-3">
                  <MessageSquare className="w-8 h-8 text-slate-300" />
                  <p className="text-sm max-w-md">{t.chatNoRooms}</p>
                </div>
              ) : (
                <>
                  {/* Conversation Header */}
                  <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-base font-bold text-slate-900">
                        {selectedTarget.kind === 'match'
                          ? activeMatch
                            ? `${activeMatch.parentDisplayName} ↔ ${activeMatch.tutorDisplayName} (+ Admin)`
                            : 'Match Chat'
                          : isAdmin
                            ? activeSupportMeta?.userDisplayName ||
                              selectedTarget.userDisplayName ||
                              'Direct Applicant Chat'
                            : t.chatCoordinatorSupportTitle}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {selectedTarget.kind === 'match'
                          ? activeMatch
                            ? `${activeMatch.studentName} · ${formatGradeLabel(activeMatch.gradeLevel, lang)} · ${activeMatch.village} · ${activeMatch.agreedHourlyRate} ${t.perHour}`
                            : t.chatMatchGroupBadge
                          : t.chatCoordinatorSupportSub}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-50 text-[#0F766E] border border-emerald-200/80">
                      {selectedTarget.kind === 'match'
                        ? t.chatMatchGroupBadge
                        : t.chatDirectSupportBadge}
                    </span>
                  </div>

                  {/* Messages Feed */}
                  <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4 bg-[#F8FAFC]/60">
                    {loadingMessages ? (
                      <div className="text-xs text-slate-500 py-8 text-center">
                        Loading messages...
                      </div>
                    ) : messages.length === 0 ? (
                      <div className="text-xs text-slate-500 py-12 text-center">
                        {t.chatEmptyMessages}
                      </div>
                    ) : (
                      messages.map((msg) => {
                        const mine = msg.senderUid === user.uid;
                        return (
                          <div
                            key={msg.id}
                            className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                          >
                            <div className="flex flex-wrap items-center gap-2 mb-1">
                              <span className="text-xs font-semibold text-slate-700">
                                {msg.senderName}
                              </span>
                              {roleBadge(msg.senderRole)}
                              <span className="text-[11px] font-mono-nums text-slate-400">
                                {formatMessageTime(msg.createdAt)}
                              </span>
                            </div>
                            <div
                              className={`max-w-[85%] sm:max-w-[75%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap break-words ${
                                mine
                                  ? 'bg-[#0F766E] text-white rounded-tr-xs shadow-xs'
                                  : 'bg-white border border-slate-200 text-slate-800 rounded-tl-xs shadow-xs'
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

                  {sendError && (
                    <div className="px-6 py-2 bg-red-50 border-t border-red-200 text-xs text-red-800">
                      {sendError}
                    </div>
                  )}

                  {/* Message Composer */}
                  <form
                    onSubmit={handleSendMessage}
                    className="p-4 border-t border-slate-200 bg-white rounded-b-2xl flex items-end gap-3"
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
                      className="flex-1 min-w-0 px-3.5 py-2.5 text-sm bg-[#F8FAFC] focus:bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 resize-none focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E]"
                    />
                    <button
                      type="submit"
                      disabled={!draftText.trim() || sending}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#0F766E] rounded-xl hover:bg-[#115E59] disabled:opacity-50 transition-colors shrink-0 h-[44px]"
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
