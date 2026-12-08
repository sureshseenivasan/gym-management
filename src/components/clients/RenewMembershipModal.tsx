import React, { useEffect, useState } from 'react';
import { Lock, RefreshCw, X } from 'lucide-react';
import { ClientItem, MembershipPlan, PaymentMethod, PaymentStatus } from '../../types/gym';
import { apiFetch } from '../../utils/api';
import { formatCurrency } from '../../utils/format';
import { useToast } from '../../context/ToastContext';
import { MembershipStatusBadge } from '../ui/StatusBadge';

interface RenewMembershipModalProps {
  client: ClientItem;
  plans: MembershipPlan[];
  currencySymbol: string;
  onClose: () => void;
  onRenewed: () => void;
}

interface RenewalPreview {
  joiningDateFormatted: string;
  renewalStartDateFormatted: string;
  membershipEndDateFormatted: string;
  amount: number;
  planName: string;
}

export function RenewMembershipModal({
  client,
  plans,
  currencySymbol,
  onClose,
  onRenewed,
}: RenewMembershipModalProps) {
  const { showToast } = useToast();
  const activePlans = plans.filter((p) => p.isActive);
  const [planId, setPlanId] = useState(client.planId || activePlans[0]?._id || plans[0]?._id || '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Card');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('Paid');
  const [paidAmount, setPaidAmount] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [notes, setNotes] = useState('');
  const [preview, setPreview] = useState<RenewalPreview | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!planId) return;
    let cancelled = false;
    apiFetch<RenewalPreview>(
      `/api/clients/preview-dates?planId=${encodeURIComponent(planId)}&clientId=${encodeURIComponent(client._id)}`
    )
      .then((res) => {
        if (!cancelled) {
          setPreview(res);
          setPaidAmount(String(res.amount));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [planId, client._id]);

  async function handleRenew(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      await apiFetch(`/api/clients/${client._id}/renew`, {
        method: 'POST',
        body: JSON.stringify({
          planId,
          paymentMethod,
          paymentStatus,
          paidAmount: paymentStatus === 'Partial' ? Number(paidAmount) : undefined,
          transactionId,
          notes,
        }),
      });
      showToast(`Membership renewed for ${client.fullName}.`);
      onRenewed();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Renewal failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-xl rounded-xl border border-white/10 bg-[#131B29] p-6 shadow-2xl my-8">
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
          <div>
            <h3 className="font-display text-xl font-semibold text-white">Renew Membership</h3>
            <p className="font-mono text-xs text-zinc-400 mt-0.5">
              {client.fullName} · {client.clientId}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close renewal dialog"
            className="text-zinc-400 hover:text-white p-1"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Current Membership Summary */}
        <div className="mt-4 rounded-lg border border-white/[0.08] bg-[#101622] p-4 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-zinc-400">Current Plan</span>
            <span className="font-medium text-white">{client.planName}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-zinc-400">Current Status</span>
            <MembershipStatusBadge status={client.membershipStatus} />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-zinc-400">Original Joining Date (Preserved)</span>
            <span className="font-mono text-zinc-300 tabular-nums">{client.joiningDateFormatted}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-zinc-400">Current End Date</span>
            <span className="font-mono text-zinc-300 tabular-nums">{client.membershipEndDateFormatted}</span>
          </div>
        </div>

        {errorMsg && (
          <div className="mt-4 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-sm text-red-300">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleRenew} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">
              Select Renewal Plan *
            </label>
            <select
              value={planId}
              onChange={(e) => setPlanId(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#0D131E] px-3.5 py-2.5 text-sm text-white focus:border-[#38BDF8] focus:outline-none"
            >
              {(activePlans.length > 0 ? activePlans : plans).map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name} ({p.durationMonths} mo) — {formatCurrency(p.price, currencySymbol)}
                </option>
              ))}
            </select>
          </div>

          {/* Read-Only Server-Computed Renewal Dates */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-400 mb-1">
                <Lock className="w-3 h-3 text-[#38BDF8]" />
                <span>Original Joining Date</span>
              </label>
              <input
                type="text"
                readOnly
                disabled
                value={preview?.joiningDateFormatted || client.joiningDateFormatted}
                className="w-full rounded-lg border border-white/[0.06] bg-[#0D131E] px-3 py-2 font-mono text-sm text-zinc-400 tabular-nums cursor-not-allowed"
              />
            </div>
            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-400 mb-1">
                <Lock className="w-3 h-3 text-[#38BDF8]" />
                <span>New Calculated End Date</span>
              </label>
              <input
                type="text"
                readOnly
                disabled
                value={preview?.membershipEndDateFormatted || 'Calculating...'}
                className="w-full rounded-lg border border-white/[0.06] bg-[#0D131E] px-3 py-2 font-mono text-sm font-semibold text-[#38BDF8] tabular-nums cursor-not-allowed"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1">Payment Method</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full rounded-lg border border-white/10 bg-[#0D131E] px-3 py-2 text-sm text-white focus:border-[#38BDF8] focus:outline-none"
              >
                <option value="Card">Card</option>
                <option value="UPI">UPI</option>
                <option value="Cash">Cash</option>
                <option value="Bank Transfer">Bank Transfer</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1">Payment Status</label>
              <select
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                className="w-full rounded-lg border border-white/10 bg-[#0D131E] px-3 py-2 text-sm text-white focus:border-[#38BDF8] focus:outline-none"
              >
                <option value="Paid">Paid</option>
                <option value="Partial">Partial</option>
                <option value="Pending">Pending</option>
              </select>
            </div>
          </div>

          {paymentStatus === 'Partial' && (
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1">
                Paid Amount ({currencySymbol})
              </label>
              <input
                type="number"
                required
                min={1}
                max={preview?.amount || 10000}
                value={paidAmount}
                onChange={(e) => setPaidAmount(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#0D131E] px-3 py-2 font-mono text-sm text-white tabular-nums focus:border-[#38BDF8] focus:outline-none"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1">
                Transaction ID (Optional)
              </label>
              <input
                type="text"
                value={transactionId}
                onChange={(e) => setTransactionId(e.target.value)}
                placeholder="Auto-generated if empty"
                className="w-full rounded-lg border border-white/10 bg-[#0D131E] px-3 py-2 font-mono text-sm text-white placeholder:text-zinc-500 focus:border-[#38BDF8] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1">Notes (Optional)</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Renewal notes"
                className="w-full rounded-lg border border-white/10 bg-[#0D131E] px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-[#38BDF8] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-white/10 text-sm font-medium text-zinc-300 hover:bg-white/5"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#38BDF8] text-sm font-semibold text-[#08101C] hover:bg-[#7DD3FC] disabled:opacity-60"
            >
              <RefreshCw className="w-4 h-4" />
              <span>
                {submitting
                  ? 'Renewing...'
                  : `Confirm Renewal (${formatCurrency(preview?.amount || 0, currencySymbol)})`}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
