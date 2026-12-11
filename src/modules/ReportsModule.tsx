import React, { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import {
  computeAllAccountBalances,
  computeBudgetUsage,
  computeDebtRemaining,
  computePeriodSummary,
  computeReceivableRemaining,
  computeSavingsGoalProgress,
  getPreviousMonthKey,
} from '../utils/financeEngine';
import { currentMonthKeyJakarta, formatDateDDMMYYYY, formatIDR, todayJakartaIsoDate } from '../utils/formatters';
import { CategoryBreakdownBars } from '../components/Charts';

type ReportKind =
  | 'monthly'
  | 'daily'
  | 'annual'
  | 'income'
  | 'expense'
  | 'cashflow'
  | 'budget'
  | 'savings'
  | 'debt'
  | 'receivable'
  | 'account'
  | 'category'
  | 'family';

export const ReportsModule: React.FC = () => {
  const { db, profile } = useFinance();
  const hide = profile.hide_balances;

  const [reportKind, setReportKind] = useState<ReportKind>('monthly');
  const [monthKey, setMonthKey] = useState(currentMonthKeyJakarta());
  const prevMonthKey = getPreviousMonthKey(monthKey);

  const accMap = useMemo(() => new Map(db.Accounts.map((a) => [a.id, a.name])), [db.Accounts]);
  const catMap = useMemo(() => new Map(db.Categories.map((c) => [c.id, c.name])), [db.Categories]);
  const balances = useMemo(() => computeAllAccountBalances(db), [db]);

  const currentSum = useMemo(() => computePeriodSummary(db, monthKey), [db, monthKey]);
  const prevSum = useMemo(() => computePeriodSummary(db, prevMonthKey), [db, prevMonthKey]);
  const annualSum = useMemo(() => computePeriodSummary(db, monthKey.slice(0, 4)), [db, monthKey]);

  const categoryExpenses = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of db.Transactions) {
      if (tx.status !== 'posted' || tx.type !== 'expense' || !tx.date.startsWith(monthKey)) continue;
      const name = catMap.get(tx.category_id) ?? 'Lainnya';
      map.set(name, (map.get(name) ?? 0) + tx.amount);
    }
    return Array.from(map.entries())
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount);
  }, [db.Transactions, catMap, monthKey]);

  const reportRows = useMemo(() => {
    if (reportKind === 'account') {
      return db.Accounts.map((a) => ({
        col1: a.name,
        col2: `${a.type} · ${a.institution}`,
        col3: formatIDR(balances[a.id] ?? 0, hide),
      }));
    }
    if (reportKind === 'budget') {
      return db.Budgets.filter((b) => b.period_key === monthKey).map((b) => {
        const u = computeBudgetUsage(db, b);
        return {
          col1: catMap.get(b.category_id) ?? '-',
          col2: `Batas ${formatIDR(b.amount_limit, hide)} · Terpakai ${Math.round(u.ratio * 100)}%`,
          col3: `Sisa ${formatIDR(u.remaining, hide)}`,
        };
      });
    }
    if (reportKind === 'savings') {
      return db.SavingsGoals.map((g) => {
        const p = computeSavingsGoalProgress(db, g);
        return {
          col1: g.name,
          col2: `${g.mode} · Target ${formatIDR(g.target_amount, hide)}`,
          col3: `${formatIDR(p.currentAmount, hide)} (${p.pct.toFixed(0)}%)`,
        };
      });
    }
    if (reportKind === 'debt') {
      return db.Debts.map((d) => {
        const r = computeDebtRemaining(db, d);
        return {
          col1: `${d.title} (${d.lender_name})`,
          col2: `Jatuh tempo ${formatDateDDMMYYYY(d.due_date)} · ${d.status}`,
          col3: `Sisa ${formatIDR(r.remaining, hide)}`,
        };
      });
    }
    if (reportKind === 'receivable') {
      return db.Receivables.map((r) => {
        const rem = computeReceivableRemaining(db, r);
        return {
          col1: `${r.title} (${r.borrower_name})`,
          col2: `Jatuh tempo ${formatDateDDMMYYYY(r.due_date)} · ${r.status}`,
          col3: `Sisa ${formatIDR(rem.remaining, hide)}`,
        };
      });
    }
    if (reportKind === 'family') {
      return db.FamilyMembers.map((m) => {
        const total = db.Transactions.filter(
          (tx) =>
            tx.status === 'posted' &&
            tx.type === 'expense' &&
            tx.family_member_id === m.id &&
            tx.date.startsWith(monthKey)
        ).reduce((s, tx) => s + tx.amount, 0);
        return {
          col1: `${m.name} (${m.role})`,
          col2: `Anggaran ${formatIDR(m.monthly_budget_limit, hide)}`,
          col3: `Pengeluaran ${formatIDR(total, hide)}`,
        };
      });
    }
    if (reportKind === 'category') {
      return categoryExpenses.map((c) => ({
        col1: c.name,
        col2: monthKey,
        col3: formatIDR(c.amount, hide),
      }));
    }

    const filterPrefix =
      reportKind === 'annual' ? monthKey.slice(0, 4) : reportKind === 'daily' ? todayJakartaIsoDate() : monthKey;
    return db.Transactions.filter((tx) => {
      if (tx.status !== 'posted') return false;
      if (!tx.date.startsWith(filterPrefix)) return false;
      if (reportKind === 'income' && tx.type !== 'income') return false;
      if (reportKind === 'expense' && tx.type !== 'expense') return false;
      return true;
    }).map((tx) => ({
      col1: `${formatDateDDMMYYYY(tx.date)} · ${tx.merchant}`,
      col2: `${catMap.get(tx.category_id) ?? '-'} · ${accMap.get(tx.account_id) ?? '-'}`,
      col3: `${tx.type === 'income' ? '+' : '-'}${formatIDR(tx.amount, hide)}`,
    }));
  }, [reportKind, db, monthKey, balances, hide, catMap, accMap, categoryExpenses]);

  function exportCsv() {
    const csv =
      '\uFEFF' +
      ['Item,Detail,Nilai', ...reportRows.map((r) => `"${r.col1}","${r.col2}","${r.col3}"`)].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `laporan-${reportKind}-${monthKey}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportExcelHtml() {
    const tableHtml = `<table><thead><tr><th>Item</th><th>Detail</th><th>Nilai</th></tr></thead><tbody>${reportRows
      .map((r) => `<tr><td>${r.col1}</td><td>${r.col2}</td><td>${r.col3}</td></tr>`)
      .join('')}</tbody></table>`;
    const blob = new Blob([tableHtml], { type: 'application/vnd.ms-excel' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `laporan-${reportKind}-${monthKey}.xls`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={reportKind}
            onChange={(e) => setReportKind(e.target.value as ReportKind)}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="monthly">Laporan Bulanan & Transaksi</option>
            <option value="daily">Laporan Harian</option>
            <option value="annual">Laporan Tahunan</option>
            <option value="income">Laporan Pemasukan</option>
            <option value="expense">Laporan Pengeluaran</option>
            <option value="cashflow">Laporan Arus Kas</option>
            <option value="budget">Laporan Anggaran</option>
            <option value="savings">Laporan Tabungan</option>
            <option value="debt">Laporan Utang</option>
            <option value="receivable">Laporan Piutang</option>
            <option value="account">Laporan Rekening</option>
            <option value="category">Laporan Kategori</option>
            <option value="family">Laporan Pengeluaran Keluarga</option>
          </select>

          <input
            type="month"
            value={monthKey}
            onChange={(e) => setMonthKey(e.target.value)}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
          >
            <Download className="h-4 w-4" />
            <span>Ekspor CSV</span>
          </button>
          <button
            type="button"
            onClick={exportExcelHtml}
            className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
          >
            <Download className="h-4 w-4" />
            <span>Ekspor Excel</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex min-h-[38px] items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
          >
            <Printer className="h-4 w-4" />
            <span>Cetak / Ekspor PDF</span>
          </button>
        </div>
      </div>

      {/* Period Comparison Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500">Periode Terpilih ({monthKey})</p>
          <p className="mt-1 font-mono text-base font-bold text-slate-900 dark:text-white tabular-nums">
            Arus Kas: {formatIDR(currentSum.cashflow, hide)}
          </p>
          <p className="font-mono text-xs text-slate-500 tabular-nums">
            In {formatIDR(currentSum.income, hide)} · Out {formatIDR(currentSum.expense, hide)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500">Periode Sebelumnya ({prevMonthKey})</p>
          <p className="mt-1 font-mono text-base font-bold text-slate-900 dark:text-white tabular-nums">
            Arus Kas: {formatIDR(prevSum.cashflow, hide)}
          </p>
          <p className="font-mono text-xs text-slate-500 tabular-nums">
            In {formatIDR(prevSum.income, hide)} · Out {formatIDR(prevSum.expense, hide)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500">Akumulasi Tahun ({monthKey.slice(0, 4)})</p>
          <p className="mt-1 font-mono text-base font-bold text-slate-900 dark:text-white tabular-nums">
            Arus Kas: {formatIDR(annualSum.cashflow, hide)}
          </p>
          <p className="font-mono text-xs text-slate-500 tabular-nums">
            {annualSum.count} transaksi sah tercatat
          </p>
        </div>
      </div>

      {/* Report Table + Visual Category Chart */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
          <h3 className="font-display text-sm font-semibold capitalize">
            Rincian Laporan ({reportKind})
          </h3>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
                <tr>
                  <th className="py-2 pr-3">Item</th>
                  <th className="py-2 pr-3">Detail</th>
                  <th className="py-2 text-right">Nilai</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {reportRows.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-8 text-center text-xs text-slate-500">
                      Tidak ada data pada filter laporan ini.
                    </td>
                  </tr>
                ) : (
                  reportRows.map((row, idx) => (
                    <tr key={idx}>
                      <td className="py-2.5 pr-3 font-medium text-slate-900 dark:text-white">{row.col1}</td>
                      <td className="py-2.5 pr-3 text-xs text-slate-500">{row.col2}</td>
                      <td className="py-2.5 text-right font-mono text-xs font-semibold tabular-nums">{row.col3}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-display text-sm font-semibold">Statistik Kategori ({monthKey})</h3>
          <div className="mt-4">
            <CategoryBreakdownBars items={categoryExpenses} hideBalances={hide} />
          </div>
        </div>
      </div>
    </div>
  );
};
