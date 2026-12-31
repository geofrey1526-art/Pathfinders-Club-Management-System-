import React, { useState } from 'react';
import { serverTimestamp, setDoc, doc } from 'firebase/firestore';
import { Bell, BellRing, Send, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { ClubNotification, NotificationType } from '../lib/types';
import { FIELD_LIMITS, makeSafeId } from '../lib/types';
import { sendDeviceNotification } from '../lib/notifications';

interface NotificationsDrawerProps {
  open: boolean;
  onClose: () => void;
  isAdmin: boolean;
  currentUid: string;
  notifications: ClubNotification[];
  pushPermission: NotificationPermission | 'unsupported';
  onEnablePush: () => Promise<void>;
}

export const NotificationsDrawer: React.FC<NotificationsDrawerProps> = ({
  open,
  onClose,
  isAdmin,
  currentUid,
  notifications,
  pushPermission,
  onEnablePush,
}) => {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [type, setType] = useState<NotificationType>('event');
  const [eventDate, setEventDate] = useState('');
  const [sending, setSending] = useState(false);

  if (!open) return null;

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !title.trim() || !body.trim()) return;
    setSending(true);
    try {
      const id = makeSafeId('ntf');
      await setDoc(doc(db, 'notifications', id), {
        title: title.trim().slice(0, FIELD_LIMITS.notificationTitleMax),
        body: body.trim().slice(0, FIELD_LIMITS.notificationBodyMax),
        type,
        eventDate: eventDate.trim().slice(0, 20),
        targetScope: 'all',
        targetEmails: [],
        createdByUid: currentUid,
        createdAt: serverTimestamp(),
      });
      await sendDeviceNotification(title.trim(), body.trim(), id);
      setTitle('');
      setBody('');
      setEventDate('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'notifications');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-black/40" onClick={onClose} aria-hidden="true" />
      <aside className="relative z-10 w-full max-w-md bg-white h-full border-l border-slate-200 flex flex-col">
        <div className="px-5 h-16 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#14532d]" />
            <h3 className="font-display font-semibold text-base text-slate-900">
              Notifications &amp; Alerts
            </h3>
          </div>
          <button
            onClick={onClose}
            aria-label="Close notifications"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Device Push Permission Box */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <BellRing className="w-4 h-4 text-[#14532d]" />
              <span>Device Push Notifications</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {pushPermission === 'granted'
                ? 'Enabled on this device. You will receive real-time alerts for new club events and programs.'
                : pushPermission === 'denied'
                  ? 'Notifications are blocked in your browser or OS settings. Enable them in site permissions to receive club alerts.'
                  : pushPermission === 'unsupported'
                    ? 'Your browser does not support native push notifications. Alerts will still appear in this feed.'
                    : 'Allow push alerts on Android, iOS (installed app), Windows, macOS, or Linux to stay notified about upcoming programs.'}
            </p>
            {pushPermission === 'default' && (
              <button
                onClick={onEnablePush}
                className="px-3.5 py-2 rounded-lg bg-[#14532d] text-white text-xs font-medium hover:bg-[#166534] cursor-pointer"
              >
                Enable Notifications
              </button>
            )}
          </div>

          {/* Admin Push Broadcast Form */}
          {isAdmin && (
            <form
              onSubmit={handleBroadcast}
              className="p-4 rounded-xl border border-slate-200 space-y-3"
            >
              <h4 className="font-display text-sm font-semibold text-slate-900">
                Send Club Broadcast Alert
              </h4>
              <input
                required
                maxLength={FIELD_LIMITS.notificationTitleMax}
                placeholder="Alert title (e.g. Camporee Bus Leaves 6:30 AM)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
              <textarea
                required
                rows={2}
                maxLength={FIELD_LIMITS.notificationBodyMax}
                placeholder="Short alert message for all members and parents..."
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as NotificationType)}
                  className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="event">Event</option>
                  <option value="program">Program</option>
                  <option value="announcement">Announcement</option>
                  <option value="badge">Badge Update</option>
                  <option value="payment">Payment Notice</option>
                </select>
                <input
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
              </div>
              <button
                type="submit"
                disabled={sending}
                className="w-full inline-flex items-center justify-center gap-2 py-2 rounded-lg bg-[#b45309] text-white text-xs font-medium hover:bg-[#92400e] disabled:opacity-60 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                {sending ? 'Sending...' : 'Send Push Alert'}
              </button>
            </form>
          )}

          {/* Alert History */}
          <div className="space-y-2">
            <h4 className="text-xs font-medium text-slate-500">Recent Club Alerts</h4>
            {notifications.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">No notifications yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {notifications.map((n) => (
                  <li key={n.id} className="p-4 space-y-1 bg-white">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="capitalize font-medium text-[#14532d]">{n.type}</span>
                      {n.eventDate && <span className="font-mono tabular-nums">{n.eventDate}</span>}
                    </div>
                    <p className="text-sm font-semibold text-slate-900">{n.title}</p>
                    <p className="text-xs text-slate-600 leading-relaxed">{n.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
};
