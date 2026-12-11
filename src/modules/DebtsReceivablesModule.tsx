import React, { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { computeDebtRemaining, computeReceivableRemaining } from '../utils/financeEngine';
import { formatDateDDMMYYYY, formatIDR, todayJakartaIsoDate } from '../utils/formatters';
import { t } from '../utils/i18n';

export const DebtsReceivablesModule: React.FC = () => {
  const { db, lang, profile, addDebt, recordDebtPayment, addReceivable, recordReceivablePayment, showToast } =
    useFinance();
  const hide = profile.hide_balances;
  const today = todayJakartaIsoDate();

  const [tab, setTab] = useState<'debts' | 'receivables'>('debts');
  const [createOpen, setCreateOpen] = useState(false);
  const [partyName, setPartyName] = useState('');
  const [title, setTitle] = useState('');
  const [initialAmount, setInitialAmount] = useState('');
  const [loanDate, setLoanDate] = useState(today);
  const [dueDate, setDueDate] = useState(today);
  const [notes, setNotes] = useState('');

  const [payModal, setPayModal] = useState<{ kind: 'debt' | 'receivable'; id: string; maxAmount: number; title: string } | null>(
    null
  );
  const [payAmount, setPayAmount] = useState('');
  const [payAccount, setPayAccount] = useState(db.Accounts[0]?.id ?? '');
  const [payNotes, setPayNotes] = useState('');

  const totalDebtRemaining = useMemo(
    () => db.Debts.reduce((s, d) => s + computeDebtRemaining(db, d).remaining, 0),
    [db]
  );
  const totalRecRemaining = useMemo(
    () => db.Receivables.reduce((s, r) => s + computeReceivableRemaining(db, r).remaining, 0),
    [db]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setTab('debts')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold ${
              tab === 'debts' ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {lang === 'id' ? 'Utang Pribadi' : 'Personal Debts'} ({formatIDR(totalDebtRemaining, hide)})
          </button>
          <button
            type="button"
            onClick={() => setTab('receivables')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold ${
              tab === 'receivables'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {lang === 'id' ? 'Piutang Pribadi' : 'Personal Receivables'} ({formatIDR(totalRecRemaining, hide)})
          </button>
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="flex min-h-[40px] items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
        >
          <Plus className="h-4 w-4" />
          <span>{tab === 'debts' ? 'Catat Utang' : 'Catat Piutang'}</span>
        </button>
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400">
        {lang === 'id'
          ? 'Aturan integritas: Setiap pembayaran utang atau penerimaan piutang dicatat tepat satu kali di transaksi kas agar tidak terjadi penghitungan ganda.'
          : 'Each payment creates exactly one cash ledger transaction to prevent double counting.'}
      </p>

      {tab === 'debts' ? (
        <div className="space-y-4">
          {db.Debts.map((debt) => {
            const { paid, remaining, payments } = computeDebtRemaining(db, debt);
            const overdue = remaining > 0 && debt.due_date < today;
            const latePaymentsCount = payments.filter((p) => p.is_late).length;
            return (
              <div
                key={debt.id}
                className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-white">{debt.title}</h3>
                    <p className="text-xs text-slate-500">
                      Pemberi Pinjaman: {debt.lender_name} · Pinjam {formatDateDDMMYYYY(debt.loan_date)} · Jatuh Tempo{' '}
                      {formatDateDDMMYYYY(debt.due_date)}
                    </p>
                    <p className="mt-1 text-xs font-medium">
                      Status:{' '}
                      <span className={remaining === 0 ? 'text-emerald-600' : overdue ? 'text-rose-600' : 'text-amber-600'}>
                        {remaining === 0 ? 'Lunas' : overdue ? 'Terlambat / Jatuh Tempo' : 'Belum Lunas'}
                      </span>
                      {latePaymentsCount > 0 ? ` · ${latePaymentsCount}x riwayat terlambat` : ''}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="font-mono text-base font-bold text-rose-700 dark:text-rose-400 tabular-nums">
                      Sisa: {formatIDR(remaining, hide)}
                    </p>
                    <p className="font-mono text-xs text-slate-500 tabular-nums">
                      Terbayar {formatIDR(paid, hide)} dari {formatIDR(debt.initial_amount, hide)}
                    </p>
                    {remaining > 0 && (
                      <div className="mt-2 flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setPayModal({ kind: 'debt', id: debt.id, maxAmount: remaining, title: debt.title });
                            setPayAmount('');
                            setPayNotes('');
                          }}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
                        >
                          Bayar Sebagian
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPayModal({ kind: 'debt', id: debt.id, maxAmount: remaining, title: debt.title });
                            setPayAmount(String(remaining));
                            setPayNotes('Pelunasan penuh');
                          }}
                          className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                        >
                          Lunasi Penuh
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {payments.length > 0 && (
                  <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <p className="mb-1 text-[11px] font-semibold uppercase text-slate-400">Riwayat Pembayaran</p>
                    {payments.map((p) => (
                      <div key={p.id} className="flex justify-between py-1 font-mono text-xs tabular-nums">
                        <span className="text-slate-500">
                          {formatDateDDMMYYYY(p.date)} · {p.notes} {p.is_late ? '(Terlambat)' : ''}
                        </span>
                        <span className="font-semibold">{formatIDR(p.amount, hide)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-4">
          {db.Receivables.map((rec) => {
            const { paid, remaining, payments } = computeReceivableRemaining(db, rec);
            const overdue = remaining > 0 && rec.due_date < today;
            return (
              <div
                key={rec.id}
                className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-white">{rec.title}</h3>
                    <p className="text-xs text-slate-500">
                      Penerima Pinjaman: {rec.borrower_name} · Tanggal {formatDateDDMMYYYY(rec.loan_date)} · Jatuh Tempo{' '}
                      {formatDateDDMMYYYY(rec.due_date)}
                    </p>
                    <p className="mt-1 text-xs font-medium">
                      Status:{' '}
                      <span className={remaining === 0 ? 'text-emerald-600' : overdue ? 'text-rose-600' : 'text-amber-600'}>
                        {remaining === 0 ? 'Lunas' : overdue ? 'Jatuh Tempo' : 'Belum Lunas'}
                      </span>
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="font-mono text-base font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                      Sisa: {formatIDR(remaining, hide)}
                    </p>
                    <p className="font-mono text-xs text-slate-500 tabular-nums">
                      Diterima {formatIDR(paid, hide)} dari {formatIDR(rec.initial_amount, hide)}
                    </p>
                    {remaining > 0 && (
                      <div className="mt-2 flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setPayModal({ kind: 'receivable', id: rec.id, maxAmount: remaining, title: rec.title });
                            setPayAmount('');
                            setPayNotes('');
                          }}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
                        >
                          Terima Sebagian
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPayModal({ kind: 'receivable', id: rec.id, maxAmount: remaining, title: rec.title });
                            setPayAmount(String(remaining));
                            setPayNotes('Pelunasan penuh');
                          }}
                          className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                        >
                          Lunasi
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {payments.length > 0 && (
                  <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <p className="mb-1 text-[11px] font-semibold uppercase text-slate-400">Riwayat Penerimaan</p>
                    {payments.map((p) => (
                      <div key={p.id} className="flex justify-between py-1 font-mono text-xs tabular-nums">
                        <span className="text-slate-500">
                          {formatDateDDMMYYYY(p.date)} · {p.notes}
                        </span>
                        <span className="font-semibold">{formatIDR(p.amount, hide)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create Debt/Receivable Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-base font-bold">
              {tab === 'debts' ? 'Catat Utang Baru' : 'Catat Piutang Baru'}
            </h3>
            <div className="mt-4 space-y-3 text-sm">
              <input
                type="text"
                placeholder={tab === 'debts' ? 'Nama pemberi pinjaman' : 'Nama penerima pinjaman'}
                value={partyName}
                onChange={(e) => setPartyName(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="text"
                placeholder="Judul / keterangan pinjaman"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="number"
                placeholder="Nominal awal (IDR)"
                value={initialAmount}
                onChange={(e) => setInitialAmount(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono dark:border-slate-700 dark:bg-slate-800"
              />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-500">Tanggal Pinjaman</label>
                  <input
                    type="date"
                    value={loanDate}
                    onChange={(e) => setLoanDate(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-500">Jatuh Tempo</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              </div>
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
                  const amt = Number(initialAmount);
                  if (!partyName.trim() || !title.trim() || !amt) return;
                  if (tab === 'debts') {
                    addDebt({
                      lender_name: partyName.trim(),
                      title: title.trim(),
                      initial_amount: amt,
                      loan_date: loanDate,
                      due_date: dueDate,
                      notes: notes.trim(),
                    });
                  } else {
                    addReceivable({
                      borrower_name: partyName.trim(),
                      title: title.trim(),
                      initial_amount: amt,
                      loan_date: loanDate,
                      due_date: dueDate,
                      notes: notes.trim(),
                    });
                  }
                  setCreateOpen(false);
                  setPartyName('');
                  setTitle('');
                  setInitialAmount('');
                  showToast('Catatan pinjaman disimpan');
                }}
                className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white"
              >
                {t('save', lang)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payment Modal */}
      {payModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-base font-bold">
              {payModal.kind === 'debt' ? 'Bayar Utang' : 'Terima Piutang'}: {payModal.title}
            </h3>
            <p className="mt-1 text-xs text-slate-500">Maksimal sisa: {formatIDR(payModal.maxAmount, hide)}</p>
            <div className="mt-4 space-y-3 text-sm">
              <input
                type="number"
                max={payModal.maxAmount}
                placeholder="Nominal pembayaran (IDR)"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono dark:border-slate-700 dark:bg-slate-800"
              />
              <select
                value={payAccount}
                onChange={(e) => setPayAccount(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
              >
                {db.Accounts.filter((a) => a.status === 'active').map((a) => (
                  <option key={a.id} value={a.id}>
                    Rekening: {a.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Catatan pembayaran"
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setPayModal(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700"
              >
                {t('cancel', lang)}
              </button>
              <button
                type="button"
                onClick={() => {
                  const amt = Math.min(payModal.maxAmount, Number(payAmount));
                  if (!amt || amt <= 0) return;
                  if (payModal.kind === 'debt') {
                    recordDebtPayment({
                      debtId: payModal.id,
                      date: today,
                      amount: amt,
                      accountId: payAccount,
                      notes: payNotes.trim() || 'Cicilan utang',
                    });
                  } else {
                    recordReceivablePayment({
                      receivableId: payModal.id,
                      date: today,
                      amount: amt,
                      accountId: payAccount,
                      notes: payNotes.trim() || 'Penerimaan piutang',
                    });
                  }
                  setPayModal(null);
                  showToast('Pembayaran tercatat 1x pada buku kas & riwayat pinjaman');
                }}
                className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white"
              >
                {t('confirm', lang)}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
