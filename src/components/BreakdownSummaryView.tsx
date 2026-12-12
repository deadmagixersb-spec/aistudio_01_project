import React from 'react';
import { CategorySummary, OrganizationPlan } from '../types/organizer';
import { formatBytes } from '../utils/organizerEngine';

interface BreakdownSummaryViewProps {
  plan: OrganizationPlan;
}

const BreakdownColumn: React.FC<{
  title: string;
  subtitle: string;
  items: CategorySummary[];
  barColorClass: string;
}> = ({ title, subtitle, items, barColorClass }) => {
  const maxBytes = Math.max(1, ...items.map((i) => i.size));

  return (
    <div className="border border-slate-200 rounded-lg bg-white p-5">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-slate-400 py-6 text-center">No active files in this dimension.</p>
      ) : (
        <ul className="space-y-3.5">
          {items.map((item) => {
            const widthPct = Math.max(4, Math.round((item.size / maxBytes) * 100));
            return (
              <li key={item.label}>
                <div className="flex items-baseline justify-between gap-2 text-xs mb-1">
                  <span className="font-medium text-slate-800 truncate">{item.label}</span>
                  <span className="font-mono tabular-nums text-[11px] text-slate-500 whitespace-nowrap shrink-0">
                    {item.count} {item.count === 1 ? 'file' : 'files'} · {formatBytes(item.size)} ·{' '}
                    {item.percentage}%
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${barColorClass}`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export const BreakdownSummaryView: React.FC<BreakdownSummaryViewProps> = ({ plan }) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <BreakdownColumn
        title="Distribution by File Type"
        subtitle="Files grouped by smart media, document, data, and code classification"
        items={plan.breakdowns.byType}
        barColorClass="bg-blue-600"
      />
      <BreakdownColumn
        title="Distribution by Modified Date"
        subtitle="Sorted chronologically using the selected date granularity"
        items={plan.breakdowns.byDate}
        barColorClass="bg-slate-800"
      />
      <BreakdownColumn
        title="Distribution by File Size"
        subtitle="Proportional storage footprint across size tiers"
        items={plan.breakdowns.bySize}
        barColorClass="bg-emerald-600"
      />
      <BreakdownColumn
        title="Contribution by Source Folder"
        subtitle="How many active files come from each input folder"
        items={plan.breakdowns.bySource}
        barColorClass="bg-indigo-600"
      />
    </div>
  );
};
