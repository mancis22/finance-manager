import React, { useMemo, useState } from 'react';
import { CheckSquare, Plus, Square, Trash2 } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { FinancialEventType } from '../types/finance';
import { currentMonthKeyJakarta, formatDateDDMMYYYY, formatIDR, todayJakartaIsoDate } from '../utils/formatters';
import { t } from '../utils/i18n';

const EVENT_LABELS: Record<FinancialEventType, string> = {
  bill: 'Tagihan',
  income: 'Jadwal Pendapatan',
  recurring: 'Pengeluaran Berulang',
  installment: 'Cicilan',
  debt_due: 'Jatuh Tempo Utang',
  receivable_due: 'Jatuh Tempo Piutang',
  savings_target: 'Target Tabungan',
  family_agenda: 'Agenda Keluarga',
};

export const CalendarModule: React.FC = () => {
  const { db, lang, profile, addFinancialEvent, toggleEventStatus, deleteFinancialEvent, showToast } =
    useFinance();
  const hide = profile.hide_balances;
  const [viewMode, setViewMode] = useState<'monthly' | 'weekly' | 'agenda'>('monthly');
  const [monthKey, setMonthKey] = useState(currentMonthKeyJakarta());

  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [evType, setEvType] = useState<FinancialEventType>('bill');
  const [date, setDate] = useState(todayJakartaIsoDate());
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');

  // Merge user FinancialEvents + derived reminders (recurring, debts, receivables, savings)
  const allItems = useMemo(() => {
    const manual = db.FinancialEvents.map((e) => ({
      id: e.id,
      title: e.title,
      type: e.event_type,
      date: e.date,
      amount: e.amount,
      status: e.status,
      isCustom: true,
    }));

    const derived = [
      ...db.RecurringTransactions.filter((r) => r.status === 'active').map((r) => ({
        id: `rec-${r.id}`,
        title: `Berulang: ${r.title}`,
        type: 'recurring' as FinancialEventType,
        date: r.next_due_date,
        amount: r.amount,
        status: 'pending' as const,
        isCustom: false,
      })),
      ...db.Debts.filter((d) => d.status === 'unpaid').map((d) => ({
        id: `debt-${d.id}`,
        title: `Jatuh Tempo Utang: ${d.title}`,
        type: 'debt_due' as FinancialEventType,
        date: d.due_date,
        amount: d.initial_amount,
        status: 'pending' as const,
        isCustom: false,
      })),
      ...db.Receivables.filter((r) => r.status === 'unpaid').map((r) => ({
        id: `recb-${r.id}`,
        title: `Jatuh Tempo Piutang: ${r.title}`,
        type: 'receivable_due' as FinancialEventType,
        date: r.due_date,
        amount: r.initial_amount,
        status: 'pending' as const,
        isCustom: false,
      })),
      ...db.SavingsGoals.filter((s) => s.status === 'active').map((s) => ({
        id: `sav-${s.id}`,
        title: `Target Tabungan: ${s.name}`,
        type: 'savings_target' as FinancialEventType,
        date: s.target_date,
        amount: s.target_amount,
        status: 'pending' as const,
        isCustom: false,
      })),
    ];

    return [...manual, ...derived].sort((a, b) => a.date.localeCompare(b.date));
  }, [db]);

  const calendarDays = useMemo(() => {
    const [y, m] = monthKey.split('-').map(Number);
    const firstDay = new Date(y, m - 1, 1);
    const daysInMonth = new Date(y, m, 0).getDate();
    const startPad = firstDay.getDay();
    const cells: Array<{ day: number | null; iso: string }> = [];
    for (let i = 0; i < startPad; i++) cells.push({ day: null, iso: '' });
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ day: d, iso: `${monthKey}-${String(d).padStart(2, '0')}` });
    }
    return cells;
  }, [monthKey]);

  const today = todayJakartaIsoDate();
  const weeklyItems = useMemo(() => {
    const end = new Date(`${today}T00:00:00`);
    end.setDate(end.getDate() + 7);
    const endIso = end.toISOString().slice(0, 10);
    return allItems.filter((i) => i.date >= today && i.date <= endIso);
  }, [allItems, today]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
            {(
              [
                { key: 'monthly', label: lang === 'id' ? 'Bulanan' : 'Monthly' },
                { key: 'weekly', label: lang === 'id' ? 'Mingguan (7 Hari)' : 'Weekly' },
                { key: 'agenda', label: 'Agenda' },
              ] as const
            ).map((v) => (
              <button
                key={v.key}
                type="button"
                onClick={() => setViewMode(v.key)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                  viewMode === v.key
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
          {viewMode === 'monthly' && (
            <input
              type="month"
              value={monthKey}
              onChange={(e) => setMonthKey(e.target.value)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
            />
          )}
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="flex min-h-[40px] items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
        >
          <Plus className="h-4 w-4" />
          <span>{lang === 'id' ? 'Tambah Agenda' : 'Add Event'}</span>
        </button>
      </div>

      {viewMode === 'monthly' && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="grid grid-cols-7 gap-2 border-b border-slate-200 pb-2 text-center text-xs font-semibold text-slate-500 dark:border-slate-800">
            {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="mt-2 grid grid-cols-7 gap-1.5 sm:gap-2">
            {calendarDays.map((cell, i) => {
              const items = cell.iso ? allItems.filter((it) => it.date === cell.iso) : [];
              return (
                <div
                  key={i}
                  className={`min-h-[84px] rounded-lg border p-1.5 text-xs ${
                    cell.day
                      ? cell.iso === today
                        ? 'border-teal-600 bg-teal-50/40 dark:bg-teal-950/30'
                        : 'border-slate-100 dark:border-slate-800'
                      : 'border-transparent'
                  }`}
                >
                  {cell.day && (
                    <>
                      <div className="font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                        {cell.day}
                      </div>
                      <div className="mt-1 space-y-1">
                        {items.slice(0, 2).map((it) => (
                          <div
                            key={it.id}
                            className={`truncate rounded px-1 py-0.5 text-[10px] font-medium ${
                              it.status === 'completed'
                                ? 'bg-slate-100 text-slate-400 line-through dark:bg-slate-800'
                                : 'bg-teal-50 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300'
                            }`}
                            title={`${it.title} (${formatIDR(it.amount, hide)})`}
                          >
                            {it.title}
                          </div>
                        ))}
                        {items.length > 2 && (
                          <div className="text-[10px] text-slate-400">+{items.length - 2} lainnya</div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {(viewMode === 'weekly' || viewMode === 'agenda') && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-display text-sm font-semibold">
            {viewMode === 'weekly' ? 'Agenda 7 Hari Ke Depan' : 'Seluruh Agenda Keuangan'}
          </h3>
          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {(viewMode === 'weekly' ? weeklyItems : allItems).map((it) => (
              <div key={it.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div className="flex items-center gap-3">
                  {it.isCustom && (
                    <button
                      type="button"
                      onClick={() => toggleEventStatus(it.id)}
                      className="text-teal-700 dark:text-teal-400"
                    >
                      {it.status === 'completed' ? (
                        <CheckSquare className="h-5 w-5" />
                      ) : (
                        <Square className="h-5 w-5" />
                      )}
                    </button>
                  )}
                  <div className={it.status === 'completed' ? 'line-through opacity-50' : ''}>
                    <p className="font-medium text-slate-900 dark:text-white">{it.title}</p>
                    <p className="text-xs text-slate-500">
                      {formatDateDDMMYYYY(it.date)} · {EVENT_LABELS[it.type]}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm font-semibold tabular-nums">
                    {formatIDR(it.amount, hide)}
                  </span>
                  {it.isCustom && (
                    <button
                      type="button"
                      onClick={() => deleteFinancialEvent(it.id)}
                      className="rounded p-1.5 text-slate-400 hover:text-rose-600"
                      title="Hapus"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-base font-bold">Tambah Agenda Kalender Keuangan</h3>
            <div className="mt-4 space-y-3 text-sm">
              <input
                type="text"
                placeholder="Judul agenda (Tagihan, Gaji, Cicilan, Agenda Keluarga)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
              />
              <select
                value={evType}
                onChange={(e) => setEvType(e.target.value as FinancialEventType)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
              >
                {Object.entries(EVENT_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="number"
                placeholder="Perkiraan nominal (IDR)"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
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
                  if (!title.trim()) return;
                  addFinancialEvent({
                    title: title.trim(),
                    event_type: evType,
                    date,
                    amount: Number(amount) || 0,
                    family_member_id: null,
                    notes: notes.trim(),
                    status: 'pending',
                  });
                  setCreateOpen(false);
                  setTitle('');
                  setAmount('');
                  showToast('Agenda kalender ditambahkan');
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
