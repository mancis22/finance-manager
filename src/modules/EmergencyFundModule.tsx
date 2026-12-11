import React, { useMemo, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { computeEmergencyFundStatus } from '../utils/financeEngine';
import { formatDateDDMMYYYY, formatIDR, todayJakartaIsoDate } from '../utils/formatters';
import { t } from '../utils/i18n';

export const EmergencyFundModule: React.FC = () => {
  const { db, lang, profile, recordEmergencyFund, updateEmergencyTargetMonths, showToast } = useFinance();
  const hide = profile.hide_balances;
  const status = useMemo(() => computeEmergencyFundStatus(db), [db]);

  const [direction, setDirection] = useState<'deposit' | 'withdraw'>('deposit');
  const [amount, setAmount] = useState('');
  const [accountId, setAccountId] = useState(db.Accounts[1]?.id ?? db.Accounts[0]?.id ?? '');
  const [notes, setNotes] = useState('');

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {lang === 'id' ? 'Status Dana Darurat Keluarga' : 'Family Emergency Fund Status'}
                </h2>
                <p className="text-xs text-slate-500">
                  Rata-rata pengeluaran bulanan: {formatIDR(status.avgMonthlyExpense, hide)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              {([3, 6, 9, 12] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    updateEmergencyTargetMonths(m);
                    showToast(`Target dana darurat diubah menjadi ${m} bulan`);
                  }}
                  className={`rounded-md px-3 py-1.5 font-mono text-xs font-semibold ${
                    status.targetMonths === m
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {m} Bln
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
              <p className="text-xs text-slate-500">Saldo Dana Darurat</p>
              <p className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                {formatIDR(status.currentBalance, hide)}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
              <p className="text-xs text-slate-500">Target ({status.targetMonths} Bulan)</p>
              <p className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                {formatIDR(status.targetAmount, hide)}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
              <p className="text-xs text-slate-500">Kekurangan Dana</p>
              <p className="mt-1 font-mono text-lg font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                {formatIDR(status.shortfall, hide)}
              </p>
            </div>
          </div>

          <div className="mt-5">
            <div className="flex justify-between text-xs font-medium">
              <span>Progres Pencapaian ({status.coverageMonths.toFixed(1)} bulan tercakup)</span>
              <span className="font-mono tabular-nums">{status.pct.toFixed(1)}%</span>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div style={{ width: `${status.pct}%` }} className="h-full rounded-full bg-amber-500" />
            </div>
            {status.shortfall > 0 && (
              <p className="mt-2.5 text-xs text-slate-600 dark:text-slate-300">
                Rekomendasi pengisian kembali: sisihkan minimal{' '}
                <strong className="font-mono">{formatIDR(status.recommendedMonthlyFill, hide)} / bulan</strong> selama 6
                bulan untuk menutup kekurangan.
              </p>
            )}
          </div>
        </div>

        {/* Form Add/Use Emergency Fund */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-display text-sm font-semibold">Catat Penambahan / Penggunaan</h3>
          <div className="mt-4 space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setDirection('deposit')}
                className={`rounded-md py-1.5 text-xs font-semibold ${
                  direction === 'deposit' ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white' : 'text-slate-500'
                }`}
              >
                Tambah Dana
              </button>
              <button
                type="button"
                onClick={() => setDirection('withdraw')}
                className={`rounded-md py-1.5 text-xs font-semibold ${
                  direction === 'withdraw' ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white' : 'text-slate-500'
                }`}
              >
                Gunakan Dana
              </button>
            </div>
            <input
              type="number"
              placeholder="Nominal (IDR)"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono dark:border-slate-700 dark:bg-slate-800"
            />
            <select
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
            >
              {db.Accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Keperluan / catatan"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
            />
            <button
              type="button"
              onClick={() => {
                const amt = Number(amount);
                if (!amt) return;
                recordEmergencyFund({
                  date: todayJakartaIsoDate(),
                  direction,
                  amount: amt,
                  accountId,
                  targetMonths: status.targetMonths,
                  notes: notes.trim() || (direction === 'deposit' ? 'Penambahan dana darurat' : 'Penggunaan darurat'),
                });
                setAmount('');
                setNotes('');
                showToast('Catatan dana darurat diperbarui');
              }}
              className="w-full rounded-lg bg-teal-700 py-2.5 text-xs font-semibold text-white hover:bg-teal-800"
            >
              {t('save', lang)}
            </button>
          </div>
        </div>
      </div>

      {/* History */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="font-display text-sm font-semibold">Riwayat Dana Darurat</h3>
        <div className="mt-3 divide-y divide-slate-100 text-sm dark:divide-slate-800">
          {[...status.entries].reverse().map((e) => (
            <div key={e.id} className="flex items-center justify-between py-2.5">
              <div>
                <p className="font-medium text-slate-900 dark:text-white">{e.notes}</p>
                <p className="font-mono text-xs text-slate-400">{formatDateDDMMYYYY(e.date)}</p>
              </div>
              <span
                className={`font-mono font-semibold tabular-nums ${
                  e.direction === 'deposit' ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600'
                }`}
              >
                {e.direction === 'deposit' ? '+' : '-'}
                {formatIDR(e.amount, hide)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
