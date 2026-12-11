import React, { useMemo, useState } from 'react';
import { Search, X, ArrowRight } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { ModuleKey } from '../types/finance';
import { formatDateDDMMYYYY, formatIDR } from '../utils/formatters';

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
}

interface SearchHit {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  module: ModuleKey;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({ open, onClose }) => {
  const { db, lang, setActiveModule, profile } = useFinance();
  const [query, setQuery] = useState('');
  const hide = profile.hide_balances;

  const hits = useMemo<SearchHit[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];

    const results: SearchHit[] = [];

    for (const tx of db.Transactions) {
      if (
        tx.merchant.toLowerCase().includes(q) ||
        tx.description.toLowerCase().includes(q) ||
        tx.notes.toLowerCase().includes(q)
      ) {
        results.push({
          id: `tx-${tx.id}`,
          group: lang === 'id' ? 'Transaksi' : 'Transactions',
          title: `${tx.merchant || tx.description} · ${formatIDR(tx.amount, hide)}`,
          subtitle: `${formatDateDDMMYYYY(tx.date)} · ${tx.type === 'income' ? '+' : '-'} · ${tx.status}`,
          module: 'transactions',
        });
      }
    }

    for (const acc of db.Accounts) {
      if (acc.name.toLowerCase().includes(q) || acc.institution.toLowerCase().includes(q)) {
        results.push({
          id: `acc-${acc.id}`,
          group: lang === 'id' ? 'Rekening' : 'Accounts',
          title: acc.name,
          subtitle: `${acc.institution} · ${acc.group_name}`,
          module: 'accounts',
        });
      }
    }

    for (const cat of db.Categories) {
      if (cat.name.toLowerCase().includes(q) || cat.subcategories.some((s) => s.toLowerCase().includes(q))) {
        results.push({
          id: `cat-${cat.id}`,
          group: lang === 'id' ? 'Kategori' : 'Categories',
          title: cat.name,
          subtitle: cat.subcategories.join(', '),
          module: 'settings',
        });
      }
    }

    for (const sg of db.SavingsGoals) {
      if (sg.name.toLowerCase().includes(q)) {
        results.push({
          id: `sav-${sg.id}`,
          group: lang === 'id' ? 'Tabungan' : 'Savings',
          title: sg.name,
          subtitle: `Target ${formatIDR(sg.target_amount, hide)}`,
          module: 'savings',
        });
      }
    }

    for (const d of db.Debts) {
      if (d.title.toLowerCase().includes(q) || d.lender_name.toLowerCase().includes(q)) {
        results.push({
          id: `debt-${d.id}`,
          group: lang === 'id' ? 'Utang' : 'Debts',
          title: d.title,
          subtitle: `${d.lender_name} · ${formatIDR(d.initial_amount, hide)}`,
          module: 'debts',
        });
      }
    }

    for (const r of db.Receivables) {
      if (r.title.toLowerCase().includes(q) || r.borrower_name.toLowerCase().includes(q)) {
        results.push({
          id: `rec-${r.id}`,
          group: lang === 'id' ? 'Piutang' : 'Receivables',
          title: r.title,
          subtitle: `${r.borrower_name} · ${formatIDR(r.initial_amount, hide)}`,
          module: 'debts',
        });
      }
    }

    for (const w of db.Wishlists) {
      if (w.name.toLowerCase().includes(q) || w.description.toLowerCase().includes(q)) {
        results.push({
          id: `wish-${w.id}`,
          group: 'Wishlist',
          title: w.name,
          subtitle: `${formatIDR(w.estimated_price, hide)} · ${w.priority}`,
          module: 'wishlist',
        });
      }
    }

    for (const fm of db.FamilyMembers) {
      if (fm.name.toLowerCase().includes(q) || fm.role.toLowerCase().includes(q)) {
        results.push({
          id: `fam-${fm.id}`,
          group: lang === 'id' ? 'Keluarga' : 'Family',
          title: fm.name,
          subtitle: fm.role,
          module: 'family',
        });
      }
    }

    for (const doc of db.Attachments) {
      if (doc.status === 'active' && (doc.name.toLowerCase().includes(q) || doc.notes.toLowerCase().includes(q))) {
        results.push({
          id: `doc-${doc.id}`,
          group: lang === 'id' ? 'Dokumen' : 'Documents',
          title: doc.name,
          subtitle: doc.doc_category,
          module: 'documents',
        });
      }
    }

    return results.slice(0, 24);
  }, [query, db, lang, hide]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 p-4 pt-16 backdrop-blur-xs">
      <div className="w-full max-w-2xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <Search className="h-5 w-5 text-slate-400" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              lang === 'id'
                ? 'Cari transaksi, rekening, kategori, tabungan, utang, piutang, wishlist, keluarga, dokumen...'
                : 'Search transactions, accounts, categories, savings, debts, receivables, wishlist, family, documents...'
            }
            className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
            aria-label="Close Search"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-2">
          {!query.trim() ? (
            <p className="px-4 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              {lang === 'id'
                ? 'Ketik kata kunci untuk mencari di seluruh 9 entitas data keuangan.'
                : 'Type a keyword to search across all 9 financial data entities.'}
            </p>
          ) : hits.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              {lang === 'id' ? 'Tidak ada hasil yang cocok.' : 'No matching results found.'}
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {hits.map((hit) => (
                <button
                  key={hit.id}
                  type="button"
                  onClick={() => {
                    setActiveModule(hit.module);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between gap-4 rounded-lg px-3 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/70"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>{hit.group}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{hit.subtitle}</span>
                    </div>
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">{hit.title}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
