import React, { useCallback, useEffect, useState } from 'react';
import {
  BellRing,
  CheckCheck,
  RefreshCw,
  Eye,
  Mail,
  MessageSquare,
  Send,
  Copy,
  ExternalLink,
} from 'lucide-react';
import { ExpiryNotification, MessageLogItem } from '../../types/gym';
import { apiFetch } from '../../utils/api';
import { useToast } from '../../context/ToastContext';

interface ExpiringViewProps {
  notifications: ExpiryNotification[];
  unreadCount: number;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onRenewClient: (clientRef: string) => void;
  onViewClient: (clientRef: string) => void;
}

type CategoryFilter =
  | 'all'
  | 'expired'
  | 'expiring_1d'
  | 'expiring_3d'
  | 'expiring_5d'
  | 'expiring_7d'
  | 'expiring_15d';

export function ExpiringView({
  notifications,
  unreadCount,
  onMarkRead,
  onMarkAllRead,
  onRenewClient,
  onViewClient,
}: ExpiringViewProps) {
  const { showToast } = useToast();
  const [section, setSection] = useState<'queue' | 'logs'>('queue');
  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [logs, setLogs] = useState<MessageLogItem[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [syncingAlerts, setSyncingAlerts] = useState(false);
  const [sendingClientId, setSendingClientId] = useState<string | null>(null);

  const loadLogs = useCallback(async () => {
    setLogsLoading(true);
    try {
      const res = await apiFetch<{
        logs: MessageLogItem[];
      }>('/api/notifications/logs');
      setLogs(res.logs);
    } catch {
      // ignore
    } finally {
      setLogsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  async function handleRunAutoAlerts() {
    setSyncingAlerts(true);
    try {
      const res = await apiFetch<{ dispatchedAlerts: number; logs: MessageLogItem[] }>(
        '/api/notifications/sync-alerts',
        { method: 'POST' }
      );
      setLogs(res.logs);
      if (res.dispatchedAlerts > 0) {
        showToast(`Dispatched ${res.dispatchedAlerts} automated SMS & Email expiry alert(s).`);
      } else {
        showToast('All 15-day & 5-day expiry alerts are already up to date.', 'info');
      }
    } catch {
      showToast('Failed to run automated expiry alert check.', 'error');
    } finally {
      setSyncingAlerts(false);
    }
  }

  const counts = {
    all: notifications.length,
    expired: notifications.filter((n) => n.category === 'expired').length,
    expiring_1d: notifications.filter((n) => n.category === 'expiring_1d').length,
    expiring_3d: notifications.filter((n) => n.category === 'expiring_3d').length,
    expiring_5d: notifications.filter((n) => n.category === 'expiring_5d').length,
    expiring_7d: notifications.filter((n) => n.category === 'expiring_7d').length,
    expiring_15d: notifications.filter((n) => n.category === 'expiring_15d').length,
  };

  const visible =
    filter === 'all' ? notifications : notifications.filter((n) => n.category === filter);

  const tabs: Array<{ id: CategoryFilter; label: string; count: number }> = [
    { id: 'all', label: 'All Alerts', count: counts.all },
    { id: 'expired', label: 'Expired', count: counts.expired },
    { id: 'expiring_1d', label: 'Today / Tomorrow', count: counts.expiring_1d },
    { id: 'expiring_3d', label: 'In 3 Days', count: counts.expiring_3d },
    { id: 'expiring_5d', label: '5-Day Auto Alert', count: counts.expiring_5d },
    { id: 'expiring_7d', label: 'In 7 Days', count: counts.expiring_7d },
    { id: 'expiring_15d', label: '15-Day Auto Alert', count: counts.expiring_15d },
  ];

  async function handleSendClientAlert(n: ExpiryNotification) {
    setSendingClientId(n.clientRef);
    try {
      const res = await apiFetch<{
        messaging: {
          email: { status: string; providerNote: string };
          sms: { status: string; providerNote: string };
        };
      }>(`/api/clients/${encodeURIComponent(n.clientRef)}/send-expiry-alert`, {
        method: 'POST',
      });
      if (res.messaging.email.status === 'failed') {
        showToast(res.messaging.email.providerNote, 'error');
      } else if (res.messaging.sms.status === 'failed') {
        showToast(res.messaging.sms.providerNote, 'error');
      } else {
        const liveSent = res.messaging.email.status === 'sent' || res.messaging.sms.status === 'sent';
        showToast(
          liveSent
            ? `Expiry alert sent via Email & SMS to ${n.clientName}.`
            : `Expiry alert Email & SMS dispatched/logged for ${n.clientName}.`
        );
      }
      loadLogs();
    } catch {
      showToast(`Failed to send expiry alert to ${n.clientName}.`, 'error');
    } finally {
      setSendingClientId(null);
    }
  }

  function formatCategoryLabel(cat: MessageLogItem['category']) {
    switch (cat) {
      case 'booking':
        return 'Booking Confirmation';
      case 'renewal':
        return 'Renewal Confirmation';
      case 'expiry_15d':
        return '15-Day Expiry Alert';
      case 'expiry_5d':
        return '5-Day Expiry Alert';
      case 'expiry_expired':
        return 'Membership Expired Alert';
      case 'expiry_manual':
        return 'Manual Expiry Alert';
      case 'admin_otp':
        return 'Admin OTP';
      default:
        return cat;
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-white">
            Expiry Notifications & Automated Client Alerts
          </h2>
          <p className="text-sm text-zinc-400 mt-1">
            Automated Email & SMS reminders dispatch once at 15 days and 5 days before expiry, plus booking confirmations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={syncingAlerts}
            onClick={handleRunAutoAlerts}
            className="inline-flex items-center gap-2 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-4 py-2 text-xs font-semibold text-[#38BDF8] hover:bg-[#38BDF8]/20 whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{syncingAlerts ? 'Checking...' : 'Run Auto-Alert Check'}</span>
          </button>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#131B29]/85 px-4 py-2 text-xs font-medium text-white hover:bg-white/10 whitespace-nowrap shrink-0"
            >
              <CheckCheck className="w-4 h-4 text-[#38BDF8]" />
              <span>Mark All Read ({unreadCount})</span>
            </button>
          )}
        </div>
      </div>

      {/* Main View Switcher */}
      <div className="flex items-center gap-2 border-b border-white/[0.08] pb-3">
        <button
          type="button"
          onClick={() => setSection('queue')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            section === 'queue'
              ? 'bg-[#38BDF8] text-[#08101C]'
              : 'bg-[#131B29]/85 text-zinc-300 border border-white/10 hover:text-white'
          }`}
        >
          <BellRing className="w-3.5 h-3.5" />
          <span>Expiry Queue ({notifications.length})</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setSection('logs');
            loadLogs();
          }}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            section === 'logs'
              ? 'bg-[#38BDF8] text-[#08101C]'
              : 'bg-[#131B29]/85 text-zinc-300 border border-white/10 hover:text-white'
          }`}
        >
          <Mail className="w-3.5 h-3.5" />
          <span>Client SMS & Email Log ({logs.length})</span>
        </button>
      </div>

      {section === 'queue' ? (
        <>
          {/* Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#131B29]/85 p-1.5">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilter(t.id)}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  filter === t.id
                    ? 'bg-[#38BDF8] text-[#08101C] font-semibold'
                    : 'text-zinc-300 hover:bg-white/[0.05] hover:text-white'
                }`}
              >
                <span>{t.label}</span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    filter === t.id ? 'text-[#08101C]' : 'text-zinc-400'
                  }`}
                >
                  ({t.count})
                </span>
              </button>
            ))}
          </div>

          {/* Alert List */}
          <div className="rounded-xl border border-white/[0.08] bg-[#131B29]/85 divide-y divide-white/[0.06]">
            {visible.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <BellRing className="w-8 h-8 text-zinc-600 mx-auto mb-3" />
                <p className="text-sm font-medium text-zinc-300">
                  No membership expiry alerts in this category
                </p>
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
                            : n.category === 'expiring_1d' || n.category === 'expiring_5d'
                              ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                              : 'border-[#38BDF8]/30 bg-[#38BDF8]/10 text-[#38BDF8]'
                        }`}
                      >
                        {n.title}
                      </span>
                      <span className="font-mono text-xs text-zinc-400 tabular-nums">
                        {n.clientId} · {n.phone} · End: {n.expiryDateFormatted}
                      </span>
                      {!n.isRead && (
                        <span className="text-[11px] font-medium text-[#38BDF8]">Unread</span>
                      )}
                    </div>
                    <p className="text-sm text-zinc-200">{n.message}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={sendingClientId === n.clientRef}
                      onClick={() => handleSendClientAlert(n)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-3 py-1.5 text-xs font-medium text-[#38BDF8] hover:bg-[#38BDF8]/20 whitespace-nowrap disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{sendingClientId === n.clientRef ? 'Sending...' : 'Send SMS & Email'}</span>
                    </button>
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
                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#1A2436] px-3 py-1.5 text-xs font-medium text-white hover:bg-white/10 whitespace-nowrap"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Profile</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRenewClient(n.clientRef)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#38BDF8] px-3.5 py-1.5 text-xs font-semibold text-[#08101C] hover:bg-[#7DD3FC] whitespace-nowrap"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Renew</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      ) : (
        <div className="space-y-4">
          <div className="rounded-xl border border-white/[0.08] bg-[#131B29]/85 divide-y divide-white/[0.06]">
            {logsLoading ? (
              <div className="px-6 py-10 text-center text-xs text-zinc-400">Loading dispatch logs...</div>
            ) : logs.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <MessageSquare className="w-8 h-8 text-zinc-600 mx-auto mb-3" />
                <p className="text-sm font-medium text-zinc-300">No SMS or Email messages yet</p>
                <p className="text-xs text-zinc-500 mt-1">
                  Booking confirmations and automated 15-day & 5-day expiry reminders will appear here.
                </p>
              </div>
            ) : (
              logs.map((log) => (
                <div key={log._id} className="px-5 py-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-[#1A2436] px-2 py-0.5 text-[11px] font-semibold uppercase text-white">
                        {log.channel === 'email' ? (
                          <Mail className="w-3 h-3 text-[#38BDF8]" />
                        ) : (
                          <MessageSquare className="w-3 h-3 text-[#38BDF8]" />
                        )}
                        {log.channel}
                      </span>
                      <span className="text-xs font-semibold text-white">
                        {formatCategoryLabel(log.category)}
                      </span>
                      <span className="font-mono text-xs text-zinc-400">
                        To: {log.recipientName} ({log.recipientAddress})
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                          log.status === 'sent'
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                            : log.status === 'failed'
                              ? 'border-red-500/30 bg-red-500/10 text-red-300'
                              : 'border-[#38BDF8]/30 bg-[#38BDF8]/10 text-[#38BDF8]'
                        }`}
                      >
                        {log.status === 'sent'
                          ? 'Delivered'
                          : log.status === 'failed'
                            ? 'Failed'
                            : 'Ready'}
                      </span>
                      <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                        {new Date(log.createdAt).toLocaleString()}
                      </span>
                    </div>
                  </div>
                  {log.subject && (
                    <p className="text-xs font-medium text-zinc-300">Subject: {log.subject}</p>
                  )}
                  <p className="text-xs text-zinc-400 whitespace-pre-line">{log.body}</p>
                  {log.status === 'failed' && log.providerNote && (
                    <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2">
                      Delivery note: {log.providerNote}
                    </p>
                  )}

                  {log.category !== 'admin_otp' && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <a
                        href={
                          log.channel === 'email'
                            ? `mailto:${encodeURIComponent(log.recipientAddress)}?subject=${encodeURIComponent(
                                log.subject || ''
                              )}&body=${encodeURIComponent(log.body)}`
                            : `sms:${encodeURIComponent(log.recipientAddress)}?body=${encodeURIComponent(
                                log.body
                              )}`
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#1A2436] px-3 py-1.5 text-xs font-medium text-white hover:bg-white/10"
                      >
                        <ExternalLink className="w-3 h-3 text-[#38BDF8]" />
                        <span>{log.channel === 'email' ? 'Open Mail App' : 'Open SMS App'}</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard
                            .writeText(log.body)
                            .then(() => showToast('Message copied to clipboard.'))
                            .catch(() => showToast('Could not copy message.', 'error'));
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-white/5"
                      >
                        <Copy className="w-3 h-3" />
                        <span>Copy Text</span>
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
