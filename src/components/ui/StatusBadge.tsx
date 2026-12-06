import React from 'react';
import { CheckCircle2, Clock, AlertTriangle } from 'lucide-react';
import { MembershipStatus, PaymentStatus } from '../../types/gym';

export function MembershipStatusBadge({ status }: { status: MembershipStatus }) {
  if (status === 'Active') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300 whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
        <span>Active</span>
      </span>
    );
  }
  if (status === 'Expiring Soon') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-300 whitespace-nowrap shrink-0">
        <Clock className="w-3.5 h-3.5 text-amber-400" />
        <span>Expiring Soon</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-xs font-medium text-red-300 whitespace-nowrap shrink-0">
      <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
      <span>Expired</span>
    </span>
  );
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  if (status === 'Paid') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300 whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
        <span>Paid</span>
      </span>
    );
  }
  if (status === 'Partial') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-300 whitespace-nowrap shrink-0">
        <Clock className="w-3.5 h-3.5 text-amber-400" />
        <span>Partial</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-xs font-medium text-red-300 whitespace-nowrap shrink-0">
      <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
      <span>Pending</span>
    </span>
  );
}
