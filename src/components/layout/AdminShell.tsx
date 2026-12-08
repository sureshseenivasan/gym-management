import React, { useState } from 'react';
import {
  LayoutDashboard,
  Users,
  UserPlus,
  CreditCard,
  RefreshCw,
  Receipt,
  BellRing,
  FileBarChart2,
  Settings,
  LogOut,
  Bell,
  Menu,
  X,
  CheckCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ExpiryNotification, NavSection } from '../../types/gym';
import { BrandLogo } from '../ui/BrandLogo';

interface AdminShellProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  notifications: ExpiryNotification[];
  unreadCount: number;
  onMarkNotificationRead: (id: string) => void;
  onMarkAllRead: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'clients', label: 'Clients', icon: Users },
  { id: 'add-client', label: 'Add New Client', icon: UserPlus },
  { id: 'plans', label: 'Membership Plans', icon: CreditCard },
  { id: 'renewals', label: 'Renewals', icon: RefreshCw },
  { id: 'payments', label: 'Payments', icon: Receipt },
  { id: 'expiring', label: 'Expiring Memberships', icon: BellRing },
  { id: 'reports', label: 'Reports', icon: FileBarChart2 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const SECTION_TITLES: Record<NavSection, string> = {
  dashboard: 'Executive Dashboard',
  clients: 'Client Directory',
  'add-client': 'Register New Client',
  plans: 'Membership Plans',
  renewals: 'Membership Renewals',
  payments: 'Payment Ledger',
  expiring: 'Expiring Memberships & Alerts',
  reports: 'Analytics & Reports',
  settings: 'Club & Security Settings',
};

export function AdminShell({
  activeSection,
  onNavigate,
  notifications,
  unreadCount,
  onMarkNotificationRead,
  onMarkAllRead,
  children,
}: AdminShellProps) {
  const { admin, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [avatarErr, setAvatarErr] = useState(false);
  const [watermarkErr, setWatermarkErr] = useState(false);

  const handleSelectNav = (section: NavSection) => {
    onNavigate(section);
    setMobileOpen(false);
    setBellOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#101622] border-r border-slate-400/10 px-4 py-5">
      <div>
        <div className="px-2 pb-5 border-b border-slate-400/10">
          <BrandLogo gymName={admin?.gymName || 'F and F'} />
        </div>

        <nav className="mt-5 space-y-1" aria-label="Sidebar Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                className={`w-full flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-gradient-to-r from-[#38BDF8] to-[#2563EB] text-white font-semibold shadow-md shadow-sky-950/40'
                    : 'text-slate-300 hover:bg-slate-400/[0.08] hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-400'}`} />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'expiring' && unreadCount > 0 && (
                  <span
                    className={`font-mono text-[11px] font-semibold tabular-nums px-1.5 py-0.5 rounded ${
                      active ? 'bg-[#08101C]/80 text-[#38BDF8]' : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {unreadCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="pt-4 border-t border-slate-400/10">
        <button
          type="button"
          onClick={logout}
          className="w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-rose-300 hover:bg-rose-500/10 hover:text-rose-200 transition-colors whitespace-nowrap"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#0B0F17] text-[#F1F5F9] flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen no-print z-20">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-black/75"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-68 max-w-[82vw] h-full">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="absolute right-3 top-4 z-20 rounded-lg p-1.5 text-slate-400 hover:text-white bg-[#131B29]"
            >
              <X className="w-5 h-5" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="relative flex-1 min-w-0 flex flex-col">
        {/* Background F & F Logo Watermark (Shown only on non-dashboard pages) */}
        {activeSection !== 'dashboard' && !watermarkErr && (
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-y-0 right-0 left-0 lg:left-64 flex items-center justify-center overflow-hidden z-0 no-print"
          >
            <img
              src="/assets/aistudio/image_676dfa9e.png"
              alt=""
              referrerPolicy="no-referrer"
              onError={() => setWatermarkErr(true)}
              className="w-[400px] sm:w-[500px] max-w-[78vw] aspect-square object-contain opacity-[0.08] mix-blend-lighten select-none"
            />
          </div>
        )}

        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-[#0B0F17]/95 backdrop-blur border-b border-slate-400/10 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden rounded-lg p-2 text-slate-300 hover:bg-slate-400/[0.08] hover:text-white"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-xl font-semibold text-white truncate">
                {SECTION_TITLES[activeSection]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setBellOpen((v) => !v)}
                aria-label="Toggle expiry notifications"
                className="relative flex items-center justify-center w-10 h-10 rounded-lg border border-slate-400/15 bg-[#131B29] text-slate-200 hover:border-sky-400/40 hover:text-white transition-colors"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded bg-[#38BDF8] text-[#08101C] font-mono text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-slate-400/15 bg-[#131B29] shadow-2xl overflow-hidden z-50">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-slate-400/10">
                    <span className="font-display text-sm font-semibold text-white">
                      Expiry Notifications ({unreadCount})
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={onMarkAllRead}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#38BDF8] hover:underline"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        <span>Mark all read</span>
                      </button>
                    )}
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-400/10">
                    {notifications.length === 0 ? (
                      <p className="px-4 py-6 text-center text-xs text-slate-400">
                        No expiring or expired membership alerts.
                      </p>
                    ) : (
                      notifications.slice(0, 6).map((n) => (
                        <div
                          key={n._id}
                          onClick={() => {
                            if (!n.isRead) onMarkNotificationRead(n._id);
                            setBellOpen(false);
                            onNavigate('expiring');
                          }}
                          className={`px-4 py-3 cursor-pointer hover:bg-slate-400/[0.06] transition-colors ${
                            !n.isRead ? 'bg-sky-500/[0.04]' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-xs font-semibold ${
                                n.category === 'expired'
                                  ? 'text-rose-400'
                                  : n.category === 'expiring_1d' || n.category === 'expiring_5d'
                                    ? 'text-amber-300'
                                    : 'text-[#38BDF8]'
                              }`}
                            >
                              {n.title}
                            </span>
                            <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                              {n.expiryDateFormatted}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-300 leading-relaxed">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setBellOpen(false);
                      onNavigate('expiring');
                    }}
                    className="w-full px-4 py-2.5 text-center text-xs font-medium text-slate-200 bg-[#0D131E] hover:bg-slate-400/[0.08] border-t border-slate-400/10"
                  >
                    Open Full Expiring Memberships Center
                  </button>
                </div>
              )}
            </div>

            {/* Primary Top Bar CTA */}
            <button
              type="button"
              onClick={() => handleSelectNav('add-client')}
              className="hidden sm:inline-flex items-center gap-2 rounded-lg bg-[#38BDF8] px-3.5 py-2 text-xs font-semibold text-[#08101C] hover:bg-[#7DD3FC] transition-colors whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Add Client</span>
            </button>

            {/* Admin Profile */}
            <button
              type="button"
              onClick={() => handleSelectNav('settings')}
              className="flex items-center gap-2.5 rounded-lg border border-slate-400/15 bg-[#131B29] px-2.5 py-1.5 hover:border-sky-400/40 transition-colors shrink-0"
            >
              {!avatarErr && admin?.avatarUrl ? (
                <img
                  src={admin.avatarUrl}
                  alt={admin.fullName}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarErr(true)}
                  className="w-7 h-7 rounded-md object-cover shrink-0"
                />
              ) : (
                <div className="w-7 h-7 rounded-md bg-[#1C273A] flex items-center justify-center text-xs font-semibold text-[#38BDF8] shrink-0">
                  {admin?.fullName?.charAt(0).toUpperCase() || 'A'}
                </div>
              )}
              <div className="hidden md:block text-left max-w-[130px]">
                <p className="text-xs font-semibold text-white truncate">{admin?.fullName || 'Admin'}</p>
              </div>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="relative z-10 flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
