import React, { useState } from 'react';
import { formatIDR, formatIDRCompact } from '../utils/formatters';

export interface MonthlyChartDatum {
  label: string;
  income: number;
  expense: number;
  cashflow: number;
}

export const IncomeExpenseBarChart: React.FC<{
  data: MonthlyChartDatum[];
  hideBalances?: boolean;
  incomeLabel: string;
  expenseLabel: string;
}> = ({ data, hideBalances = false, incomeLabel, expenseLabel }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxVal = Math.max(1, ...data.flatMap((d) => [d.income, d.expense]));

  return (
    <div className="w-full">
      <div className="mb-4 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-xs bg-teal-600 dark:bg-teal-500" />
            {incomeLabel}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-xs bg-rose-500 dark:bg-rose-400" />
            {expenseLabel}
          </span>
        </div>
        {hoveredIdx !== null && data[hoveredIdx] && (
          <div className="font-mono text-xs text-slate-700 dark:text-slate-200 tabular-nums">
            {data[hoveredIdx].label}: +{formatIDRCompact(data[hoveredIdx].income, hideBalances)} / -
            {formatIDRCompact(data[hoveredIdx].expense, hideBalances)}
          </div>
        )}
      </div>

      <div className="grid h-52 grid-cols-6 items-end gap-3 border-b border-slate-200 pb-2 dark:border-slate-800">
        {data.map((item, idx) => {
          const incH = Math.max(4, Math.round((item.income / maxVal) * 165));
          const expH = Math.max(4, Math.round((item.expense / maxVal) * 165));
          return (
            <div
              key={item.label}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="group flex flex-col items-center gap-2"
            >
              <div className="flex h-44 w-full items-end justify-center gap-1.5">
                <div
                  style={{ height: `${incH}px` }}
                  title={`${incomeLabel}: ${formatIDR(item.income, hideBalances)}`}
                  className="w-4 rounded-t-sm bg-teal-600 transition-opacity group-hover:opacity-90 dark:bg-teal-500 sm:w-5"
                />
                <div
                  style={{ height: `${expH}px` }}
                  title={`${expenseLabel}: ${formatIDR(item.expense, hideBalances)}`}
                  className="w-4 rounded-t-sm bg-rose-500 transition-opacity group-hover:opacity-90 dark:bg-rose-400 sm:w-5"
                />
              </div>
              <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">{item.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const CashflowTrendChart: React.FC<{
  data: MonthlyChartDatum[];
  hideBalances?: boolean;
}> = ({ data, hideBalances = false }) => {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const w = 520;
  const h = 180;
  const padX = 28;
  const padY = 24;

  const vals = data.map((d) => d.cashflow);
  const minVal = Math.min(0, ...vals);
  const maxVal = Math.max(1, ...vals);
  const span = Math.max(1, maxVal - minVal);

  const points = data.map((d, idx) => {
    const x = padX + (idx / Math.max(1, data.length - 1)) * (w - padX * 2);
    const y = h - padY - ((d.cashflow - minVal) / span) * (h - padY * 2);
    return { x, y, ...d };
  });

  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const zeroY = h - padY - ((0 - minVal) / span) * (h - padY * 2);

  return (
    <div className="w-full">
      <div className="mb-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span>{activeIdx !== null && points[activeIdx] ? points[activeIdx].label : 'Arus Kas 6 Bulan'}</span>
        <span className="font-mono font-medium text-slate-800 dark:text-slate-200 tabular-nums">
          {activeIdx !== null && points[activeIdx]
            ? formatIDR(points[activeIdx].cashflow, hideBalances)
            : points.length > 0
            ? formatIDR(points[points.length - 1].cashflow, hideBalances)
            : '-'}
        </span>
      </div>

      <svg viewBox={`0 0 ${w} ${h}`} className="h-44 w-full overflow-visible">
        <line
          x1={padX}
          y1={zeroY}
          x2={w - padX}
          y2={zeroY}
          stroke="currentColor"
          strokeDasharray="4 4"
          className="text-slate-300 dark:text-slate-700"
        />
        <path
          d={linePath}
          fill="none"
          stroke="currentColor"
          strokeWidth={2.5}
          className="text-teal-600 dark:text-teal-400"
        />
        {points.map((p, idx) => (
          <g
            key={p.label}
            onMouseEnter={() => setActiveIdx(idx)}
            onMouseLeave={() => setActiveIdx(null)}
            className="cursor-pointer"
          >
            <circle
              cx={p.x}
              cy={p.y}
              r={activeIdx === idx ? 5.5 : 4}
              className={
                p.cashflow >= 0
                  ? 'fill-teal-600 stroke-white dark:fill-teal-400 dark:stroke-slate-900'
                  : 'fill-rose-600 stroke-white dark:fill-rose-400 dark:stroke-slate-900'
              }
              strokeWidth={2}
            />
            <text
              x={p.x}
              y={h - 4}
              textAnchor="middle"
              className="fill-slate-500 font-mono text-[10px] dark:fill-slate-400"
            >
              {p.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
};

export const CategoryBreakdownBars: React.FC<{
  items: Array<{ name: string; amount: number }>;
  hideBalances?: boolean;
}> = ({ items, hideBalances = false }) => {
  const total = Math.max(1, items.reduce((s, i) => s + i.amount, 0));
  const colors = [
    'bg-teal-600 dark:bg-teal-500',
    'bg-sky-600 dark:bg-sky-500',
    'bg-amber-500 dark:bg-amber-400',
    'bg-indigo-500 dark:bg-indigo-400',
    'bg-rose-500 dark:bg-rose-400',
    'bg-slate-500 dark:bg-slate-400',
  ];

  if (items.length === 0) {
    return <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">Belum ada pengeluaran pada periode ini.</p>;
  }

  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const pct = Math.round((item.amount / total) * 100);
        return (
          <div key={item.name} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-200 truncate max-w-[58%]">{item.name}</span>
              <span className="font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                {formatIDR(item.amount, hideBalances)} · {pct}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                style={{ width: `${Math.max(3, pct)}%` }}
                className={`h-full rounded-full transition-all ${colors[idx % colors.length]}`}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};
