import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { dashboardService } from '@/services/dashboardService';
import { Modal } from '@/components/ui/Modal';

interface TopHeaderProps {
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({ sidebarCollapsed, onToggleSidebar }) => {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [searchQuery, setSearchQuery] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const { data: notifications = [] } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => dashboardService.getNotifications(),
  });

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim().toLowerCase();
    if (!q) return;
    if (q.includes('farmer') || q.includes('frm')) navigate('/aarat/farmers');
    else if (
      q.includes('commodity') ||
      q.includes('grain') ||
      q.includes('wheat') ||
      q.includes('maize')
    )
      navigate('/aarat/commodities');
    else if (q.includes('aarat') || q.includes('arp') || q.includes('paddy'))
      navigate('/aarat/purchases');
    else if (q.includes('pur')) navigate('/purchases');
    else if (q.includes('inv') || q.includes('sal')) navigate('/sales');
    else if (q.includes('sup')) navigate('/suppliers-khata');
    else if (q.includes('cust')) navigate('/customers-khata');
    else if (q.includes('seed') || q.includes('urea') || q.includes('dap') || q.includes('stock'))
      navigate('/stock');
    else {
      showToast(
        `Quick search for "${searchQuery.trim()}" — try "sales", "purchase", "stock", or "khata"`,
        'info',
      );
    }
  };

  const handleMarkAllRead = async (e: React.MouseEvent) => {
    e.preventDefault();
    await dashboardService.markAllNotificationsRead();
    await queryClient.invalidateQueries({ queryKey: ['notifications'] });
    showToast('All notifications marked as read', 'success');
  };

  const handleLogout = async () => {
    await logout();
    showToast('Signed out of Agriculture Business Management System', 'info');
    navigate('/login', { replace: true });
  };

  const displayName = user?.name || 'Owner';
  const displayRole = user?.role || 'Owner';

  return (
    <>
      <header
        id="app-topbar"
        className="sticky top-0 z-20 h-topbar-height bg-light-surface border-b border-light-outline px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 no-print"
      >
        <div className="flex items-center gap-3">
          <button
            id="toggle-sidebar-btn"
            type="button"
            onClick={onToggleSidebar}
            aria-label="Toggle sidebar navigation"
            aria-expanded={!sidebarCollapsed}
            className="inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-variant text-light-on-surface border border-light-outline hover:border-light-primary hover:bg-primary-99 hover:text-light-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change cursor-pointer shrink-0"
          >
            {!sidebarCollapsed ? (
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <line x1="9" y1="4" x2="9" y2="20" />
                <polyline points="15 9 12 12 15 15" />
              </svg>
            ) : (
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <line x1="4" y1="6" x2="20" y2="6" />
                <line x1="4" y1="12" x2="20" y2="12" />
                <line x1="4" y1="18" x2="20" y2="18" />
              </svg>
            )}
          </button>
          <span
            data-design-text-token="body-sm"
            className="hidden sm:inline font-body text-body-sm text-light-on-surface-variant whitespace-nowrap"
          >
            {new Date().toLocaleDateString('en-US', {
              weekday: 'long',
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            })}
          </span>
        </div>

        {/* Global Search */}
        <form onSubmit={handleGlobalSearch} className="hidden md:flex flex-1 max-w-md mx-4">
          <label htmlFor="global-search" className="sr-only">
            Search products, khata, or transactions
          </label>
          <div className="relative w-full">
            <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
              search
            </span>
            <input
              id="global-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search products, khata, or transactions..."
              className="w-full pl-9 pr-4 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-sm focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
            />
          </div>
        </form>

        {/* Right Header Controls */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          {/* Notifications */}
          <div className="relative group">
            <button
              type="button"
              aria-label="Notifications"
              aria-haspopup="true"
              className="relative inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface text-light-on-surface border border-light-outline hover:border-light-primary hover:bg-light-surface-variant transition-colors duration-state-change cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">notifications</span>
              {unreadCount > 0 && (
                <span
                  role="status"
                  aria-label="Unread notifications"
                  className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-error ring-2 ring-light-surface"
                />
              )}
            </button>

            <div className="hidden group-hover:block group-focus-within:block absolute right-0 top-full pt-2 w-80 z-30">
              <div
                role="dialog"
                aria-label="Notifications"
                className="bg-light-surface border border-light-outline rounded-md shadow-sm overflow-hidden"
              >
                <header className="px-4 py-3 border-b border-light-outline flex items-center justify-between bg-light-surface-variant">
                  <span className="font-headline text-headline-sm text-light-on-surface">
                    Notifications
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-error-95 text-error-30 font-label text-label-sm">
                    {unreadCount} New
                  </span>
                </header>
                <ul className="divide-y divide-light-outline">
                  {notifications.map((item) => {
                    const iconStyle =
                      item.tone === 'error'
                        ? 'bg-error-95 text-error-30'
                        : item.tone === 'secondary'
                          ? 'bg-secondary-95 text-light-on-secondary-container'
                          : 'bg-tertiary-95 text-light-on-tertiary-container';
                    return (
                      <li
                        key={item.id}
                        className="px-4 py-3 hover:bg-light-surface-variant/60 transition-colors duration-state-change flex items-start gap-3"
                      >
                        <span
                          className={`w-8 h-8 rounded flex items-center justify-center shrink-0 mt-0.5 ${iconStyle}`}
                        >
                          <span className="material-symbols-outlined text-[18px]">{item.icon}</span>
                        </span>
                        <div className="flex flex-col gap-0.5 min-w-0">
                          <span className="font-label text-label-lg text-light-on-surface">
                            {item.title}
                          </span>
                          <span className="font-body text-body-sm text-light-on-surface-variant">
                            {item.description}
                          </span>
                          <span className="font-label text-label-sm text-light-on-surface-variant">
                            {item.timeAgo}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                <footer className="px-4 py-2.5 border-t border-light-outline bg-light-surface-variant text-center">
                  <a
                    href="#notifications"
                    onClick={handleMarkAllRead}
                    className="text-light-primary hover:underline"
                  >
                    <span className="font-label text-label-md">Mark all as read</span>
                  </a>
                </footer>
              </div>
            </div>
          </div>

          <div className="h-6 w-px bg-light-outline hidden sm:block" aria-hidden="true" />

          {/* User Profile */}
          <div className="relative group">
            <button
              type="button"
              aria-label={`Account menu for ${displayName}`}
              aria-haspopup="true"
              className="inline-flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 cursor-pointer"
            >
              {!avatarFailed && user?.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={displayName}
                  onError={() => setAvatarFailed(true)}
                  className="w-9 h-9 rounded-full object-cover border border-light-outline hover:border-light-primary transition-colors duration-state-change shrink-0"
                />
              ) : (
                <span className="w-9 h-9 rounded-full bg-primary-95 text-light-on-primary-container border border-light-outline flex items-center justify-center font-headline text-label-lg">
                  AG
                </span>
              )}
            </button>

            <div className="hidden group-hover:block group-focus-within:block absolute right-0 top-full pt-2 w-60 z-30">
              <div
                role="dialog"
                aria-label="User profile menu"
                className="bg-light-surface border border-light-outline rounded-md shadow-sm overflow-hidden"
              >
                <div className="px-4 py-3 border-b border-light-outline bg-light-surface-variant flex items-center gap-3">
                  {!avatarFailed && user?.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={displayName}
                      onError={() => setAvatarFailed(true)}
                      className="w-10 h-10 rounded-full object-cover border border-light-outline shrink-0"
                    />
                  ) : (
                    <span className="w-10 h-10 rounded-full bg-primary-95 text-light-on-primary-container border border-light-outline flex items-center justify-center font-headline text-headline-sm shrink-0">
                      AG
                    </span>
                  )}
                  <div className="flex flex-col min-w-0">
                    <span className="font-label text-label-lg text-light-on-surface leading-tight truncate">
                      {displayName}
                    </span>
                    <span className="font-label text-label-md text-light-on-surface-variant leading-tight">
                      {displayRole}
                    </span>
                  </div>
                </div>
                <div className="py-1.5 flex flex-col">
                  <button
                    type="button"
                    onClick={() => setSettingsOpen(true)}
                    className="w-full flex items-center gap-3 px-4 py-2 text-light-on-surface hover:bg-light-surface-variant transition-colors duration-state-change cursor-pointer text-left"
                  >
                    <span
                      className="material-symbols-outlined text-[18px] text-light-on-surface-variant"
                      aria-hidden="true"
                    >
                      settings
                    </span>
                    <span className="font-body text-body-md">Settings</span>
                  </button>
                  <div className="my-1 border-t border-light-outline" role="separator" />
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-3 px-4 py-2 text-error-30 hover:bg-error-95/60 transition-colors duration-state-change cursor-pointer text-left"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      logout
                    </span>
                    <span className="font-body text-body-md">Logout</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      <Modal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Business Settings — Bashir Agro"
        footer={
          <>
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="px-4 py-2 rounded border border-light-outline-strong bg-light-surface text-light-on-surface font-label text-label-lg cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                setSettingsOpen(false);
                navigate('/dashboard');
              }}
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg cursor-pointer"
            >
              Go to Dashboard
            </button>
          </>
        }
      >
        <p className="font-body text-body-md text-light-on-surface-variant leading-relaxed">
          Active Branch: <strong className="text-light-on-surface">Main Mandi Branch — Okara</strong>{' '}
          • Accounting Currency: <strong className="text-light-on-surface">PKR</strong> • Divisions
          Enabled: <strong className="text-light-on-surface">Agriculture Store &amp; Aarat Trading</strong>.
        </p>
      </Modal>
    </>
  );
};
