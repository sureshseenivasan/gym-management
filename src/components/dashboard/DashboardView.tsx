import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Users,
  UserCheck,
  UserX,
  Clock,
  UserPlus,
  IndianRupee,
  TrendingUp,
  ArrowUpRight,
  RefreshCw,
  Receipt,
  FileBarChart2,
  BellRing,
  Dumbbell,
  Search,
  ChevronRight,
  User,
} from 'lucide-react';
import { ClientItem, DashboardData, NavSection } from '../../types/gym';
import { apiFetch } from '../../utils/api';
import { formatCurrency, formatDDMMYYYY } from '../../utils/format';
import { useAuth } from '../../context/AuthContext';
import { MembershipStatusBadge } from '../ui/StatusBadge';

interface DashboardViewProps {
  data: DashboardData | null;
  loading: boolean;
  currencySymbol: string;
  onNavigate: (section: NavSection) => void;
  onViewClient: (clientId: string) => void;
  onRenewClient: (clientId: string) => void;
}

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function buildSmoothAreaPath(points: Array<{ x: number; y: number }>, baseY: number): {
  linePath: string;
  areaPath: string;
} {
  if (points.length === 0) return { linePath: '', areaPath: '' };
  if (points.length === 1) {
    const p = points[0];
    return {
      linePath: `M ${p.x} ${p.y}`,
      areaPath: `M ${p.x} ${baseY} L ${p.x} ${p.y} L ${p.x} ${baseY} Z`,
    };
  }

  let line = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const curr = points[i];
    const next = points[i + 1];
    const cx = (curr.x + next.x) / 2;
    line += ` C ${cx} ${curr.y}, ${cx} ${next.y}, ${next.x} ${next.y}`;
  }

  const last = points[points.length - 1];
  const first = points[0];
  const area = `${line} L ${last.x} ${baseY} L ${first.x} ${baseY} Z`;
  return { linePath: line, areaPath: area };
}

export function DashboardView({
  data,
  loading,
  currencySymbol,
  onNavigate,
  onViewClient,
  onRenewClient,
}: DashboardViewProps) {
  const { admin } = useAuth();
  const [hoveredGrowthIdx, setHoveredGrowthIdx] = useState<number | null>(null);
  const [hoveredRevIdx, setHoveredRevIdx] = useState<number | null>(null);
  const [growthMode, setGrowthMode] = useState<'grouped' | 'combined'>('grouped');
  const [attentionTab, setAttentionTab] = useState<'expiring' | 'expired'>('expiring');

  const [logoErr, setLogoErr] = useState(false);
  const [heroImgErr, setHeroImgErr] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');
  const [searchResults, setSearchResults] = useState<ClientItem[] | null>(null);
  const [searchingMembers, setSearchingMembers] = useState(false);

  const todayFormatted = useMemo(() => formatDDMMYYYY(new Date()), []);

  useEffect(() => {
    const q = memberSearch.trim();
    if (!q) {
      setSearchResults(null);
      setSearchingMembers(false);
      return;
    }

    let cancelled = false;
    setSearchingMembers(true);
    const timer = setTimeout(() => {
      apiFetch<{ clients: ClientItem[] }>(
        `/api/clients?search=${encodeURIComponent(q)}&limit=6`
      )
        .then((res) => {
          if (!cancelled) setSearchResults(res.clients);
        })
        .catch(() => {
          if (!cancelled) setSearchResults([]);
        })
        .finally(() => {
          if (!cancelled) setSearchingMembers(false);
        });
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [memberSearch]);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-72 rounded-xl border border-slate-300/10 bg-[#0E1624]/90 animate-pulse" />
          <div className="lg:col-span-5 h-72 rounded-xl border border-slate-300/10 bg-[#0E1624]/90 animate-pulse" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-28 rounded-xl border border-slate-300/10 bg-[#0E1624]/90 animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-80 rounded-xl border border-slate-300/10 bg-[#0E1624]/90 animate-pulse" />
          <div className="h-80 rounded-xl border border-slate-300/10 bg-[#0E1624]/90 animate-pulse" />
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { stats, monthlySeries, recentRegistrations, recentlyExpired, expiringSoonList } = data;

  const totalMembersForRing = Math.max(
    1,
    stats.activeClients + stats.expiringSoonClients + stats.expiredClients
  );
  const activePct =
    stats.totalClients > 0 ? Math.round((stats.activeClients / stats.totalClients) * 100) : 0;
  const collectionDenom = stats.totalRevenue + stats.pendingRevenue;
  const collectionPct =
    collectionDenom > 0 ? Math.round((stats.totalRevenue / collectionDenom) * 100) : 100;

  // SVG Donut Math
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const activeLen =
    stats.totalClients > 0 ? (stats.activeClients / totalMembersForRing) * circumference : 0;
  const expiringLen =
    stats.totalClients > 0
      ? (stats.expiringSoonClients / totalMembersForRing) * circumference
      : 0;
  const expiredLen =
    stats.totalClients > 0 ? (stats.expiredClients / totalMembersForRing) * circumference : 0;

  const kpiCards: Array<{
    label: string;
    value: string;
    sub: string;
    icon: React.ComponentType<{ className?: string }>;
    accent: string;
    iconBg: string;
    target: NavSection;
  }> = [
    {
      label: 'Total Clients',
      value: stats.totalClients.toLocaleString('en-IN'),
      sub: 'All registered profiles',
      icon: Users,
      accent: 'text-slate-100',
      iconBg: 'bg-slate-400/15 text-slate-200',
      target: 'clients',
    },
    {
      label: 'Active Clients',
      value: stats.activeClients.toLocaleString('en-IN'),
      sub: `${activePct}% active retention`,
      icon: UserCheck,
      accent: 'text-emerald-400',
      iconBg: 'bg-emerald-500/15 text-emerald-400',
      target: 'clients',
    },
    {
      label: 'Expiring Soon',
      value: stats.expiringSoonClients.toLocaleString('en-IN'),
      sub: 'Within next 7 days',
      icon: Clock,
      accent: 'text-amber-400',
      iconBg: 'bg-amber-500/15 text-amber-400',
      target: 'expiring',
    },
    {
      label: 'Expired Memberships',
      value: stats.expiredClients.toLocaleString('en-IN'),
      sub: 'Ready for renewal',
      icon: UserX,
      accent: 'text-rose-400',
      iconBg: 'bg-rose-500/15 text-rose-400',
      target: 'expiring',
    },
    {
      label: 'New This Month',
      value: stats.newClientsThisMonth.toLocaleString('en-IN'),
      sub: 'Joined current month',
      icon: UserPlus,
      accent: 'text-[#38BDF8]',
      iconBg: 'bg-sky-500/15 text-[#38BDF8]',
      target: 'clients',
    },
  ];

  const maxGrowth = Math.max(
    4,
    ...monthlySeries.map((m) =>
      growthMode === 'grouped' ? Math.max(m.newClients, m.renewals) : m.newClients + m.renewals
    )
  );
  const maxRevenue = Math.max(500, ...monthlySeries.map((m) => m.revenue));

  // SVG Revenue Curve Geometry
  const chartW = 560;
  const chartH = 190;
  const padX = 28;
  const padTop = 24;
  const padBottom = 14;
  const usableW = chartW - padX * 2;
  const usableH = chartH - padTop - padBottom;

  const revPoints = monthlySeries.map((item, idx) => {
    const x =
      monthlySeries.length <= 1
        ? chartW / 2
        : padX + (idx / (monthlySeries.length - 1)) * usableW;
    const y = padTop + usableH - (item.revenue / maxRevenue) * usableH;
    return { x, y, item };
  });
  const { linePath, areaPath } = buildSmoothAreaPath(
    revPoints.map((p) => ({ x: p.x, y: p.y })),
    chartH - padBottom
  );

  const activeQueue = attentionTab === 'expiring' ? expiringSoonList : recentlyExpired;

  return (
    <div className="space-y-6">
      {/* Row 1: Executive Financial Hero with F & F Logo + Gym Visual Backdrop & Membership Health */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Branded Financial & Operations Hero */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="lg:col-span-7 relative overflow-hidden rounded-2xl border border-slate-300/[0.12] bg-[#0E1624]/95 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)] p-6 flex flex-col justify-between"
        >
          {/* Architectural Gym Background Photo + Measured Contrast Scrim */}
          {!heroImgErr ? (
            <img
              src="/src/assets/images/dashboard_gym_hero_1796716033538.jpg"
              alt="F and F architectural strength and conditioning gym floor"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgErr(true)}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30"
            />
          ) : (
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#132238] via-[#0E1624] to-[#070B12]" />
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#070B12]/95 via-[#0B1322]/90 to-[#0F1B30]/75" />

          <div className="relative z-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl border border-sky-400/35 bg-[#0B101A] overflow-hidden shrink-0 shadow-lg shadow-sky-950/50 flex items-center justify-center">
                  {!logoErr ? (
                    <img
                      src="/assets/aistudio/image_676dfa9e.png"
                      alt="F & F Enterprises shield emblem"
                      referrerPolicy="no-referrer"
                      onError={() => setLogoErr(true)}
                      className="w-full h-full object-cover scale-110"
                    />
                  ) : (
                    <Dumbbell className="w-5 h-5 text-[#38BDF8]" />
                  )}
                </div>
                <div className="text-xs text-slate-300">
                  <p className="font-display font-semibold text-white text-sm">
                    {admin?.gymName || 'F & F Enterprises'}
                  </p>
                  <p className="text-slate-400 font-mono tabular-nums mt-0.5">
                    Date: {todayFormatted}
                  </p>
                </div>
              </div>

              <span className="font-mono text-xs tabular-nums text-slate-300">
                Collection rate: <strong className="text-[#38BDF8]">{collectionPct}%</strong>
              </span>
            </div>

            <h2 className="mt-5 font-display text-2xl sm:text-3xl font-bold text-white [text-wrap:balance]">
              {getTimeGreeting()}, {admin?.fullName || 'Administrator'}
            </h2>

            {/* Primary Financial Figures */}
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-6 pt-5 border-t border-slate-300/15">
              <div>
                <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
                  <IndianRupee className="w-3.5 h-3.5 text-[#38BDF8]" />
                  <span>Total Revenue Collected</span>
                </div>
                <p className="mt-2 font-mono text-3xl sm:text-4xl font-bold tracking-tight text-[#38BDF8] tabular-nums">
                  {formatCurrency(stats.totalRevenue, currencySymbol)}
                </p>
                <p className="mt-1.5 text-xs text-slate-300 font-mono tabular-nums">
                  Pending dues: {formatCurrency(stats.pendingRevenue, currencySymbol)}
                </p>
              </div>

              <div className="sm:border-l sm:border-slate-300/15 sm:pl-6">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Monthly Revenue</span>
                </div>
                <p className="mt-2 font-mono text-3xl sm:text-4xl font-bold tracking-tight text-white tabular-nums">
                  {formatCurrency(stats.monthlyRevenue, currencySymbol)}
                </p>
                <p className="mt-1.5 text-xs text-slate-300 font-mono tabular-nums">
                  {stats.newClientsThisMonth} new registration
                  {stats.newClientsThisMonth === 1 ? '' : 's'} this month
                </p>
              </div>
            </div>
          </div>

          {/* Quick Actions Footer */}
          <div className="relative z-10 mt-6 pt-5 border-t border-slate-300/15 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('add-client')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#38BDF8] to-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:from-[#7DD3FC] hover:to-[#3B82F6] transition-all whitespace-nowrap shrink-0 shadow-md shadow-sky-950/40"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Add New Client</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('renewals')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300/15 bg-[#0E1522]/85 px-3.5 py-2 text-xs font-medium text-slate-100 hover:border-sky-400/40 hover:bg-[#192438] transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>Renewals</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('payments')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300/15 bg-[#0E1522]/85 px-3.5 py-2 text-xs font-medium text-slate-100 hover:border-sky-400/40 hover:bg-[#192438] transition-colors whitespace-nowrap shrink-0"
            >
              <Receipt className="w-3.5 h-3.5 text-slate-300" />
              <span>Record Payment</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300/15 bg-[#0E1522]/85 px-3.5 py-2 text-xs font-medium text-slate-100 hover:border-sky-400/40 hover:bg-[#192438] transition-colors whitespace-nowrap shrink-0"
            >
              <FileBarChart2 className="w-3.5 h-3.5 text-slate-300" />
              <span>Reports</span>
            </button>
          </div>
        </motion.div>

        {/* Right: Membership Health Segmented Donut */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, delay: 0.04 }}
          className="lg:col-span-5 rounded-2xl border border-slate-300/[0.11] bg-[#0E1624]/92 backdrop-blur-md shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)] p-6 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-white">Membership Health</h3>
              <p className="text-xs text-slate-400 mt-0.5">Live status distribution across all clients</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('expiring')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#38BDF8] hover:underline whitespace-nowrap shrink-0"
            >
              <BellRing className="w-3.5 h-3.5" />
              <span>Alerts ({stats.unreadNotifications})</span>
            </button>
          </div>

          <div className="my-5 flex flex-col sm:flex-row items-center gap-6">
            {/* SVG Segmented Ring */}
            <div className="relative w-36 h-36 shrink-0">
              <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90" aria-hidden="true">
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke="rgba(148,163,184,0.12)"
                  strokeWidth="14"
                />
                {stats.totalClients > 0 && (
                  <>
                    <circle
                      cx="70"
                      cy="70"
                      r={radius}
                      fill="none"
                      stroke="#10B981"
                      strokeWidth="14"
                      strokeDasharray={`${activeLen} ${circumference}`}
                      strokeDashoffset={0}
                    />
                    <circle
                      cx="70"
                      cy="70"
                      r={radius}
                      fill="none"
                      stroke="#F59E0B"
                      strokeWidth="14"
                      strokeDasharray={`${expiringLen} ${circumference}`}
                      strokeDashoffset={-activeLen}
                    />
                    <circle
                      cx="70"
                      cy="70"
                      r={radius}
                      fill="none"
                      stroke="#F43F5E"
                      strokeWidth="14"
                      strokeDasharray={`${expiredLen} ${circumference}`}
                      strokeDashoffset={-(activeLen + expiringLen)}
                    />
                  </>
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-mono text-2xl font-bold text-white tabular-nums">
                  {activePct}%
                </span>
                <span className="text-[11px] text-slate-400">Active Rate</span>
              </div>
            </div>

            {/* Interactive Status Breakdown */}
            <div className="flex-1 w-full space-y-2.5">
              <button
                type="button"
                onClick={() => onNavigate('clients')}
                className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left hover:bg-slate-400/[0.08] transition-colors"
              >
                <span className="flex items-center gap-2.5 text-xs text-slate-300">
                  <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 shrink-0" />
                  <span>Active Members</span>
                </span>
                <span className="font-mono text-sm font-semibold text-white tabular-nums">
                  {stats.activeClients}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('expiring')}
                className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left hover:bg-slate-400/[0.08] transition-colors"
              >
                <span className="flex items-center gap-2.5 text-xs text-slate-300">
                  <span className="w-2.5 h-2.5 rounded-sm bg-amber-500 shrink-0" />
                  <span>Expiring Soon</span>
                </span>
                <span className="font-mono text-sm font-semibold text-amber-400 tabular-nums">
                  {stats.expiringSoonClients}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('expiring')}
                className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left hover:bg-slate-400/[0.08] transition-colors"
              >
                <span className="flex items-center gap-2.5 text-xs text-slate-300">
                  <span className="w-2.5 h-2.5 rounded-sm bg-rose-500 shrink-0" />
                  <span>Expired</span>
                </span>
                <span className="font-mono text-sm font-semibold text-rose-400 tabular-nums">
                  {stats.expiredClients}
                </span>
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-400/10 flex items-center justify-between text-xs text-slate-400">
            <span>Auto-reminders active at 15d &amp; 5d</span>
            <button
              type="button"
              onClick={() => onNavigate('clients')}
              className="inline-flex items-center gap-1 font-medium text-slate-100 hover:text-[#38BDF8] whitespace-nowrap"
            >
              <span>Directory</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </motion.div>
      </div>

      {/* Row 2: Balanced 5-Column KPI Pulse Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {kpiCards.map((card, index) => {
          const Icon = card.icon;
          return (
            <motion.button
              key={card.label}
              type="button"
              onClick={() => onNavigate(card.target)}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: index * 0.025 }}
              className="text-left rounded-2xl border border-slate-300/[0.11] bg-[#0E1624]/92 backdrop-blur-md shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)] p-5 hover:border-sky-400/40 hover:bg-[#131E32]/95 transition-all duration-150 group"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-slate-400 group-hover:text-slate-200 transition-colors">
                  {card.label}
                </span>
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${card.iconBg}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <p className={`mt-3 font-mono text-2xl font-bold tabular-nums ${card.accent}`}>
                {card.value}
              </p>
              <p className="mt-1 text-xs text-slate-400 font-mono tabular-nums">{card.sub}</p>
            </motion.button>
          );
        })}
      </div>

      {/* Row 3: Interactive Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Membership Growth Chart */}
        <div className="rounded-2xl border border-slate-300/[0.11] bg-[#0E1624]/92 backdrop-blur-md shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="font-display text-base font-semibold text-white">Membership Growth</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                New registrations vs. renewals over the last 6 months
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1 rounded-lg border border-slate-400/15 bg-[#0D131E] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setGrowthMode('grouped')}
                  className={`rounded-md px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                    growthMode === 'grouped'
                      ? 'bg-[#38BDF8] text-[#08101C] font-semibold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Grouped
                </button>
                <button
                  type="button"
                  onClick={() => setGrowthMode('combined')}
                  className={`rounded-md px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                    growthMode === 'combined'
                      ? 'bg-[#38BDF8] text-[#08101C] font-semibold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Stacked
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-300 mb-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#38BDF8]" />
              <span>New Clients</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-slate-400" />
              <span>Renewals</span>
            </span>
          </div>

          <div className="relative h-56 flex items-end gap-3 pt-6 pb-2 border-b border-slate-400/10">
            {/* Horizontal Hairline Gridlines */}
            <div className="pointer-events-none absolute inset-x-0 top-6 bottom-2 flex flex-col justify-between">
              <div className="border-t border-dashed border-slate-400/10" />
              <div className="border-t border-dashed border-slate-400/10" />
              <div className="border-t border-dashed border-slate-400/10" />
            </div>

            {monthlySeries.map((item, idx) => {
              const isHovered = hoveredGrowthIdx === idx;
              const newH = Math.max(
                item.newClients > 0 ? 10 : 4,
                Math.round((item.newClients / maxGrowth) * 165)
              );
              const renH = Math.max(
                item.renewals > 0 ? 10 : 0,
                Math.round((item.renewals / maxGrowth) * 165)
              );

              return (
                <div
                  key={item.label}
                  onMouseEnter={() => setHoveredGrowthIdx(idx)}
                  onMouseLeave={() => setHoveredGrowthIdx(null)}
                  className="flex-1 flex flex-col items-center justify-end h-full relative z-10 cursor-pointer"
                >
                  {isHovered && (
                    <div className="absolute -top-2 z-20 rounded-lg border border-slate-300/20 bg-[#0B0F17] px-2.5 py-1.5 text-[11px] text-white shadow-xl whitespace-nowrap pointer-events-none">
                      <span className="font-semibold">{item.label}</span>
                      <span className="mx-1.5 text-slate-500">·</span>
                      <span className="text-[#38BDF8] font-mono tabular-nums">{item.newClients} new</span>
                      <span className="mx-1 text-slate-500">/</span>
                      <span className="text-slate-300 font-mono tabular-nums">{item.renewals} ren</span>
                    </div>
                  )}

                  {growthMode === 'grouped' ? (
                    <div className="flex items-end gap-1.5 w-full justify-center">
                      <div
                        style={{ height: `${newH}px` }}
                        className={`w-4 sm:w-5 rounded-t bg-gradient-to-t from-[#2563EB] to-[#38BDF8] transition-opacity ${
                          isHovered ? 'opacity-100' : 'opacity-90'
                        }`}
                      />
                      <div
                        style={{ height: `${renH}px` }}
                        className={`w-4 sm:w-5 rounded-t bg-slate-400/75 transition-opacity ${
                          isHovered ? 'opacity-100' : 'opacity-80'
                        }`}
                      />
                    </div>
                  ) : (
                    <div className="flex flex-col-reverse items-center w-full justify-start">
                      <div
                        style={{ height: `${newH}px` }}
                        className="w-7 sm:w-9 rounded-b-none rounded-t-sm bg-gradient-to-t from-[#2563EB] to-[#38BDF8]"
                      />
                      {renH > 0 && (
                        <div
                          style={{ height: `${renH}px` }}
                          className="w-7 sm:w-9 rounded-t bg-slate-400/80 mb-0.5"
                        />
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between gap-3 pt-3">
            {monthlySeries.map((item) => (
              <div key={item.label} className="flex-1 text-center font-mono text-[11px] text-slate-400">
                {item.label}
              </div>
            ))}
          </div>
        </div>

        {/* Monthly Revenue Smooth Area Chart */}
        <div className="rounded-2xl border border-slate-300/[0.11] bg-[#0E1624]/92 backdrop-blur-md shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-white">Monthly Revenue Trend</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Collected membership fees across the past 6 months
              </p>
            </div>
            <span className="font-mono text-sm font-semibold text-[#38BDF8] tabular-nums">
              {formatCurrency(stats.totalRevenue, currencySymbol)}
            </span>
          </div>

          <div className="relative h-60 pt-4">
            {/* Hover Tooltip */}
            {hoveredRevIdx !== null && revPoints[hoveredRevIdx] && (
              <div
                className="absolute top-0 z-20 -translate-x-1/2 rounded-lg border border-slate-300/20 bg-[#0B0F17] px-3 py-1.5 text-[11px] text-white shadow-xl whitespace-nowrap pointer-events-none"
                style={{
                  left: `${(revPoints[hoveredRevIdx].x / chartW) * 100}%`,
                }}
              >
                <span className="font-semibold">{revPoints[hoveredRevIdx].item.label}</span>
                <span className="mx-1.5 text-slate-500">·</span>
                <span className="text-[#38BDF8] font-mono font-semibold tabular-nums">
                  {formatCurrency(revPoints[hoveredRevIdx].item.revenue, currencySymbol)}
                </span>
              </div>
            )}

            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="w-full h-48 overflow-visible"
              preserveAspectRatio="none"
            >
              <defs>
                <linearGradient id="revAreaGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.34" />
                  <stop offset="100%" stopColor="#2563EB" stopOpacity="0.0" />
                </linearGradient>
                <linearGradient id="revStrokeGradient" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#2563EB" />
                  <stop offset="50%" stopColor="#38BDF8" />
                  <stop offset="100%" stopColor="#7DD3FC" />
                </linearGradient>
              </defs>

              {/* Dashed Gridlines */}
              {[0.2, 0.5, 0.85].map((ratio, idx) => {
                const y = padTop + usableH * ratio;
                return (
                  <line
                    key={idx}
                    x1={padX}
                    y1={y}
                    x2={chartW - padX}
                    y2={y}
                    stroke="rgba(148,163,184,0.12)"
                    strokeDasharray="4 4"
                  />
                );
              })}

              {/* Baseline */}
              <line
                x1={padX}
                y1={chartH - padBottom}
                x2={chartW - padX}
                y2={chartH - padBottom}
                stroke="rgba(148,163,184,0.18)"
              />

              {/* Area + Smooth Curve */}
              {areaPath && <path d={areaPath} fill="url(#revAreaGradient)" />}
              {linePath && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="url(#revStrokeGradient)"
                  strokeWidth="2.75"
                  strokeLinecap="round"
                />
              )}

              {/* Crosshair + Nodes */}
              {revPoints.map((pt, idx) => {
                const active = hoveredRevIdx === idx;
                return (
                  <g key={pt.item.label}>
                    {active && (
                      <line
                        x1={pt.x}
                        y1={padTop}
                        x2={pt.x}
                        y2={chartH - padBottom}
                        stroke="rgba(56,189,248,0.4)"
                        strokeDasharray="3 3"
                      />
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={active ? 6 : 3.5}
                      fill={active ? '#38BDF8' : '#131B29'}
                      stroke="#38BDF8"
                      strokeWidth="2"
                    />
                    <rect
                      x={pt.x - usableW / Math.max(2, revPoints.length * 2)}
                      y={0}
                      width={usableW / Math.max(1, revPoints.length - 1)}
                      height={chartH}
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredRevIdx(idx)}
                      onMouseLeave={() => setHoveredRevIdx(null)}
                    />
                  </g>
                );
              })}
            </svg>

            <div className="flex items-center justify-between gap-2 pt-2 px-1">
              {monthlySeries.map((item) => (
                <div key={item.label} className="flex-1 text-center">
                  <p className="font-mono text-[11px] text-slate-400">{item.label}</p>
                  <p className="font-mono text-[10px] text-slate-400 tabular-nums mt-0.5">
                    {item.revenue > 0 ? formatCurrency(item.revenue, currencySymbol) : '0'}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Row 4: Recent Registrations (with Member Profile Lookup) & Attention Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Client Registrations */}
        <div className="rounded-2xl border border-slate-300/[0.11] bg-[#0E1624]/92 backdrop-blur-md shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)] overflow-hidden flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-300/[0.08]">
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                {memberSearch.trim() ? 'Member Profile Results' : 'Recent Client Registrations'}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Click any member name to open their full profile
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('clients')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#38BDF8] hover:underline whitespace-nowrap shrink-0"
            >
              <span>View All</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Inline Member Search Bar */}
          <div className="px-5 py-3 border-b border-slate-300/[0.07] bg-[#0A101B]/70">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder="Find client by name (e.g. Arumugam), ID, or phone..."
                className="w-full rounded-lg border border-slate-300/[0.12] bg-[#070B12] pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-[#38BDF8] focus:outline-none transition-colors"
              />
            </div>
          </div>

          <div className="divide-y divide-slate-300/[0.07] flex-1">
            {(() => {
              const displayedClients = memberSearch.trim()
                ? searchResults || []
                : recentRegistrations;

              if (memberSearch.trim() && searchingMembers) {
                return (
                  <div className="p-5 space-y-3">
                    {Array.from({ length: 3 }).map((_, idx) => (
                      <div key={idx} className="h-12 rounded-lg bg-[#131E32] animate-pulse" />
                    ))}
                  </div>
                );
              }

              if (displayedClients.length === 0) {
                return (
                  <div className="px-6 py-10 text-center space-y-3">
                    <p className="text-sm text-slate-400">
                      {memberSearch.trim()
                        ? `No members matched "${memberSearch.trim()}".`
                        : 'No clients registered yet.'}
                    </p>
                    {!memberSearch.trim() && (
                      <button
                        type="button"
                        onClick={() => onNavigate('add-client')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#38BDF8] px-4 py-2 text-xs font-semibold text-[#08101C] hover:bg-[#7DD3FC]"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Register First Client</span>
                      </button>
                    )}
                  </div>
                );
              }

              return displayedClients.map((client) => (
                <div
                  key={client._id}
                  onClick={() => onViewClient(client._id)}
                  className="group px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-sky-400/[0.05] cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {client.profilePhoto ? (
                      <img
                        src={client.profilePhoto}
                        alt={client.fullName}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-lg object-cover border border-slate-300/15 shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-lg bg-[#162238] border border-sky-400/20 flex items-center justify-center font-display text-xs font-bold text-[#38BDF8] shrink-0">
                        {client.fullName
                          .split(' ')
                          .map((p) => p[0])
                          .join('')
                          .slice(0, 2)
                          .toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onViewClient(client._id);
                        }}
                        className="text-left inline-flex items-center gap-1.5 text-sm font-semibold text-white group-hover:text-[#38BDF8] hover:underline decoration-[#38BDF8]/70 underline-offset-4 transition-colors truncate max-w-full"
                      >
                        <span className="truncate">{client.fullName}</span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-[#38BDF8] group-hover:translate-x-0.5 transition-all shrink-0" />
                      </button>
                      <p className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums truncate">
                        {client.clientId} · {client.planName} · Joined {client.joiningDateFormatted}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <MembershipStatusBadge status={client.membershipStatus} />
                  </div>
                </div>
              ));
            })()}
          </div>
        </div>

        {/* Expiring Soon / Recently Expired Action Queue */}
        <div className="rounded-2xl border border-slate-300/[0.11] bg-[#0E1624]/92 backdrop-blur-md shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)] overflow-hidden flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-300/[0.08]">
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Renewal Follow-Up Queue
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Click a member name to inspect profile or renew plan
              </p>
            </div>

            <div className="flex items-center gap-1 rounded-lg border border-slate-300/15 bg-[#090E18] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setAttentionTab('expiring')}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                  attentionTab === 'expiring'
                    ? 'bg-[#38BDF8] text-[#08101C] font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Expiring ({expiringSoonList.length})
              </button>
              <button
                type="button"
                onClick={() => setAttentionTab('expired')}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                  attentionTab === 'expired'
                    ? 'bg-[#38BDF8] text-[#08101C] font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Expired ({recentlyExpired.length})
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-300/[0.07] flex-1">
            {activeQueue.length === 0 ? (
              <div className="px-6 py-10 text-center space-y-2">
                <p className="text-sm text-slate-300">
                  {attentionTab === 'expiring'
                    ? 'No memberships expiring within the next 7 days.'
                    : 'No expired memberships right now.'}
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('expiring')}
                  className="text-xs font-medium text-[#38BDF8] hover:underline"
                >
                  Open Alerts &amp; SMS/Email Log
                </button>
              </div>
            ) : (
              activeQueue.map((client) => (
                <div
                  key={client._id}
                  className="group px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-sky-400/[0.04] transition-colors"
                >
                  <div
                    className="min-w-0 cursor-pointer flex-1"
                    onClick={() => onViewClient(client._id)}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onViewClient(client._id);
                      }}
                      className="text-left inline-flex items-center gap-1.5 text-sm font-semibold text-white group-hover:text-[#38BDF8] hover:underline decoration-[#38BDF8]/70 underline-offset-4 transition-colors truncate max-w-full"
                    >
                      <span className="truncate">{client.fullName}</span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-[#38BDF8] group-hover:translate-x-0.5 transition-all shrink-0" />
                    </button>
                    <p className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums truncate">
                      {client.clientId} · {client.phone} · End {client.membershipEndDateFormatted}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onViewClient(client._id)}
                      aria-label={`View ${client.fullName} profile`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300/15 bg-[#121B2D] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400/40 hover:text-white transition-colors whitespace-nowrap"
                    >
                      <User className="w-3 h-3 text-slate-400" />
                      <span>Profile</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRenewClient(client._id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-[#38BDF8] hover:bg-[#38BDF8] hover:text-[#08101C] transition-colors whitespace-nowrap shrink-0"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Renew</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
