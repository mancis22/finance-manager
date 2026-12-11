import React, { useMemo, useState } from 'react';
import { Plus, Users } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { currentMonthKeyJakarta, formatDateDDMMYYYY, formatIDR } from '../utils/formatters';
import { t } from '../utils/i18n';

export const FamilyModule: React.FC = () => {
  const { db, lang, profile, addFamilyMember, showToast } = useFinance();
  const hide = profile.hide_balances;
  const thisMonth = currentMonthKeyJakarta();

  const [selectedMemberId, setSelectedMemberId] = useState<string>(db.FamilyMembers[0]?.id ?? '');
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [role, setRole] = useState('Anggota Keluarga');
  const [budgetLimit, setBudgetLimit] = useState('');
  const [notes, setNotes] = useState('');

  const catMap = useMemo(() => new Map(db.Categories.map((c) => [c.id, c.name])), [db.Categories]);

  const memberSpendMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of db.Transactions) {
      if (tx.status !== 'posted' || tx.type !== 'expense' || !tx.date.startsWith(thisMonth)) continue;
      if (!tx.family_member_id) continue;
      map.set(tx.family_member_id, (map.get(tx.family_member_id) ?? 0) + tx.amount);
    }
    return map;
  }, [db.Transactions, thisMonth]);

  const selectedHistory = useMemo(
    () =>
      db.Transactions.filter(
        (tx) => tx.status === 'posted' && tx.type === 'expense' && tx.family_member_id === selectedMemberId
      ).sort((a, b) => b.date.localeCompare(a.date)),
    [db.Transactions, selectedMemberId]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {lang === 'id'
            ? 'Anggota keluarga dikelola sebagai profil data dan alokasi anggaran (tanpa akun login terpisah).'
            : 'Family members act as profile and budget records without separate login accounts.'}
        </p>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="flex min-h-[40px] items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
        >
          <Plus className="h-4 w-4" />
          <span>{lang === 'id' ? 'Tambah Anggota' : 'Add Member'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {db.FamilyMembers.map((m) => {
          const spent = memberSpendMap.get(m.id) ?? 0;
          const pct = Math.min(100, Math.round((spent / Math.max(1, m.monthly_budget_limit)) * 100));
          const active = selectedMemberId === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setSelectedMemberId(m.id)}
              className={`rounded-xl border p-5 text-left transition-colors ${
                active
                  ? 'border-teal-600 bg-teal-50/30 dark:border-teal-500 dark:bg-teal-950/30'
                  : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  <Users className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-semibold text-slate-900 dark:text-white">{m.name}</h3>
                  <p className="text-xs text-slate-500">{m.role}</p>
                </div>
              </div>
              <div className="mt-4">
                <div className="flex justify-between font-mono text-xs tabular-nums">
                  <span>Terpakai: {formatIDR(spent, hide)}</span>
                  <span>Batas: {formatIDR(m.monthly_budget_limit, hide)}</span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    style={{ width: `${pct}%` }}
                    className={`h-full rounded-full ${pct >= 90 ? 'bg-rose-600' : 'bg-teal-600'}`}
                  />
                </div>
                <p className="mt-2 text-xs text-slate-500">{m.notes}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Expense History for Selected Member */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
          Riwayat Pengeluaran: {db.FamilyMembers.find((m) => m.id === selectedMemberId)?.name ?? '-'}
        </h3>
        <div className="mt-3 divide-y divide-slate-100 text-sm dark:divide-slate-800">
          {selectedHistory.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">{t('noData', lang)}</p>
          ) : (
            selectedHistory.map((tx) => (
              <div key={tx.id} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="font-medium text-slate-900 dark:text-white">{tx.merchant || tx.description}</p>
                  <p className="text-xs text-slate-500">
                    {formatDateDDMMYYYY(tx.date)} · {catMap.get(tx.category_id)}
                  </p>
                </div>
                <span className="font-mono font-semibold text-rose-700 dark:text-rose-400 tabular-nums">
                  -{formatIDR(tx.amount, hide)}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-base font-bold">Tambah Profil Anggota Keluarga</h3>
            <div className="mt-4 space-y-3 text-sm">
              <input
                type="text"
                placeholder="Nama anggota keluarga"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="text"
                placeholder="Peran (Pasangan, Anak, Orang Tua)"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="number"
                placeholder="Anggaran bulanan (IDR)"
                value={budgetLimit}
                onChange={(e) => setBudgetLimit(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="text"
                placeholder="Kebutuhan utama / catatan"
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
                  if (!name.trim()) return;
                  addFamilyMember({
                    name: name.trim(),
                    role: role.trim(),
                    monthly_budget_limit: Number(budgetLimit) || 1_000_000,
                    notes: notes.trim(),
                    status: 'active',
                  });
                  setCreateOpen(false);
                  setName('');
                  setBudgetLimit('');
                  showToast('Anggota keluarga ditambahkan');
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
