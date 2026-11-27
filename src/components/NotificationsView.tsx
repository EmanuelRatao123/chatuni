import { Bell, Check, Trash2 } from 'lucide-react';
import {
  markNotificationAsRead,
  removeNotification,
  type UserNotificationRecord,
} from '../lib/firestoreService';

interface NotificationsViewProps {
  notifications: UserNotificationRecord[];
}

export function NotificationsView({ notifications }: NotificationsViewProps) {
  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-semibold text-white tracking-tight">
          <span>Notifications</span>
        </h1>
        <p className="text-sm text-zinc-400">
          <span>Security notices and account updates scoped privately to your user ID.</span>
        </p>
      </div>

      {notifications.length === 0 ? (
        <div
          key="notifications-empty"
          className="rounded-2xl bg-[#12121B] border border-white/[0.08] p-12 text-center space-y-3"
        >
          <div className="w-11 h-11 rounded-2xl bg-purple-600/15 border border-purple-500/30 flex items-center justify-center mx-auto">
            <Bell className="w-5 h-5 text-purple-400" />
          </div>
          <h2 className="font-display text-base font-semibold text-white">
            <span>No notifications yet</span>
          </h2>
          <p className="text-sm text-zinc-400 max-w-sm mx-auto">
            <span>
              Account activity, verification updates, and upcoming friend alerts will appear here.
            </span>
          </p>
        </div>
      ) : (
        <div
          key="notifications-list"
          className="rounded-2xl bg-[#12121B] border border-white/[0.08] divide-y divide-white/[0.07]"
        >
          {notifications.map((item) => {
            const timeLabel = item.createdAt
              ? item.createdAt.toDate().toLocaleString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : 'Just now';
            return (
              <div
                key={item.id}
                className="p-5 flex items-start justify-between gap-4 transition-colors hover:bg-white/[0.02]"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                    <span
                      key={item.read ? 'status-read' : 'status-unread'}
                      className={item.read ? 'text-zinc-500' : 'text-purple-400 font-medium'}
                    >
                      {item.read ? 'Read' : 'Unread'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{item.type.replace('_', ' ')}</span>
                    <span aria-hidden="true">·</span>
                    <span translate="no" className="notranslate font-mono tabular-nums">
                      {timeLabel}
                    </span>
                  </div>
                  <h2 className="text-sm font-semibold text-zinc-100">
                    <span>{item.title}</span>
                  </h2>
                  <p className="text-sm text-zinc-400 leading-relaxed">
                    <span>{item.body}</span>
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {!item.read && (
                    <button
                      key="mark-read-btn"
                      type="button"
                      aria-label={`Mark "${item.title}" as read`}
                      onClick={() => void markNotificationAsRead(item.id)}
                      className="p-2 rounded-lg text-zinc-400 hover:text-purple-300 hover:bg-purple-500/10 transition-colors"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={`Delete notification "${item.title}"`}
                    onClick={() => void removeNotification(item.id)}
                    className="p-2 rounded-lg text-zinc-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
