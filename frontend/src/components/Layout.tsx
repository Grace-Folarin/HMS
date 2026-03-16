import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { NotificationBell } from './NotificationBell';
import { useAppSelector } from '../store/hooks';

export function Layout() {
  const { user } = useAppSelector((s) => s.auth);

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50 print:block print:h-auto print:overflow-visible">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden print:overflow-visible">
        {/* Top header */}
        <header className="flex h-14 items-center justify-end gap-4 border-b border-gray-200 bg-white px-6 shrink-0 print:hidden">
          <span className="text-sm text-gray-500">
            {user?.first_name} {user?.last_name}
          </span>
          <NotificationBell />
        </header>
        <main className="flex-1 overflow-y-auto print:overflow-visible">
          <div className="min-h-full p-8">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
