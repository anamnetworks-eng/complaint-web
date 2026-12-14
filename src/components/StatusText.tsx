import React from 'react';

interface StatusTextProps {
  status: string;
}

const STATUS_STYLE_MAP: Record<string, string> = {
  active: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  paid: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  verified: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  completed: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  Completed: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  resolved: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  activated: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  delivered: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  confirmed: 'text-emerald-700 bg-emerald-50 border-emerald-200',

  new: 'text-cyan-800 bg-cyan-50 border-cyan-200',
  open: 'text-cyan-800 bg-cyan-50 border-cyan-200',
  placed: 'text-cyan-800 bg-cyan-50 border-cyan-200',
  Assigned: 'text-cyan-800 bg-cyan-50 border-cyan-200',
  Accepted: 'text-cyan-800 bg-cyan-50 border-cyan-200',
  'On the Way': 'text-cyan-800 bg-cyan-50 border-cyan-200',
  'Work Started': 'text-cyan-800 bg-cyan-50 border-cyan-200',
  in_progress: 'text-cyan-800 bg-cyan-50 border-cyan-200',
  scheduled: 'text-cyan-800 bg-cyan-50 border-cyan-200',
  dispatched: 'text-cyan-800 bg-cyan-50 border-cyan-200',
  packed: 'text-cyan-800 bg-cyan-50 border-cyan-200',
  ready_for_pickup: 'text-cyan-800 bg-cyan-50 border-cyan-200',

  pending_verification: 'text-amber-800 bg-amber-50 border-amber-200',
  verification_pending: 'text-amber-800 bg-amber-50 border-amber-200',
  partial: 'text-amber-800 bg-amber-50 border-amber-200',
  'Waiting for Material': 'text-amber-800 bg-amber-50 border-amber-200',
  waiting_customer: 'text-amber-800 bg-amber-50 border-amber-200',
  feasibility_check: 'text-amber-800 bg-amber-50 border-amber-200',
  survey_scheduled: 'text-amber-800 bg-amber-50 border-amber-200',
  quoted: 'text-amber-800 bg-amber-50 border-amber-200',

  unpaid: 'text-red-700 bg-red-50 border-red-200',
  rejected: 'text-red-700 bg-red-50 border-red-200',
  cancelled: 'text-red-700 bg-red-50 border-red-200',
  Cancelled: 'text-red-700 bg-red-50 border-red-200',
  suspended: 'text-red-700 bg-red-50 border-red-200',
  out_of_stock: 'text-red-700 bg-red-50 border-red-200',
};

export const StatusText: React.FC<StatusTextProps> = ({ status }) => {
  const style =
    STATUS_STYLE_MAP[status] || 'text-slate-700 bg-slate-100 border-slate-200';
  const label = status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <span
      className={`inline-block rounded border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${style}`}
    >
      {label}
    </span>
  );
};
