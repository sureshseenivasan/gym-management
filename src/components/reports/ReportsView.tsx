import React, { useEffect, useState } from 'react';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import {
  ClientItem,
  MembershipHistoryItem,
  PaymentItem,
  ReportsResponse,
} from '../../types/gym';
import { apiFetch } from '../../utils/api';
import { formatCurrency } from '../../utils/format';
import { ExportColumn, exportToCSV, exportToExcel, exportToPDF } from '../../utils/export';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { MembershipStatusBadge, PaymentStatusBadge } from '../ui/StatusBadge';

type ReportTab =
  | 'allClients'
  | 'activeClients'
  | 'expiredClients'
  | 'monthlyJoining'
  | 'renewals'
  | 'payments'
  | 'monthlyRevenue';

const REPORT_TABS: Array<{ id: ReportTab; label: string }> = [
  { id: 'allClients', label: 'Total Registered Clients' },
  { id: 'activeClients', label: 'Active Clients' },
  { id: 'expiredClients', label: 'Expired Clients' },
  { id: 'monthlyJoining', label: 'Monthly Joining' },
  { id: 'renewals', label: 'Membership Renewals' },
  { id: 'payments', label: 'Payment Report' },
  { id: 'monthlyRevenue', label: 'Monthly Revenue' },
];

export function ReportsView({
  refreshKey,
  currencySymbol,
}: {
  refreshKey: number;
  currencySymbol: string;
}) {
  const { admin } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState<ReportsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<ReportTab>('allClients');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    apiFetch<ReportsResponse>('/api/reports')
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  function getExportPayload(): {
    filename: string;
    title: string;
    columns: ExportColumn<any>[];
    rows: any[];
  } {
    if (!data) {
      return { filename: 'report', title: 'Report', columns: [], rows: [] };
    }

    const clientCols: ExportColumn<ClientItem>[] = [
      { header: 'Client ID', accessor: (c) => c.clientId },
      { header: 'Name', accessor: (c) => c.fullName },
      { header: 'Phone', accessor: (c) => c.phone },
      { header: 'Plan', accessor: (c) => c.planName },
      { header: 'Joining Date', accessor: (c) => c.joiningDateFormatted },
      { header: 'End Date', accessor: (c) => c.membershipEndDateFormatted },
      { header: 'Status', accessor: (c) => c.membershipStatus },
      { header: 'Amount', accessor: (c) => formatCurrency(c.membershipAmount, currencySymbol) },
    ];

    switch (tab) {
      case 'allClients':
        return {
          filename: 'total-registered-clients-report',
          title: 'Total Registered Clients Report',
          columns: clientCols,
          rows: data.datasets.allClients,
        };
      case 'activeClients':
        return {
          filename: 'active-clients-report',
          title: 'Active Clients Report',
          columns: clientCols,
          rows: data.datasets.activeClients,
        };
      case 'expiredClients':
        return {
          filename: 'expired-clients-report',
          title: 'Expired Clients Report',
          columns: clientCols,
          rows: data.datasets.expiredClients,
        };
      case 'monthlyJoining':
        return {
          filename: 'monthly-joining-report',
          title: 'Monthly Joining Report',
          columns: clientCols,
          rows: data.datasets.monthlyJoining,
        };
      case 'renewals':
        return {
          filename: 'membership-renewal-report',
          title: 'Membership Renewal Report',
          columns: [
            { header: 'Client ID', accessor: (r: MembershipHistoryItem) => r.clientId },
            { header: 'Client Name', accessor: (r: MembershipHistoryItem) => r.clientName },
            { header: 'Plan', accessor: (r: MembershipHistoryItem) => r.planName },
            { header: 'Start Date', accessor: (r: MembershipHistoryItem) => r.startDateFormatted },
            { header: 'New End Date', accessor: (r: MembershipHistoryItem) => r.endDateFormatted },
            {
              header: 'Amount',
              accessor: (r: MembershipHistoryItem) => formatCurrency(r.amount, currencySymbol),
            },
          ],
          rows: data.datasets.renewals,
        };
      case 'payments':
        return {
          filename: 'payment-report',
          title: 'Payment Transactions Report',
          columns: [
            { header: 'Receipt #', accessor: (p: PaymentItem) => p.receiptNumber },
            { header: 'Client ID', accessor: (p: PaymentItem) => p.clientId },
            { header: 'Client Name', accessor: (p: PaymentItem) => p.clientName },
            { header: 'Date', accessor: (p: PaymentItem) => p.paymentDateFormatted },
            { header: 'Method', accessor: (p: PaymentItem) => p.paymentMethod },
            { header: 'Status', accessor: (p: PaymentItem) => p.paymentStatus },
            { header: 'Paid', accessor: (p: PaymentItem) => formatCurrency(p.paidAmount, currencySymbol) },
            { header: 'Billed', accessor: (p: PaymentItem) => formatCurrency(p.amount, currencySymbol) },
          ],
          rows: data.datasets.payments,
        };
      case 'monthlyRevenue':
        return {
          filename: 'monthly-revenue-report',
          title: 'Monthly Revenue Report',
          columns: [
            { header: 'Month', accessor: (m) => m.month },
            { header: 'Transactions', accessor: (m) => m.transactions },
            { header: 'Billed', accessor: (m) => formatCurrency(m.billed, currencySymbol) },
            { header: 'Collected', accessor: (m) => formatCurrency(m.collected, currencySymbol) },
            { header: 'Pending', accessor: (m) => formatCurrency(m.pending, currencySymbol) },
          ],
          rows: data.datasets.monthlyRevenueReport,
        };
    }
  }

  function handleExport(format: 'pdf' | 'excel' | 'csv') {
    const payload = getExportPayload();
    if (format === 'csv') {
      exportToCSV(payload.filename, payload.columns, payload.rows);
    } else if (format === 'excel') {
      exportToExcel(payload.filename, payload.title, payload.columns, payload.rows);
    } else {
      exportToPDF(
        payload.filename,
        `${admin?.gymName || 'F and F'} — ${payload.title}`,
        `Generated by ${admin?.fullName || 'Administrator'} · ${payload.rows.length} record(s)`,
        payload.columns,
        payload.rows
      );
    }
    showToast(`Exported ${payload.title} as ${format.toUpperCase()}.`);
  }

  return (
    <div className="space-y-6">
      {/* KPI Overview */}
      {data && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="rounded-xl border border-white/[0.08] bg-[#131B29]/85 p-4">
            <p className="text-xs text-zinc-400">Registered Clients</p>
            <p className="mt-1.5 font-mono text-xl font-bold text-white tabular-nums">
              {data.summary.totalClients}
            </p>
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-[#131B29]/85 p-4">
            <p className="text-xs text-zinc-400">Active / Expired</p>
            <p className="mt-1.5 font-mono text-xl font-bold text-white tabular-nums">
              <span className="text-emerald-400">{data.summary.activeCount}</span>
              <span className="text-zinc-500"> / </span>
              <span className="text-red-400">{data.summary.expiredCount}</span>
            </p>
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-[#131B29]/85 p-4">
            <p className="text-xs text-zinc-400">Total Renewals</p>
            <p className="mt-1.5 font-mono text-xl font-bold text-white tabular-nums">
              {data.summary.renewalsCount}
            </p>
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-[#131B29]/85 p-4">
            <p className="text-xs text-zinc-400">Revenue Collected</p>
            <p className="mt-1.5 font-mono text-xl font-bold text-[#38BDF8] tabular-nums">
              {formatCurrency(data.summary.totalCollected, currencySymbol)}
            </p>
          </div>
        </div>
      )}

      {/* Report Selector & Export Buttons */}
      <div className="rounded-xl border border-white/[0.08] bg-[#131B29]/85 p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {REPORT_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                tab === t.id
                  ? 'bg-[#38BDF8] text-[#08101C] font-semibold'
                  : 'text-zinc-300 hover:bg-white/[0.05] hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={!data}
            onClick={() => handleExport('pdf')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#1A2436] px-3 py-2 text-xs font-medium text-white hover:bg-white/10 whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5 text-red-400" />
            <span>Export PDF</span>
          </button>
          <button
            type="button"
            disabled={!data}
            onClick={() => handleExport('excel')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#1A2436] px-3 py-2 text-xs font-medium text-white hover:bg-white/10 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
            <span>Export Excel</span>
          </button>
          <button
            type="button"
            disabled={!data}
            onClick={() => handleExport('csv')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#38BDF8] px-3 py-2 text-xs font-semibold text-[#08101C] hover:bg-[#7DD3FC] whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Active Report Table */}
      <div className="rounded-xl border border-white/[0.08] bg-[#131B29]/85 overflow-hidden">
        <div className="overflow-x-auto">
          {loading || !data ? (
            <div className="p-8 text-center text-xs text-zinc-400">Generating report...</div>
          ) : tab === 'allClients' ||
            tab === 'activeClients' ||
            tab === 'expiredClients' ||
            tab === 'monthlyJoining' ? (
            (() => {
              const rows =
                tab === 'allClients'
                  ? data.datasets.allClients
                  : tab === 'activeClients'
                    ? data.datasets.activeClients
                    : tab === 'expiredClients'
                      ? data.datasets.expiredClients
                      : data.datasets.monthlyJoining;

              return (
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#101622] text-zinc-400 border-b border-white/[0.08]">
                    <tr>
                      <th className="px-4 py-3">Client ID</th>
                      <th className="px-4 py-3">Name</th>
                      <th className="px-4 py-3">Phone</th>
                      <th className="px-4 py-3">Plan</th>
                      <th className="px-4 py-3">Joining Date</th>
                      <th className="px-4 py-3">End Date</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {rows.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-4 py-10 text-center text-zinc-400">
                          No records match this report.
                        </td>
                      </tr>
                    ) : (
                      rows.map((c) => (
                        <tr key={c._id} className="hover:bg-white/[0.02]">
                          <td className="px-4 py-3 font-mono text-[#38BDF8]">{c.clientId}</td>
                          <td className="px-4 py-3 font-medium text-white">{c.fullName}</td>
                          <td className="px-4 py-3 font-mono text-zinc-300 tabular-nums">{c.phone}</td>
                          <td className="px-4 py-3 text-zinc-300">{c.planName}</td>
                          <td className="px-4 py-3 font-mono text-zinc-300 tabular-nums">
                            {c.joiningDateFormatted}
                          </td>
                          <td className="px-4 py-3 font-mono text-white tabular-nums">
                            {c.membershipEndDateFormatted}
                          </td>
                          <td className="px-4 py-3">
                            <MembershipStatusBadge status={c.membershipStatus} />
                          </td>
                          <td className="px-4 py-3 font-mono text-right text-white tabular-nums">
                            {formatCurrency(c.membershipAmount, currencySymbol)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              );
            })()
          ) : tab === 'renewals' ? (
            <table className="w-full text-left text-xs">
              <thead className="bg-[#101622] text-zinc-400 border-b border-white/[0.08]">
                <tr>
                  <th className="px-4 py-3">Client ID</th>
                  <th className="px-4 py-3">Client Name</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Period Start</th>
                  <th className="px-4 py-3">New End Date</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {data.datasets.renewals.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-zinc-400">
                      No membership renewals recorded yet.
                    </td>
                  </tr>
                ) : (
                  data.datasets.renewals.map((r) => (
                    <tr key={r._id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3 font-mono text-[#38BDF8]">{r.clientId}</td>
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
          ) : tab === 'payments' ? (
            <table className="w-full text-left text-xs">
              <thead className="bg-[#101622] text-zinc-400 border-b border-white/[0.08]">
                <tr>
                  <th className="px-4 py-3">Receipt #</th>
                  <th className="px-4 py-3">Client</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Paid</th>
                  <th className="px-4 py-3 text-right">Billed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {data.datasets.payments.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-zinc-400">
                      No payments recorded yet.
                    </td>
                  </tr>
                ) : (
                  data.datasets.payments.map((p) => (
                    <tr key={p._id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3 font-mono text-[#38BDF8]">{p.receiptNumber}</td>
                      <td className="px-4 py-3 font-medium text-white">
                        {p.clientName} ({p.clientId})
                      </td>
                      <td className="px-4 py-3 font-mono text-zinc-300 tabular-nums">{p.paymentDateFormatted}</td>
                      <td className="px-4 py-3 text-zinc-300">{p.paymentMethod}</td>
                      <td className="px-4 py-3">
                        <PaymentStatusBadge status={p.paymentStatus} />
                      </td>
                      <td className="px-4 py-3 font-mono text-right text-[#38BDF8] tabular-nums">
                        {formatCurrency(p.paidAmount, currencySymbol)}
                      </td>
                      <td className="px-4 py-3 font-mono text-right text-white tabular-nums">
                        {formatCurrency(p.amount, currencySymbol)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-[#101622] text-zinc-400 border-b border-white/[0.08]">
                <tr>
                  <th className="px-4 py-3">Month</th>
                  <th className="px-4 py-3 text-right">Transactions</th>
                  <th className="px-4 py-3 text-right">Billed</th>
                  <th className="px-4 py-3 text-right">Collected</th>
                  <th className="px-4 py-3 text-right">Pending</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {data.datasets.monthlyRevenueReport.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-zinc-400">
                      No monthly revenue recorded yet.
                    </td>
                  </tr>
                ) : (
                  data.datasets.monthlyRevenueReport.map((m) => (
                    <tr key={m.month} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3 font-medium text-white">{m.month}</td>
                      <td className="px-4 py-3 font-mono text-right text-zinc-300 tabular-nums">
                        {m.transactions}
                      </td>
                      <td className="px-4 py-3 font-mono text-right text-zinc-300 tabular-nums">
                        {formatCurrency(m.billed, currencySymbol)}
                      </td>
                      <td className="px-4 py-3 font-mono text-right text-[#38BDF8] font-semibold tabular-nums">
                        {formatCurrency(m.collected, currencySymbol)}
                      </td>
                      <td className="px-4 py-3 font-mono text-right text-amber-400 tabular-nums">
                        {formatCurrency(m.pending, currencySymbol)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
