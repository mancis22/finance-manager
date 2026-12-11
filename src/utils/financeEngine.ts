import {
  Account,
  AppNotification,
  Budget,
  Debt,
  FinanceDatabase,
  Receivable,
  SavingsGoal,
  Transaction,
} from '../types/finance';
import { currentMonthKeyJakarta, todayJakartaIsoDate } from './formatters';

/**
 * Single Source of Truth Financial Engine
 * Enforces Section 9 Financial Rules:
 * 1. Transfers are NEVER counted as income or expense.
 * 2. Account balance = initial_balance + posted income - posted expense - outgoing transfers (+ fees) + incoming transfers.
 * 3. Voided transactions and voided transfers are excluded from balances and reports.
 * 4. Debt/Receivable payments map 1-to-1 to a single posted cash transaction to prevent double counting.
 * 5. Virtual savings never inflate actual cash balances.
 * 6. Financial Planning simulations remain isolated from actual ledger data.
 */

export function computeAccountBalance(db: FinanceDatabase, accountId: string): number {
  const account = db.Accounts.find((a) => a.id === accountId);
  if (!account) return 0;

  let balance = account.initial_balance;

  for (const tx of db.Transactions) {
    if (tx.status !== 'posted') continue;
    if (tx.account_id === accountId) {
      balance += tx.type === 'income' ? tx.amount : -tx.amount;
    }
  }

  for (const tr of db.Transfers) {
    if (tr.status !== 'posted') continue;
    if (tr.from_account_id === accountId) {
      balance -= tr.amount + (tr.admin_fee || 0);
    }
    if (tr.to_account_id === accountId) {
      balance += tr.amount;
    }
  }

  return Math.round(balance);
}

export function computeAllAccountBalances(db: FinanceDatabase): Record<string, number> {
  const map: Record<string, number> = {};
  for (const acc of db.Accounts) {
    map[acc.id] = computeAccountBalance(db, acc.id);
  }
  return map;
}

export function computeTotalActiveBalance(db: FinanceDatabase): number {
  const balances = computeAllAccountBalances(db);
  return db.Accounts.filter((a) => a.status === 'active').reduce(
    (sum, acc) => sum + (balances[acc.id] || 0),
    0
  );
}

export function getPeriodTransactions(
  db: FinanceDatabase,
  periodKey: string // YYYY-MM or YYYY
): Transaction[] {
  return db.Transactions.filter(
    (tx) => tx.status === 'posted' && tx.date.startsWith(periodKey)
  );
}

export function computePeriodSummary(db: FinanceDatabase, periodKey: string) {
  const txs = getPeriodTransactions(db, periodKey);
  let income = 0;
  let expense = 0;
  for (const tx of txs) {
    if (tx.type === 'income') income += tx.amount;
    else expense += tx.amount;
  }
  return {
    income,
    expense,
    cashflow: income - expense,
    count: txs.length,
  };
}

export function getPreviousMonthKey(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  let y = Number(yStr);
  let m = Number(mStr) - 1;
  if (m <= 0) {
    m = 12;
    y -= 1;
  }
  return `${y}-${String(m).padStart(2, '0')}`;
}

export function computeBudgetUsage(db: FinanceDatabase, budget: Budget): {
  spent: number;
  remaining: number;
  ratio: number;
  alertLevel: 'ok' | 'warn75' | 'warn90' | 'over100';
} {
  const txs = db.Transactions.filter((tx) => {
    if (tx.status !== 'posted' || tx.type !== 'expense') return false;
    if (!tx.date.startsWith(budget.period_key)) return false;
    if (tx.category_id !== budget.category_id) return false;
    if (budget.subcategory && tx.subcategory !== budget.subcategory) return false;
    if (budget.family_member_id && tx.family_member_id !== budget.family_member_id) return false;
    return true;
  });

  const spent = txs.reduce((s, tx) => s + tx.amount, 0);
  const limit = Math.max(1, budget.amount_limit);
  const ratio = spent / limit;
  const remaining = budget.amount_limit - spent;

  let alertLevel: 'ok' | 'warn75' | 'warn90' | 'over100' = 'ok';
  if (ratio >= 1) alertLevel = 'over100';
  else if (ratio >= 0.9) alertLevel = 'warn90';
  else if (ratio >= 0.75) alertLevel = 'warn75';

  return { spent, remaining, ratio, alertLevel };
}

export function compute503020Breakdown(db: FinanceDatabase, monthKey: string) {
  const summary = computePeriodSummary(db, monthKey);
  const catMap = new Map(db.Categories.map((c) => [c.id, c]));
  const txs = getPeriodTransactions(db, monthKey);

  let needs = 0;
  let wants = 0;
  let savingsActual = Math.max(0, summary.cashflow);

  for (const tx of txs) {
    if (tx.type !== 'expense') continue;
    const cat = catMap.get(tx.category_id);
    if (cat?.bucket_50_30_20 === 'wants') wants += tx.amount;
    else if (cat?.bucket_50_30_20 === 'savings') savingsActual += tx.amount;
    else needs += tx.amount;
  }

  const base = Math.max(1, summary.income);
  return {
    income: summary.income,
    needs,
    wants,
    savings: savingsActual,
    needsPct: (needs / base) * 100,
    wantsPct: (wants / base) * 100,
    savingsPct: (savingsActual / base) * 100,
  };
}

export function computeSavingsGoalProgress(db: FinanceDatabase, goal: SavingsGoal) {
  const contributions = db.SavingsContributions.filter(
    (c) => c.status === 'posted' && c.goal_id === goal.id
  );
  const currentAmount = contributions.reduce(
    (sum, c) => sum + (c.direction === 'deposit' ? c.amount : -c.amount),
    0
  );
  const safeCurrent = Math.max(0, currentAmount);
  const pct = Math.min(100, (safeCurrent / Math.max(1, goal.target_amount)) * 100);
  const remaining = Math.max(0, goal.target_amount - safeCurrent);

  const deposits = contributions.filter((c) => c.direction === 'deposit');
  const avgMonthly =
    deposits.length > 0
      ? deposits.reduce((s, d) => s + d.amount, 0) / Math.max(1, new Set(deposits.map((d) => d.date.slice(0, 7))).size)
      : 0;
  const estimatedMonths = avgMonthly > 0 ? Math.ceil(remaining / avgMonthly) : null;

  return {
    currentAmount: safeCurrent,
    pct,
    remaining,
    estimatedMonths,
    contributions,
  };
}

export function computeEmergencyFundStatus(db: FinanceDatabase) {
  const entries = db.EmergencyFunds.filter((e) => e.status === 'posted');
  const currentBalance = Math.max(
    0,
    entries.reduce((s, e) => s + (e.direction === 'deposit' ? e.amount : -e.amount), 0)
  );
  const targetMonths: 3 | 6 | 9 | 12 = entries.length > 0 ? entries[entries.length - 1].target_months : 6;

  // Average monthly expense from active months in transactions
  const monthTotals = new Map<string, number>();
  for (const tx of db.Transactions) {
    if (tx.status !== 'posted' || tx.type !== 'expense') continue;
    const mk = tx.date.slice(0, 7);
    monthTotals.set(mk, (monthTotals.get(mk) || 0) + tx.amount);
  }
  const avgMonthlyExpense =
    monthTotals.size > 0
      ? Math.round(Array.from(monthTotals.values()).reduce((a, b) => a + b, 0) / monthTotals.size)
      : 5_000_000;

  const targetAmount = avgMonthlyExpense * targetMonths;
  const shortfall = Math.max(0, targetAmount - currentBalance);
  const coverageMonths = avgMonthlyExpense > 0 ? currentBalance / avgMonthlyExpense : 0;
  const pct = Math.min(100, (currentBalance / Math.max(1, targetAmount)) * 100);
  const recommendedMonthlyFill = Math.round(shortfall / 6);

  return {
    currentBalance,
    targetMonths,
    avgMonthlyExpense,
    targetAmount,
    shortfall,
    coverageMonths,
    pct,
    recommendedMonthlyFill,
    entries,
  };
}

export function computeDebtRemaining(db: FinanceDatabase, debt: Debt) {
  const payments = db.DebtPayments.filter((p) => p.status === 'posted' && p.debt_id === debt.id);
  const paid = payments.reduce((s, p) => s + p.amount, 0);
  const remaining = Math.max(0, debt.initial_amount - paid);
  return { paid, remaining, payments };
}

export function computeReceivableRemaining(db: FinanceDatabase, rec: Receivable) {
  const payments = db.ReceivablePayments.filter(
    (p) => p.status === 'posted' && p.receivable_id === rec.id
  );
  const paid = payments.reduce((s, p) => s + p.amount, 0);
  const remaining = Math.max(0, rec.initial_amount - paid);
  return { paid, remaining, payments };
}

export function detectDuplicateTransaction(
  db: FinanceDatabase,
  candidate: { date: string; amount: number; type: 'income' | 'expense'; account_id: string; merchant: string }
): Transaction | undefined {
  return db.Transactions.find(
    (tx) =>
      tx.status === 'posted' &&
      tx.date === candidate.date &&
      tx.amount === candidate.amount &&
      tx.type === candidate.type &&
      tx.account_id === candidate.account_id &&
      tx.merchant.toLowerCase().trim() === candidate.merchant.toLowerCase().trim()
  );
}

function diffCalendarDays(fromIsoDate: string, toIsoDate: string): number {
  const [fy, fm, fd] = fromIsoDate.split('-').map(Number);
  const [ty, tm, td] = toIsoDate.split('-').map(Number);
  if (!fy || !fm || !fd || !ty || !tm || !td) return 999;
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.round((toUtc - fromUtc) / 86_400_000);
}

function formatDayCountdownLabel(diffDays: number): string {
  if (diffDays < 0) return `Terlambat ${Math.abs(diffDays)} hari`;
  if (diffDays === 0) return 'Hari Ini';
  return `H-${diffDays}`;
}

export function buildLiveSystemAlerts(db: FinanceDatabase): AppNotification[] {
  const alerts: AppNotification[] = [];
  const today = todayJakartaIsoDate();
  const monthKey = currentMonthKeyJakarta();
  const catMap = new Map(db.Categories.map((c) => [c.id, c.name]));

  // Budget warnings
  for (const b of db.Budgets) {
    if (b.status !== 'active' || b.period_key !== monthKey) continue;
    const usage = computeBudgetUsage(db, b);
    if (usage.alertLevel !== 'ok') {
      const catName = catMap.get(b.category_id) || 'Kategori';
      alerts.push({
        id: `auto-budget-${b.id}`,
        created_at: today,
        updated_at: today,
        status: 'active',
        title:
          usage.alertLevel === 'over100'
            ? `Anggaran ${catName} Melebihi 100%`
            : usage.alertLevel === 'warn90'
            ? `Anggaran ${catName} Mencapai 90%+`
            : `Anggaran ${catName} Mencapai 75%+`,
        message: `Realisasi ${(usage.ratio * 100).toFixed(0)}% dari batas anggaran periode ${monthKey}.`,
        category: 'budget',
        severity: usage.alertLevel === 'over100' ? 'critical' : 'warning',
        is_read: false,
        target_module: 'budgets',
      });
    }
  }

  // H-3 & Overdue Recurring Bills
  for (const rec of db.RecurringTransactions) {
    if (rec.status !== 'active') continue;
    const diff = diffCalendarDays(today, rec.next_due_date);
    if (diff <= 3) {
      const badge = formatDayCountdownLabel(diff);
      alerts.push({
        id: `auto-rec-${rec.id}`,
        created_at: today,
        updated_at: today,
        status: 'active',
        title: `[${badge}] Tagihan Berulang: ${rec.title}`,
        message: `Jatuh tempo ${rec.next_due_date.split('-').reverse().join('/')} · Nominal Rp ${rec.amount.toLocaleString('id-ID')}`,
        category: 'bill',
        severity: diff <= 0 ? 'critical' : 'warning',
        is_read: false,
        target_module: 'planning',
      });
    }
  }

  // H-3 & Overdue Debts
  for (const d of db.Debts) {
    if (d.status === 'paid') continue;
    const { remaining } = computeDebtRemaining(db, d);
    if (remaining <= 0) continue;
    const diff = diffCalendarDays(today, d.due_date);
    if (diff <= 3) {
      const badge = formatDayCountdownLabel(diff);
      alerts.push({
        id: `auto-debt-${d.id}`,
        created_at: today,
        updated_at: today,
        status: 'active',
        title: `[${badge}] Utang: ${d.title}`,
        message: `${d.lender_name} · Jatuh tempo ${d.due_date.split('-').reverse().join('/')} · Sisa Rp ${remaining.toLocaleString('id-ID')}`,
        category: 'debt',
        severity: diff <= 0 ? 'critical' : 'warning',
        is_read: false,
        target_module: 'debts',
      });
    }
  }

  // H-3 & Overdue Receivables
  for (const r of db.Receivables) {
    if (r.status === 'paid') continue;
    const { remaining } = computeReceivableRemaining(db, r);
    if (remaining <= 0) continue;
    const diff = diffCalendarDays(today, r.due_date);
    if (diff <= 3) {
      const badge = formatDayCountdownLabel(diff);
      alerts.push({
        id: `auto-recv-${r.id}`,
        created_at: today,
        updated_at: today,
        status: 'active',
        title: `[${badge}] Piutang: ${r.title}`,
        message: `Dari ${r.borrower_name} · Target ${r.due_date.split('-').reverse().join('/')} · Sisa Rp ${remaining.toLocaleString('id-ID')}`,
        category: 'debt',
        severity: diff <= 0 ? 'warning' : 'info',
        is_read: false,
        target_module: 'debts',
      });
    }
  }

  // H-3 & Upcoming Calendar Events
  const upcomingBills = db.FinancialEvents.filter((ev) => {
    if (ev.status !== 'pending') return false;
    const diff = diffCalendarDays(today, ev.date);
    return diff <= 5;
  }).slice(0, 4);

  for (const ev of upcomingBills) {
    const diff = diffCalendarDays(today, ev.date);
    const badge = formatDayCountdownLabel(diff);
    alerts.push({
      id: `auto-ev-${ev.id}`,
      created_at: today,
      updated_at: today,
      status: 'active',
      title: `[${badge}] Agenda: ${ev.title}`,
      message: `Jadwal ${ev.date.split('-').reverse().join('/')}${ev.amount ? ` · Rp ${ev.amount.toLocaleString('id-ID')}` : ''}`,
      category: 'bill',
      severity: diff <= 0 ? 'warning' : 'info',
      is_read: false,
      target_module: 'calendar',
    });
  }

  return [...alerts, ...db.Notifications.filter((n) => n.status === 'active')];
}

const H3_NOTIFY_DATE_KEY = 'pfm_h3_notified_date';

export function dispatchH3BrowserNotifications(alerts: AppNotification[], enabled: boolean): number {
  if (!enabled || typeof window === 'undefined' || typeof Notification === 'undefined') return 0;
  if (Notification.permission !== 'granted') return 0;

  const today = todayJakartaIsoDate();
  try {
    if (localStorage.getItem(H3_NOTIFY_DATE_KEY) === today) {
      return 0;
    }
  } catch {
    // ignore storage errors
  }

  const dueAlerts = alerts.filter(
    (a) =>
      a.id.startsWith('auto-rec-') ||
      a.id.startsWith('auto-debt-') ||
      a.id.startsWith('auto-recv-') ||
      a.id.startsWith('auto-ev-')
  );

  if (dueAlerts.length === 0) return 0;

  try {
    const preview = dueAlerts
      .slice(0, 3)
      .map((a) => `• ${a.title}`)
      .join('\n');
    const suffix = dueAlerts.length > 3 ? `\n+${dueAlerts.length - 3} pengingat lainnya` : '';
    new Notification(`Pengingat Keuangan (${dueAlerts.length})`, {
      body: `${preview}${suffix}`,
      icon: '/pwa-192x192.png',
      tag: `pfm-h3-${today}`,
    });
    localStorage.setItem(H3_NOTIFY_DATE_KEY, today);
    return dueAlerts.length;
  } catch {
    return 0;
  }
}

export function getAccountLabel(acc: Account | undefined): string {
  if (!acc) return '-';
  return acc.institution ? `${acc.name} (${acc.institution})` : acc.name;
}

