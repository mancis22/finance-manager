import React, { useMemo } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  CalendarClock,
  ChevronRight,
  PiggyBank,
  ShieldAlert,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import {
  buildLiveSystemAlerts,
  computeBudgetUsage,
  computeDebtRemaining,
  computeEmergencyFundStatus,
  computePeriodSummary,
  computeReceivableRemaining,
  computeSavingsGoalProgress,
  computeTotalActiveBalance,
  getPreviousMonthKey,
} from '../utils/financeEngine';
import { currentMonthKeyJakarta, formatDateDDMMYYYY, formatIDR, formatIDRCompact } from '../utils/formatters';
import { t } from '../utils/i18n';
import {
  CashflowTrendChart,
  CategoryBreakdownBars,
  IncomeExpenseBarChart,
  MonthlyChartDatum,
} from '../components/Charts';

function offsetMonth(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export const DashboardModule: React.FC = () => {
  const { db, lang, profile, setActiveModule } = useFinance();
  const hide = profile.hide_balances;
  const thisMonth = currentMonthKeyJakarta();
  const prevMonth = getPreviousMonthKey(thisMonth);

  const totalBalance = useMemo(() => computeTotalActiveBalance(db), [db]);
  const currentSummary = useMemo(() => computePeriodSummary(db, thisMonth), [db, thisMonth]);
  const prevSummary = useMemo(() => computePeriodSummary(db, prevMonth), [db, prevMonth]);
  const emergency = useMemo(() => computeEmergencyFundStatus(db), [db]);
  const alerts = useMemo(() => buildLiveSystemAlerts(db), [db]);

  const activeBudgets = useMemo(
    () => db.Budgets.filter((b) => b.status === 'active' && b.period_key === thisMonth),
    [db.Budgets, thisMonth]
  );

  const budgetAggregate = useMemo(() => {
    let totalLimit = 0;
    let totalSpent = 0;
    for (const b of activeBudgets) {
      totalLimit += b.amount_limit;
      totalSpent += computeBudgetUsage(db, b).spent;
    }
    const pct = totalLimit > 0 ? Math.round((totalSpent / totalLimit) * 100) : 0;
    return { totalLimit, totalSpent, pct };
  }, [activeBudgets, db]);

  const savingsSummary = useMemo(() => {
    let current = 0;
    let target = 0;
    for (const g of db.SavingsGoals) {
      if (g.status === 'archived') continue;
      target += g.target_amount;
      current += computeSavingsGoalProgress(db, g).currentAmount;
    }
    return { current, target, pct: target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0 };
  }, [db]);

  const totalRemainingDebt = useMemo(
    () =>
      db.Debts.filter((d) => d.status === 'unpaid').reduce(
        (s, d) => s + computeDebtRemaining(db, d).remaining,
        0
      ),
    [db]
  );

  const totalRemainingReceivable = useMemo(
    () =>
      db.Receivables.filter((r) => r.status === 'unpaid').reduce(
        (s, r) => s + computeReceivableRemaining(db, r).remaining,
        0
      ),
    [db]
  );

  const sixMonthData = useMemo<MonthlyChartDatum[]>(() => {
    const arr: MonthlyChartDatum[] = [];
    for (let i = -5; i <= 0; i++) {
      const mk = offsetMonth(thisMonth, i);
      const sum = computePeriodSummary(db, mk);
      arr.push({
        label: mk.slice(2),
        income: sum.income,
        expense: sum.expense,
        cashflow: sum.cashflow,
      });
    }
    return arr;
  }, [db, thisMonth]);

  const categoryBreakdown = useMemo(() => {
    const catMap = new Map(db.Categories.map((c) => [c.id, c.name]));
    const totals = new Map<string, number>();
    for (const tx of db.Transactions) {
      if (tx.status !== 'posted' || tx.type !== 'expense' || !tx.date.startsWith(thisMonth)) continue;
      const name = catMap.get(tx.category_id) || 'Lainnya';
      totals.set(name, (totals.get(name) || 0) + tx.amount);
    }
    return Array.from(totals.entries())
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6);
  }, [db.Transactions, db.Categories, thisMonth]);

  const upcomingEvents = useMemo(
    () => db.FinancialEvents.filter((e) => e.status === 'pending').sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4),
    [db.FinancialEvents]
  );

  const savingsRate =
    currentSummary.income > 0
      ? Math.round((currentSummary.cashflow / currentSummary.income) * 100)
      : 0;
  const incomeDeltaPct =
    prevSummary.income > 0
      ? Math.round(((currentSummary.income - prevSummary.income) / prevSummary.income) * 100)
      : 0;
  const expenseDeltaPct =
    prevSummary.expense > 0
      ? Math.round(((currentSummary.expense - prevSummary.expense) / prevSummary.expense) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Primary 4 KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 transition-colors hover:border-teal-500/40 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>{t('totalBalance', lang)}</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-400">
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
            {formatIDR(totalBalance, hide)}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {db.Accounts.filter((a) => a.status === 'active').length}{' '}
            {lang === 'id' ? 'rekening aktif' : 'active accounts'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 transition-colors hover:border-emerald-500/40 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>{t('monthlyIncome', lang)}</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
            {formatIDR(currentSummary.income, hide)}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {incomeDeltaPct >= 0 ? `+${incomeDeltaPct}%` : `${incomeDeltaPct}%`}{' '}
            {lang === 'id' ? 'dibanding bulan lalu' : 'vs last month'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 transition-colors hover:border-rose-500/40 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>{t('monthlyExpense', lang)}</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400">
              <ArrowDownRight className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
            {formatIDR(currentSummary.expense, hide)}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {expenseDeltaPct >= 0 ? `+${expenseDeltaPct}%` : `${expenseDeltaPct}%`}{' '}
            {lang === 'id' ? 'dibanding bulan lalu' : 'vs last month'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 transition-colors hover:border-teal-500/40 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>{t('netCashflow', lang)}</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-teal-700 dark:bg-slate-800 dark:text-teal-400">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <p
            className={`mt-2 font-mono text-2xl font-bold tracking-tight tabular-nums ${
              currentSummary.cashflow >= 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-700 dark:text-rose-400'
            }`}
          >
            {formatIDR(currentSummary.cashflow, hide)}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {lang === 'id' ? 'Rasio tabungan' : 'Savings rate'}: {savingsRate}%
          </p>
        </div>
      </div>

      {/* Secondary Financial Health Strip */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => setActiveModule('budgets')}
          className="rounded-2xl border border-slate-200/90 bg-white p-4 text-left transition-colors hover:border-teal-500/50 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{t('budgetSummary', lang)}</span>
            <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
              {budgetAggregate.pct}%
            </span>
          </div>
          <p className="mt-1.5 font-mono text-base font-semibold text-slate-900 dark:text-white tabular-nums">
            {formatIDRCompact(budgetAggregate.totalSpent, hide)} / {formatIDRCompact(budgetAggregate.totalLimit, hide)}
          </p>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              style={{ width: `${Math.min(100, budgetAggregate.pct)}%` }}
              className={`h-full rounded-full ${
                budgetAggregate.pct >= 100
                  ? 'bg-rose-600'
                  : budgetAggregate.pct >= 75
                  ? 'bg-amber-500'
                  : 'bg-teal-600'
              }`}
            />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveModule('savings')}
          className="rounded-2xl border border-slate-200/90 bg-white p-4 text-left transition-colors hover:border-teal-500/50 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{t('savingsProgress', lang)}</span>
            <PiggyBank className="h-4 w-4 text-teal-600 dark:text-teal-400" />
          </div>
          <p className="mt-1.5 font-mono text-base font-semibold text-slate-900 dark:text-white tabular-nums">
            {formatIDRCompact(savingsSummary.current, hide)} / {formatIDRCompact(savingsSummary.target, hide)}
          </p>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div style={{ width: `${savingsSummary.pct}%` }} className="h-full rounded-full bg-teal-600" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveModule('emergency')}
          className="rounded-2xl border border-slate-200/90 bg-white p-4 text-left transition-colors hover:border-teal-500/50 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>
              {t('emergencyFund', lang)} ({emergency.targetMonths} bln)
            </span>
            <ShieldAlert className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="mt-1.5 font-mono text-base font-semibold text-slate-900 dark:text-white tabular-nums">
            {formatIDRCompact(emergency.currentBalance, hide)} ({emergency.coverageMonths.toFixed(1)} bln)
          </p>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div style={{ width: `${emergency.pct}%` }} className="h-full rounded-full bg-amber-500" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveModule('debts')}
          className="rounded-2xl border border-slate-200/90 bg-white p-4 text-left transition-colors hover:border-teal-500/50 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{t('totalDebt', lang)} / {t('totalReceivable', lang)}</span>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-1.5 font-mono text-sm font-semibold text-rose-700 dark:text-rose-400 tabular-nums">
            {lang === 'id' ? 'Utang' : 'Debt'}: {formatIDR(totalRemainingDebt, hide)}
          </p>
          <p className="mt-0.5 font-mono text-sm font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
            {lang === 'id' ? 'Piutang' : 'Receivable'}: {formatIDR(totalRemainingReceivable, hide)}
          </p>
        </button>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            {lang === 'id' ? 'Pemasukan & Pengeluaran (6 Bulan)' : 'Income & Expenses (6 Months)'}
          </h2>
          <div className="mt-4">
            <IncomeExpenseBarChart
              data={sixMonthData}
              hideBalances={hide}
              incomeLabel={t('income', lang)}
              expenseLabel={t('expense', lang)}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            {lang === 'id' ? 'Tren Arus Kas Bersih' : 'Net Cash Flow Trend'}
          </h2>
          <div className="mt-4">
            <CashflowTrendChart data={sixMonthData} hideBalances={hide} />
          </div>
        </div>
      </div>

      {/* Category Spending + Financial Analysis + Alerts + Upcoming Bills */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            {lang === 'id' ? 'Pengeluaran per Kategori' : 'Spending by Category'}
          </h2>
          <div className="mt-4">
            <CategoryBreakdownBars items={categoryBreakdown} hideBalances={hide} />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              {t('financialHealth', lang)}
            </h2>
          </div>
          <dl className="mt-4 divide-y divide-slate-100 text-sm dark:divide-slate-800">
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-600 dark:text-slate-400">
                {lang === 'id' ? 'Rasio Tabungan Bulanan' : 'Monthly Savings Rate'}
              </dt>
              <dd className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                {savingsRate}% ({savingsRate >= 20 ? 'Sehat' : 'Perlu Ditingkatkan'})
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-600 dark:text-slate-400">
                {lang === 'id' ? 'Ketahanan Dana Darurat' : 'Emergency Coverage'}
              </dt>
              <dd className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                {emergency.coverageMonths.toFixed(1)} / {emergency.targetMonths} {lang === 'id' ? 'bln' : 'mo'}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-600 dark:text-slate-400">
                {lang === 'id' ? 'Perbandingan Arus Kas' : 'Cashflow MoM'}
              </dt>
              <dd className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                {formatIDRCompact(currentSummary.cashflow - prevSummary.cashflow, hide)}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-600 dark:text-slate-400">
                {lang === 'id' ? 'Rasio Utang terhadap Pemasukan' : 'Debt vs Monthly Income'}
              </dt>
              <dd className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                {currentSummary.income > 0
                  ? `${Math.round((totalRemainingDebt / currentSummary.income) * 100)}%`
                  : '-'}
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              {t('notifications', lang)} & {t('upcomingBills', lang)}
            </h2>
            <Bell className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-4 space-y-2.5">
            {alerts.slice(0, 3).map((al) => (
              <button
                key={al.id}
                type="button"
                onClick={() => setActiveModule(al.target_module)}
                className="block w-full rounded-lg border border-slate-200 p-3 text-left transition-colors hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span
                    className={`font-semibold ${
                      al.severity === 'critical'
                        ? 'text-rose-600 dark:text-rose-400'
                        : al.severity === 'warning'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-teal-700 dark:text-teal-400'
                    }`}
                  >
                    {al.severity === 'critical' ? 'Kritis' : al.severity === 'warning' ? 'Peringatan' : 'Info'}
                  </span>
                  <span className="text-slate-400">{al.category}</span>
                </div>
                <p className="mt-1 text-xs font-medium text-slate-900 dark:text-slate-100">{al.title}</p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{al.message}</p>
              </button>
            ))}

            {upcomingEvents.slice(0, 2).map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => setActiveModule('calendar')}
                className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-left text-xs hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <CalendarClock className="h-4 w-4 shrink-0 text-slate-400" />
                  <span className="truncate font-medium text-slate-800 dark:text-slate-200">{ev.title}</span>
                </div>
                <span className="font-mono text-slate-500 dark:text-slate-400 shrink-0 ml-2">
                  {formatDateDDMMYYYY(ev.date)}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
