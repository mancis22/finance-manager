import React, { useState } from 'react';
import { CheckCircle2, PiggyBank, Plus } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { computeSavingsGoalProgress } from '../utils/financeEngine';
import { formatDateDDMMYYYY, formatIDR, todayJakartaIsoDate } from '../utils/formatters';
import { t } from '../utils/i18n';

export const SavingsModule: React.FC = () => {
  const { db, lang, profile, addSavingsGoal, recordSavingsContribution, toggleSavingsAchieved, showToast } =
    useFinance();
  const hide = profile.hide_balances;

  const [goalOpen, setGoalOpen] = useState(false);
  const [name, setName] = useState('');
  const [targetAmt, setTargetAmt] = useState('');
  const [targetDate, setTargetDate] = useState(todayJakartaIsoDate());
  const [mode, setMode] = useState<'virtual' | 'real_account'>('real_account');
  const [linkedAcc, setLinkedAcc] = useState(db.Accounts[1]?.id ?? db.Accounts[0]?.id ?? '');
  const [notes, setNotes] = useState('');

  const [contribGoalId, setContribGoalId] = useState<string | null>(null);
  const [direction, setDirection] = useState<'deposit' | 'withdraw'>('deposit');
  const [contribAmt, setContribAmt] = useState('');
  const [contribNotes, setContribNotes] = useState('');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {lang === 'id'
            ? 'Tabungan virtual tidak otomatis menambah aset kas aktual. Kelola beberapa target sekaligus.'
            : 'Virtual savings do not artificially inflate actual cash assets.'}
        </p>
        <button
          type="button"
          onClick={() => setGoalOpen(true)}
          className="flex min-h-[40px] items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
        >
          <Plus className="h-4 w-4" />
          <span>{lang === 'id' ? 'Target Tabungan Baru' : 'New Savings Goal'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {db.SavingsGoals.map((goal) => {
          const prog = computeSavingsGoalProgress(db, goal);
          const acc = db.Accounts.find((a) => a.id === goal.linked_account_id);
          return (
            <div
              key={goal.id}
              className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-400">
                    <PiggyBank className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-white">{goal.name}</h3>
                    <p className="text-xs text-slate-500">
                      {goal.mode === 'virtual' ? 'Tabungan Virtual' : `Rekening: ${acc?.name ?? '-'}`} · Target{' '}
                      {formatDateDDMMYYYY(goal.target_date)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleSavingsAchieved(goal.id)}
                  className={`flex items-center gap-1 text-xs font-semibold ${
                    goal.status === 'achieved' ? 'text-emerald-600' : 'text-slate-400 hover:text-slate-600'
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{goal.status === 'achieved' ? 'Tercapai' : 'Berjalan'}</span>
                </button>
              </div>

              <div className="mt-4">
                <div className="flex items-center justify-between font-mono text-xs tabular-nums">
                  <span className="font-bold text-slate-900 dark:text-white">
                    {formatIDR(prog.currentAmount, hide)}
                  </span>
                  <span className="text-slate-500">
                    Target {formatIDR(goal.target_amount, hide)} ({prog.pct.toFixed(0)}%)
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div style={{ width: `${prog.pct}%` }} className="h-full rounded-full bg-teal-600" />
                </div>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  {prog.remaining <= 0
                    ? 'Target nominal sudah terpenuhi.'
                    : prog.estimatedMonths
                    ? `Prediksi tercapai dalam ~${prog.estimatedMonths} bulan (sisa ${formatIDR(prog.remaining, hide)})`
                    : `Sisa kebutuhan: ${formatIDR(prog.remaining, hide)}`}
                </p>
              </div>

              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setContribGoalId(goal.id);
                    setDirection('deposit');
                    setContribAmt('');
                    setContribNotes('');
                  }}
                  className="flex-1 rounded-lg bg-teal-700 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  + Setoran
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setContribGoalId(goal.id);
                    setDirection('withdraw');
                    setContribAmt('');
                    setContribNotes('');
                  }}
                  className="flex-1 rounded-lg border border-slate-200 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  - Penarikan
                </button>
              </div>

              {prog.contributions.length > 0 && (
                <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Riwayat Setoran Terakhir
                  </p>
                  <div className="space-y-1 text-xs">
                    {prog.contributions.slice(0, 3).map((c) => (
                      <div key={c.id} className="flex justify-between font-mono tabular-nums">
                        <span className="text-slate-500">
                          {formatDateDDMMYYYY(c.date)} · {c.notes || c.direction}
                        </span>
                        <span className={c.direction === 'deposit' ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600'}>
                          {c.direction === 'deposit' ? '+' : '-'}
                          {formatIDR(c.amount, hide)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {goalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-base font-bold">Target Tabungan Baru</h3>
            <div className="mt-4 space-y-3 text-sm">
              <input
                type="text"
                placeholder="Nama target tabungan"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="number"
                placeholder="Nominal target (IDR)"
                value={targetAmt}
                onChange={(e) => setTargetAmt(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
              />
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as 'virtual' | 'real_account')}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="real_account">Tabungan Rekening Nyata</option>
                <option value="virtual">Tabungan Virtual</option>
              </select>
              {mode === 'real_account' && (
                <select
                  value={linkedAcc}
                  onChange={(e) => setLinkedAcc(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
                >
                  {db.Accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              )}
              <input
                type="text"
                placeholder="Catatan"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setGoalOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700"
              >
                {t('cancel', lang)}
              </button>
              <button
                type="button"
                onClick={() => {
                  const amt = Number(targetAmt);
                  if (!name.trim() || !amt) return;
                  addSavingsGoal({
                    name: name.trim(),
                    target_amount: amt,
                    target_date: targetDate,
                    mode,
                    linked_account_id: mode === 'real_account' ? linkedAcc : null,
                    notes: notes.trim(),
                    status: 'active',
                  });
                  setGoalOpen(false);
                  setName('');
                  setTargetAmt('');
                  showToast('Target tabungan ditambahkan');
                }}
                className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white"
              >
                {t('save', lang)}
              </button>
            </div>
          </div>
        </div>
      )}

      {contribGoalId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-base font-bold">
              {direction === 'deposit' ? 'Setoran Tabungan' : 'Penarikan Tabungan'}
            </h3>
            <div className="mt-4 space-y-3 text-sm">
              <input
                type="number"
                placeholder="Nominal (IDR)"
                value={contribAmt}
                onChange={(e) => setContribAmt(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="text"
                placeholder="Catatan setoran/penarikan"
                value={contribNotes}
                onChange={(e) => setContribNotes(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setContribGoalId(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700"
              >
                {t('cancel', lang)}
              </button>
              <button
                type="button"
                onClick={() => {
                  const amt = Number(contribAmt);
                  if (!amt) return;
                  recordSavingsContribution({
                    goalId: contribGoalId,
                    date: todayJakartaIsoDate(),
                    direction,
                    amount: amt,
                    accountId: db.SavingsGoals.find((g) => g.id === contribGoalId)?.linked_account_id ?? null,
                    notes: contribNotes.trim() || direction,
                  });
                  setContribGoalId(null);
                  showToast('Mutasi tabungan dicatat');
                }}
                className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white"
              >
                {t('save', lang)}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
