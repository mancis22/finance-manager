import React, { useMemo, useState } from 'react';
import { Plus, RefreshCw, SlidersHorizontal, Wallet } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { Account, AccountType } from '../types/finance';
import { computeAllAccountBalances } from '../utils/financeEngine';
import { formatDateDDMMYYYY, formatIDR } from '../utils/formatters';
import { t } from '../utils/i18n';

const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  bank: 'Rekening Bank',
  cash: 'Uang Tunai',
  ewallet: 'E-Wallet',
  savings: 'Rekening Tabungan',
  other: 'Rekening Khusus',
};

export const AccountsModule: React.FC = () => {
  const { db, lang, profile, addAccount, updateAccount, reconcileAccount, showToast } = useFinance();
  const hide = profile.hide_balances;
  const balances = useMemo(() => computeAllAccountBalances(db), [db]);

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState<AccountType>('bank');
  const [groupName, setGroupName] = useState('Rekening Operasional');
  const [institution, setInstitution] = useState('');
  const [initialBalance, setInitialBalance] = useState('0');
  const [notes, setNotes] = useState('');

  const [reconcileTarget, setReconcileTarget] = useState<Account | null>(null);
  const [actualBalInput, setActualBalInput] = useState('');
  const [reconcileNotes, setReconcileNotes] = useState('');

  const [selectedAccId, setSelectedAccId] = useState<string | null>(db.Accounts[0]?.id ?? null);

  const grouped = useMemo(() => {
    const map = new Map<string, Account[]>();
    for (const acc of db.Accounts) {
      const grp = acc.group_name || 'Lainnya';
      map.set(grp, [...(map.get(grp) ?? []), acc]);
    }
    return Array.from(map.entries());
  }, [db.Accounts]);

  const accountHistory = useMemo(() => {
    if (!selectedAccId) return [];
    const txs = db.Transactions.filter((tx) => tx.account_id === selectedAccId && tx.status === 'posted').map((tx) => ({
      id: tx.id,
      date: tx.date,
      label: tx.merchant || tx.description,
      delta: tx.type === 'income' ? tx.amount : -tx.amount,
    }));
    const trs = db.Transfers.filter(
      (tr) => tr.status === 'posted' && (tr.from_account_id === selectedAccId || tr.to_account_id === selectedAccId)
    ).map((tr) => ({
      id: tr.id,
      date: tr.date,
      label: tr.from_account_id === selectedAccId ? `Transfer Keluar (${tr.notes})` : `Transfer Masuk (${tr.notes})`,
      delta: tr.from_account_id === selectedAccId ? -(tr.amount + tr.admin_fee) : tr.amount,
    }));
    return [...txs, ...trs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 20);
  }, [db.Transactions, db.Transfers, selectedAccId]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {lang === 'id'
              ? 'Saldo dihitung otomatis dari saldo awal, transaksi sah, dan transfer antar rekening.'
              : 'Balances are computed dynamically from initial balance, posted transactions, and transfers.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="flex min-h-[40px] items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
        >
          <Plus className="h-4 w-4" />
          <span>{lang === 'id' ? 'Tambah Rekening' : 'Add Account'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {grouped.map(([groupTitle, list]) => (
            <div
              key={groupTitle}
              className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {groupTitle}
              </h3>
              <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                {list.map((acc) => {
                  const live = balances[acc.id] ?? 0;
                  return (
                    <div
                      key={acc.id}
                      onClick={() => setSelectedAccId(acc.id)}
                      className={`flex cursor-pointer flex-wrap items-center justify-between gap-3 py-3.5 transition-colors ${
                        selectedAccId === acc.id ? 'bg-teal-50/40 px-2 rounded-lg dark:bg-teal-950/20' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                          <Wallet className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900 dark:text-white">{acc.name}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {ACCOUNT_TYPE_LABELS[acc.type]} · {acc.institution || '-'} ·{' '}
                            {acc.status === 'active' ? 'Aktif' : 'Nonaktif'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <p className="font-mono text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                            {formatIDR(live, hide)}
                          </p>
                          <p className="font-mono text-[11px] text-slate-400 tabular-nums">
                            Awal: {formatIDR(acc.initial_balance, hide)}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setReconcileTarget(acc);
                            setActualBalInput(String(live));
                            setReconcileNotes('');
                          }}
                          className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                          title="Rekonsiliasi Saldo"
                        >
                          <SlidersHorizontal className="h-4 w-4" />
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            updateAccount(acc.id, { status: acc.status === 'active' ? 'inactive' : 'active' });
                            showToast('Status rekening diperbarui');
                          }}
                          className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                        >
                          {acc.status === 'active' ? 'Nonaktifkan' : 'Aktifkan'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Account Balance History */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              {lang === 'id' ? 'Mutasi Saldo Rekening' : 'Account Balance History'}
            </h3>
            <RefreshCw className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {db.Accounts.find((a) => a.id === selectedAccId)?.name ?? '-'}
          </p>

          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {accountHistory.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">{t('noData', lang)}</p>
            ) : (
              accountHistory.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-800 dark:text-slate-200">{item.label}</p>
                    <p className="font-mono text-[11px] text-slate-400">{formatDateDDMMYYYY(item.date)}</p>
                  </div>
                  <span
                    className={`font-mono font-semibold tabular-nums whitespace-nowrap ${
                      item.delta >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'
                    }`}
                  >
                    {item.delta >= 0 ? '+' : ''}
                    {formatIDR(item.delta, hide)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Add Account Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-base font-bold">Tambah Rekening / Dompet</h3>
            <div className="mt-4 space-y-3 text-sm">
              <input
                type="text"
                placeholder="Nama rekening (contoh: Mandiri Gaji)"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
              />
              <select
                value={type}
                onChange={(e) => setType(e.target.value as AccountType)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
              >
                {Object.entries(ACCOUNT_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Kelompok (Rekening Operasional / Dompet Digital)"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="text"
                placeholder="Institusi (BCA, Mandiri, GoPay, Tunai)"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="number"
                placeholder="Saldo Awal (IDR)"
                value={initialBalance}
                onChange={(e) => setInitialBalance(e.target.value)}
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
                  if (!name.trim()) return;
                  addAccount({
                    name: name.trim(),
                    type,
                    group_name: groupName.trim() || 'Lainnya',
                    institution: institution.trim(),
                    initial_balance: Number(initialBalance) || 0,
                    notes: notes.trim(),
                    status: 'active',
                  });
                  setCreateOpen(false);
                  setName('');
                  setInitialBalance('0');
                  showToast('Rekening baru berhasil ditambahkan');
                }}
                className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white"
              >
                {t('save', lang)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reconcile Modal */}
      {reconcileTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-base font-bold">Rekonsiliasi Saldo: {reconcileTarget.name}</h3>
            <p className="mt-1 text-xs text-slate-500">
              Sistem akan mencatat transaksi penyesuaian otomatis agar saldo sesuai dengan saldo aktual di bank/dompet Anda.
            </p>
            <div className="mt-4 space-y-3 text-sm">
              <div>
                <label className="text-xs text-slate-500">Saldo Aktual Saat Ini (IDR)</label>
                <input
                  type="number"
                  value={actualBalInput}
                  onChange={(e) => setActualBalInput(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 font-mono dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <input
                type="text"
                placeholder="Catatan rekonsiliasi"
                value={reconcileNotes}
                onChange={(e) => setReconcileNotes(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setReconcileTarget(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700"
              >
                {t('cancel', lang)}
              </button>
              <button
                type="button"
                onClick={() => {
                  const val = Number(actualBalInput);
                  if (!Number.isFinite(val)) return;
                  reconcileAccount(reconcileTarget.id, val, reconcileNotes);
                  setReconcileTarget(null);
                  showToast('Rekonsiliasi saldo selesai');
                }}
                className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white"
              >
                Sesuaikan Saldo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
