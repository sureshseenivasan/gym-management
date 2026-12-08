import React, { useCallback, useEffect, useState } from 'react';
import {
  Search,
  Download,
  UserPlus,
  Eye,
  Edit3,
  Trash2,
  RefreshCw,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { ClientItem, MembershipPlan } from '../../types/gym';
import { apiFetch } from '../../utils/api';
import { exportToCSV, exportToExcel } from '../../utils/export';
import { MembershipStatusBadge } from '../ui/StatusBadge';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { useToast } from '../../context/ToastContext';

interface ClientsViewProps {
  plans: MembershipPlan[];
  refreshKey: number;
  onAddClient: () => void;
  onViewProfile: (clientId: string) => void;
  onEditClient: (client: ClientItem) => void;
  onRenewClient: (client: ClientItem) => void;
  onDataChanged: () => void;
}

export function ClientsView({
  plans,
  refreshKey,
  onAddClient,
  onViewProfile,
  onEditClient,
  onRenewClient,
  onDataChanged,
}: ClientsViewProps) {
  const { showToast } = useToast();

  const [clients, setClients] = useState<ClientItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [planFilter, setPlanFilter] = useState('All');
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');

  const [deleteTarget, setDeleteTarget] = useState<ClientItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchClients = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '8',
        sort: sortDir,
      });
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter !== 'All') params.set('status', statusFilter);
      if (planFilter !== 'All') params.set('planId', planFilter);

      const res = await apiFetch<{
        clients: ClientItem[];
        total: number;
        page: number;
        totalPages: number;
      }>(`/api/clients?${params.toString()}`);

      setClients(res.clients);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load clients', 'error');
    } finally {
      setLoading(false);
    }
  }, [page, sortDir, search, statusFilter, planFilter, showToast]);

  useEffect(() => {
    fetchClients();
  }, [fetchClients, refreshKey]);

  async function handleExport(type: 'csv' | 'excel') {
    try {
      const params = new URLSearchParams({ limit: 'all', sort: sortDir });
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter !== 'All') params.set('status', statusFilter);
      if (planFilter !== 'All') params.set('planId', planFilter);

      const res = await apiFetch<{ clients: ClientItem[] }>(`/api/clients?${params.toString()}`);
      const cols = [
        { header: 'Client ID', accessor: (c: ClientItem) => c.clientId },
        { header: 'Full Name', accessor: (c: ClientItem) => c.fullName },
        { header: 'Phone', accessor: (c: ClientItem) => c.phone },
        { header: 'Email', accessor: (c: ClientItem) => c.email },
        { header: 'Plan', accessor: (c: ClientItem) => c.planName },
        { header: 'Joining Date', accessor: (c: ClientItem) => c.joiningDateFormatted },
        { header: 'End Date', accessor: (c: ClientItem) => c.membershipEndDateFormatted },
        { header: 'Status', accessor: (c: ClientItem) => c.membershipStatus },
        { header: 'Amount', accessor: (c: ClientItem) => c.membershipAmount },
        { header: 'Payment Status', accessor: (c: ClientItem) => c.paymentStatus },
      ];

      if (type === 'csv') {
        exportToCSV('gym-clients-export', cols, res.clients);
      } else {
        exportToExcel('gym-clients-export', 'Clients', cols, res.clients);
      }
      showToast(`Exported ${res.clients.length} client records to ${type.toUpperCase()}.`);
    } catch {
      showToast('Failed to export client list.', 'error');
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/clients/${deleteTarget._id}`, { method: 'DELETE' });
      showToast(`Deleted ${deleteTarget.fullName} (${deleteTarget.clientId}).`);
      setDeleteTarget(null);
      onDataChanged();
      fetchClients();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed', 'error');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Filter & Actions Bar */}
      <div className="rounded-xl border border-white/[0.08] bg-[#131B29]/85 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by name, phone, or Client ID..."
              className="w-full rounded-lg border border-white/10 bg-[#0D131E] pl-10 pr-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-[#38BDF8] focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by membership status"
            className="rounded-lg border border-white/10 bg-[#0D131E] px-3 py-2 text-sm text-white focus:border-[#38BDF8] focus:outline-none"
          >
            <option value="All">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Expiring Soon">Expiring Soon</option>
            <option value="Expired">Expired</option>
          </select>

          <select
            value={planFilter}
            onChange={(e) => {
              setPlanFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by membership plan"
            className="rounded-lg border border-white/10 bg-[#0D131E] px-3 py-2 text-sm text-white focus:border-[#38BDF8] focus:outline-none"
          >
            <option value="All">All Plans</option>
            {plans.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0D131E] px-3 py-2 text-xs font-medium text-zinc-200 hover:border-white/25 whitespace-nowrap shrink-0"
          >
            <ArrowUpDown className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>Joining: {sortDir === 'desc' ? 'Newest' : 'Oldest'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleExport('csv')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#1A2436] px-3 py-2 text-xs font-medium text-white hover:bg-white/10 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={() => handleExport('excel')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#1A2436] px-3 py-2 text-xs font-medium text-white hover:bg-white/10 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>Excel</span>
          </button>
          <button
            type="button"
            onClick={onAddClient}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#38BDF8] px-3.5 py-2 text-xs font-semibold text-[#08101C] hover:bg-[#7DD3FC] whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Add Client</span>
          </button>
        </div>
      </div>

      {/* Client Table */}
      <div className="rounded-xl border border-white/[0.08] bg-[#131B29]/85 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] bg-[#101622] text-xs font-medium text-zinc-400">
                <th className="px-4 py-3.5 whitespace-nowrap">Client ID</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Name</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Phone</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Plan</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Joining Date</th>
                <th className="px-4 py-3.5 whitespace-nowrap">End Date</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Status</th>
                <th className="px-4 py-3.5 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-sm">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={8} className="px-4 py-4">
                      <div className="h-5 rounded bg-white/[0.05] animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : clients.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center">
                    <p className="text-sm text-zinc-300 font-medium">No matching clients found</p>
                    <p className="text-xs text-zinc-500 mt-1">
                      Adjust your search or filters, or register a new client.
                    </p>
                  </td>
                </tr>
              ) : (
                clients.map((c) => (
                  <tr key={c._id} className="hover:bg-white/[0.03] transition-colors">
                    <td className="px-4 py-3 font-mono text-xs font-medium text-[#38BDF8] whitespace-nowrap tabular-nums">
                      {c.clientId}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => onViewProfile(c._id)}
                        className="font-medium text-white hover:text-[#38BDF8] transition-colors text-left"
                      >
                        {c.fullName}
                      </button>
                      <p className="text-xs text-zinc-500 truncate max-w-[180px]">{c.email}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-zinc-300 whitespace-nowrap tabular-nums">
                      {c.phone}
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-200 whitespace-nowrap">{c.planName}</td>
                    <td className="px-4 py-3 font-mono text-xs text-zinc-300 whitespace-nowrap tabular-nums">
                      {c.joiningDateFormatted}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-white whitespace-nowrap tabular-nums">
                      {c.membershipEndDateFormatted}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <MembershipStatusBadge status={c.membershipStatus} />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onViewProfile(c._id)}
                          title="View Profile"
                          aria-label={`View ${c.fullName}`}
                          className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditClient(c)}
                          title="Edit Client"
                          aria-label={`Edit ${c.fullName}`}
                          className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRenewClient(c)}
                          title="Renew Membership"
                          aria-label={`Renew ${c.fullName}`}
                          className="p-2 rounded-lg text-[#38BDF8] hover:bg-[#38BDF8]/15 transition-colors"
                        >
                          <RefreshCw className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(c)}
                          title="Delete Client"
                          aria-label={`Delete ${c.fullName}`}
                          className="p-2 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3.5 border-t border-white/[0.08] bg-[#101622]">
          <p className="text-xs text-zinc-400 font-mono tabular-nums">
            Showing page {page} of {totalPages} · {total} total client{total === 1 ? '' : 's'}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/5 disabled:opacity-40"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Previous</span>
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/5 disabled:opacity-40"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Client Record"
        description={
          deleteTarget
            ? `Are you sure you want to permanently remove ${deleteTarget.fullName} (${deleteTarget.clientId})? Membership history and expiry alerts for this client will also be removed.`
            : ''
        }
        confirmLabel="Delete Client"
        destructive
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
