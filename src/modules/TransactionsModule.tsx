import React, { useMemo, useState } from 'react';
import {
  Camera,
  Download,
  Edit3,
  History,
  Plus,
  Repeat,
  RotateCcw,
  Search,
  Upload,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { Transaction, TransactionType } from '../types/finance';
import {
  detectDuplicateTransaction,
  getAccountLabel,
} from '../utils/financeEngine';
import {
  formatDateDDMMYYYY,
  formatIDR,
  parseDDMMYYYYToISO,
  todayJakartaIsoDate,
} from '../utils/formatters';
import { t } from '../utils/i18n';
import { ConfirmModal } from '../components/ConfirmModal';

interface OcrReviewResult {
  merchantName: string;
  date: string;
  totalAmount: number;
  suggestedCategory: string;
  notes: string;
  items?: Array<{ name: string; qty: number; price: number }>;
  imageDataUrl: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

export const TransactionsModule: React.FC<{
  openCreateSignal?: number;
}> = ({ openCreateSignal }) => {
  const {
    db,
    lang,
    profile,
    addTransaction,
    updateTransaction,
    voidTransaction,
    addTransfer,
    voidTransfer,
    addRecurring,
    toggleRecurringStatus,
    executeRecurring,
    addAttachment,
    importTransactionsBatch,
    showToast,
  } = useFinance();

  const hide = profile.hide_balances;
  const [subTab, setSubTab] = useState<'ledger' | 'transfers' | 'recurring' | 'history'>('ledger');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'posted' | 'voided'>('all');
  const [accountFilter, setAccountFilter] = useState('all');

  // Create / Edit Transaction Modal
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [txDate, setTxDate] = useState(todayJakartaIsoDate());
  const [txAmount, setTxAmount] = useState('');
  const [txAccountId, setTxAccountId] = useState(db.Accounts[0]?.id ?? '');
  const [txCategoryId, setTxCategoryId] = useState(
    db.Categories.find((c) => c.type === 'expense')?.id ?? ''
  );
  const [txSubcategory, setTxSubcategory] = useState('');
  const [txMemberId, setTxMemberId] = useState('');
  const [txMerchant, setTxMerchant] = useState('');
  const [txDescription, setTxDescription] = useState('');
  const [txNotes, setTxNotes] = useState('');
  const [pendingAttachmentId, setPendingAttachmentId] = useState<string | null>(null);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);

  // Transfer modal
  const [transferOpen, setTransferOpen] = useState(false);
  const [trDate, setTrDate] = useState(todayJakartaIsoDate());
  const [trFrom, setTrFrom] = useState(db.Accounts[0]?.id ?? '');
  const [trTo, setTrTo] = useState(db.Accounts[1]?.id ?? db.Accounts[0]?.id ?? '');
  const [trAmount, setTrAmount] = useState('');
  const [trFee, setTrFee] = useState('0');
  const [trNotes, setTrNotes] = useState('');

  // Void confirmation
  const [voidTarget, setVoidTarget] = useState<Transaction | null>(null);
  const [voidReason, setVoidReason] = useState('Koreksi pencatatan');

  // OCR modal
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [ocrReview, setOcrReview] = useState<OcrReviewResult | null>(null);

  // CSV Import modal
  const [importOpen, setImportOpen] = useState(false);
  const [csvRawRows, setCsvRawRows] = useState<string[][]>([]);
  const [csvFileName, setCsvFileName] = useState('');
  const [colMap, setColMap] = useState({ date: 0, type: 1, amount: 2, merchant: 3, notes: 4 });
  const [importAccountId, setImportAccountId] = useState(db.Accounts[0]?.id ?? '');

  // Recurring form
  const [recOpen, setRecOpen] = useState(false);
  const [recTitle, setRecTitle] = useState('');
  const [recType, setRecType] = useState<TransactionType>('expense');
  const [recAmount, setRecAmount] = useState('');
  const [recAccount, setRecAccount] = useState(db.Accounts[0]?.id ?? '');
  const [recCat, setRecCat] = useState(db.Categories.find((c) => c.type === 'expense')?.id ?? '');
  const [recFreq, setRecFreq] = useState<'weekly' | 'monthly' | 'yearly'>('monthly');
  const [recNextDate, setRecNextDate] = useState(todayJakartaIsoDate());

  React.useEffect(() => {
    if (openCreateSignal && openCreateSignal > 0) {
      openNewTx();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openCreateSignal]);

  const accMap = useMemo(() => new Map(db.Accounts.map((a) => [a.id, a])), [db.Accounts]);
  const catMap = useMemo(() => new Map(db.Categories.map((c) => [c.id, c])), [db.Categories]);
  const memMap = useMemo(() => new Map(db.FamilyMembers.map((m) => [m.id, m])), [db.FamilyMembers]);

  const filteredTx = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.Transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (statusFilter !== 'all' && tx.status !== statusFilter) return false;
      if (accountFilter !== 'all' && tx.account_id !== accountFilter) return false;
      if (q) {
        const hay = `${tx.merchant} ${tx.description} ${tx.notes} ${catMap.get(tx.category_id)?.name ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => b.date.localeCompare(a.date));
  }, [db.Transactions, typeFilter, statusFilter, accountFilter, search, catMap]);

  const txHistory = useMemo(
    () => db.AuditLogs.filter((a) => a.entity === 'Transactions' || a.entity === 'Transfers').slice(0, 40),
    [db.AuditLogs]
  );

  function openNewTx() {
    setEditingTx(null);
    setTxType('expense');
    setTxDate(todayJakartaIsoDate());
    setTxAmount('');
    setTxAccountId(db.Accounts.find((a) => a.status === 'active')?.id ?? db.Accounts[0]?.id ?? '');
    const defaultCat = db.Categories.find((c) => c.type === 'expense');
    setTxCategoryId(defaultCat?.id ?? '');
    setTxSubcategory(defaultCat?.subcategories[0] ?? '');
    setTxMemberId('');
    setTxMerchant('');
    setTxDescription('');
    setTxNotes('');
    setPendingAttachmentId(null);
    setDuplicateWarning(null);
    setTxModalOpen(true);
  }

  function openEditTx(tx: Transaction) {
    setEditingTx(tx);
    setTxType(tx.type);
    setTxDate(tx.date);
    setTxAmount(String(tx.amount));
    setTxAccountId(tx.account_id);
    setTxCategoryId(tx.category_id);
    setTxSubcategory(tx.subcategory);
    setTxMemberId(tx.family_member_id ?? '');
    setTxMerchant(tx.merchant);
    setTxDescription(tx.description);
    setTxNotes(tx.notes);
    setPendingAttachmentId(tx.attachment_id);
    setDuplicateWarning(null);
    setTxModalOpen(true);
  }

  function handleSaveTransaction(forceDuplicate = false) {
    const num = Number(txAmount.replace(/[^\d]/g, ''));
    if (!Number.isFinite(num) || num <= 0) {
      showToast(lang === 'id' ? 'Nominal harus lebih besar dari 0' : 'Amount must be positive', 'error');
      return;
    }
    if (!txAccountId || !txCategoryId) {
      showToast(lang === 'id' ? 'Pilih rekening dan kategori' : 'Select account and category', 'error');
      return;
    }

    if (!editingTx && !forceDuplicate) {
      const dup = detectDuplicateTransaction(db, {
        date: txDate,
        amount: num,
        type: txType,
        account_id: txAccountId,
        merchant: txMerchant,
      });
      if (dup) {
        setDuplicateWarning(
          lang === 'id'
            ? `Terdeteksi transaksi serupa (${dup.merchant} · ${formatIDR(dup.amount)} pada ${formatDateDDMMYYYY(dup.date)}). Klik "Simpan Tetap" jika bukan duplikat.`
            : `Potential duplicate detected (${dup.merchant} · ${formatIDR(dup.amount)}).`
        );
        return;
      }
    }

    if (editingTx) {
      updateTransaction(editingTx.id, {
        date: txDate,
        type: txType,
        amount: num,
        account_id: txAccountId,
        category_id: txCategoryId,
        subcategory: txSubcategory,
        family_member_id: txMemberId || null,
        merchant: txMerchant.trim() || txDescription.trim(),
        description: txDescription.trim() || txMerchant.trim(),
        notes: txNotes.trim(),
      });
      showToast(lang === 'id' ? 'Transaksi diperbarui' : 'Transaction updated');
    } else {
      addTransaction({
        date: txDate,
        type: txType,
        amount: num,
        account_id: txAccountId,
        category_id: txCategoryId,
        subcategory: txSubcategory,
        family_member_id: txMemberId || null,
        merchant: txMerchant.trim() || txDescription.trim() || 'Transaksi Manual',
        description: txDescription.trim() || txMerchant.trim() || 'Transaksi Manual',
        notes: txNotes.trim(),
        attachment_id: pendingAttachmentId,
        linked_entity_type: 'none',
        linked_entity_id: null,
      });
      showToast(lang === 'id' ? 'Transaksi berhasil dicatat' : 'Transaction recorded');
    }
    setTxModalOpen(false);
  }

  function handleSaveTransfer() {
    const amount = Number(trAmount.replace(/[^\d]/g, ''));
    const fee = Number(trFee.replace(/[^\d]/g, '') || '0');
    if (!trFrom || !trTo || trFrom === trTo) {
      showToast(lang === 'id' ? 'Pilih rekening asal dan tujuan yang berbeda' : 'Select different source & target accounts', 'error');
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      showToast(lang === 'id' ? 'Nominal transfer tidak valid' : 'Invalid transfer amount', 'error');
      return;
    }
    addTransfer({
      date: trDate,
      from_account_id: trFrom,
      to_account_id: trTo,
      amount,
      admin_fee: fee,
      notes: trNotes.trim() || 'Transfer antar rekening',
    });
    setTransferOpen(false);
    setTrAmount('');
    setTrNotes('');
    showToast(lang === 'id' ? 'Transfer tercatat (tidak dihitung sebagai pengeluaran)' : 'Transfer recorded');
  }

  async function handleOcrUpload(file: File) {
    setOcrError(null);
    setOcrLoading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Gagal membaca file gambar'));
        reader.readAsDataURL(file);
      });
      const base64 = dataUrl.split(',')[1] || '';
      const expenseCats = db.Categories.filter((c) => c.type === 'expense').map((c) => c.name);
      const res = await fetch('/api/ocr-receipt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType: file.type,
          categories: expenseCats,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Gagal membaca nota.');
      }
      const r = json.result || {};
      setOcrReview({
        merchantName: r.merchantName || '',
        date: r.date || '',
        totalAmount: Number(r.totalAmount) || 0,
        suggestedCategory: r.suggestedCategory || expenseCats[0] || '',
        notes: r.notes || '',
        items: Array.isArray(r.items) ? r.items : [],
        imageDataUrl: dataUrl,
        fileName: file.name,
        mimeType: file.type || 'image/jpeg',
        sizeBytes: file.size,
      });
    } catch (err: unknown) {
      setOcrError(err instanceof Error ? err.message : 'Gagal menjalankan OCR.');
    } finally {
      setOcrLoading(false);
    }
  }

  function applyOcrToTransactionForm() {
    if (!ocrReview) return;
    const docId = addAttachment({
      name: ocrReview.fileName,
      doc_category: 'receipt',
      mime_type: ocrReview.mimeType,
      size_bytes: ocrReview.sizeBytes,
      data_url: ocrReview.imageDataUrl,
      linked_transaction_id: null,
      notes: `Nota OCR: ${ocrReview.merchantName}`,
    });
    const parsedIso = parseDDMMYYYYToISO(ocrReview.date) ?? todayJakartaIsoDate();
    const matchedCat =
      db.Categories.find(
        (c) => c.type === 'expense' && c.name.toLowerCase() === ocrReview.suggestedCategory.toLowerCase()
      ) ?? db.Categories.find((c) => c.type === 'expense');

    setEditingTx(null);
    setTxType('expense');
    setTxDate(parsedIso);
    setTxAmount(String(Math.round(ocrReview.totalAmount)));
    setTxAccountId(db.Accounts[0]?.id ?? '');
    setTxCategoryId(matchedCat?.id ?? '');
    setTxSubcategory(matchedCat?.subcategories[0] ?? '');
    setTxMerchant(ocrReview.merchantName);
    setTxDescription(`Belanja ${ocrReview.merchantName}`);
    setTxNotes(
      ocrReview.items && ocrReview.items.length > 0
        ? ocrReview.items.map((i) => `${i.name} (${i.qty}x)`).join(', ')
        : ocrReview.notes
    );
    setPendingAttachmentId(docId);
    setOcrReview(null);
    setTxModalOpen(true);
    showToast(lang === 'id' ? 'Hasil OCR siap diperiksa sebelum disimpan' : 'OCR ready for review', 'info');
  }

  function handleExportCsv() {
    const header = ['ID', 'Tanggal', 'Tipe', 'Nominal_IDR', 'Rekening', 'Kategori', 'Subkategori', 'Merchant', 'Deskripsi', 'Status'];
    const rows = filteredTx.map((tx) => [
      tx.id,
      formatDateDDMMYYYY(tx.date),
      tx.type,
      String(tx.amount),
      accMap.get(tx.account_id)?.name ?? '',
      catMap.get(tx.category_id)?.name ?? '',
      tx.subcategory,
      `"${(tx.merchant || '').replace(/"/g, '""')}"`,
      `"${(tx.description || '').replace(/"/g, '""')}"`,
      tx.status,
    ]);
    const csv = '\uFEFF' + [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `transaksi-keuangan-${todayJakartaIsoDate()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleCsvFilePick(file: File) {
    setCsvFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const sep = text.includes('\t') ? '\t' : text.includes(';') ? ';' : ',';
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .map((l) => l.split(sep).map((c) => c.replace(/^"|"$/g, '').trim()));
      setCsvRawRows(lines);
    };
    reader.readAsText(file);
  }

  function handleExecuteCsvImport() {
    if (csvRawRows.length < 2) return;
    const validRows: Array<Omit<Transaction, 'id' | 'created_at' | 'updated_at' | 'status'>> = [];
    let dupCount = 0;
    let failedCount = 0;
    const expCatId = db.Categories.find((c) => c.type === 'expense')?.id ?? '';
    const incCatId = db.Categories.find((c) => c.type === 'income')?.id ?? '';

    for (let i = 1; i < csvRawRows.length; i++) {
      const row = csvRawRows[i];
      const rawDate = row[colMap.date] ?? '';
      const rawType = (row[colMap.type] ?? '').toLowerCase();
      const rawAmt = Number((row[colMap.amount] ?? '').replace(/[^\d-]/g, ''));
      const merchant = row[colMap.merchant] ?? 'Impor Bank/CSV';
      const notes = row[colMap.notes] ?? '';

      const isoDate = parseDDMMYYYYToISO(rawDate);
      if (!isoDate || !Number.isFinite(rawAmt) || rawAmt === 0) {
        failedCount++;
        continue;
      }
      const txTypeResolved: TransactionType =
        rawType.includes('in') || rawType.includes('masuk') || rawType.includes('kredit') || rawAmt > 0 && rawType === ''
          ? rawType.includes('out') || rawType.includes('keluar') || rawType.includes('debet')
            ? 'expense'
            : rawType
            ? 'income'
            : 'expense'
          : 'expense';

      const absAmount = Math.abs(Math.round(rawAmt));
      const candidate = {
        date: isoDate,
        type: txTypeResolved,
        amount: absAmount,
        account_id: importAccountId,
        category_id: txTypeResolved === 'income' ? incCatId : expCatId,
        subcategory: '',
        family_member_id: null,
        merchant,
        description: merchant,
        notes,
        attachment_id: null,
        linked_entity_type: 'none' as const,
        linked_entity_id: null,
      };

      if (detectDuplicateTransaction(db, candidate)) {
        dupCount++;
        continue;
      }
      validRows.push(candidate);
    }

    importTransactionsBatch(validRows, csvFileName || 'import.csv', 'csv', dupCount, failedCount);
    setImportOpen(false);
    setCsvRawRows([]);
    showToast(
      `Impor selesai: ${validRows.length} berhasil, ${dupCount} duplikat dilewati, ${failedCount} gagal.`
    );
  }

  return (
    <div className="space-y-6">
      {/* Sub-navigation & Primary Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
          {(
            [
              { key: 'ledger', label: lang === 'id' ? 'Buku Kas' : 'Ledger' },
              { key: 'transfers', label: 'Transfer' },
              { key: 'recurring', label: lang === 'id' ? 'Berulang' : 'Recurring' },
              { key: 'history', label: lang === 'id' ? 'Riwayat Audit' : 'History' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setSubTab(tab.key)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                subTab === tab.key
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap">
            <Camera className="h-4 w-4 text-teal-600" />
            <span>{ocrLoading ? 'Memindai...' : t('scanReceipt', lang)}</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={ocrLoading}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleOcrUpload(file);
                e.currentTarget.value = '';
              }}
            />
          </label>

          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Upload className="h-4 w-4" />
            <span>{t('importData', lang)}</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            <span>{t('exportCsv', lang)}</span>
          </button>

          <button
            type="button"
            onClick={() => setTransferOpen(true)}
            className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-teal-700/30 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 dark:border-teal-700/50 dark:bg-teal-950/60 dark:text-teal-300 whitespace-nowrap"
          >
            Transfer
          </button>

          <button
            type="button"
            onClick={openNewTx}
            className="flex min-h-[38px] items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>{t('quickAddTx', lang)}</span>
          </button>
        </div>
      </div>

      {ocrError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
          {ocrError}
        </div>
      )}

      {subTab === 'ledger' && (
        <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 p-4 dark:border-slate-800">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={lang === 'id' ? 'Cari merchant, catatan, kategori...' : 'Search merchant, notes, category...'}
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | 'income' | 'expense')}
              className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="all">{lang === 'id' ? 'Semua Tipe' : 'All Types'}</option>
              <option value="income">{t('income', lang)}</option>
              <option value="expense">{t('expense', lang)}</option>
            </select>

            <select
              value={accountFilter}
              onChange={(e) => setAccountFilter(e.target.value)}
              className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="all">{lang === 'id' ? 'Semua Rekening' : 'All Accounts'}</option>
              {db.Accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'posted' | 'voided')}
              className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="all">{lang === 'id' ? 'Semua Status' : 'All Status'}</option>
              <option value="posted">{t('posted', lang)}</option>
              <option value="voided">{t('voided', lang)}</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">{lang === 'id' ? 'Tanggal' : 'Date'}</th>
                  <th className="px-4 py-3">{lang === 'id' ? 'Deskripsi & Kategori' : 'Description & Category'}</th>
                  <th className="px-4 py-3">{lang === 'id' ? 'Rekening' : 'Account'}</th>
                  <th className="px-4 py-3 text-right">{lang === 'id' ? 'Nominal' : 'Amount'}</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">{lang === 'id' ? 'Aksi' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredTx.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-500 dark:text-slate-400">
                      {t('noData', lang)}
                    </td>
                  </tr>
                ) : (
                  filteredTx.map((tx) => {
                    const cat = catMap.get(tx.category_id);
                    const acc = accMap.get(tx.account_id);
                    const mem = tx.family_member_id ? memMap.get(tx.family_member_id) : null;
                    const isVoid = tx.status === 'voided';
                    return (
                      <tr
                        key={tx.id}
                        className={`transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40 ${
                          isVoid ? 'opacity-55 line-through' : ''
                        }`}
                      >
                        <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {formatDateDDMMYYYY(tx.date)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {tx.merchant || tx.description}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {cat?.name ?? '-'}
                            {tx.subcategory ? ` · ${tx.subcategory}` : ''}
                            {mem ? ` · ${mem.name}` : ''}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {acc?.name ?? '-'}
                        </td>
                        <td
                          className={`px-4 py-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                            tx.type === 'income'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-700 dark:text-rose-400'
                          }`}
                        >
                          {tx.type === 'income' ? '+' : '-'}
                          {formatIDR(tx.amount, hide)}
                        </td>
                        <td className="px-4 py-3 text-xs whitespace-nowrap">
                          <span
                            className={
                              isVoid
                                ? 'font-medium text-slate-500'
                                : 'font-medium text-teal-700 dark:text-teal-400'
                            }
                          >
                            {isVoid ? t('voided', lang) : t('posted', lang)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {!isVoid && (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditTx(tx)}
                                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                                title={t('edit', lang)}
                              >
                                <Edit3 className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setVoidTarget(tx);
                                  setVoidReason('Koreksi pencatatan');
                                }}
                                className="rounded-md p-1.5 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50"
                                title={t('voidAction', lang)}
                              >
                                <RotateCcw className="h-4 w-4" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'transfers' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                {lang === 'id' ? 'Transfer Antar Rekening' : 'Inter-Account Transfers'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'id'
                  ? 'Sesuai aturan keuangan, transfer tidak dihitung sebagai pemasukan atau pengeluaran.'
                  : 'Transfers are excluded from income and expense reports.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setTransferOpen(true)}
              className="rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
            >
              + Transfer Baru
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 pr-4">{lang === 'id' ? 'Tanggal' : 'Date'}</th>
                  <th className="py-2.5 pr-4">{lang === 'id' ? 'Dari -> Ke' : 'From -> To'}</th>
                  <th className="py-2.5 pr-4 text-right">{lang === 'id' ? 'Nominal' : 'Amount'}</th>
                  <th className="py-2.5 pr-4 text-right">{lang === 'id' ? 'Biaya Admin' : 'Admin Fee'}</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 text-right">{lang === 'id' ? 'Aksi' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {db.Transfers.map((tr) => (
                  <tr key={tr.id} className={tr.status === 'voided' ? 'opacity-50 line-through' : ''}>
                    <td className="py-3 pr-4 font-mono text-xs">{formatDateDDMMYYYY(tr.date)}</td>
                    <td className="py-3 pr-4">
                      <div className="font-medium text-slate-900 dark:text-white">
                        {getAccountLabel(accMap.get(tr.from_account_id))} →{' '}
                        {getAccountLabel(accMap.get(tr.to_account_id))}
                      </div>
                      <div className="text-xs text-slate-500">{tr.notes}</div>
                    </td>
                    <td className="py-3 pr-4 text-right font-mono font-semibold tabular-nums">
                      {formatIDR(tr.amount, hide)}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums">
                      {formatIDR(tr.admin_fee, hide)}
                    </td>
                    <td className="py-3 pr-4 text-xs">{tr.status === 'posted' ? t('posted', lang) : t('voided', lang)}</td>
                    <td className="py-3 text-right">
                      {tr.status === 'posted' && (
                        <button
                          type="button"
                          onClick={() => voidTransfer(tr.id)}
                          className="text-xs font-medium text-rose-600 hover:underline"
                        >
                          Void
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'recurring' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              {lang === 'id' ? 'Transaksi Berulang' : 'Recurring Transactions'}
            </h3>
            <button
              type="button"
              onClick={() => setRecOpen(true)}
              className="rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
            >
              + {lang === 'id' ? 'Tambah Jadwal' : 'Add Schedule'}
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {db.RecurringTransactions.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-4 py-3.5">
                <div>
                  <div className="flex items-center gap-2">
                    <Repeat className="h-4 w-4 text-teal-600" />
                    <span className="font-medium text-slate-900 dark:text-white">{r.title}</span>
                    <span className="text-xs text-slate-500">
                      · {r.frequency} · {r.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'id' ? 'Jatuh tempo berikut' : 'Next due'}: {formatDateDDMMYYYY(r.next_due_date)} ·{' '}
                    {accMap.get(r.account_id)?.name}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm font-semibold tabular-nums">
                    {r.type === 'income' ? '+' : '-'}
                    {formatIDR(r.amount, hide)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      executeRecurring(r.id);
                      showToast(lang === 'id' ? 'Transaksi berulang diposting ke buku kas' : 'Recurring transaction posted');
                    }}
                    className="rounded-lg border border-teal-700/40 px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-50 dark:text-teal-400 dark:hover:bg-teal-950/50"
                  >
                    {lang === 'id' ? 'Catat Sekarang' : 'Post Now'}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleRecurringStatus(r.id)}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                  >
                    {r.status === 'active' ? 'Pause' : 'Activate'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'history' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center gap-2">
            <History className="h-4 w-4 text-slate-500" />
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              {lang === 'id' ? 'Riwayat Perubahan Transaksi & Transfer' : 'Transaction & Transfer Change Log'}
            </h3>
          </div>
          <div className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
            {txHistory.map((log) => (
              <div key={log.id} className="flex items-center justify-between gap-4 py-2.5">
                <div>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{log.action.toUpperCase()}</span>{' '}
                  <span className="text-slate-600 dark:text-slate-300">· {log.summary}</span>
                </div>
                <span className="font-mono text-slate-400 whitespace-nowrap">
                  {formatDateDDMMYYYY(log.created_at)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Create/Edit Transaction Modal */}
      {txModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              {editingTx ? (lang === 'id' ? 'Ubah Transaksi' : 'Edit Transaction') : t('quickAddTx', lang)}
            </h3>

            {duplicateWarning && (
              <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200">
                <p>{duplicateWarning}</p>
                <button
                  type="button"
                  onClick={() => handleSaveTransaction(true)}
                  className="mt-2 font-semibold underline"
                >
                  {lang === 'id' ? 'Simpan Tetap' : 'Save Anyway'}
                </button>
              </div>
            )}

            <div className="mt-4 space-y-3.5 text-sm">
              <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                {(['expense', 'income'] as const).map((tp) => (
                  <button
                    key={tp}
                    type="button"
                    onClick={() => {
                      setTxType(tp);
                      const firstCat = db.Categories.find((c) => c.type === tp);
                      setTxCategoryId(firstCat?.id ?? '');
                      setTxSubcategory(firstCat?.subcategories[0] ?? '');
                    }}
                    className={`rounded-md py-2 text-xs font-semibold transition-colors ${
                      txType === tp
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {t(tp, lang)}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    {lang === 'id' ? 'Tanggal' : 'Date'}
                  </label>
                  <input
                    type="date"
                    value={txDate}
                    onChange={(e) => setTxDate(e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    {lang === 'id' ? 'Nominal (IDR)' : 'Amount (IDR)'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={txAmount}
                    onChange={(e) => setTxAmount(e.target.value)}
                    placeholder="50000"
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    {lang === 'id' ? 'Rekening' : 'Account'}
                  </label>
                  <select
                    value={txAccountId}
                    onChange={(e) => setTxAccountId(e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                  >
                    {db.Accounts.filter((a) => a.status === 'active').map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    {lang === 'id' ? 'Kategori' : 'Category'}
                  </label>
                  <select
                    value={txCategoryId}
                    onChange={(e) => {
                      setTxCategoryId(e.target.value);
                      const c = catMap.get(e.target.value);
                      setTxSubcategory(c?.subcategories[0] ?? '');
                    }}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                  >
                    {db.Categories.filter((c) => c.type === txType).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    {lang === 'id' ? 'Subkategori' : 'Subcategory'}
                  </label>
                  <select
                    value={txSubcategory}
                    onChange={(e) => setTxSubcategory(e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="">-</option>
                    {(catMap.get(txCategoryId)?.subcategories ?? []).map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    {lang === 'id' ? 'Anggota Keluarga' : 'Family Member'}
                  </label>
                  <select
                    value={txMemberId}
                    onChange={(e) => setTxMemberId(e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="">{lang === 'id' ? 'Umum / Pribadi' : 'General / Personal'}</option>
                    {db.FamilyMembers.filter((m) => m.status === 'active').map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {lang === 'id' ? 'Toko / Pihak Terkait' : 'Merchant / Counterparty'}
                </label>
                <input
                  type="text"
                  value={txMerchant}
                  onChange={(e) => setTxMerchant(e.target.value)}
                  placeholder="Indomaret, PLN, PT Nusantara..."
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {lang === 'id' ? 'Deskripsi & Catatan' : 'Description & Notes'}
                </label>
                <input
                  type="text"
                  value={txDescription}
                  onChange={(e) => setTxDescription(e.target.value)}
                  placeholder={lang === 'id' ? 'Ringkasan transaksi' : 'Transaction summary'}
                  className="mb-2 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
                <textarea
                  rows={2}
                  value={txNotes}
                  onChange={(e) => setTxNotes(e.target.value)}
                  placeholder={lang === 'id' ? 'Catatan tambahan (opsional)' : 'Additional notes (optional)'}
                  className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setTxModalOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300"
              >
                {t('cancel', lang)}
              </button>
              <button
                type="button"
                onClick={() => handleSaveTransaction(false)}
                className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
              >
                {t('save', lang)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Transfer Modal */}
      {transferOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-base font-bold">Transfer Antar Rekening</h3>
            <div className="mt-4 space-y-3 text-sm">
              <input
                type="date"
                value={trDate}
                onChange={(e) => setTrDate(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
              />
              <select
                value={trFrom}
                onChange={(e) => setTrFrom(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
              >
                {db.Accounts.filter((a) => a.status === 'active').map((a) => (
                  <option key={a.id} value={a.id}>
                    Dari: {a.name}
                  </option>
                ))}
              </select>
              <select
                value={trTo}
                onChange={(e) => setTrTo(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
              >
                {db.Accounts.filter((a) => a.status === 'active').map((a) => (
                  <option key={a.id} value={a.id}>
                    Ke: {a.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                value={trAmount}
                onChange={(e) => setTrAmount(e.target.value)}
                placeholder="Nominal transfer (IDR)"
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="number"
                min={0}
                value={trFee}
                onChange={(e) => setTrFee(e.target.value)}
                placeholder="Biaya admin (IDR, opsional)"
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="text"
                value={trNotes}
                onChange={(e) => setTrNotes(e.target.value)}
                placeholder="Catatan transfer"
                className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setTransferOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700"
              >
                {t('cancel', lang)}
              </button>
              <button
                type="button"
                onClick={handleSaveTransfer}
                className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white"
              >
                {t('save', lang)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* OCR Review Modal (Owner must confirm before saving) */}
      {ocrReview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              {lang === 'id' ? 'Periksa Hasil Scan Nota (OCR)' : 'Review Scanned Receipt (OCR)'}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {lang === 'id'
                ? 'Hasil OCR tidak langsung disimpan. Periksa data dan konfirmasi untuk melanjutkan ke formulir transaksi.'
                : 'OCR data requires your review before posting to the ledger.'}
            </p>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <img
                src={ocrReview.imageDataUrl}
                alt="Preview Nota"
                className="max-h-56 w-full rounded-lg border border-slate-200 object-contain dark:border-slate-700"
              />
              <div className="space-y-2.5 text-sm">
                <div>
                  <label className="text-xs text-slate-500">Toko / Merchant</label>
                  <input
                    type="text"
                    value={ocrReview.merchantName}
                    onChange={(e) => setOcrReview({ ...ocrReview, merchantName: e.target.value })}
                    className="mt-0.5 h-9 w-full rounded-lg border border-slate-200 px-2.5 dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-500">Tanggal (DD/MM/YYYY)</label>
                  <input
                    type="text"
                    value={ocrReview.date}
                    onChange={(e) => setOcrReview({ ...ocrReview, date: e.target.value })}
                    className="mt-0.5 h-9 w-full rounded-lg border border-slate-200 px-2.5 font-mono dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-500">Total (IDR)</label>
                  <input
                    type="number"
                    value={ocrReview.totalAmount}
                    onChange={(e) => setOcrReview({ ...ocrReview, totalAmount: Number(e.target.value) })}
                    className="mt-0.5 h-9 w-full rounded-lg border border-slate-200 px-2.5 font-mono dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-500">Saran Kategori</label>
                  <input
                    type="text"
                    value={ocrReview.suggestedCategory}
                    onChange={(e) => setOcrReview({ ...ocrReview, suggestedCategory: e.target.value })}
                    className="mt-0.5 h-9 w-full rounded-lg border border-slate-200 px-2.5 dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setOcrReview(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700"
              >
                {t('cancel', lang)}
              </button>
              <button
                type="button"
                onClick={applyOcrToTransactionForm}
                className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
              >
                {lang === 'id' ? 'Gunakan & Simpan Foto Nota' : 'Use & Save Receipt Photo'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CSV Import Modal */}
      {importOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-base font-bold">
              {lang === 'id' ? 'Impor Mutasi Bank / CSV / Excel' : 'Import Bank Statement / CSV'}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              {lang === 'id'
                ? 'Integrasi bank & e-wallet dilakukan melalui impor mutasi CSV/TSV tanpa meminta PIN, OTP, atau password.'
                : 'Import transactions via CSV/TSV without banking credentials.'}
            </p>
            <div className="mt-4 space-y-3 text-sm">
              <input
                type="file"
                accept=".csv,.tsv,.txt"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleCsvFilePick(f);
                }}
                className="block w-full text-xs"
              />
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">Rekening Tujuan Impor</label>
                <select
                  value={importAccountId}
                  onChange={(e) => setImportAccountId(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
                >
                  {db.Accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              {csvRawRows.length > 0 && (
                <div className="space-y-3 rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                  <p className="text-xs font-semibold">
                    Pemetaan Kolom ({csvRawRows.length - 1} baris data terdeteksi)
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
                    {(['date', 'type', 'amount', 'merchant', 'notes'] as const).map((field) => (
                      <label key={field} className="block">
                        <span className="capitalize text-slate-500">{field}</span>
                        <select
                          value={colMap[field]}
                          onChange={(e) => setColMap({ ...colMap, [field]: Number(e.target.value) })}
                          className="mt-1 h-8 w-full rounded border border-slate-200 px-2 dark:border-slate-700 dark:bg-slate-800"
                        >
                          {csvRawRows[0].map((colName, idx) => (
                            <option key={idx} value={idx}>
                              {colName || `Kolom ${idx + 1}`}
                            </option>
                          ))}
                        </select>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700"
              >
                {t('cancel', lang)}
              </button>
              <button
                type="button"
                disabled={csvRawRows.length < 2}
                onClick={handleExecuteCsvImport}
                className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {lang === 'id' ? 'Validasi & Impor' : 'Validate & Import'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Recurring Modal */}
      {recOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-base font-bold">Tambah Transaksi Berulang</h3>
            <div className="mt-4 space-y-3 text-sm">
              <input
                type="text"
                placeholder="Nama tagihan / pendapatan rutin"
                value={recTitle}
                onChange={(e) => setRecTitle(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={recType}
                  onChange={(e) => setRecType(e.target.value as TransactionType)}
                  className="h-10 rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="expense">{t('expense', lang)}</option>
                  <option value="income">{t('income', lang)}</option>
                </select>
                <select
                  value={recFreq}
                  onChange={(e) => setRecFreq(e.target.value as 'weekly' | 'monthly' | 'yearly')}
                  className="h-10 rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="weekly">Mingguan</option>
                  <option value="monthly">Bulanan</option>
                  <option value="yearly">Tahunan</option>
                </select>
              </div>
              <input
                type="number"
                placeholder="Nominal (IDR)"
                value={recAmount}
                onChange={(e) => setRecAmount(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono dark:border-slate-700 dark:bg-slate-800"
              />
              <select
                value={recAccount}
                onChange={(e) => setRecAccount(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
              >
                {db.Accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
              <select
                value={recCat}
                onChange={(e) => setRecCat(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
              >
                {db.Categories.filter((c) => c.type === recType).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={recNextDate}
                onChange={(e) => setRecNextDate(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setRecOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700"
              >
                {t('cancel', lang)}
              </button>
              <button
                type="button"
                onClick={() => {
                  const amt = Number(recAmount);
                  if (!recTitle.trim() || !amt) return;
                  addRecurring({
                    title: recTitle.trim(),
                    type: recType,
                    amount: amt,
                    account_id: recAccount,
                    category_id: recCat,
                    subcategory: '',
                    frequency: recFreq,
                    next_due_date: recNextDate,
                    last_run_date: null,
                    notes: '',
                    status: 'active',
                  });
                  setRecOpen(false);
                  setRecTitle('');
                  setRecAmount('');
                  showToast('Jadwal transaksi berulang ditambahkan');
                }}
                className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white"
              >
                {t('save', lang)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Void Confirmation Modal */}
      <ConfirmModal
        open={Boolean(voidTarget)}
        title={lang === 'id' ? 'Batalkan (Void) Transaksi?' : 'Void Transaction?'}
        description={
          voidTarget
            ? `Transaksi "${voidTarget.merchant}" sebesar ${formatIDR(voidTarget.amount, hide)} akan ditandai Void (tidak dihapus) dan saldo rekening otomatis disesuaikan. Alasan: ${voidReason}`
            : ''
        }
        confirmLabel={t('voidAction', lang)}
        cancelLabel={t('cancel', lang)}
        variant="danger"
        onCancel={() => setVoidTarget(null)}
        onConfirm={() => {
          if (voidTarget) {
            voidTransaction(voidTarget.id, voidReason);
            showToast(lang === 'id' ? 'Transaksi di-void dengan jejak audit' : 'Transaction voided');
          }
          setVoidTarget(null);
        }}
      />
    </div>
  );
};
