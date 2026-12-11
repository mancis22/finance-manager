import React, { useMemo, useState } from 'react';
import { useFinance } from '../context/FinanceContext';
import { computePeriodSummary, computeTotalActiveBalance } from '../utils/financeEngine';
import { currentMonthKeyJakarta, formatIDR, formatIDRCompact } from '../utils/formatters';

export const PlanningModule: React.FC = () => {
  const { db, lang, profile } = useFinance();
  const hide = profile.hide_balances;
  const thisMonth = currentMonthKeyJakarta();
  const baseSummary = useMemo(() => computePeriodSummary(db, thisMonth), [db, thisMonth]);
  const baseBalance = useMemo(() => computeTotalActiveBalance(db), [db]);

  const [horizon, setHorizon] = useState<3 | 6 | 12 | 24>(12);
  const [simIncomeDelta, setSimIncomeDelta] = useState(0); // %
  const [simExpenseDelta, setSimExpenseDelta] = useState(0); // %
  const [extraSavingsPerMonth, setExtraSavingsPerMonth] = useState(1_000_000);
  const [plannedPurchase, setPlannedPurchase] = useState(5_000_000);
  const [installmentMonths, setInstallmentMonths] = useState(6);

  const scenarios = useMemo(() => {
    const baseInc = Math.max(1, baseSummary.income) * (1 + simIncomeDelta / 100);
    const baseExp = Math.max(1, baseSummary.expense) * (1 + simExpenseDelta / 100);

    const calc = (incMul: number, expMul: number) => {
      const mInc = Math.round(baseInc * incMul);
      const mExp = Math.round(baseExp * expMul);
      const mCash = mInc - mExp;
      const projectedBalance = Math.round(baseBalance + mCash * horizon);
      const projectedSavings = Math.round(Math.max(0, mCash + extraSavingsPerMonth) * horizon);
      return { mInc, mExp, mCash, projectedBalance, projectedSavings };
    };

    return {
      optimistic: calc(1.12, 0.92),
      normal: calc(1.0, 1.0),
      pessimistic: calc(0.88, 1.12),
    };
  }, [baseSummary, baseBalance, horizon, simIncomeDelta, simExpenseDelta, extraSavingsPerMonth]);

  const monthlyInstallment = Math.round(plannedPurchase / Math.max(1, installmentMonths));
  const normalSurplusAfterInstallment = scenarios.normal.mCash - monthlyInstallment;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-teal-700/20 bg-teal-50/40 p-4 text-xs text-teal-900 dark:border-teal-800 dark:bg-teal-950/30 dark:text-teal-200">
        {lang === 'id'
          ? 'Mode Simulasi Terisolasi: Seluruh proyeksi dan simulasi di halaman ini tidak mengubah saldo atau catatan transaksi aktual Anda.'
          : 'Isolated Simulation Mode: Projections here never alter your actual ledger records.'}
      </div>

      {/* Controls */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-sm font-semibold">Parameter Simulasi & Proyeksi</h2>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {([3, 6, 12, 24] as const).map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setHorizon(h)}
                className={`rounded-md px-3 py-1.5 font-mono text-xs font-semibold ${
                  horizon === h ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white' : 'text-slate-500'
                }`}
              >
                {h} Bulan
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4 text-sm">
          <div>
            <div className="flex justify-between text-xs text-slate-500">
              <span>Simulasi Pemasukan</span>
              <span className="font-mono font-semibold">{simIncomeDelta >= 0 ? `+${simIncomeDelta}%` : `${simIncomeDelta}%`}</span>
            </div>
            <input
              type="range"
              min={-30}
              max={50}
              value={simIncomeDelta}
              onChange={(e) => setSimIncomeDelta(Number(e.target.value))}
              className="mt-2 w-full accent-teal-700"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs text-slate-500">
              <span>Simulasi Pengeluaran</span>
              <span className="font-mono font-semibold">{simExpenseDelta >= 0 ? `+${simExpenseDelta}%` : `${simExpenseDelta}%`}</span>
            </div>
            <input
              type="range"
              min={-30}
              max={50}
              value={simExpenseDelta}
              onChange={(e) => setSimExpenseDelta(Number(e.target.value))}
              className="mt-2 w-full accent-teal-700"
            />
          </div>

          <div>
            <label className="text-xs text-slate-500">Target Tabungan Tambahan / Bln</label>
            <input
              type="number"
              value={extraSavingsPerMonth}
              onChange={(e) => setExtraSavingsPerMonth(Number(e.target.value) || 0)}
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div>
            <label className="text-xs text-slate-500">Simulasi Pembelian / Cicilan (IDR)</label>
            <div className="mt-1 flex gap-2">
              <input
                type="number"
                value={plannedPurchase}
                onChange={(e) => setPlannedPurchase(Number(e.target.value) || 0)}
                className="h-9 w-full rounded-lg border border-slate-200 px-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="number"
                min={1}
                max={36}
                value={installmentMonths}
                onChange={(e) => setInstallmentMonths(Math.max(1, Number(e.target.value) || 1))}
                className="h-9 w-16 rounded-lg border border-slate-200 px-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
                title="Tenor Bulan"
              />
            </div>
          </div>
        </div>
      </div>

      {/* 3 Scenarios Comparison */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {(
          [
            { key: 'optimistic', title: 'Skenario Optimistis (+12% In / -8% Out)', data: scenarios.optimistic, tone: 'text-emerald-700 dark:text-emerald-400' },
            { key: 'normal', title: 'Skenario Normal (Baseline Terkini)', data: scenarios.normal, tone: 'text-teal-700 dark:text-teal-400' },
            { key: 'pessimistic', title: 'Skenario Pesimistis (-12% In / +12% Out)', data: scenarios.pessimistic, tone: 'text-rose-700 dark:text-rose-400' },
          ] as const
        ).map((sc) => (
          <div key={sc.key} className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className={`font-display text-sm font-bold ${sc.tone}`}>{sc.title}</h3>
            <dl className="mt-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="text-slate-500">Arus Kas Bulanan</dt>
                <dd className="font-mono font-semibold tabular-nums">{formatIDR(sc.data.mCash, hide)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Proyeksi Saldo ({horizon} Bln)</dt>
                <dd className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                  {formatIDRCompact(sc.data.projectedBalance, hide)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Akumulasi Tabungan</dt>
                <dd className="font-mono font-semibold tabular-nums">{formatIDRCompact(sc.data.projectedSavings, hide)}</dd>
              </div>
            </dl>
          </div>
        ))}
      </div>

      {/* Affordability Analysis */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="font-display text-sm font-semibold">Analisis Kemampuan Keuangan Pembelian & Cicilan</h3>
        <div className="mt-3 grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
          <div>
            <p className="text-xs text-slate-500">Beban Cicilan ({installmentMonths} bulan)</p>
            <p className="mt-1 font-mono font-bold tabular-nums">{formatIDR(monthlyInstallment, hide)} / bulan</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Sisa Arus Kas Setelah Cicilan (Normal)</p>
            <p
              className={`mt-1 font-mono font-bold tabular-nums ${
                normalSurplusAfterInstallment >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600'
              }`}
            >
              {formatIDR(normalSurplusAfterInstallment, hide)} / bulan
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Rekomendasi Kemampuan</p>
            <p className="mt-1 font-semibold">
              {normalSurplusAfterInstallment > 1_500_000
                ? 'Layak & Aman (Surplus terjaga)'
                : normalSurplusAfterInstallment >= 0
                ? 'Ketat (Pertimbangkan perpanjang tenor)'
                : 'Tidak Disarankan (Defisit arus kas)'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
