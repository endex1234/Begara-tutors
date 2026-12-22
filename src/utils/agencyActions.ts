import { doc, serverTimestamp, setDoc, type Firestore } from 'firebase/firestore';
import type { NotificationCategory } from '../types';
import { generateSafeId } from './fileUpload';

export async function createNotification(
  db: Firestore,
  params: {
    recipientUid: string;
    title: string;
    message: string;
    category: NotificationCategory;
    relatedId?: string;
    createdByUid: string;
  }
): Promise<void> {
  if (!params.recipientUid || params.recipientUid.startsWith('sample_')) return;
  const notifId = generateSafeId('notif');
  try {
    await setDoc(doc(db, 'notifications', notifId), {
      recipientUid: params.recipientUid.slice(0, 128),
      title: params.title.trim().slice(0, 120),
      message: params.message.trim().slice(0, 600),
      category: params.category,
      relatedId: (params.relatedId || '').slice(0, 128),
      read: false,
      createdByUid: params.createdByUid.slice(0, 128),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Notification could not be saved:', err);
  }
}

export async function writeAuditLog(
  db: Firestore,
  params: {
    actorUid: string;
    actorEmail: string;
    actorRole: string;
    action: string;
    targetType: string;
    targetId: string;
    summary: string;
    previousValue?: string;
    newValue?: string;
  }
): Promise<void> {
  const logId = generateSafeId('audit');
  try {
    await setDoc(doc(db, 'auditLogs', logId), {
      actorUid: params.actorUid.slice(0, 128),
      actorEmail: (params.actorEmail || 'admin').slice(0, 120),
      actorRole: (params.actorRole || 'admin').slice(0, 40),
      action: params.action.slice(0, 80),
      targetType: params.targetType.slice(0, 60),
      targetId: params.targetId.slice(0, 128),
      summary: params.summary.trim().slice(0, 500),
      ...(params.previousValue !== undefined ? { previousValue: params.previousValue.slice(0, 400) } : {}),
      ...(params.newValue !== undefined ? { newValue: params.newValue.slice(0, 400) } : {}),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Audit log could not be saved:', err);
  }
}
