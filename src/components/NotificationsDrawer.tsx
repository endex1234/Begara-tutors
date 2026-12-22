import React from 'react';
import { deleteDoc, doc, updateDoc } from 'firebase/firestore';
import { Bell, Check, CheckCheck, Trash2, X } from 'lucide-react';
import { db } from '../firebase';
import type { AgencyNotification } from '../types';

interface NotificationsDrawerProps {
  notifications: AgencyNotification[];
  onClose: () => void;
  onRefresh: () => void;
  onNavigate?: (notif: AgencyNotification) => void;
}

const CATEGORY_STYLES: Record<AgencyNotification['category'], string> = {
  registration: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  application: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300',
  assignment: 'bg-blue-50 text-[#1D4ED8] dark:bg-blue-950/50 dark:text-blue-300',
  payment_required: 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
  receipt: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300',
  schedule: 'bg-sky-50 text-sky-800 dark:bg-sky-950/50 dark:text-sky-300',
  replacement: 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300',
  complaint: 'bg-orange-50 text-orange-800 dark:bg-orange-950/50 dark:text-orange-300',
  system: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

export const NotificationsDrawer: React.FC<NotificationsDrawerProps> = ({
  notifications,
  onClose,
  onRefresh,
  onNavigate,
}) => {
  const unread = notifications.filter((n) => !n.read);

  const markRead = async (id: string) => {
    try {
      await updateDoc(doc(db, 'notifications', id), { read: true });
      onRefresh();
    } catch {
      // ignore
    }
  };

  const markAllRead = async () => {
    await Promise.all(unread.map((n) => updateDoc(doc(db, 'notifications', n.id), { read: true }).catch(() => undefined)));
    onRefresh();
  };

  const removeNotif = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'notifications', id));
      onRefresh();
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex justify-end">
      <div className="bg-white dark:bg-[#0F172A] border-l border-slate-200 dark:border-slate-800 w-full max-w-md h-full flex flex-col shadow-2xl">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-[#1D4ED8] dark:text-blue-400" />
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Notifications ({unread.length} unread)
            </h3>
          </div>
          <div className="flex items-center gap-1.5">
            {unread.length > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/50 text-[#1D4ED8] dark:text-blue-300"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Mark all read</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close notifications"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {notifications.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">
              <Bell className="w-8 h-8 mx-auto mb-2 opacity-30" />
              No notifications yet.
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`rounded-xl border p-3.5 space-y-1.5 ${
                  n.read
                    ? 'bg-slate-50/70 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800'
                    : 'bg-blue-50/50 dark:bg-blue-950/25 border-blue-200 dark:border-blue-800'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${CATEGORY_STYLES[n.category]}`}>
                    {n.category.replace('_', ' ')}
                  </span>
                  <div className="flex items-center gap-1">
                    {!n.read && (
                      <button
                        type="button"
                        onClick={() => markRead(n.id)}
                        title="Mark as read"
                        className="p-1 rounded text-[#1D4ED8] hover:bg-blue-100 dark:hover:bg-blue-900/50"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removeNotif(n.id)}
                      title="Delete notification"
                      className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{n.title}</div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{n.message}</p>
                {onNavigate && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={async () => {
                        if (!n.read) {
                          await markRead(n.id);
                        }
                        onNavigate(n);
                        onClose();
                      }}
                      className="text-[11px] font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline"
                    >
                      Open related section →
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
          In-app notifications are active. External SMS, email, and Telegram bot alerts can be connected later with provider API credentials.
        </div>
      </div>
    </div>
  );
};
