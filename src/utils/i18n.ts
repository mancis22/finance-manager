import { LanguageCode, ModuleKey } from '../types/finance';

export const MODULE_LABELS: Record<ModuleKey, { id: string; en: string }> = {
  dashboard: { id: 'Dashboard', en: 'Dashboard' },
  transactions: { id: 'Transaksi', en: 'Transactions' },
  accounts: { id: 'Rekening & Dompet', en: 'Accounts & Wallets' },
  budgets: { id: 'Anggaran', en: 'Budgets' },
  savings: { id: 'Tabungan', en: 'Savings' },
  emergency: { id: 'Dana Darurat', en: 'Emergency Fund' },
  debts: { id: 'Utang & Piutang', en: 'Debts & Receivables' },
  wishlist: { id: 'Wishlist', en: 'Wishlist' },
  family: { id: 'Keluarga', en: 'Family' },
  calendar: { id: 'Kalender Keuangan', en: 'Financial Calendar' },
  planning: { id: 'Perencanaan', en: 'Financial Planning' },
  reports: { id: 'Laporan', en: 'Reports' },
  documents: { id: 'Dokumen', en: 'Documents' },
  settings: { id: 'Pengaturan', en: 'Settings' },
  help: { id: 'Pusat Bantuan', en: 'Help Center' },
};

const DICTIONARY = {
  appTitle: { id: 'Personal Finance Manager', en: 'Personal Finance Manager' },
  quickAddTx: { id: 'Catat Transaksi', en: 'Add Transaction' },
  globalSearchPlaceholder: { id: 'Cari transaksi, rekening, utang, dokumen...', en: 'Search transactions, accounts, debts, docs...' },
  hideBalances: { id: 'Sembunyikan Saldo', en: 'Hide Balances' },
  showBalances: { id: 'Tampilkan Saldo', en: 'Show Balances' },
  totalBalance: { id: 'Total Saldo Rekening', en: 'Total Account Balance' },
  monthlyIncome: { id: 'Pemasukan Bulan Ini', en: 'Monthly Income' },
  monthlyExpense: { id: 'Pengeluaran Bulan Ini', en: 'Monthly Expense' },
  netCashflow: { id: 'Arus Kas Bersih', en: 'Net Cash Flow' },
  budgetSummary: { id: 'Ringkasan Anggaran', en: 'Budget Summary' },
  savingsProgress: { id: 'Progres Tabungan', en: 'Savings Progress' },
  emergencyFund: { id: 'Dana Darurat', en: 'Emergency Fund' },
  totalDebt: { id: 'Sisa Utang', en: 'Remaining Debt' },
  totalReceivable: { id: 'Sisa Piutang', en: 'Remaining Receivable' },
  upcomingBills: { id: 'Agenda & Tagihan Mendatang', en: 'Upcoming Bills & Events' },
  notifications: { id: 'Notifikasi Keuangan', en: 'Financial Notifications' },
  financialHealth: { id: 'Analisis Kondisi Keuangan', en: 'Financial Health Analysis' },
  periodComparison: { id: 'Perbandingan Antarperiode', en: 'Period Comparison' },
  save: { id: 'Simpan', en: 'Save' },
  cancel: { id: 'Batal', en: 'Cancel' },
  confirm: { id: 'Konfirmasi', en: 'Confirm' },
  edit: { id: 'Ubah', en: 'Edit' },
  voidAction: { id: 'Void / Batalkan', en: 'Void / Reverse' },
  deleteAction: { id: 'Hapus', en: 'Delete' },
  search: { id: 'Cari', en: 'Search' },
  exportCsv: { id: 'Ekspor CSV', en: 'Export CSV' },
  importData: { id: 'Impor CSV', en: 'Import CSV' },
  scanReceipt: { id: 'Scan Nota (OCR)', en: 'Scan Receipt (OCR)' },
  noData: { id: 'Belum ada data tercatat', en: 'No records yet' },
  income: { id: 'Pemasukan', en: 'Income' },
  expense: { id: 'Pengeluaran', en: 'Expense' },
  transfer: { id: 'Transfer', en: 'Transfer' },
  posted: { id: 'Sah', en: 'Posted' },
  voided: { id: 'Dibatalkan (Void)', en: 'Voided' },
  lockScreenTitle: { id: 'Aplikasi Terkunci', en: 'Application Locked' },
  enterPin: { id: 'Masukkan PIN Keamanan Anda', en: 'Enter Your Security PIN' },
  unlock: { id: 'Buka Kunci', en: 'Unlock' },
} as const;

export type TranslationKey = keyof typeof DICTIONARY;

export function t(key: TranslationKey, lang: LanguageCode): string {
  return DICTIONARY[key][lang];
}
