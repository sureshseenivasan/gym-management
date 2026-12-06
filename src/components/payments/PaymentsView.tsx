import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Printer, Search, CheckCircle, X } from 'lucide-react';
import { ClientItem, PaymentItem, PaymentMethod, PaymentStatus } from '../../types/gym';
import { apiFetch } from '../../utils/api';
import { formatCurrency } from '../../utils/format';
import { PaymentStatusBadge } from '../ui/StatusBadge';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';

interface PaymentsViewProps {
  refreshKey: number;
  currencySymbol: string;
  onDataChanged: () => void;
}

export function PaymentsView({ refreshKey, currencySymbol, onDataChanged }: PaymentsViewProps) {
  const { admin } = useAuth();
  const { showToast } = useToast();

  const [payments, setPayments] = useState<PaymentItem[]>([]);
  const [clients, setClients] = useState<ClientItem[]>([]);
  const [summary, setSummary] = useState({ totalCollected: 0, totalPending: 0, totalTransactions: 0 });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [methodFilter, setMethodFilter] = useState('All');

  const [recordOpen, setRecordOpen] = useState(false);
  const [receiptTarget, setReceiptTarget] = useState<PaymentItem | null>(null);

  // New Payment Form
  const [clientRef, setClientRef] = useState('');
  const [amount, setAmount] = useState('');
  const [paidAmount, setPaidAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('Paid');
  const [transactionId, setTransactionId] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter !== 'All') params.set('status', statusFilter);
      if (methodFilter !== 'All') params.set('method', methodFilter);

      const [payRes, clientRes] = await Promise.all([
        apiFetch<{
          payments: PaymentItem[];
          summary: { totalCollected: number; totalPending: number; totalTransactions: number };
        }>(`/api/payments?${params.toString()}`),
        apiFetch<{ clients: ClientItem[] }>('/api/clients?limit=all'),
      ]);

      setPayments(payRes.payments);
      setSummary(payRes.summary);
      setClients(clientRes.clients);
      if (!clientRef && clientRes.clients[0]) {
        setClientRef(clientRes.clients[0]._id);
        setAmount(String(clientRes.clients[0].membershipAmount));
        setPaidAmount(String(clientRes.clients[0].membershipAmount));
      }
    } catch {
      showToast('Failed to load payment records.', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, methodFilter, clientRef, showToast]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments, refreshKey]);

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch('/api/payments', {
        method: 'POST',
        body: JSON.stringify({
          clientRef,
          amount: Number(amount),
          paidAmount: paymentStatus === 'Paid' ? Number(amount) : paymentStatus === 'Pending' ? 0 : Number(paidAmount),
          paymentMethod,
          paymentStatus,
          transactionId,
          type: 'Balance',
          notes,
        }),
      });
      showToast('Payment recorded successfully.');
      setRecordOpen(false);
      setTransactionId('');
      setNotes('');
      onDataChanged();
      loadPayments();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to record payment', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSettle(payment: PaymentItem) {
    try {
      await apiFetch(`/api/payments/${payment._id}/settle`, { method: 'PATCH' });
      showToast(`Settled ${payment.receiptNumber} as Paid.`);
      onDataChanged();
      loadPayments();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to settle payment', 'error');
    }
  }

  return (
    <div className="space-y-6">
      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 no-print">
        <div className="rounded-xl border border-white/[0.08] bg-[#181818] p-5">
          <p className="text-xs font-medium text-zinc-400">Total Collected Revenue</p>
          <p className="mt-2 font-mono text-2xl font-bold text-[#B6FF00] tabular-nums">
            {formatCurrency(summary.totalCollected, currencySymbol)}
          </p>
        </div>
        <div className="rounded-xl border border-white/[0.08] bg-[#181818] p-5">
          <p className="text-xs font-medium text-zinc-400">Pending / Outstanding Balance</p>
          <p className="mt-2 font-mono text-2xl font-bold text-amber-400 tabular-nums">
            {formatCurrency(summary.totalPending, currencySymbol)}
          </p>
        </div>
        <div className="rounded-xl border border-white/[0.08] bg-[#181818] p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-zinc-400">Recorded Transactions</p>
            <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
              {summary.totalTransactions}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRecordOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#B6FF00] px-4 py-2.5 text-xs font-semibold text-[#111111] hover:bg-[#c8ff3d] whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Record Payment</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-white/[0.08] bg-[#181818] p-4 flex flex-wrap items-center gap-3 no-print">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by client, receipt #, or txn ID..."
            className="w-full rounded-lg border border-white/10 bg-[#121212] pl-9 pr-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-[#B6FF00] focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-white/10 bg-[#121212] px-3 py-2 text-sm text-white focus:border-[#B6FF00] focus:outline-none"
        >
          <option value="All">All Statuses</option>
          <option value="Paid">Paid</option>
          <option value="Partial">Partial</option>
          <option value="Pending">Pending</option>
        </select>
        <select
          value={methodFilter}
          onChange={(e) => setMethodFilter(e.target.value)}
          className="rounded-lg border border-white/10 bg-[#121212] px-3 py-2 text-sm text-white focus:border-[#B6FF00] focus:outline-none"
        >
          <option value="All">All Methods</option>
          <option value="Card">Card</option>
          <option value="UPI">UPI</option>
          <option value="Cash">Cash</option>
          <option value="Bank Transfer">Bank Transfer</option>
        </select>
      </div>

      {/* Payment Ledger Table */}
      <div className="rounded-xl border border-white/[0.08] bg-[#181818] overflow-hidden no-print">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#141414] text-xs font-medium text-zinc-400 border-b border-white/[0.08]">
              <tr>
                <th className="px-4 py-3">Receipt #</th>
                <th className="px-4 py-3">Client</th>
                <th className="px-4 py-3">Plan / Type</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Method & Txn</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Paid / Total</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-xs text-zinc-400">
                    Loading payment ledger...
                  </td>
                </tr>
              ) : payments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-xs text-zinc-400">
                    No payment transactions match your filter.
                  </td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr key={p._id} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-3 font-mono text-xs text-[#B6FF00] whitespace-nowrap">
                      {p.receiptNumber}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-white text-sm">{p.clientName}</p>
                      <p className="font-mono text-xs text-zinc-500">{p.clientId}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-300">
                      <p>{p.planName}</p>
                      <p className="text-zinc-500">{p.type}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-zinc-300 whitespace-nowrap tabular-nums">
                      {p.paymentDateFormatted}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="text-white">{p.paymentMethod}</p>
                      <p className="font-mono text-zinc-500">{p.transactionId}</p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <PaymentStatusBadge status={p.paymentStatus} />
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-right whitespace-nowrap tabular-nums">
                      <span className="text-white font-semibold">
                        {formatCurrency(p.paidAmount, currencySymbol)}
                      </span>
                      <span className="text-zinc-500"> / {formatCurrency(p.amount, currencySymbol)}</span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {p.paymentStatus !== 'Paid' && (
                          <button
                            type="button"
                            onClick={() => handleSettle(p)}
                            title="Mark Paid"
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20"
                          >
                            <CheckCircle className="w-3.5 h-3.5" />
                            <span>Settle</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setReceiptTarget(p)}
                          className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#222222] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/10"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>Receipt</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record Payment Modal */}
      {recordOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 no-print"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl border border-white/10 bg-[#1B1B1B] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
              <h3 className="font-display text-lg font-semibold text-white">Record Membership Payment</h3>
              <button
                type="button"
                onClick={() => setRecordOpen(false)}
                className="text-zinc-400 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRecordPayment} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">Client *</label>
                <select
                  value={clientRef}
                  onChange={(e) => {
                    const id = e.target.value;
                    setClientRef(id);
                    const c = clients.find((item) => item._id === id);
                    if (c) {
                      setAmount(String(c.membershipAmount));
                      setPaidAmount(String(c.membershipAmount));
                    }
                  }}
                  className="w-full rounded-lg border border-white/10 bg-[#121212] px-3 py-2 text-sm text-white focus:border-[#B6FF00] focus:outline-none"
                >
                  {clients.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.clientId} — {c.fullName} ({c.planName})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Total Billed ({currencySymbol}) *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    step="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#121212] px-3 py-2 font-mono text-sm text-white tabular-nums focus:border-[#B6FF00] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">Payment Status *</label>
                  <select
                    value={paymentStatus}
                    onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                    className="w-full rounded-lg border border-white/10 bg-[#121212] px-3 py-2 text-sm text-white focus:border-[#B6FF00] focus:outline-none"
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
                    Paid Amount ({currencySymbol}) *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    max={Number(amount) || 100000}
                    value={paidAmount}
                    onChange={(e) => setPaidAmount(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#121212] px-3 py-2 font-mono text-sm text-white tabular-nums focus:border-[#B6FF00] focus:outline-none"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">Payment Method *</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full rounded-lg border border-white/10 bg-[#121212] px-3 py-2 text-sm text-white focus:border-[#B6FF00] focus:outline-none"
                  >
                    <option value="UPI">UPI</option>
                    <option value="Card">Card</option>
                    <option value="Cash">Cash</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Transaction ID (Optional)
                  </label>
                  <input
                    type="text"
                    value={transactionId}
                    onChange={(e) => setTransactionId(e.target.value)}
                    placeholder="Auto-generated if empty"
                    className="w-full rounded-lg border border-white/10 bg-[#121212] px-3 py-2 font-mono text-sm text-white focus:border-[#B6FF00] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">Notes</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional reference notes"
                  className="w-full rounded-lg border border-white/10 bg-[#121212] px-3 py-2 text-sm text-white focus:border-[#B6FF00] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setRecordOpen(false)}
                  className="px-4 py-2 rounded-lg border border-white/10 text-sm font-medium text-zinc-300 hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !clientRef}
                  className="px-5 py-2 rounded-lg bg-[#B6FF00] text-sm font-semibold text-[#111111] hover:bg-[#c8ff3d] disabled:opacity-60"
                >
                  {submitting ? 'Saving...' : 'Save Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Payment Receipt Modal */}
      {receiptTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl bg-white text-zinc-900 p-6 shadow-2xl print-only-receipt">
            <div className="flex items-start justify-between border-b border-zinc-200 pb-4">
              <div>
                <h3 className="font-display text-lg font-bold text-zinc-900">
                  {admin?.gymName || 'IronPulse Athletic Club'}
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">{admin?.gymAddress}</p>
                <p className="text-xs text-zinc-500">{admin?.gymPhone}</p>
              </div>
              <button
                type="button"
                onClick={() => setReceiptTarget(null)}
                className="text-zinc-400 hover:text-zinc-700 p-1 no-print"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 flex items-center justify-between text-xs">
              <div>
                <p className="text-zinc-500">Official Payment Receipt</p>
                <p className="font-mono font-bold text-sm text-zinc-900 mt-0.5">
                  {receiptTarget.receiptNumber}
                </p>
              </div>
              <div className="text-right">
                <p className="text-zinc-500">Payment Date</p>
                <p className="font-mono font-semibold text-zinc-900 mt-0.5 tabular-nums">
                  {receiptTarget.paymentDateFormatted}
                </p>
              </div>
            </div>

            <div className="mt-5 rounded-lg bg-zinc-50 border border-zinc-200 p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-zinc-500">Client Name</span>
                <span className="font-semibold text-zinc-900">{receiptTarget.clientName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Client ID</span>
                <span className="font-mono text-zinc-900">{receiptTarget.clientId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Membership Plan</span>
                <span className="text-zinc-900">{receiptTarget.planName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Payment Method</span>
                <span className="text-zinc-900">{receiptTarget.paymentMethod}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Transaction ID</span>
                <span className="font-mono text-zinc-900">{receiptTarget.transactionId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Status</span>
                <span className="font-semibold text-zinc-900">{receiptTarget.paymentStatus}</span>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t border-zinc-200 space-y-1.5 text-sm">
              <div className="flex justify-between text-zinc-600">
                <span>Billed Amount</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(receiptTarget.amount, currencySymbol)}
                </span>
              </div>
              <div className="flex justify-between font-bold text-zinc-900 text-base">
                <span>Amount Paid</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(receiptTarget.paidAmount, currencySymbol)}
                </span>
              </div>
              {receiptTarget.balanceDue > 0 && (
                <div className="flex justify-between text-red-600 text-xs font-medium">
                  <span>Balance Remaining</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrency(receiptTarget.balanceDue, currencySymbol)}
                  </span>
                </div>
              )}
            </div>

            <div className="mt-6 flex items-center justify-end gap-3 no-print">
              <button
                type="button"
                onClick={() => setReceiptTarget(null)}
                className="px-4 py-2 rounded-lg border border-zinc-300 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-xs font-semibold text-[#B6FF00] hover:bg-zinc-800"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Receipt</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
