import React, { useState } from 'react';
import { BellRing, CheckCheck, RefreshCw, Eye } from 'lucide-react';
import { ExpiryNotification } from '../../types/gym';

interface ExpiringViewProps {
  notifications: ExpiryNotification[];
  unreadCount: number;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onRenewClient: (clientRef: string) => void;
  onViewClient: (clientRef: string) => void;
}

type CategoryFilter = 'all' | 'expired' | 'expiring_1d' | 'expiring_3d' | 'expiring_7d';

export function ExpiringView({
  notifications,
  unreadCount,
  onMarkRead,
  onMarkAllRead,
  onRenewClient,
  onViewClient,
}: ExpiringViewProps) {
  const [filter, setFilter] = useState<CategoryFilter>('all');

  const counts = {
    all: notifications.length,
    expired: notifications.filter((n) => n.category === 'expired').length,
    expiring_1d: notifications.filter((n) => n.category === 'expiring_1d').length,
    expiring_3d: notifications.filter((n) => n.category === 'expiring_3d').length,
    expiring_7d: notifications.filter((n) => n.category === 'expiring_7d').length,
  };

  const visible =
    filter === 'all' ? notifications : notifications.filter((n) => n.category === filter);

  const tabs: Array<{ id: CategoryFilter; label: string; count: number }> = [
    { id: 'all', label: 'All Alerts', count: counts.all },
    { id: 'expired', label: 'Expired', count: counts.expired },
    { id: 'expiring_1d', label: 'Expires Tomorrow / Today', count: counts.expiring_1d },
    { id: 'expiring_3d', label: 'Expiring in 3 Days', count: counts.expiring_3d },
    { id: 'expiring_7d', label: 'Expiring in 7 Days', count: counts.expiring_7d },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-white">
            Expiry Notifications & Follow-Up Queue
          </h2>
          <p className="text-sm text-zinc-400 mt-1">
            Automated alerts for memberships expiring within 7 days, 3 days, tomorrow, or already expired.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={onMarkAllRead}
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#1F1F1F] px-4 py-2 text-xs font-medium text-white hover:bg-white/10 whitespace-nowrap shrink-0"
          >
            <CheckCheck className="w-4 h-4 text-[#B6FF00]" />
            <span>Mark All Read ({unreadCount})</span>
          </button>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#181818] p-1.5">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id)}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              filter === t.id
                ? 'bg-[#B6FF00] text-[#111111] font-semibold'
                : 'text-zinc-300 hover:bg-white/[0.05] hover:text-white'
            }`}
          >
            <span>{t.label}</span>
            <span
              className={`font-mono text-[11px] tabular-nums ${
                filter === t.id ? 'text-[#111111]' : 'text-zinc-400'
              }`}
            >
              ({t.count})
            </span>
          </button>
        ))}
      </div>

      {/* Alert List */}
      <div className="rounded-xl border border-white/[0.08] bg-[#181818] divide-y divide-white/[0.06]">
        {visible.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <BellRing className="w-8 h-8 text-zinc-600 mx-auto mb-3" />
            <p className="text-sm font-medium text-zinc-300">No membership expiry alerts in this category</p>
            <p className="text-xs text-zinc-500 mt-1">All checked memberships are clear.</p>
          </div>
        ) : (
          visible.map((n) => (
            <div
              key={n._id}
              className={`px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                !n.isRead ? 'bg-white/[0.02]' : ''
              }`}
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span
                    className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                      n.category === 'expired'
                        ? 'border-red-500/30 bg-red-500/10 text-red-300'
                        : n.category === 'expiring_1d'
                          ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                          : 'border-[#B6FF00]/30 bg-[#B6FF00]/10 text-[#B6FF00]'
                    }`}
                  >
                    {n.title}
                  </span>
                  <span className="font-mono text-xs text-zinc-400 tabular-nums">
                    {n.clientId} · {n.phone} · End: {n.expiryDateFormatted}
                  </span>
                  {!n.isRead && (
                    <span className="text-[11px] font-medium text-[#B6FF00]">Unread</span>
                  )}
                </div>
                <p className="text-sm text-zinc-200">{n.message}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => onMarkRead(n._id)}
                    className="rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-white/5 whitespace-nowrap"
                  >
                    Mark Read
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onViewClient(n.clientRef)}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#222222] px-3 py-1.5 text-xs font-medium text-white hover:bg-white/10 whitespace-nowrap"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Profile</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRenewClient(n.clientRef)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#B6FF00] px-3.5 py-1.5 text-xs font-semibold text-[#111111] hover:bg-[#c8ff3d] whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Renew</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
