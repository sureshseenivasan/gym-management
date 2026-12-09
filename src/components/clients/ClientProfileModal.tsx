import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  X,
  RefreshCw,
  Edit3,
  Phone,
  Mail,
  MapPin,
  ShieldAlert,
  Calendar,
  Send,
  Copy,
  Check,
  CreditCard,
  History,
  User,
  AlertCircle,
  Clock,
} from 'lucide-react';
import { ClientItem, MembershipHistoryItem, PaymentItem } from '../../types/gym';
import { apiFetch } from '../../utils/api';
import { formatCurrency } from '../../utils/format';
import { useToast } from '../../context/ToastContext';
import { MembershipStatusBadge, PaymentStatusBadge } from '../ui/StatusBadge';

interface ClientProfileModalProps {
  clientId: string;
  currencySymbol: string;
  onClose: () => void;
  onEdit: (client: ClientItem) => void;
  onRenew: (client: ClientItem) => void;
}

type ProfileTab = 'overview' | 'history' | 'payments';

export function ClientProfileModal({
  clientId,
  currencySymbol,
  onClose,
  onEdit,
  onRenew,
}: ClientProfileModalProps) {
  const { showToast } = useToast();
  const [client, setClient] = useState<ClientItem | null>(null);
  const [history, setHistory] = useState<MembershipHistoryItem[]>([]);
  const [payments, setPayments] = useState<PaymentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ProfileTab>('overview');
  const [sendingMsg, setSendingMsg] = useState(false);
  const [sendingExpiry, setSendingExpiry] = useState(false);
  const [imgErr, setImgErr] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    setImgErr(false);
    try {
      const res = await apiFetch<{
        client: ClientItem;
        history: MembershipHistoryItem[];
        payments: PaymentItem[];
      }>(`/api/clients/${encodeURIComponent(clientId)}`);
      setClient(res.client);
      setHistory(res.history);
      setPayments(res.payments);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load member profile.');
    } finally {
      setLoading(false);
    }
  }, [clientId]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleCopy = (label: string, value: string) => {
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(value).then(() => {
      setCopiedField(label);
      showToast(`${label} copied to clipboard.`);
      setTimeout(() => setCopiedField(null), 1800);
    });
  };

  const totalPaid = useMemo(
    () => payments.reduce((sum, p) => sum + (p.paidAmount || 0), 0),
    [payments]
  );

  const balanceDue = useMemo(
    () =>
      payments.reduce(
        (sum, p) => sum + Math.max(0, (p.amount || 0) - (p.paidAmount || 0)),
        0
      ),
    [payments]
  );

  const cycleMetrics = useMemo(() => {
    if (!client) return { progressPct: 0, totalDays: 0, statusLabel: '' };
    const start = new Date(client.joiningDate).getTime();
    const end = new Date(client.membershipEndDate).getTime();
    const now = Date.now();
    const totalMs = Math.max(1, end - start);
    const elapsedMs = Math.max(0, Math.min(totalMs, now - start));
    const progressPct = Math.round((elapsedMs / totalMs) * 100);
    const totalDays = Math.max(1, Math.round(totalMs / (1000 * 60 * 60 * 24)));

    const days = client.daysRemaining;
    const statusLabel =
      days < 0
        ? `Expired ${Math.abs(days)} day${Math.abs(days) === 1 ? '' : 's'} ago`
        : days === 0
          ? 'Expires today'
          : `${days} day${days === 1 ? '' : 's'} remaining`;

    return { progressPct, totalDays, statusLabel };
  }, [client]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Member Profile"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl rounded-2xl border border-slate-300/[0.14] bg-[#0D1422] shadow-2xl my-6 overflow-hidden">
        {/* Top Modal Utility Bar */}
        <div className="flex items-center justify-between px-6 py-3.5 border-b border-slate-300/[0.08] bg-[#090E18]">
          <div className="flex items-center gap-2.5 text-xs text-slate-400">
            <User className="w-4 h-4 text-[#38BDF8]" />
            <span className="font-display font-semibold text-sm text-white">Member Profile</span>
            {client && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-slate-300 tabular-nums">{client.clientId}</span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close member profile"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-300/10 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {loading ? (
          <div className="p-6 sm:p-8 space-y-5">
            <div className="h-28 rounded-xl bg-[#131D30] animate-pulse" />
            <div className="h-20 rounded-xl bg-[#131D30] animate-pulse" />
            <div className="h-48 rounded-xl bg-[#131D30] animate-pulse" />
          </div>
        ) : errorMsg || !client ? (
          <div className="p-10 text-center space-y-4">
            <div className="mx-auto w-12 h-12 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div>
              <h4 className="font-display text-lg font-semibold text-white">
                Could Not Load Member Profile
              </h4>
              <p className="mt-1 text-sm text-slate-400">
                {errorMsg || 'The requested member record could not be found.'}
              </p>
            </div>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={loadProfile}
                className="rounded-lg bg-[#38BDF8] px-4 py-2 text-xs font-semibold text-[#08101C] hover:bg-[#7DD3FC]"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-300/15 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-300/10"
              >
                Close
              </button>
            </div>
          </div>
        ) : (
          <div className="max-h-[84vh] overflow-y-auto">
            {/* Profile Hero Banner */}
            <div className="relative overflow-hidden bg-gradient-to-br from-[#0F1B2F] via-[#121E33] to-[#0B1220] px-6 py-6 border-b border-slate-300/[0.08]">
              <div className="pointer-events-none absolute -right-12 -top-12 w-56 h-56 rounded-full bg-sky-500/10 blur-3xl" />

              <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
                <div className="flex items-center gap-4 min-w-0">
                  {client.profilePhoto && !imgErr ? (
                    <img
                      src={client.profilePhoto}
                      alt={client.fullName}
                      referrerPolicy="no-referrer"
                      onError={() => setImgErr(true)}
                      className="w-20 h-20 rounded-2xl object-cover border border-sky-400/30 shadow-lg shrink-0"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[#1B2B45] to-[#0F1829] border border-sky-400/30 flex items-center justify-center font-display text-2xl font-bold text-[#38BDF8] shadow-lg shrink-0">
                      {client.fullName
                        .split(' ')
                        .map((n) => n[0])
                        .join('')
                        .slice(0, 2)
                        .toUpperCase()}
                    </div>
                  )}

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="font-display text-2xl sm:text-3xl font-bold text-white truncate">
                        {client.fullName}
                      </h2>
                      <MembershipStatusBadge status={client.membershipStatus} />
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-300">
                      <span className="font-mono text-[#38BDF8] font-medium tabular-nums">
                        {client.clientId}
                      </span>
                      <span aria-hidden="true" className="text-slate-500">·</span>
                      <span>
                        {client.gender}, {client.age} yrs
                      </span>
                      <span aria-hidden="true" className="text-slate-500">·</span>
                      <span className="font-medium text-white">{client.planName}</span>
                    </div>
                    <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-mono tabular-nums">
                      <Clock
                        className={`w-3.5 h-3.5 ${
                          client.daysRemaining < 0
                            ? 'text-rose-400'
                            : client.daysRemaining <= 7
                              ? 'text-amber-400'
                              : 'text-emerald-400'
                        }`}
                      />
                      <span
                        className={
                          client.daysRemaining < 0
                            ? 'text-rose-300'
                            : client.daysRemaining <= 7
                              ? 'text-amber-300'
                              : 'text-emerald-300'
                        }
                      >
                        {cycleMetrics.statusLabel}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Primary Profile Actions */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onRenew(client)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#38BDF8] to-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:from-[#7DD3FC] hover:to-[#3B82F6] transition-all shadow-md shadow-sky-950/40 whitespace-nowrap"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Renew Plan</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onEdit(client)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300/15 bg-[#121B2D] px-3.5 py-2 text-xs font-medium text-white hover:border-sky-400/40 hover:bg-[#19253D] transition-colors whitespace-nowrap"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-slate-300" />
                    <span>Edit Profile</span>
                  </button>
                  <button
                    type="button"
                    disabled={sendingMsg}
                    onClick={async () => {
                      setSendingMsg(true);
                      try {
                        const res = await apiFetch<{
                          messaging: {
                            email: { status: string; providerNote: string };
                            sms: { status: string; providerNote: string };
                          };
                        }>(`/api/clients/${client._id}/send-confirmation`, {
                          method: 'POST',
                        });
                        if (res.messaging?.email?.status === 'failed') {
                          showToast(res.messaging.email.providerNote, 'error');
                        } else if (res.messaging?.sms?.status === 'failed') {
                          showToast(res.messaging.sms.providerNote, 'error');
                        } else {
                          showToast(`Booking Email & SMS processed for ${client.fullName}.`);
                        }
                      } catch {
                        showToast('Failed to dispatch confirmation message.', 'error');
                      } finally {
                        setSendingMsg(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300/15 bg-[#121B2D] px-3 py-2 text-xs font-medium text-slate-200 hover:border-sky-400/40 hover:text-white disabled:opacity-60 transition-colors whitespace-nowrap"
                  >
                    <Send className="w-3.5 h-3.5 text-[#38BDF8]" />
                    <span>{sendingMsg ? 'Sending...' : 'Booking Alert'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={sendingExpiry}
                    onClick={async () => {
                      setSendingExpiry(true);
                      try {
                        const res = await apiFetch<{
                          messaging: {
                            email: { status: string; providerNote: string };
                            sms: { status: string; providerNote: string };
                          };
                        }>(`/api/clients/${client._id}/send-expiry-alert`, {
                          method: 'POST',
                        });
                        if (res.messaging?.email?.status === 'failed') {
                          showToast(res.messaging.email.providerNote, 'error');
                        } else if (res.messaging?.sms?.status === 'failed') {
                          showToast(res.messaging.sms.providerNote, 'error');
                        } else {
                          showToast(`Expiry alert Email & SMS processed for ${client.fullName}.`);
                        }
                      } catch {
                        showToast('Failed to dispatch expiry alert.', 'error');
                      } finally {
                        setSendingExpiry(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/10 px-3 py-2 text-xs font-medium text-[#38BDF8] hover:bg-sky-500/20 disabled:opacity-60 transition-colors whitespace-nowrap"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{sendingExpiry ? 'Sending...' : 'Expiry Alert'}</span>
                  </button>
                </div>
              </div>

              {/* Membership Cycle Progress */}
              <div className="relative z-10 mt-6 pt-5 border-t border-slate-300/[0.08]">
                <div className="flex items-center justify-between text-xs text-slate-400 mb-2 font-mono tabular-nums">
                  <span>Joined {client.joiningDateFormatted}</span>
                  <span className="text-slate-300">
                    {cycleMetrics.progressPct}% of {cycleMetrics.totalDays}-day cycle elapsed
                  </span>
                  <span className="text-[#38BDF8] font-medium">
                    Ends {client.membershipEndDateFormatted}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-800/90 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      client.daysRemaining < 0
                        ? 'bg-rose-500'
                        : client.daysRemaining <= 7
                          ? 'bg-amber-400'
                          : 'bg-gradient-to-r from-[#2563EB] to-[#38BDF8]'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(4, cycleMetrics.progressPct))}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Key Metrics Strip (Hairline Dividers, Zero Nested Cards) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-300/[0.08] border-b border-slate-300/[0.08] bg-[#0B111D]">
              <div className="px-5 py-4">
                <p className="text-xs text-slate-400">Plan Fee</p>
                <p className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
                  {formatCurrency(client.membershipAmount, currencySymbol)}
                </p>
              </div>
              <div className="px-5 py-4">
                <p className="text-xs text-slate-400">Total Collected</p>
                <p className="mt-1 font-mono text-lg font-bold text-[#38BDF8] tabular-nums">
                  {formatCurrency(totalPaid, currencySymbol)}
                </p>
              </div>
              <div className="px-5 py-4">
                <p className="text-xs text-slate-400">Outstanding Due</p>
                <p
                  className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                    balanceDue > 0 ? 'text-amber-400' : 'text-emerald-400'
                  }`}
                >
                  {formatCurrency(balanceDue, currencySymbol)}
                </p>
              </div>
              <div className="px-5 py-4">
                <p className="text-xs text-slate-400 mb-1.5">Payment Status</p>
                <PaymentStatusBadge status={client.paymentStatus} />
              </div>
            </div>

            {/* Segmented Navigation Tabs */}
            <div className="px-6 pt-5 flex items-center gap-1 border-b border-slate-300/[0.08]">
              {(
                [
                  { id: 'overview', label: 'Profile Overview', icon: User },
                  { id: 'history', label: `Membership History (${history.length})`, icon: History },
                  { id: 'payments', label: `Payment Ledger (${payments.length})`, icon: CreditCard },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap -mb-px ${
                      active
                        ? 'border-[#38BDF8] text-[#38BDF8]'
                        : 'border-transparent text-slate-400 hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Tab Content */}
            <div className="p-6">
              {activeTab === 'overview' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  {/* Left: Contact & Personal Details */}
                  <div className="space-y-4">
                    <h4 className="font-display text-sm font-semibold text-white">
                      Contact &amp; Emergency Details
                    </h4>
                    <div className="divide-y divide-slate-300/[0.06] text-sm">
                      <div className="py-3 flex items-center justify-between gap-3">
                        <span className="flex items-center gap-2.5 text-slate-400 text-xs">
                          <Phone className="w-4 h-4 text-slate-500 shrink-0" />
                          <span>Phone Number</span>
                        </span>
                        <div className="flex items-center gap-2">
                          <a
                            href={`tel:${client.phone}`}
                            className="font-mono text-xs font-medium text-white hover:text-[#38BDF8] tabular-nums"
                          >
                            {client.phone}
                          </a>
                          <button
                            type="button"
                            onClick={() => handleCopy('Phone', client.phone)}
                            aria-label="Copy phone number"
                            className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-300/10"
                          >
                            {copiedField === 'Phone' ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="py-3 flex items-center justify-between gap-3">
                        <span className="flex items-center gap-2.5 text-slate-400 text-xs">
                          <Mail className="w-4 h-4 text-slate-500 shrink-0" />
                          <span>Email Address</span>
                        </span>
                        <div className="flex items-center gap-2 min-w-0">
                          <a
                            href={`mailto:${client.email}`}
                            className="text-xs font-medium text-white hover:text-[#38BDF8] truncate"
                          >
                            {client.email}
                          </a>
                          <button
                            type="button"
                            onClick={() => handleCopy('Email', client.email)}
                            aria-label="Copy email address"
                            className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-300/10 shrink-0"
                          >
                            {copiedField === 'Email' ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="py-3 flex items-start justify-between gap-4">
                        <span className="flex items-center gap-2.5 text-slate-400 text-xs shrink-0">
                          <MapPin className="w-4 h-4 text-slate-500 shrink-0" />
                          <span>Address</span>
                        </span>
                        <span className="text-xs text-slate-200 text-right leading-relaxed">
                          {client.address || 'Not provided'}
                        </span>
                      </div>

                      <div className="py-3 flex items-center justify-between gap-3">
                        <span className="flex items-center gap-2.5 text-slate-400 text-xs">
                          <ShieldAlert className="w-4 h-4 text-slate-500 shrink-0" />
                          <span>Emergency Contact</span>
                        </span>
                        <span className="font-mono text-xs text-slate-200 tabular-nums">
                          {client.emergencyContact || 'Not provided'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Plan Terms & Dates */}
                  <div className="space-y-4 md:border-l md:border-slate-300/[0.08] md:pl-8">
                    <h4 className="font-display text-sm font-semibold text-white">
                      Membership Plan &amp; Schedule
                    </h4>
                    <div className="divide-y divide-slate-300/[0.06] text-sm">
                      <div className="py-3 flex items-center justify-between gap-3">
                        <span className="text-xs text-slate-400">Active Plan</span>
                        <span className="text-xs font-semibold text-white">{client.planName}</span>
                      </div>
                      <div className="py-3 flex items-center justify-between gap-3">
                        <span className="text-xs text-slate-400">Plan Duration</span>
                        <span className="font-mono text-xs text-slate-200 tabular-nums">
                          {client.planDurationMonths} month
                          {client.planDurationMonths === 1 ? '' : 's'}
                        </span>
                      </div>
                      <div className="py-3 flex items-center justify-between gap-3">
                        <span className="flex items-center gap-2 text-xs text-slate-400">
                          <Calendar className="w-3.5 h-3.5 text-slate-500" />
                          <span>Joining Date (Locked)</span>
                        </span>
                        <span className="font-mono text-xs font-medium text-white tabular-nums">
                          {client.joiningDateFormatted}
                        </span>
                      </div>
                      <div className="py-3 flex items-center justify-between gap-3">
                        <span className="flex items-center gap-2 text-xs text-slate-400">
                          <Calendar className="w-3.5 h-3.5 text-[#38BDF8]" />
                          <span>Membership End Date</span>
                        </span>
                        <span className="font-mono text-xs font-semibold text-[#38BDF8] tabular-nums">
                          {client.membershipEndDateFormatted}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'history' && (
                <div className="overflow-x-auto rounded-xl border border-slate-300/[0.08]">
                  {history.length === 0 ? (
                    <p className="p-8 text-center text-xs text-slate-400">
                      No membership history records available yet.
                    </p>
                  ) : (
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#0A0F1A] text-slate-400 border-b border-slate-300/[0.08]">
                        <tr>
                          <th className="px-4 py-3 font-medium">Type</th>
                          <th className="px-4 py-3 font-medium">Plan</th>
                          <th className="px-4 py-3 font-medium">Start Date</th>
                          <th className="px-4 py-3 font-medium">End Date</th>
                          <th className="px-4 py-3 font-medium text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-300/[0.06]">
                        {history.map((h) => (
                          <tr key={h._id} className="hover:bg-slate-300/[0.03]">
                            <td className="px-4 py-3 font-semibold text-white">{h.type}</td>
                            <td className="px-4 py-3 text-slate-200">{h.planName}</td>
                            <td className="px-4 py-3 font-mono text-slate-300 tabular-nums">
                              {h.startDateFormatted}
                            </td>
                            <td className="px-4 py-3 font-mono text-slate-300 tabular-nums">
                              {h.endDateFormatted}
                            </td>
                            <td className="px-4 py-3 font-mono text-right font-semibold text-white tabular-nums">
                              {formatCurrency(h.amount, currencySymbol)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}

              {activeTab === 'payments' && (
                <div className="overflow-x-auto rounded-xl border border-slate-300/[0.08]">
                  {payments.length === 0 ? (
                    <p className="p-8 text-center text-xs text-slate-400">
                      No payment transactions recorded yet.
                    </p>
                  ) : (
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#0A0F1A] text-slate-400 border-b border-slate-300/[0.08]">
                        <tr>
                          <th className="px-4 py-3 font-medium">Receipt</th>
                          <th className="px-4 py-3 font-medium">Date</th>
                          <th className="px-4 py-3 font-medium">Method</th>
                          <th className="px-4 py-3 font-medium">Status</th>
                          <th className="px-4 py-3 font-medium text-right">Paid</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-300/[0.06]">
                        {payments.map((p) => (
                          <tr key={p._id} className="hover:bg-slate-300/[0.03]">
                            <td className="px-4 py-3 font-mono font-medium text-white">
                              {p.receiptNumber}
                            </td>
                            <td className="px-4 py-3 font-mono text-slate-300 tabular-nums">
                              {p.paymentDateFormatted}
                            </td>
                            <td className="px-4 py-3 text-slate-200">{p.paymentMethod}</td>
                            <td className="px-4 py-3">
                              <PaymentStatusBadge status={p.paymentStatus} />
                            </td>
                            <td className="px-4 py-3 font-mono text-right font-semibold text-[#38BDF8] tabular-nums">
                              {formatCurrency(p.paidAmount, currencySymbol)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
