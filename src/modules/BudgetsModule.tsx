import React, { useMemo, useState } from 'react';
import { Copy, Plus } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { compute503020Breakdown, computeBudgetUsage, getPreviousMonthKey } from '../utils/financeEngine';
import { currentMonthKeyJakarta, formatIDR } from '../utils/formatters';
import { t } from '../utils/i18n';

export const BudgetsModule: React.FC = () => {
  const { db, lang, profile, addBudget, copyBudgetsFromPeriod, showToast } = useFinance();
  const hide = profile.hide_balances;
  const [periodType, setPeriodType] = useState<'monthly' | 'annual'>('monthly');
  const [periodKey, setPeriodKey] = useState(currentMonthKeyJakarta());

  const [createOpen, setCreateOpen] = useState(false);
  const [catId, setCatId] = useState(db.Categories.find((c) => c.type === 'expense')?.id ?? '');
  const [subcat, setSubcat] = useState('');
  const [famId, setFamId] = useState('');
  const [limitAmt, setLimitAmt] = useState('');
  const [notes, setNotes] = useState('');

  const catMap = useMemo(() => new Map(db.Categories.map((c) => [c.id, c])), [db.Categories]);
  const famMap = useMemo(() => new Map(db.FamilyMembers.map((f) => [f.id, f.name])), [db.FamilyMembers]);

  const budgetsForPeriod = useMemo(
    () =>
      db.Budgets.filter(
        (b) => b.status === 'active' && b.period_type === periodType && b.period_key === periodKey
      ),
    [db.Budgets, periodType, periodKey]
  );

  const rule503020 = useMemo(
    () => compute503020Breakdown(db, periodKey.slice(0, 7)),
    [db, periodKey]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
            {(['monthly', 'annual'] as const).map((pt) => (
              <button
                key={pt}
                type="button"
                onClick={() => {
                  setPeriodType(pt);
                  setPeriodKey(pt === 'monthly' ? currentMonthKeyJakarta() : currentMonthKeyJakarta().slice(0, 4));
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                  periodType === pt
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {pt === 'monthly' ? (lang === 'id' ? 'Bulanan' : 'Monthly') : lang === 'id' ? 'Tahunan' : 'Annual'}
              </button>
            ))}
          </div>
          <input
            type={periodType === 'monthly' ? 'month' : 'number'}
            value={periodKey}
            onChange={(e) => setPeriodKey(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
          />
        </div>

        <div className="flex items-center gap-2">
          {periodType === 'monthly' && (
            <button
              type="button"
              onClick={() => {
                const prev = getPreviousMonthKey(periodKey);
                const count = copyBudgetsFromPeriod(prev, periodKey);
                showToast(
                  count > 0
                    ? `Berhasil menyalin ${count} anggaran dari ${prev}`
                    : `Tidak ada anggaran baru untuk disalin dari ${prev}`,
                  count > 0 ? 'success' : 'info'
                );
              }}
              className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>{lang === 'id' ? 'Salin Bulan Lalu' : 'Copy Prev Period'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="flex min-h-[38px] items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
          >
            <Plus className="h-4 w-4" />
            <span>{lang === 'id' ? 'Buat Anggaran' : 'New Budget'}</span>
          </button>
        </div>
      </div>

      {/* 50/30/20 Method Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            {lang === 'id' ? 'Analisis Metode Anggaran 50 / 30 / 20' : '50 / 30 / 20 Budget Method'}
          </h3>
          <span className="font-mono text-xs text-slate-500">
            {lang === 'id' ? 'Basis Pemasukan' : 'Income Base'}: {formatIDR(rule503020.income, hide)}
          </span>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            { label: '50% Kebutuhan (Needs)', actual: rule503020.needs, pct: rule503020.needsPct, target: 50 },
            { label: '30% Keinginan (Wants)', actual: rule503020.wants, pct: rule503020.wantsPct, target: 30 },
            { label: '20% Tabungan (Savings)', actual: rule503020.savings, pct: rule503020.savingsPct, target: 20 },
          ].map((item) => (
            <div key={item.label} className="rounded-lg border border-slate-200 p-3.5 dark:border-slate-800">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>{item.label}</span>
                <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                  {item.pct.toFixed(1)}%
                </span>
              </div>
              <p className="mt-1 font-mono text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                {formatIDR(item.actual, hide)}
              </p>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  style={{ width: `${Math.min(100, item.pct)}%` }}
                  className={`h-full rounded-full ${
                    item.label.includes('Tabungan')
                      ? item.pct >= item.target
                        ? 'bg-emerald-600'
                        : 'bg-amber-500'
                      : item.pct > item.target
                      ? 'bg-rose-600'
                      : 'bg-teal-600'
                  }`}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Budgets List */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {budgetsForPeriod.length === 0 ? (
          <div className="col-span-full rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
            {lang === 'id'
              ? `Belum ada anggaran untuk periode ${periodKey}.`
              : `No budgets found for ${periodKey}.`}
          </div>
        ) : (
          budgetsForPeriod.map((b) => {
            const usage = computeBudgetUsage(db, b);
            const cat = catMap.get(b.category_id);
            const pct = Math.round(usage.ratio * 100);
            const alertLabel =
              usage.alertLevel === 'over100'
                ? 'Peringatan 100%+'
                : usage.alertLevel === 'warn90'
                ? 'Peringatan 90%'
                : usage.alertLevel === 'warn75'
                ? 'Peringatan 75%'
                : 'Aman';

            return (
              <div
                key={b.id}
                className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="font-semibold text-slate-900 dark:text-white">
                      {cat?.name ?? '-'}
                      {b.subcategory ? ` · ${b.subcategory}` : ''}
                    </h4>
                    <p className="text-xs text-slate-500">
                      {b.family_member_id ? `Anggota: ${famMap.get(b.family_member_id)}` : 'Anggaran Keluarga'} ·{' '}
                      {b.notes || periodKey}
                    </p>
                  </div>
                  <span
                    className={`font-mono text-xs font-semibold ${
                      usage.alertLevel === 'over100'
                        ? 'text-rose-600 dark:text-rose-400'
                        : usage.alertLevel === 'warn90' || usage.alertLevel === 'warn75'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {alertLabel} ({pct}%)
                  </span>
                </div>

                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    style={{ width: `${Math.min(100, pct)}%` }}
                    className={`h-full rounded-full ${
                      usage.alertLevel === 'over100'
                        ? 'bg-rose-600'
                        : usage.alertLevel === 'warn90'
                        ? 'bg-amber-600'
                        : usage.alertLevel === 'warn75'
                        ? 'bg-amber-400'
                        : 'bg-teal-600'
                    }`}
                  />
                </div>

                <div className="mt-3 flex items-center justify-between font-mono text-xs tabular-nums">
                  <span className="text-slate-600 dark:text-slate-300">
                    Realisasi: {formatIDR(usage.spent, hide)}
                  </span>
                  <span className={usage.remaining < 0 ? 'font-semibold text-rose-600' : 'text-slate-500'}>
                    Sisa: {formatIDR(usage.remaining, hide)}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Create Budget Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-base font-bold">Buat Anggaran ({periodKey})</h3>
            <div className="mt-4 space-y-3 text-sm">
              <select
                value={catId}
                onChange={(e) => {
                  setCatId(e.target.value);
                  setSubcat('');
                }}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
              >
                {db.Categories.filter((c) => c.type === 'expense').map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                value={subcat}
                onChange={(e) => setSubcat(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="">Seluruh Subkategori</option>
                {(catMap.get(catId)?.subcategories ?? []).map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <select
                value={famId}
                onChange={(e) => setFamId(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="">Seluruh Keluarga</option>
                {db.FamilyMembers.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                placeholder="Batas anggaran (IDR)"
                value={limitAmt}
                onChange={(e) => setLimitAmt(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono dark:border-slate-700 dark:bg-slate-800"
              />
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
                onClick={() => setCreateOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700"
              >
                {t('cancel', lang)}
              </button>
              <button
                type="button"
                onClick={() => {
                  const amt = Number(limitAmt);
                  if (!catId || !amt) return;
                  addBudget({
                    period_type: periodType,
                    period_key: periodKey,
                    category_id: catId,
                    subcategory: subcat,
                    family_member_id: famId || null,
                    amount_limit: amt,
                    notes: notes.trim(),
                  });
                  setCreateOpen(false);
                  setLimitAmt('');
                  showToast('Anggaran berhasil dibuat');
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
