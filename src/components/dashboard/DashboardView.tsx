import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Users,
  UserCheck,
  UserX,
  Clock,
  UserPlus,
  DollarSign,
  TrendingUp,
  ArrowUpRight,
  RefreshCw,
  Receipt,
  FileBarChart2,
} from 'lucide-react';
import { DashboardData, NavSection } from '../../types/gym';
import { formatCurrency } from '../../utils/format';
import { MembershipStatusBadge } from '../ui/StatusBadge';

interface DashboardViewProps {
  data: DashboardData | null;
  loading: boolean;
  currencySymbol: string;
  onNavigate: (section: NavSection) => void;
  onViewClient: (clientId: string) => void;
  onRenewClient: (clientId: string) => void;
}

export function DashboardView({
  data,
  loading,
  currencySymbol,
  onNavigate,
  onViewClient,
  onRenewClient,
}: DashboardViewProps) {
  const [hoveredGrowthIdx, setHoveredGrowthIdx] = useState<number | null>(null);
  const [hoveredRevIdx, setHoveredRevIdx] = useState<number | null>(null);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="h-28 rounded-xl border border-white/[0.08] bg-[#1A1A1A] animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-80 rounded-xl border border-white/[0.08] bg-[#1A1A1A] animate-pulse" />
          <div className="h-80 rounded-xl border border-white/[0.08] bg-[#1A1A1A] animate-pulse" />
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { stats, monthlySeries, recentRegistrations, recentlyExpired } = data;

  const statCards = [
    {
      label: 'Total Clients',
      value: stats.totalClients.toLocaleString(),
      sub: 'Registered members',
      icon: Users,
      accent: 'text-white',
      iconBg: 'bg-white/[0.08] text-white',
    },
    {
      label: 'Active Clients',
      value: stats.activeClients.toLocaleString(),
      sub: 'Valid memberships',
      icon: UserCheck,
      accent: 'text-emerald-400',
      iconBg: 'bg-emerald-500/15 text-emerald-400',
    },
    {
      label: 'Expiring Soon',
      value: stats.expiringSoonClients.toLocaleString(),
      sub: 'Within next 7 days',
      icon: Clock,
      accent: 'text-amber-400',
      iconBg: 'bg-amber-500/15 text-amber-400',
    },
    {
      label: 'Expired Memberships',
      value: stats.expiredClients.toLocaleString(),
      sub: 'Require renewal',
      icon: UserX,
      accent: 'text-red-400',
      iconBg: 'bg-red-500/15 text-red-400',
    },
    {
      label: 'New Clients This Month',
      value: stats.newClientsThisMonth.toLocaleString(),
      sub: 'Current billing month',
      icon: UserPlus,
      accent: 'text-[#B6FF00]',
      iconBg: 'bg-[#B6FF00]/15 text-[#B6FF00]',
    },
    {
      label: 'Total Revenue',
      value: formatCurrency(stats.totalRevenue, currencySymbol),
      sub: `Pending: ${formatCurrency(stats.pendingRevenue, currencySymbol)}`,
      icon: DollarSign,
      accent: 'text-[#B6FF00]',
      iconBg: 'bg-[#B6FF00]/15 text-[#B6FF00]',
    },
    {
      label: 'Monthly Revenue',
      value: formatCurrency(stats.monthlyRevenue, currencySymbol),
      sub: 'Collected this month',
      icon: TrendingUp,
      accent: 'text-white',
      iconBg: 'bg-white/[0.08] text-[#B6FF00]',
    },
  ];

  const maxGrowth = Math.max(
    4,
    ...monthlySeries.map((m) => m.newClients + m.renewals)
  );
  const maxRevenue = Math.max(
    100,
    ...monthlySeries.map((m) => m.revenue)
  );

  return (
    <div className="space-y-6">
      {/* Quick Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-[#181818] px-5 py-4">
        <div>
          <h2 className="font-display text-base font-semibold text-white">Club Operations Overview</h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Live database metrics · Automatic status checks across all memberships
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('add-client')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#B6FF00] px-3.5 py-2 text-xs font-semibold text-[#111111] hover:bg-[#c8ff3d] transition-colors whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>New Client</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('renewals')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#222222] px-3.5 py-2 text-xs font-medium text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#B6FF00]" />
            <span>Renewals</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('payments')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#222222] px-3.5 py-2 text-xs font-medium text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
          >
            <Receipt className="w-3.5 h-3.5 text-zinc-300" />
            <span>Record Payment</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#222222] px-3.5 py-2 text-xs font-medium text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
          >
            <FileBarChart2 className="w-3.5 h-3.5 text-zinc-300" />
            <span>Export Reports</span>
          </button>
        </div>
      </div>

      {/* 7 Statistic Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card, index) => {
          const Icon = card.icon;
          return (
            <motion.div
              key={card.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: index * 0.04 }}
              className="rounded-xl border border-white/[0.08] bg-gradient-to-b from-[#1F1F1F] to-[#171717] p-5 hover:border-white/20 transition-colors"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-zinc-400">{card.label}</span>
                <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${card.iconBg}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <p className={`mt-3 font-mono text-2xl font-semibold tabular-nums ${card.accent}`}>
                {card.value}
              </p>
              <p className="mt-1.5 text-xs text-zinc-500 font-mono tabular-nums">{card.sub}</p>
            </motion.div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Membership Growth Chart */}
        <div className="rounded-xl border border-white/[0.08] bg-[#181818] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h3 className="font-display text-base font-semibold text-white">Membership Growth</h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                New registrations vs. renewals over the last 6 months
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-zinc-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#B6FF00]" />
                <span>New</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-zinc-400" />
                <span>Renewals</span>
              </span>
            </div>
          </div>

          <div className="relative h-60 flex items-end gap-3 pt-6 pb-2 border-b border-white/[0.08]">
            {monthlySeries.map((item, idx) => {
              const newH = Math.max(6, Math.round((item.newClients / maxGrowth) * 165));
              const renH = Math.max(item.renewals > 0 ? 6 : 0, Math.round((item.renewals / maxGrowth) * 165));
              const isHovered = hoveredGrowthIdx === idx;
              return (
                <div
                  key={item.label}
                  onMouseEnter={() => setHoveredGrowthIdx(idx)}
                  onMouseLeave={() => setHoveredGrowthIdx(null)}
                  className="flex-1 flex flex-col items-center justify-end h-full relative group"
                >
                  {isHovered && (
                    <div className="absolute -top-2 z-10 rounded-lg border border-white/15 bg-[#111111] px-2.5 py-1.5 text-[11px] text-white shadow-xl whitespace-nowrap pointer-events-none">
                      <span className="font-semibold">{item.label}</span>
                      <span className="mx-1.5 text-zinc-500">·</span>
                      <span className="text-[#B6FF00] font-mono tabular-nums">{item.newClients} new</span>
                      <span className="mx-1 text-zinc-500">/</span>
                      <span className="text-zinc-300 font-mono tabular-nums">{item.renewals} ren</span>
                    </div>
                  )}
                  <div className="flex items-end gap-1.5 w-full justify-center">
                    <div
                      style={{ height: `${newH}px` }}
                      className="w-5 sm:w-6 rounded-t bg-[#B6FF00] transition-opacity group-hover:opacity-90"
                    />
                    <div
                      style={{ height: `${renH}px` }}
                      className="w-5 sm:w-6 rounded-t bg-zinc-500 transition-opacity group-hover:opacity-90"
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between gap-3 pt-3">
            {monthlySeries.map((item) => (
              <div key={item.label} className="flex-1 text-center font-mono text-[11px] text-zinc-400">
                {item.label}
              </div>
            ))}
          </div>
        </div>

        {/* Monthly Revenue Chart */}
        <div className="rounded-xl border border-white/[0.08] bg-[#181818] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h3 className="font-display text-base font-semibold text-white">Monthly Revenue</h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Collected membership fees across the past 6 months
              </p>
            </div>
            <span className="font-mono text-sm font-semibold text-[#B6FF00] tabular-nums">
              {formatCurrency(stats.totalRevenue, currencySymbol)} total
            </span>
          </div>

          <div className="relative h-60 flex items-end gap-3 pt-6 pb-2 border-b border-white/[0.08]">
            {monthlySeries.map((item, idx) => {
              const barH = Math.max(item.revenue > 0 ? 12 : 4, Math.round((item.revenue / maxRevenue) * 165));
              const isHovered = hoveredRevIdx === idx;
              return (
                <div
                  key={item.label}
                  onMouseEnter={() => setHoveredRevIdx(idx)}
                  onMouseLeave={() => setHoveredRevIdx(null)}
                  className="flex-1 flex flex-col items-center justify-end h-full relative group"
                >
                  {isHovered && (
                    <div className="absolute -top-2 z-10 rounded-lg border border-white/15 bg-[#111111] px-2.5 py-1.5 text-[11px] text-white shadow-xl whitespace-nowrap pointer-events-none">
                      <span className="font-semibold">{item.label}</span>
                      <span className="mx-1.5 text-zinc-500">·</span>
                      <span className="text-[#B6FF00] font-mono tabular-nums">
                        {formatCurrency(item.revenue, currencySymbol)}
                      </span>
                    </div>
                  )}
                  <span className="mb-1.5 font-mono text-[10px] text-zinc-400 tabular-nums">
                    {item.revenue > 0 ? formatCurrency(item.revenue, currencySymbol) : '0'}
                  </span>
                  <div
                    style={{ height: `${barH}px` }}
                    className={`w-8 sm:w-10 rounded-t transition-colors ${
                      idx === monthlySeries.length - 1
                        ? 'bg-[#B6FF00]'
                        : 'bg-[#2E2E2E] group-hover:bg-[#B6FF00]/70'
                    }`}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between gap-3 pt-3">
            {monthlySeries.map((item) => (
              <div key={item.label} className="flex-1 text-center font-mono text-[11px] text-zinc-400">
                {item.label}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Tables: Recent Registrations & Recently Expired Memberships */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Client Registrations */}
        <div className="rounded-xl border border-white/[0.08] bg-[#181818] overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
            <div>
              <h3 className="font-display text-base font-semibold text-white">Recent Client Registrations</h3>
              <p className="text-xs text-zinc-400 mt-0.5">Latest members added to the club</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('clients')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#B6FF00] hover:underline whitespace-nowrap shrink-0"
            >
              <span>View All</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-white/[0.06]">
            {recentRegistrations.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-zinc-400">
                No clients registered yet.
              </div>
            ) : (
              recentRegistrations.map((client) => (
                <div
                  key={client._id}
                  onClick={() => onViewClient(client._id)}
                  className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-white/[0.03] cursor-pointer transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white truncate">{client.fullName}</p>
                    <p className="text-xs text-zinc-400 mt-0.5 font-mono tabular-nums truncate">
                      {client.clientId} · {client.planName} · Joined {client.joiningDateFormatted}
                    </p>
                  </div>
                  <MembershipStatusBadge status={client.membershipStatus} />
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recently Expired Memberships */}
        <div className="rounded-xl border border-white/[0.08] bg-[#181818] overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
            <div>
              <h3 className="font-display text-base font-semibold text-white">Recently Expired Memberships</h3>
              <p className="text-xs text-zinc-400 mt-0.5">Expired clients ready for renewal follow-up</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('expiring')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#B6FF00] hover:underline whitespace-nowrap shrink-0"
            >
              <span>Manage Alerts</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-white/[0.06]">
            {recentlyExpired.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-zinc-400">
                All memberships are currently valid.
              </div>
            ) : (
              recentlyExpired.map((client) => (
                <div
                  key={client._id}
                  className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-white/[0.03] transition-colors"
                >
                  <div className="min-w-0 cursor-pointer" onClick={() => onViewClient(client._id)}>
                    <p className="text-sm font-medium text-white truncate">{client.fullName}</p>
                    <p className="text-xs text-zinc-400 mt-0.5 font-mono tabular-nums truncate">
                      {client.clientId} · {client.phone} · Ended {client.membershipEndDateFormatted}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRenewClient(client._id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#B6FF00]/40 bg-[#B6FF00]/10 px-3 py-1.5 text-xs font-semibold text-[#B6FF00] hover:bg-[#B6FF00] hover:text-[#111111] transition-colors whitespace-nowrap shrink-0"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Renew</span>
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
