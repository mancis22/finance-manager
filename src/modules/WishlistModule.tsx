import React, { useMemo, useState } from 'react';
import { Check, Plus, Sparkles } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { WishlistPriority } from '../types/finance';
import { computePeriodSummary, computeTotalActiveBalance } from '../utils/financeEngine';
import { currentMonthKeyJakarta, formatDateDDMMYYYY, formatIDR, todayJakartaIsoDate } from '../utils/formatters';
import { t } from '../utils/i18n';

export const WishlistModule: React.FC = () => {
  const { db, lang, profile, addWishlistItem, updateWishlistItem, showToast } = useFinance();
  const hide = profile.hide_balances;
  const thisMonth = currentMonthKeyJakarta();
  const monthlyCashflow = useMemo(() => computePeriodSummary(db, thisMonth).cashflow, [db, thisMonth]);
  const totalBalance = useMemo(() => computeTotalActiveBalance(db), [db]);

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [price, setPrice] = useState('');
  const [allocated, setAllocated] = useState('0');
  const [priority, setPriority] = useState<WishlistPriority>('medium');
  const [targetDate, setTargetDate] = useState(todayJakartaIsoDate());
  const [instMonths, setInstMonths] = useState('6');
  const [photoUrl, setPhotoUrl] = useState('');

  const [allocTargetId, setAllocTargetId] = useState<string | null>(null);
  const [allocDelta, setAllocDelta] = useState('');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {lang === 'id'
            ? `Arus kas bersih bulan ini: ${formatIDR(monthlyCashflow, hide)} · Saldo aktif: ${formatIDR(totalBalance, hide)}`
            : `Monthly net cashflow: ${formatIDR(monthlyCashflow, hide)}`}
        </p>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="flex min-h-[40px] items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
        >
          <Plus className="h-4 w-4" />
          <span>{lang === 'id' ? 'Tambah Wishlist' : 'Add Wishlist'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {db.Wishlists.map((w) => {
          const pct = Math.min(100, Math.round((w.allocated_savings / Math.max(1, w.estimated_price)) * 100));
          const remaining = Math.max(0, w.estimated_price - w.allocated_savings);
          const monthlyInstallment = Math.ceil(remaining / Math.max(1, w.installment_months));
          const cashImpactPct = totalBalance > 0 ? Math.round((remaining / totalBalance) * 100) : 100;
          const cashflowSafe = monthlyCashflow > monthlyInstallment;

          return (
            <div
              key={w.id}
              className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-start gap-4">
                {w.photo_data_url ? (
                  <img
                    src={w.photo_data_url}
                    alt={w.name}
                    referrerPolicy="no-referrer"
                    className="h-16 w-16 shrink-0 rounded-lg border border-slate-200 object-cover dark:border-slate-700"
                  />
                ) : (
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500 dark:bg-slate-800">
                    <Sparkles className="h-6 w-6" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-slate-900 dark:text-white">{w.name}</h3>
                    <span className="text-xs font-semibold text-slate-500">
                      {w.priority === 'high' ? 'Prioritas Tinggi' : w.priority === 'medium' ? 'Sedang' : 'Rendah'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">{w.description || '-'}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Target beli: {formatDateDDMMYYYY(w.target_date)} · Status:{' '}
                    <strong className={w.status === 'purchased' ? 'text-emerald-600' : 'text-slate-700 dark:text-slate-200'}>
                      {w.status === 'purchased' ? 'Sudah Dibeli' : 'Direncanakan'}
                    </strong>
                  </p>
                </div>
              </div>

              <div className="mt-4">
                <div className="flex justify-between font-mono text-xs tabular-nums">
                  <span>Terkumpul: {formatIDR(w.allocated_savings, hide)}</span>
                  <span>Harga: {formatIDR(w.estimated_price, hide)} ({pct}%)</span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div style={{ width: `${pct}%` }} className="h-full rounded-full bg-teal-600" />
                </div>
              </div>

              {/* Cash vs Installment Simulation */}
              <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-800">
                <div>
                  <p className="text-slate-500">Simulasi Beli Tunai</p>
                  <p className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                    Sisa perlu: {formatIDR(remaining, hide)}
                  </p>
                  <p className="text-[11px] text-slate-500">Serap {cashImpactPct}% saldo aktif</p>
                </div>
                <div>
                  <p className="text-slate-500">Simulasi Cicilan ({w.installment_months} bln)</p>
                  <p className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                    {formatIDR(monthlyInstallment, hide)}/bln
                  </p>
                  <p className={`text-[11px] font-medium ${cashflowSafe ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {cashflowSafe ? 'Arus kas aman' : 'Membebani arus kas'}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex gap-2">
                {w.status === 'planned' && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setAllocTargetId(w.id);
                        setAllocDelta('');
                      }}
                      className="flex-1 rounded-lg border border-slate-200 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
                    >
                      + Alokasi Tabungan
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        updateWishlistItem(w.id, { status: 'purchased' });
                        showToast(`${w.name} ditandai sudah dibeli`);
                      }}
                      className="flex items-center justify-center gap-1 rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Tandai Dibeli</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Create Wishlist Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-base font-bold">Tambah Item Wishlist</h3>
            <div className="mt-4 space-y-3 text-sm">
              <input
                type="text"
                placeholder="Nama barang"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="text"
                placeholder="Deskripsi & alasan pembelian"
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  placeholder="Estimasi harga (IDR)"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono dark:border-slate-700 dark:bg-slate-800"
                />
                <input
                  type="number"
                  placeholder="Alokasi awal (IDR)"
                  value={allocated}
                  onChange={(e) => setAllocated(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as WishlistPriority)}
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="high">Prioritas Tinggi</option>
                  <option value="medium">Prioritas Sedang</option>
                  <option value="low">Prioritas Rendah</option>
                </select>
                <input
                  type="number"
                  placeholder="Tenor simulasi (bln)"
                  value={instMonths}
                  onChange={(e) => setInstMonths(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
              />
              <label className="block text-xs text-slate-500">
                Foto Barang (opsional):
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const r = new FileReader();
                    r.onload = () => setPhotoUrl(String(r.result || ''));
                    r.readAsDataURL(f);
                  }}
                  className="mt-1 block w-full text-xs"
                />
              </label>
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
                  const p = Number(price);
                  if (!name.trim() || !p) return;
                  addWishlistItem({
                    name: name.trim(),
                    description: desc.trim(),
                    photo_data_url: photoUrl,
                    estimated_price: p,
                    allocated_savings: Number(allocated) || 0,
                    priority,
                    target_date: targetDate,
                    installment_months: Math.max(1, Number(instMonths) || 6),
                    status: 'planned',
                  });
                  setCreateOpen(false);
                  setName('');
                  setPrice('');
                  setPhotoUrl('');
                  showToast('Wishlist ditambahkan');
                }}
                className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white"
              >
                {t('save', lang)}
              </button>
            </div>
          </div>
        </div>
      )}

      {allocTargetId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-base font-bold">Tambah Alokasi Tabungan Wishlist</h3>
            <input
              type="number"
              placeholder="Nominal tambahan (IDR)"
              value={allocDelta}
              onChange={(e) => setAllocDelta(e.target.value)}
              className="mt-4 h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-800"
            />
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setAllocTargetId(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700"
              >
                {t('cancel', lang)}
              </button>
              <button
                type="button"
                onClick={() => {
                  const delta = Number(allocDelta);
                  const cur = db.Wishlists.find((w) => w.id === allocTargetId);
                  if (!cur || !delta) return;
                  updateWishlistItem(cur.id, { allocated_savings: cur.allocated_savings + delta });
                  setAllocTargetId(null);
                  showToast('Alokasi wishlist diperbarui');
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
