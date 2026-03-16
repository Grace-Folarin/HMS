import { useEffect, useRef, useState } from 'react';
import { Bell, X, CheckCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { notificationsApi } from '../api/notifications';
import type { Notification } from '../types';
import { formatDateTime } from '../utils/formatters';

export function NotificationBell() {
  const [count, setCount]           = useState(0);
  const [open, setOpen]             = useState(false);
  const [items, setItems]           = useState<Notification[]>([]);
  const [loading, setLoading]       = useState(false);
  const dropdownRef                 = useRef<HTMLDivElement>(null);

  // Fetch unread count on mount and every 60s
  useEffect(() => {
    fetchCount();
    const id = setInterval(fetchCount, 60_000);
    return () => clearInterval(id);
  }, []);

  // Click-outside to close
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  async function fetchCount() {
    try {
      const res = await notificationsApi.getUnreadCount();
      setCount((res.data as { count: number }).count ?? 0);
    } catch { /* ignore */ }
  }

  async function openDropdown() {
    setOpen((o) => !o);
    if (!open) {
      setLoading(true);
      try {
        const res = await notificationsApi.list({ limit: 10 });
        setItems(res.data as unknown as Notification[]);
      } catch { /* ignore */ }
      finally { setLoading(false); }
    }
  }

  async function handleMarkAll() {
    try {
      await notificationsApi.markAllRead();
      setCount(0);
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch { /* ignore */ }
  }

  async function handleMarkOne(id: number) {
    try {
      await notificationsApi.markAsRead(id);
      setItems((prev) => prev.map((n) => n.id === id ? { ...n, is_read: true } : n));
      setCount((c) => Math.max(0, c - 1));
    } catch { /* ignore */ }
  }

  return (
    <div ref={dropdownRef} className="relative">
      {/* Bell button */}
      <button
        onClick={openDropdown}
        className="relative flex h-9 w-9 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 hover:text-gray-700 transition-colors"
      >
        <Bell className="h-5 w-5" />
        {count > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">
            {count > 9 ? '9+' : count}
          </span>
        )}
      </button>

      {/* Dropdown */}
      {open && (
        <div className="absolute right-0 top-10 z-50 w-80 rounded-xl border border-gray-200 bg-white shadow-xl">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
            <span className="text-sm font-semibold text-gray-900">Notifications</span>
            <div className="flex items-center gap-2">
              {count > 0 && (
                <button
                  onClick={handleMarkAll}
                  className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700"
                  title="Mark all as read"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  All read
                </button>
              )}
              <button onClick={() => setOpen(false)} className="text-gray-400 hover:text-gray-600">
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* List */}
          <div className="max-h-80 overflow-y-auto">
            {loading ? (
              <div className="py-8 text-center text-sm text-gray-400">Loading...</div>
            ) : items.length === 0 ? (
              <div className="py-8 text-center text-sm text-gray-400">No notifications</div>
            ) : (
              items.map((n) => (
                <div
                  key={n.id}
                  className={`border-b border-gray-50 px-4 py-3 last:border-0 ${n.is_read ? '' : 'bg-blue-50/40'}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm leading-snug ${n.is_read ? 'text-gray-700 font-normal' : 'text-gray-900 font-medium'}`}>
                        {n.title}
                      </p>
                      <p className="mt-0.5 text-xs text-gray-500 leading-relaxed line-clamp-2">{n.message}</p>
                      <p className="mt-1 text-[11px] text-gray-400">{formatDateTime(n.created_at)}</p>
                    </div>
                    {!n.is_read && (
                      <button
                        onClick={() => handleMarkOne(n.id)}
                        className="mt-0.5 shrink-0 h-2 w-2 rounded-full bg-blue-500 hover:bg-blue-600"
                        title="Mark as read"
                      />
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="border-t border-gray-100 px-4 py-2.5">
            <Link
              to="/notifications"
              onClick={() => setOpen(false)}
              className="text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              View all notifications →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
