import React, { useEffect, useState } from 'react';
import { X, RefreshCw, Edit3, Phone, Mail, MapPin, ShieldAlert, Calendar, Send } from 'lucide-react';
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
  const [sendingMsg, setSendingMsg] = useState(false);
  const [sendingExpiry, setSendingExpiry] = useState(false);
  const [imgErr, setImgErr] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    apiFetch<{ client: ClientItem; history: MembershipHistoryItem[]; payments: PaymentItem[] }>(
      `/api/clients/${encodeURIComponent(clientId)}`
    )
      .then((res) => {
        if (!cancelled) {
          setClient(res.client);
          setHistory(res.history);
          setPayments(res.payments);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [clientId]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-3xl rounded-xl border border-white/10 bg-[#181818] shadow-2xl my-8 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08] bg-[#141414]">
          <h3 className="font-display text-lg font-semibold text-white">Client Profile</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close client profile"
            className="text-zinc-400 hover:text-white p-1"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {loading || !client ? (
          <div className="p-8 space-y-4">
            <div className="h-20 rounded-lg bg-[#222222] animate-pulse" />
            <div className="h-40 rounded-lg bg-[#222222] animate-pulse" />
          </div>
        ) : (
          <div className="p-6 space-y-6 max-h-[82vh] overflow-y-auto">
            {/* Header Summary */}
            <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-white/[0.08]">
              <div className="flex items-center gap-4">
                {client.profilePhoto && !imgErr ? (
                  <img
                    src={client.profilePhoto}
                    alt={client.fullName}
                    referrerPolicy="no-referrer"
                    onError={() => setImgErr(true)}
                    className="w-16 h-16 rounded-xl object-cover border border-white/15 shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-xl bg-[#262626] flex items-center justify-center font-display text-xl font-bold text-[#B6FF00] shrink-0">
                    {client.fullName
                      .split(' ')
                      .map((n) => n[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase()}
                  </div>
                )}
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h4 className="font-display text-xl font-bold text-white">{client.fullName}</h4>
                    <MembershipStatusBadge status={client.membershipStatus} />
                  </div>
                  <p className="mt-1 font-mono text-xs text-zinc-400 tabular-nums">
                    {client.clientId} · {client.gender}, {client.age} yrs · {client.planName}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={sendingMsg}
                  onClick={async () => {
                    setSendingMsg(true);
                    try {
                      await apiFetch(`/api/clients/${client._id}/send-confirmation`, { method: 'POST' });
                      showToast(`Booking Email & SMS sent to ${client.fullName}.`);
                    } catch {
                      showToast('Failed to dispatch confirmation message.', 'error');
                    } finally {
                      setSendingMsg(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#222222] px-3 py-2 text-xs font-medium text-white hover:bg-white/10 disabled:opacity-60"
                >
                  <Send className="w-3.5 h-3.5 text-[#B6FF00]" />
                  <span>{sendingMsg ? 'Sending...' : 'Booking Email/SMS'}</span>
                </button>
                <button
                  type="button"
                  disabled={sendingExpiry}
                  onClick={async () => {
                    setSendingExpiry(true);
                    try {
                      await apiFetch(`/api/clients/${client._id}/send-expiry-alert`, { method: 'POST' });
                      showToast(`Expiry alert Email & SMS sent to ${client.fullName}.`);
                    } catch {
                      showToast('Failed to dispatch expiry alert.', 'error');
                    } finally {
                      setSendingExpiry(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#B6FF00]/40 bg-[#B6FF00]/10 px-3 py-2 text-xs font-medium text-[#B6FF00] hover:bg-[#B6FF00]/20 disabled:opacity-60"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{sendingExpiry ? 'Sending...' : 'Expiry Alert'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onEdit(client)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#222222] px-3 py-2 text-xs font-medium text-white hover:bg-white/10"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRenew(client)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#B6FF00] px-3.5 py-2 text-xs font-semibold text-[#111111] hover:bg-[#c8ff3d]"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Renew Membership</span>
                </button>
              </div>
            </div>

            {/* Contact & Date Specs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="space-y-2.5">
                <div className="flex items-center gap-2.5 text-zinc-300">
                  <Phone className="w-4 h-4 text-zinc-500 shrink-0" />
                  <span className="font-mono text-xs tabular-nums">{client.phone}</span>
                </div>
                <div className="flex items-center gap-2.5 text-zinc-300">
                  <Mail className="w-4 h-4 text-zinc-500 shrink-0" />
                  <span className="text-xs">{client.email}</span>
                </div>
                <div className="flex items-center gap-2.5 text-zinc-300">
                  <MapPin className="w-4 h-4 text-zinc-500 shrink-0" />
                  <span className="text-xs">{client.address}</span>
                </div>
                <div className="flex items-center gap-2.5 text-zinc-300">
                  <ShieldAlert className="w-4 h-4 text-zinc-500 shrink-0" />
                  <span className="text-xs">Emergency: {client.emergencyContact}</span>
                </div>
              </div>

              <div className="space-y-2.5 sm:border-l sm:border-white/[0.08] sm:pl-5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    Joining Date (Locked)
                  </span>
                  <span className="font-mono font-medium text-white tabular-nums">
                    {client.joiningDateFormatted}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    Membership End Date
                  </span>
                  <span className="font-mono font-semibold text-[#B6FF00] tabular-nums">
                    {client.membershipEndDateFormatted}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400">Plan Amount</span>
                  <span className="font-mono font-medium text-white tabular-nums">
                    {formatCurrency(client.membershipAmount, currencySymbol)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400">Payment Status</span>
                  <PaymentStatusBadge status={client.paymentStatus} />
                </div>
              </div>
            </div>

            {/* Membership History Timeline */}
            <div className="pt-4 border-t border-white/[0.08]">
              <h5 className="font-display text-sm font-semibold text-white mb-3">
                Preserved Membership History ({history.length})
              </h5>
              <div className="overflow-x-auto rounded-lg border border-white/[0.08]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#141414] text-zinc-400 border-b border-white/[0.08]">
                    <tr>
                      <th className="px-3.5 py-2.5 font-medium">Type</th>
                      <th className="px-3.5 py-2.5 font-medium">Plan</th>
                      <th className="px-3.5 py-2.5 font-medium">Start Date</th>
                      <th className="px-3.5 py-2.5 font-medium">End Date</th>
                      <th className="px-3.5 py-2.5 font-medium text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {history.map((h) => (
                      <tr key={h._id} className="hover:bg-white/[0.02]">
                        <td className="px-3.5 py-2.5 font-medium text-white">{h.type}</td>
                        <td className="px-3.5 py-2.5 text-zinc-300">{h.planName}</td>
                        <td className="px-3.5 py-2.5 font-mono text-zinc-300 tabular-nums">
                          {h.startDateFormatted}
                        </td>
                        <td className="px-3.5 py-2.5 font-mono text-zinc-300 tabular-nums">
                          {h.endDateFormatted}
                        </td>
                        <td className="px-3.5 py-2.5 font-mono text-right text-white tabular-nums">
                          {formatCurrency(h.amount, currencySymbol)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Payments History */}
            <div className="pt-2">
              <h5 className="font-display text-sm font-semibold text-white mb-3">
                Payment Transactions ({payments.length})
              </h5>
              <div className="overflow-x-auto rounded-lg border border-white/[0.08]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#141414] text-zinc-400 border-b border-white/[0.08]">
                    <tr>
                      <th className="px-3.5 py-2.5 font-medium">Receipt</th>
                      <th className="px-3.5 py-2.5 font-medium">Date</th>
                      <th className="px-3.5 py-2.5 font-medium">Method</th>
                      <th className="px-3.5 py-2.5 font-medium">Status</th>
                      <th className="px-3.5 py-2.5 font-medium text-right">Paid</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {payments.map((p) => (
                      <tr key={p._id} className="hover:bg-white/[0.02]">
                        <td className="px-3.5 py-2.5 font-mono text-white">{p.receiptNumber}</td>
                        <td className="px-3.5 py-2.5 font-mono text-zinc-300 tabular-nums">
                          {p.paymentDateFormatted}
                        </td>
                        <td className="px-3.5 py-2.5 text-zinc-300">{p.paymentMethod}</td>
                        <td className="px-3.5 py-2.5">
                          <PaymentStatusBadge status={p.paymentStatus} />
                        </td>
                        <td className="px-3.5 py-2.5 font-mono text-right text-[#B6FF00] tabular-nums">
                          {formatCurrency(p.paidAmount, currencySymbol)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
