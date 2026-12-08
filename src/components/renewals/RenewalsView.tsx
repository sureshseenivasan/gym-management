import React, { useEffect, useState } from 'react';
import { RefreshCw, Search, History } from 'lucide-react';
import { ClientItem, MembershipHistoryItem } from '../../types/gym';
import { apiFetch } from '../../utils/api';
import { formatCurrency } from '../../utils/format';
import { MembershipStatusBadge } from '../ui/StatusBadge';

interface RenewalsViewProps {
  refreshKey: number;
  currencySymbol: string;
  onRenewClient: (client: ClientItem) => void;
  onViewProfile: (clientId: string) => void;
}

export function RenewalsView({
  refreshKey,
  currencySymbol,
  onRenewClient,
  onViewProfile,
}: RenewalsViewProps) {
  const [clients, setClients] = useState<ClientItem[]>([]);
  const [renewals, setRenewals] = useState<MembershipHistoryItem[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    apiFetch<{ clients: ClientItem[]; renewals: MembershipHistoryItem[] }>('/api/renewals')
      .then((res) => {
        if (!cancelled) {
          setClients(res.clients);
          setRenewals(res.renewals);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  const filteredClients = clients.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      c.fullName.toLowerCase().includes(q) ||
      c.clientId.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Clients Ready for Renewal */}
      <div className="rounded-xl border border-white/[0.08] bg-[#131B29]/85 overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">Membership Renewal Queue</h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Sorted by expiry urgency · Original joining dates and prior periods are always preserved
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search client to renew..."
              className="w-full rounded-lg border border-white/10 bg-[#0D131E] pl-9 pr-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-[#38BDF8] focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#101622] text-xs font-medium text-zinc-400 border-b border-white/[0.08]">
              <tr>
                <th className="px-4 py-3">Client ID</th>
                <th className="px-4 py-3">Client</th>
                <th className="px-4 py-3">Current Plan</th>
                <th className="px-4 py-3">Joining Date</th>
                <th className="px-4 py-3">End Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-xs text-zinc-400">
                    Loading renewal queue...
                  </td>
                </tr>
              ) : filteredClients.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-xs text-zinc-400">
                    No clients registered yet.
                  </td>
                </tr>
              ) : (
                filteredClients.map((c) => (
                  <tr key={c._id} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-3 font-mono text-xs text-[#38BDF8] tabular-nums">{c.clientId}</td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => onViewProfile(c._id)}
                        className="font-medium text-white hover:text-[#38BDF8] text-left"
                      >
                        {c.fullName}
                      </button>
                      <p className="font-mono text-xs text-zinc-500">{c.phone}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-300">{c.planName}</td>
                    <td className="px-4 py-3 font-mono text-xs text-zinc-400 tabular-nums">
                      {c.joiningDateFormatted}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-white tabular-nums">
                      {c.membershipEndDateFormatted}
                    </td>
                    <td className="px-4 py-3">
                      <MembershipStatusBadge status={c.membershipStatus} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onRenewClient(c)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#38BDF8] px-3 py-1.5 text-xs font-semibold text-[#08101C] hover:bg-[#7DD3FC] whitespace-nowrap shrink-0"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Renew Membership</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Preserved Renewal History */}
      <div className="rounded-xl border border-white/[0.08] bg-[#131B29]/85 overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center gap-2.5">
          <History className="w-4 h-4 text-[#38BDF8]" />
          <h3 className="font-display text-base font-semibold text-white">
            Membership Renewal Ledger ({renewals.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#101622] text-zinc-400 border-b border-white/[0.08]">
              <tr>
                <th className="px-4 py-3">Client ID</th>
                <th className="px-4 py-3">Client Name</th>
                <th className="px-4 py-3">Renewed Plan</th>
                <th className="px-4 py-3">Period Start</th>
                <th className="px-4 py-3">New End Date</th>
                <th className="px-4 py-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {renewals.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-zinc-400">
                    No renewals recorded yet.
                  </td>
                </tr>
              ) : (
                renewals.map((r) => (
                  <tr key={r._id} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-3 font-mono text-[#38BDF8] tabular-nums">{r.clientId}</td>
                    <td className="px-4 py-3 font-medium text-white">{r.clientName}</td>
                    <td className="px-4 py-3 text-zinc-300">{r.planName}</td>
                    <td className="px-4 py-3 font-mono text-zinc-300 tabular-nums">{r.startDateFormatted}</td>
                    <td className="px-4 py-3 font-mono text-white tabular-nums">{r.endDateFormatted}</td>
                    <td className="px-4 py-3 font-mono text-right text-white tabular-nums">
                      {formatCurrency(r.amount, currencySymbol)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
