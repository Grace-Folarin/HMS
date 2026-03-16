import { useEffect, useState, useCallback } from 'react';
import { Bell, CheckCheck, ChevronLeft, ChevronRight } from 'lucide-react';
import { notificationsApi } from '../../api/notifications';
import type { Notification } from '../../types';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { ErrorMessage } from '../../components/ErrorMessage';
import { formatDateTime } from '../../utils/formatters';

const PAGE_SIZE = 20;

// Group notifications by date (YYYY-MM-DD)
function groupByDate(notifications: Notification[]): Record<string, Notification[]> {
  return notifications.reduce<Record<string, Notification[]>>((acc, n) => {
    const date = n.created_at.slice(0, 10);
    if (!acc[date]) acc[date] = [];
    acc[date].push(n);
    return acc;
  }, {});
}

function friendlyDate(dateStr: string): string {
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  if (dateStr === today) return 'Today';
  if (dateStr === yesterday) return 'Yesterday';
  return new Date(dateStr).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');
  const [page, setPage]         = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal]       = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [marking, setMarking]   = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const res = await notificationsApi.list({
        page, limit: PAGE_SIZE,
        unread_only: unreadOnly || undefined,
      });
      setNotifications(res.data as unknown as Notification[]);
      const meta = res.meta as { totalPages: number; total: number } | undefined;
      setTotalPages(meta?.totalPages ?? 1);
      setTotal(meta?.total ?? 0);
    } catch (err: unknown) {
      setError((err as Error).message || 'Failed to load notifications');
    } finally {
      setLoading(false);
    }
  }, [page, unreadOnly]);

  useEffect(() => { load(); }, [load]);

  async function handleMarkAll() {
    setMarking(true);
    try {
      await notificationsApi.markAllRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch { /* ignore */ }
    finally { setMarking(false); }
  }

  async function handleMarkOne(id: number) {
    try {
      await notificationsApi.markAsRead(id);
      setNotifications((prev) => prev.map((n) => n.id === id ? { ...n, is_read: true } : n));
    } catch { /* ignore */ }
  }

  if (loading && notifications.length === 0) return (
    <div className="flex items-center justify-center py-20"><LoadingSpinner size="lg" /></div>
  );
  if (error && notifications.length === 0) return <ErrorMessage message={error} onRetry={load} />;

  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const groups = groupByDate(notifications);
  const sortedDates = Object.keys(groups).sort((a, b) => b.localeCompare(a));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100">
            <Bell className="h-5 w-5 text-blue-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Notifications</h1>
            <p className="text-sm text-gray-500">{total.toLocaleString()} total</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
            <input
              type="checkbox" checked={unreadOnly}
              onChange={(e) => { setUnreadOnly(e.target.checked); setPage(1); }}
              className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            Unread only
          </label>
          {unreadCount > 0 && (
            <button
              onClick={handleMarkAll} disabled={marking}
              className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-50"
            >
              <CheckCheck className="h-4 w-4" />
              Mark all read
            </button>
          )}
        </div>
      </div>

      {/* Grouped list */}
      {loading ? (
        <div className="flex items-center justify-center py-12"><LoadingSpinner size="md" /></div>
      ) : notifications.length === 0 ? (
        <div className="py-16 text-center text-sm text-gray-500">
          No notifications found.
        </div>
      ) : (
        <div className="space-y-6">
          {sortedDates.map((date) => (
            <div key={date}>
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-400">
                {friendlyDate(date)}
              </h2>
              <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm divide-y divide-gray-100">
                {groups[date].map((n) => (
                  <div
                    key={n.id}
                    className={`flex items-start gap-4 px-5 py-4 transition-colors ${n.is_read ? '' : 'bg-blue-50/30'}`}
                  >
                    {/* Unread indicator */}
                    <div className="mt-1.5 shrink-0">
                      {n.is_read ? (
                        <div className="h-2 w-2 rounded-full bg-gray-200" />
                      ) : (
                        <div className="h-2 w-2 rounded-full bg-blue-500" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className={`text-sm ${n.is_read ? 'text-gray-700 font-normal' : 'text-gray-900 font-medium'}`}>
                        {n.title}
                      </p>
                      <p className="mt-0.5 text-sm text-gray-500 leading-relaxed">{n.message}</p>
                      <div className="mt-1.5 flex items-center gap-3">
                        <span className="text-xs text-gray-400">{formatDateTime(n.created_at)}</span>
                        {n.type && (
                          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-500">
                            {n.type.replace(/_/g, ' ')}
                          </span>
                        )}
                      </div>
                    </div>

                    {!n.is_read && (
                      <button
                        onClick={() => handleMarkOne(n.id)}
                        className="shrink-0 rounded-lg border border-gray-200 px-2.5 py-1 text-xs text-gray-500 hover:bg-gray-50"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-500">Page {page} of {totalPages}</p>
          <div className="flex gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}
              className="flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />Prev
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages}
              className="flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-40"
            >
              Next<ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
