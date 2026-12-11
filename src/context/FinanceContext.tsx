import React, { createContext, useContext, useEffect, useState, useCallback, useMemo, useRef } from 'react';
import {
  Account,
  AttachmentDoc,
  AuditLog,
  Budget,
  Category,
  Debt,
  EmergencyFundEntry,
  FamilyMember,
  FinanceDatabase,
  FinancialEvent,
  LanguageCode,
  ModuleKey,
  Profile,
  Receivable,
  RecurringTransaction,
  SavingsGoal,
  ThemeMode,
  Transaction,
  Transfer,
  WishlistItem,
} from '../types/finance';
import { createInitialDatabase } from '../data/initialStore';
import { generateUuid, hashPinSimple, nowIsoJakarta, todayJakartaIsoDate } from '../utils/formatters';
import { buildLiveSystemAlerts, computeAccountBalance, dispatchH3BrowserNotifications } from '../utils/financeEngine';
import { verifyBiometricCredential } from '../utils/webauthn';

const STORAGE_KEY = 'pfm_v2_database_store';

interface FinanceContextValue {
  db: FinanceDatabase;
  activeModule: ModuleKey;
  setActiveModule: (mod: ModuleKey) => void;
  profile: Profile;
  lang: LanguageCode;
  theme: ThemeMode;
  isLocked: boolean;
  unlockWithPin: (pin: string) => boolean;
  unlockWithBiometric: () => Promise<{ ok: boolean; error?: string }>;
  lockNow: () => void;
  syncStatus: 'idle' | 'syncing' | 'error';
  syncPushToGas: (silent?: boolean) => Promise<{ ok: boolean; error?: string }>;
  syncPullFromGas: () => Promise<{ ok: boolean; snapshot?: FinanceDatabase; syncedAt?: string; error?: string }>;
  applyPulledDatabase: (remoteDb: FinanceDatabase) => void;
  toast: { message: string; type: 'success' | 'error' | 'info' } | null;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;

  // Profile & Settings
  updateProfile: (patch: Partial<Profile>, logSummary?: string) => void;
  setLanguage: (lang: LanguageCode) => void;
  setThemeMode: (theme: ThemeMode) => void;
  toggleHideBalances: () => void;

  // Transactions & Transfers
  addTransaction: (tx: Omit<Transaction, 'id' | 'created_at' | 'updated_at' | 'status'>) => string;
  updateTransaction: (id: string, patch: Partial<Transaction>) => void;
  voidTransaction: (id: string, reason: string) => void;
  addTransfer: (tr: Omit<Transfer, 'id' | 'created_at' | 'updated_at' | 'status'>) => string;
  voidTransfer: (id: string) => void;

  // Recurring Transactions
  addRecurring: (rec: Omit<RecurringTransaction, 'id' | 'created_at' | 'updated_at'>) => void;
  toggleRecurringStatus: (id: string) => void;
  executeRecurring: (id: string) => void;

  // Accounts
  addAccount: (acc: Omit<Account, 'id' | 'created_at' | 'updated_at'>) => void;
  updateAccount: (id: string, patch: Partial<Account>) => void;
  reconcileAccount: (accountId: string, actualBalance: number, notes: string) => void;

  // Categories
  addCategory: (cat: Omit<Category, 'id' | 'created_at' | 'updated_at'>) => void;
  updateCategory: (id: string, patch: Partial<Category>) => void;

  // Budgets
  addBudget: (b: Omit<Budget, 'id' | 'created_at' | 'updated_at' | 'status'>) => void;
  updateBudget: (id: string, patch: Partial<Budget>) => void;
  copyBudgetsFromPeriod: (fromPeriod: string, toPeriod: string) => number;

  // Savings
  addSavingsGoal: (g: Omit<SavingsGoal, 'id' | 'created_at' | 'updated_at'>) => void;
  recordSavingsContribution: (params: {
    goalId: string;
    date: string;
    direction: 'deposit' | 'withdraw';
    amount: number;
    accountId: string | null;
    notes: string;
  }) => void;
  toggleSavingsAchieved: (goalId: string) => void;

  // Emergency Fund
  recordEmergencyFund: (params: {
    date: string;
    direction: 'deposit' | 'withdraw';
    amount: number;
    accountId: string;
    targetMonths: 3 | 6 | 9 | 12;
    notes: string;
  }) => void;
  updateEmergencyTargetMonths: (months: 3 | 6 | 9 | 12) => void;

  // Debts & Receivables
  addDebt: (d: Omit<Debt, 'id' | 'created_at' | 'updated_at' | 'status'>) => void;
  recordDebtPayment: (params: {
    debtId: string;
    date: string;
    amount: number;
    accountId: string;
    notes: string;
  }) => void;
  addReceivable: (r: Omit<Receivable, 'id' | 'created_at' | 'updated_at' | 'status'>) => void;
  recordReceivablePayment: (params: {
    receivableId: string;
    date: string;
    amount: number;
    accountId: string;
    notes: string;
  }) => void;

  // Wishlist
  addWishlistItem: (w: Omit<WishlistItem, 'id' | 'created_at' | 'updated_at'>) => void;
  updateWishlistItem: (id: string, patch: Partial<WishlistItem>) => void;

  // Family
  addFamilyMember: (m: Omit<FamilyMember, 'id' | 'created_at' | 'updated_at'>) => void;
  updateFamilyMember: (id: string, patch: Partial<FamilyMember>) => void;

  // Calendar Events
  addFinancialEvent: (ev: Omit<FinancialEvent, 'id' | 'created_at' | 'updated_at'>) => void;
  toggleEventStatus: (id: string) => void;
  deleteFinancialEvent: (id: string) => void;

  // Documents
  addAttachment: (doc: Omit<AttachmentDoc, 'id' | 'created_at' | 'updated_at' | 'status'>) => string;
  deleteAttachment: (id: string) => void;

  // Import / Backup / Restore
  importTransactionsBatch: (
    rows: Array<Omit<Transaction, 'id' | 'created_at' | 'updated_at' | 'status'>>,
    sourceName: string,
    fileType: 'csv' | 'excel_tsv' | 'json',
    duplicateSkipped: number,
    failedCount: number
  ) => void;
  createBackupSnapshot: (type: 'daily' | 'manual' | 'pre_migration', notes: string) => string;
  restoreDatabaseFromJson: (jsonText: string) => { ok: boolean; error?: string };
  resetDemoDatabase: () => void;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

function loadInitialDb(): FinanceDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as FinanceDatabase;
      if (parsed && Array.isArray(parsed.Accounts) && Array.isArray(parsed.Transactions)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to initial seed
  }
  return createInitialDatabase();
}

function makeAudit(
  entity: string,
  entityId: string,
  action: AuditLog['action'],
  summary: string
): AuditLog {
  const now = nowIsoJakarta();
  return {
    id: generateUuid(),
    created_at: now,
    updated_at: now,
    status: 'logged',
    entity,
    entity_id: entityId,
    action,
    summary,
    actor: 'Owner',
  };
}

export const FinanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<FinanceDatabase>(loadInitialDb);
  const [activeModule, setActiveModule] = useState<ModuleKey>('dashboard');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  const profile = db.Profiles[0];
  const lang = profile?.language ?? 'id';
  const theme = profile?.theme ?? 'light';

  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'error'>('idle');
  const skipNextAutoSyncRef = useRef(true);

  const hasSecurityLock = Boolean(
    (profile?.pin_enabled && profile?.pin_hash) ||
      (profile?.biometric_enabled && profile?.biometric_credential_id)
  );

  const [isLocked, setIsLocked] = useState<boolean>(() =>
    Boolean(
      (profile?.pin_enabled && profile?.pin_hash) ||
        (profile?.biometric_enabled && profile?.biometric_credential_id)
    )
  );

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Ignore quota exceeded on giant attachments
    }
  }, [db]);

  // Apply light/dark theme to <html>
  useEffect(() => {
    const root = document.documentElement;
    const apply = (mode: 'light' | 'dark') => {
      if (mode === 'dark') root.classList.add('dark');
      else root.classList.remove('dark');
    };
    if (theme === 'auto') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      apply(mq.matches ? 'dark' : 'light');
      const handler = (e: MediaQueryListEvent) => apply(e.matches ? 'dark' : 'light');
      mq.addEventListener('change', handler);
      return () => mq.removeEventListener('change', handler);
    } else {
      apply(theme);
    }
  }, [theme]);

  // Auto-lock inactivity timer
  useEffect(() => {
    if (!hasSecurityLock || isLocked) return;
    const minutes = Math.max(1, profile?.auto_lock_minutes || 5);
    let timer = setTimeout(() => setIsLocked(true), minutes * 60 * 1000);
    const resetTimer = () => {
      clearTimeout(timer);
      timer = setTimeout(() => setIsLocked(true), minutes * 60 * 1000);
    };
    window.addEventListener('pointerdown', resetTimer);
    window.addEventListener('keydown', resetTimer);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pointerdown', resetTimer);
      window.removeEventListener('keydown', resetTimer);
    };
  }, [hasSecurityLock, profile?.auto_lock_minutes, isLocked]);

  // H-3 & due-date browser notifications
  useEffect(() => {
    if (isLocked || !profile?.h3_notifications_enabled) return;
    const alerts = buildLiveSystemAlerts(db);
    dispatchH3BrowserNotifications(alerts, true);
  }, [db, isLocked, profile?.h3_notifications_enabled]);

  const unlockWithPin = useCallback(
    (pin: string) => {
      if (!profile?.pin_hash) {
        setIsLocked(false);
        return true;
      }
      if (hashPinSimple(pin) === profile.pin_hash) {
        setIsLocked(false);
        return true;
      }
      return false;
    },
    [profile?.pin_hash]
  );

  const unlockWithBiometric = useCallback(async () => {
    if (!profile?.biometric_credential_id) {
      return { ok: false, error: 'Kredensial biometrik belum terdaftar di perangkat ini.' };
    }
    try {
      const verified = await verifyBiometricCredential(profile.biometric_credential_id);
      if (verified) {
        setIsLocked(false);
        return { ok: true };
      }
      return { ok: false, error: 'Verifikasi biometrik gagal.' };
    } catch (err: unknown) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Verifikasi biometrik dibatalkan atau tidak tersedia.',
      };
    }
  }, [profile?.biometric_credential_id]);

  const lockNow = useCallback(() => {
    if (hasSecurityLock) {
      setIsLocked(true);
    }
  }, [hasSecurityLock]);

  const syncPushToGas = useCallback(
    async (silent = false): Promise<{ ok: boolean; error?: string }> => {
      const targetUrl = profile?.gas_webapp_url?.trim();
      if (!targetUrl || !targetUrl.startsWith('https://script.google.com/macros/')) {
        const msg = 'URL Web App Google Apps Script belum valid.';
        if (!silent) showToast(msg, 'error');
        return { ok: false, error: msg };
      }
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const msg = 'Perangkat sedang offline. Sinkronisasi ditunda.';
        if (!silent) showToast(msg, 'error');
        return { ok: false, error: msg };
      }

      setSyncStatus('syncing');
      try {
        const syncedAt = nowIsoJakarta();
        const res = await fetch('/api/gas-proxy', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: targetUrl,
            method: 'POST',
            payload: {
              action: 'sync_push',
              schema_version: db.schema_version,
              pushed_at: syncedAt,
              snapshot: db,
            },
          }),
        });
        const json = await res.json();
        if (!res.ok || !json.ok || json.data?.ok === false) {
          const errMsg =
            json.data?.error ||
            json.error ||
            (json.data?.rawText
              ? 'Endpoint Apps Script belum menggunakan kode Sync Push/Pull terbaru.'
              : 'Gagal mengirim data ke Google Apps Script.');
          throw new Error(errMsg);
        }

        skipNextAutoSyncRef.current = true;
        setDb((prev) => ({
          ...prev,
          Profiles: prev.Profiles.map((p, idx) =>
            idx === 0 ? { ...p, last_synced_at: syncedAt, updated_at: syncedAt } : p
          ),
        }));
        setSyncStatus('idle');
        if (!silent) showToast('Snapshot database berhasil dikirim ke Google Apps Script');
        return { ok: true };
      } catch (err: unknown) {
        setSyncStatus('error');
        const msg = err instanceof Error ? err.message : 'Gagal sinkronisasi ke cloud.';
        if (!silent) showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [db, profile?.gas_webapp_url, showToast]
  );

  const syncPullFromGas = useCallback(async (): Promise<{
    ok: boolean;
    snapshot?: FinanceDatabase;
    syncedAt?: string;
    error?: string;
  }> => {
    const targetUrl = profile?.gas_webapp_url?.trim();
    if (!targetUrl || !targetUrl.startsWith('https://script.google.com/macros/')) {
      return { ok: false, error: 'URL Web App Google Apps Script belum valid.' };
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return { ok: false, error: 'Perangkat sedang offline. Sambungkan internet untuk menarik data.' };
    }

    setSyncStatus('syncing');
    try {
      const pullUrl = `${targetUrl}${targetUrl.includes('?') ? '&' : '?'}action=sync_pull`;
      const res = await fetch('/api/gas-proxy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: pullUrl, method: 'GET' }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok || json.data?.ok === false) {
        throw new Error(json.data?.error || json.error || 'Gagal menarik snapshot dari Google Apps Script.');
      }

      const snapshot = json.data?.snapshot as FinanceDatabase | undefined;
      if (!snapshot || !Array.isArray(snapshot.Accounts) || !Array.isArray(snapshot.Transactions)) {
        throw new Error(
          json.data?.message || 'Belum ada snapshot cloud tersimpan di Google Drive, atau kode GAS perlu diperbarui.'
        );
      }

      setSyncStatus('idle');
      return { ok: true, snapshot, syncedAt: json.data?.synced_at || nowIsoJakarta() };
    } catch (err: unknown) {
      setSyncStatus('error');
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Gagal menarik data dari cloud.',
      };
    }
  }, [profile?.gas_webapp_url]);

  const applyPulledDatabase = useCallback((remoteDb: FinanceDatabase) => {
    const now = nowIsoJakarta();
    skipNextAutoSyncRef.current = true;
    setDb((prev) => {
      const localProf = prev.Profiles[0];
      const remoteProf = remoteDb.Profiles?.[0] || localProf;
      const mergedProfiles = [
        {
          ...remoteProf,
          biometric_enabled: localProf?.biometric_enabled ?? false,
          biometric_credential_id: localProf?.biometric_credential_id ?? '',
          last_synced_at: now,
          updated_at: now,
        },
        ...(remoteDb.Profiles?.slice(1) || []),
      ];
      return {
        ...createInitialDatabase(),
        ...remoteDb,
        Profiles: mergedProfiles,
        AuditLogs: [
          makeAudit('System', 'sync_pull', 'restore', 'Sinkronisasi dua arah: tarik snapshot dari Google Apps Script'),
          ...(remoteDb.AuditLogs || []),
        ],
      };
    });
  }, []);

  // Debounced auto-sync to Google Apps Script when enabled
  useEffect(() => {
    if (skipNextAutoSyncRef.current) {
      skipNextAutoSyncRef.current = false;
      return;
    }
    if (!profile?.auto_sync_gas || !profile?.gas_webapp_url || isLocked) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;

    const timer = setTimeout(() => {
      void syncPushToGas(true);
    }, 2500);
    return () => clearTimeout(timer);
  }, [db, profile?.auto_sync_gas, profile?.gas_webapp_url, isLocked, syncPushToGas]);

  const updateProfile = useCallback((patch: Partial<Profile>, logSummary?: string) => {
    const now = nowIsoJakarta();
    setDb((prev) => ({
      ...prev,
      Profiles: prev.Profiles.map((p, idx) => (idx === 0 ? { ...p, ...patch, updated_at: now } : p)),
      AuditLogs: logSummary
        ? [makeAudit('Profiles', prev.Profiles[0]?.id ?? 'prof', 'update', logSummary), ...prev.AuditLogs]
        : prev.AuditLogs,
    }));
  }, []);

  const setLanguage = useCallback((language: LanguageCode) => {
    updateProfile({ language });
  }, [updateProfile]);

  const setThemeMode = useCallback((nextTheme: ThemeMode) => {
    updateProfile({ theme: nextTheme });
  }, [updateProfile]);

  const toggleHideBalances = useCallback(() => {
    updateProfile({ hide_balances: !profile?.hide_balances });
  }, [profile?.hide_balances, updateProfile]);

  const addTransaction = useCallback(
    (tx: Omit<Transaction, 'id' | 'created_at' | 'updated_at' | 'status'>) => {
      const id = generateUuid();
      const now = nowIsoJakarta();
      const safeAmount = Math.max(1, Math.round(tx.amount));
      const newTx: Transaction = {
        ...tx,
        id,
        amount: safeAmount,
        created_at: now,
        updated_at: now,
        status: 'posted',
      };
      setDb((prev) => ({
        ...prev,
        Transactions: [newTx, ...prev.Transactions],
        AuditLogs: [
          makeAudit(
            'Transactions',
            id,
            'create',
            `${tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran'} Rp ${safeAmount.toLocaleString('id-ID')} (${tx.merchant || tx.description})`
          ),
          ...prev.AuditLogs,
        ],
      }));
      return id;
    },
    []
  );

  const updateTransaction = useCallback((id: string, patch: Partial<Transaction>) => {
    const now = nowIsoJakarta();
    setDb((prev) => ({
      ...prev,
      Transactions: prev.Transactions.map((tx) =>
        tx.id === id
          ? {
              ...tx,
              ...patch,
              amount: patch.amount !== undefined ? Math.max(1, Math.round(patch.amount)) : tx.amount,
              updated_at: now,
            }
          : tx
      ),
      AuditLogs: [makeAudit('Transactions', id, 'update', `Perubahan data transaksi ${id.slice(0, 8)}`), ...prev.AuditLogs],
    }));
  }, []);

  const voidTransaction = useCallback((id: string, reason: string) => {
    const now = nowIsoJakarta();
    setDb((prev) => ({
      ...prev,
      Transactions: prev.Transactions.map((tx) =>
        tx.id === id ? { ...tx, status: 'voided', void_reason: reason || 'Koreksi pemilik', updated_at: now } : tx
      ),
      AuditLogs: [
        makeAudit('Transactions', id, 'void', `Void transaksi ${id.slice(0, 8)}: ${reason || 'Koreksi pemilik'}`),
        ...prev.AuditLogs,
      ],
    }));
  }, []);

  const addTransfer = useCallback(
    (tr: Omit<Transfer, 'id' | 'created_at' | 'updated_at' | 'status'>) => {
      const id = generateUuid();
      const now = nowIsoJakarta();
      const safeAmount = Math.max(1, Math.round(tr.amount));
      const safeFee = Math.max(0, Math.round(tr.admin_fee || 0));
      const newTr: Transfer = {
        ...tr,
        id,
        amount: safeAmount,
        admin_fee: safeFee,
        created_at: now,
        updated_at: now,
        status: 'posted',
      };
      setDb((prev) => ({
        ...prev,
        Transfers: [newTr, ...prev.Transfers],
        AuditLogs: [
          makeAudit('Transfers', id, 'create', `Transfer antar rekening Rp ${safeAmount.toLocaleString('id-ID')}`),
          ...prev.AuditLogs,
        ],
      }));
      return id;
    },
    []
  );

  const voidTransfer = useCallback((id: string) => {
    const now = nowIsoJakarta();
    setDb((prev) => ({
      ...prev,
      Transfers: prev.Transfers.map((tr) => (tr.id === id ? { ...tr, status: 'voided', updated_at: now } : tr)),
      AuditLogs: [makeAudit('Transfers', id, 'void', `Void transfer ${id.slice(0, 8)}`), ...prev.AuditLogs],
    }));
  }, []);

  const addRecurring = useCallback((rec: Omit<RecurringTransaction, 'id' | 'created_at' | 'updated_at'>) => {
    const id = generateUuid();
    const now = nowIsoJakarta();
    setDb((prev) => ({
      ...prev,
      RecurringTransactions: [
        { ...rec, id, amount: Math.max(1, Math.round(rec.amount)), created_at: now, updated_at: now },
        ...prev.RecurringTransactions,
      ],
      AuditLogs: [makeAudit('RecurringTransactions', id, 'create', `Jadwal berulang: ${rec.title}`), ...prev.AuditLogs],
    }));
  }, []);

  const toggleRecurringStatus = useCallback((id: string) => {
    const now = nowIsoJakarta();
    setDb((prev) => ({
      ...prev,
      RecurringTransactions: prev.RecurringTransactions.map((r) =>
        r.id === id ? { ...r, status: r.status === 'active' ? 'paused' : 'active', updated_at: now } : r
      ),
    }));
  }, []);

  const executeRecurring = useCallback((id: string) => {
    const now = nowIsoJakarta();
    const today = todayJakartaIsoDate();
    setDb((prev) => {
      const rec = prev.RecurringTransactions.find((r) => r.id === id);
      if (!rec) return prev;
      const txId = generateUuid();
      const newTx: Transaction = {
        id: txId,
        created_at: now,
        updated_at: now,
        status: 'posted',
        date: today,
        type: rec.type,
        amount: rec.amount,
        account_id: rec.account_id,
        category_id: rec.category_id,
        subcategory: rec.subcategory,
        family_member_id: null,
        merchant: rec.title,
        description: `Transaksi berulang: ${rec.title}`,
        notes: rec.notes,
        attachment_id: null,
        linked_entity_type: 'recurring',
        linked_entity_id: rec.id,
      };
      const d = new Date(`${rec.next_due_date}T00:00:00`);
      if (rec.frequency === 'weekly') d.setDate(d.getDate() + 7);
      else if (rec.frequency === 'yearly') d.setFullYear(d.getFullYear() + 1);
      else d.setMonth(d.getMonth() + 1);
      const nextDue = d.toISOString().slice(0, 10);

      return {
        ...prev,
        Transactions: [newTx, ...prev.Transactions],
        RecurringTransactions: prev.RecurringTransactions.map((r) =>
          r.id === id ? { ...r, last_run_date: today, next_due_date: nextDue, updated_at: now } : r
        ),
        AuditLogs: [
          makeAudit('RecurringTransactions', id, 'create', `Eksekusi berulang ${rec.title} -> Transaksi ${txId.slice(0, 8)}`),
          ...prev.AuditLogs,
        ],
      };
    });
  }, []);

  const addAccount = useCallback((acc: Omit<Account, 'id' | 'created_at' | 'updated_at'>) => {
    const id = generateUuid();
    const now = nowIsoJakarta();
    setDb((prev) => ({
      ...prev,
      Accounts: [
        ...prev.Accounts,
        { ...acc, id, initial_balance: Math.round(acc.initial_balance), created_at: now, updated_at: now },
      ],
      AuditLogs: [makeAudit('Accounts', id, 'create', `Rekening baru: ${acc.name}`), ...prev.AuditLogs],
    }));
  }, []);

  const updateAccount = useCallback((id: string, patch: Partial<Account>) => {
    const now = nowIsoJakarta();
    setDb((prev) => ({
      ...prev,
      Accounts: prev.Accounts.map((a) => (a.id === id ? { ...a, ...patch, updated_at: now } : a)),
      AuditLogs: [makeAudit('Accounts', id, 'update', `Perbarui rekening ${id.slice(0, 8)}`), ...prev.AuditLogs],
    }));
  }, []);

  const reconcileAccount = useCallback((accountId: string, actualBalance: number, notes: string) => {
    const now = nowIsoJakarta();
    const today = todayJakartaIsoDate();
    setDb((prev) => {
      const current = computeAccountBalance(prev, accountId);
      const diff = Math.round(actualBalance) - current;
      if (diff === 0) return prev;
      const txId = generateUuid();
      const fallbackCat =
        diff > 0
          ? prev.Categories.find((c) => c.type === 'income')?.id ?? ''
          : prev.Categories.find((c) => c.type === 'expense')?.id ?? '';
      const adjTx: Transaction = {
        id: txId,
        created_at: now,
        updated_at: now,
        status: 'posted',
        date: today,
        type: diff > 0 ? 'income' : 'expense',
        amount: Math.abs(diff),
        account_id: accountId,
        category_id: fallbackCat,
        subcategory: 'Rekonsiliasi',
        family_member_id: null,
        merchant: 'Penyesuaian Rekonsiliasi',
        description: `Rekonsiliasi saldo rekening (${diff > 0 ? '+' : '-'}${Math.abs(diff).toLocaleString('id-ID')})`,
        notes: notes || 'Penyesuaian saldo aktual terhadap catatan sistem',
        attachment_id: null,
        linked_entity_type: 'reconciliation',
        linked_entity_id: accountId,
      };
      return {
        ...prev,
        Transactions: [adjTx, ...prev.Transactions],
        AuditLogs: [
          makeAudit(
            'Accounts',
            accountId,
            'reconcile',
            `Rekonsiliasi saldo menjadi Rp ${Math.round(actualBalance).toLocaleString('id-ID')}`
          ),
          ...prev.AuditLogs,
        ],
      };
    });
  }, []);

  const addCategory = useCallback((cat: Omit<Category, 'id' | 'created_at' | 'updated_at'>) => {
    const id = generateUuid();
    const now = nowIsoJakarta();
    setDb((prev) => ({
      ...prev,
      Categories: [...prev.Categories, { ...cat, id, created_at: now, updated_at: now }],
      AuditLogs: [makeAudit('Categories', id, 'create', `Kategori baru: ${cat.name}`), ...prev.AuditLogs],
    }));
  }, []);

  const updateCategory = useCallback((id: string, patch: Partial<Category>) => {
    const now = nowIsoJakarta();
    setDb((prev) => ({
      ...prev,
      Categories: prev.Categories.map((c) => (c.id === id ? { ...c, ...patch, updated_at: now } : c)),
      AuditLogs: [makeAudit('Categories', id, 'update', `Ubah kategori ${id.slice(0, 8)}`), ...prev.AuditLogs],
    }));
  }, []);

  const addBudget = useCallback((b: Omit<Budget, 'id' | 'created_at' | 'updated_at' | 'status'>) => {
    const id = generateUuid();
    const now = nowIsoJakarta();
    setDb((prev) => ({
      ...prev,
      Budgets: [
        { ...b, id, amount_limit: Math.max(1, Math.round(b.amount_limit)), created_at: now, updated_at: now, status: 'active' },
        ...prev.Budgets,
      ],
      AuditLogs: [makeAudit('Budgets', id, 'create', `Anggaran periode ${b.period_key}`), ...prev.AuditLogs],
    }));
  }, []);

  const updateBudget = useCallback((id: string, patch: Partial<Budget>) => {
    const now = nowIsoJakarta();
    setDb((prev) => ({
      ...prev,
      Budgets: prev.Budgets.map((b) => (b.id === id ? { ...b, ...patch, updated_at: now } : b)),
      AuditLogs: [makeAudit('Budgets', id, 'update', `Ubah anggaran ${id.slice(0, 8)}`), ...prev.AuditLogs],
    }));
  }, []);

  const copyBudgetsFromPeriod = useCallback((fromPeriod: string, toPeriod: string) => {
    let copied = 0;
    const now = nowIsoJakarta();
    setDb((prev) => {
      const source = prev.Budgets.filter((b) => b.period_key === fromPeriod && b.status === 'active');
      const existingCats = new Set(
        prev.Budgets.filter((b) => b.period_key === toPeriod && b.status === 'active').map(
          (b) => `${b.category_id}-${b.subcategory}-${b.family_member_id ?? ''}`
        )
      );
      const newItems: Budget[] = [];
      for (const s of source) {
        const key = `${s.category_id}-${s.subcategory}-${s.family_member_id ?? ''}`;
        if (existingCats.has(key)) continue;
        newItems.push({
          ...s,
          id: generateUuid(),
          period_key: toPeriod,
          created_at: now,
          updated_at: now,
        });
      }
      copied = newItems.length;
      if (copied === 0) return prev;
      return {
        ...prev,
        Budgets: [...newItems, ...prev.Budgets],
        AuditLogs: [
          makeAudit('Budgets', toPeriod, 'create', `Salin ${copied} anggaran dari ${fromPeriod} ke ${toPeriod}`),
          ...prev.AuditLogs,
        ],
      };
    });
    return copied;
  }, []);

  const addSavingsGoal = useCallback((g: Omit<SavingsGoal, 'id' | 'created_at' | 'updated_at'>) => {
    const id = generateUuid();
    const now = nowIsoJakarta();
    setDb((prev) => ({
      ...prev,
      SavingsGoals: [
        { ...g, id, target_amount: Math.max(1, Math.round(g.target_amount)), created_at: now, updated_at: now },
        ...prev.SavingsGoals,
      ],
      AuditLogs: [makeAudit('SavingsGoals', id, 'create', `Target tabungan: ${g.name}`), ...prev.AuditLogs],
    }));
  }, []);

  const recordSavingsContribution = useCallback(
    (params: {
      goalId: string;
      date: string;
      direction: 'deposit' | 'withdraw';
      amount: number;
      accountId: string | null;
      notes: string;
    }) => {
      const id = generateUuid();
      const now = nowIsoJakarta();
      const safeAmount = Math.max(1, Math.round(params.amount));
      setDb((prev) => ({
        ...prev,
        SavingsContributions: [
          {
            id,
            created_at: now,
            updated_at: now,
            status: 'posted',
            goal_id: params.goalId,
            date: params.date,
            direction: params.direction,
            amount: safeAmount,
            account_id: params.accountId,
            transaction_id: null,
            notes: params.notes,
          },
          ...prev.SavingsContributions,
        ],
        AuditLogs: [
          makeAudit(
            'SavingsContributions',
            id,
            'create',
            `${params.direction === 'deposit' ? 'Setoran' : 'Penarikan'} tabungan Rp ${safeAmount.toLocaleString('id-ID')}`
          ),
          ...prev.AuditLogs,
        ],
      }));
    },
    []
  );

  const toggleSavingsAchieved = useCallback((goalId: string) => {
    const now = nowIsoJakarta();
    setDb((prev) => ({
      ...prev,
      SavingsGoals: prev.SavingsGoals.map((g) =>
        g.id === goalId ? { ...g, status: g.status === 'achieved' ? 'active' : 'achieved', updated_at: now } : g
      ),
    }));
  }, []);

  const recordEmergencyFund = useCallback(
    (params: {
      date: string;
      direction: 'deposit' | 'withdraw';
      amount: number;
      accountId: string;
      targetMonths: 3 | 6 | 9 | 12;
      notes: string;
    }) => {
      const id = generateUuid();
      const now = nowIsoJakarta();
      const safeAmount = Math.max(1, Math.round(params.amount));
      const entry: EmergencyFundEntry = {
        id,
        created_at: now,
        updated_at: now,
        status: 'posted',
        date: params.date,
        direction: params.direction,
        amount: safeAmount,
        account_id: params.accountId,
        transaction_id: null,
        target_months: params.targetMonths,
        notes: params.notes,
      };
      setDb((prev) => ({
        ...prev,
        EmergencyFunds: [...prev.EmergencyFunds, entry],
        AuditLogs: [
          makeAudit(
            'EmergencyFunds',
            id,
            'create',
            `${params.direction === 'deposit' ? 'Tambah' : 'Gunakan'} dana darurat Rp ${safeAmount.toLocaleString('id-ID')}`
          ),
          ...prev.AuditLogs,
        ],
      }));
    },
    []
  );

  const updateEmergencyTargetMonths = useCallback((months: 3 | 6 | 9 | 12) => {
    const now = nowIsoJakarta();
    setDb((prev) => ({
      ...prev,
      EmergencyFunds: prev.EmergencyFunds.map((e, i) =>
        i === prev.EmergencyFunds.length - 1 ? { ...e, target_months: months, updated_at: now } : e
      ),
    }));
  }, []);

  const addDebt = useCallback((d: Omit<Debt, 'id' | 'created_at' | 'updated_at' | 'status'>) => {
    const id = generateUuid();
    const now = nowIsoJakarta();
    setDb((prev) => ({
      ...prev,
      Debts: [
        { ...d, id, initial_amount: Math.max(1, Math.round(d.initial_amount)), created_at: now, updated_at: now, status: 'unpaid' },
        ...prev.Debts,
      ],
      AuditLogs: [makeAudit('Debts', id, 'create', `Catat utang: ${d.title} (${d.lender_name})`), ...prev.AuditLogs],
    }));
  }, []);

  const recordDebtPayment = useCallback(
    (params: { debtId: string; date: string; amount: number; accountId: string; notes: string }) => {
      const now = nowIsoJakarta();
      const safeAmount = Math.max(1, Math.round(params.amount));
      const payId = generateUuid();
      const txId = generateUuid();
      setDb((prev) => {
        const debt = prev.Debts.find((d) => d.id === params.debtId);
        if (!debt) return prev;
        const paidBefore = prev.DebtPayments.filter((p) => p.status === 'posted' && p.debt_id === debt.id).reduce(
          (s, p) => s + p.amount,
          0
        );
        const isPaidOff = paidBefore + safeAmount >= debt.initial_amount;
        const isLate = params.date > debt.due_date;
        const debtCatId =
          prev.Categories.find((c) => c.id === 'cat-exp-debt')?.id ??
          prev.Categories.find((c) => c.type === 'expense')?.id ??
          '';

        const linkedTx: Transaction = {
          id: txId,
          created_at: now,
          updated_at: now,
          status: 'posted',
          date: params.date,
          type: 'expense',
          amount: safeAmount,
          account_id: params.accountId,
          category_id: debtCatId,
          subcategory: isPaidOff ? 'Pelunasan Utang' : 'Cicilan Pinjaman',
          family_member_id: null,
          merchant: debt.lender_name,
          description: `Pembayaran utang: ${debt.title}`,
          notes: params.notes,
          attachment_id: null,
          linked_entity_type: 'debt_payment',
          linked_entity_id: payId,
        };

        return {
          ...prev,
          Transactions: [linkedTx, ...prev.Transactions],
          DebtPayments: [
            {
              id: payId,
              created_at: now,
              updated_at: now,
              status: 'posted',
              debt_id: debt.id,
              date: params.date,
              amount: safeAmount,
              account_id: params.accountId,
              transaction_id: txId,
              is_late: isLate,
              notes: params.notes,
            },
            ...prev.DebtPayments,
          ],
          Debts: prev.Debts.map((d) =>
            d.id === debt.id ? { ...d, status: isPaidOff ? 'paid' : 'unpaid', updated_at: now } : d
          ),
          AuditLogs: [
            makeAudit('DebtPayments', payId, 'create', `Bayar utang ${debt.title} Rp ${safeAmount.toLocaleString('id-ID')} (1x kas)`),
            ...prev.AuditLogs,
          ],
        };
      });
    },
    []
  );

  const addReceivable = useCallback((r: Omit<Receivable, 'id' | 'created_at' | 'updated_at' | 'status'>) => {
    const id = generateUuid();
    const now = nowIsoJakarta();
    setDb((prev) => ({
      ...prev,
      Receivables: [
        { ...r, id, initial_amount: Math.max(1, Math.round(r.initial_amount)), created_at: now, updated_at: now, status: 'unpaid' },
        ...prev.Receivables,
      ],
      AuditLogs: [makeAudit('Receivables', id, 'create', `Catat piutang: ${r.title} (${r.borrower_name})`), ...prev.AuditLogs],
    }));
  }, []);

  const recordReceivablePayment = useCallback(
    (params: { receivableId: string; date: string; amount: number; accountId: string; notes: string }) => {
      const now = nowIsoJakarta();
      const safeAmount = Math.max(1, Math.round(params.amount));
      const payId = generateUuid();
      const txId = generateUuid();
      setDb((prev) => {
        const rec = prev.Receivables.find((r) => r.id === params.receivableId);
        if (!rec) return prev;
        const paidBefore = prev.ReceivablePayments.filter(
          (p) => p.status === 'posted' && p.receivable_id === rec.id
        ).reduce((s, p) => s + p.amount, 0);
        const isPaidOff = paidBefore + safeAmount >= rec.initial_amount;
        const isLate = params.date > rec.due_date;
        const incCatId = prev.Categories.find((c) => c.type === 'income')?.id ?? '';

        const linkedTx: Transaction = {
          id: txId,
          created_at: now,
          updated_at: now,
          status: 'posted',
          date: params.date,
          type: 'income',
          amount: safeAmount,
          account_id: params.accountId,
          category_id: incCatId,
          subcategory: 'Penerimaan Piutang',
          family_member_id: null,
          merchant: rec.borrower_name,
          description: `Penerimaan piutang: ${rec.title}`,
          notes: params.notes,
          attachment_id: null,
          linked_entity_type: 'receivable_payment',
          linked_entity_id: payId,
        };

        return {
          ...prev,
          Transactions: [linkedTx, ...prev.Transactions],
          ReceivablePayments: [
            {
              id: payId,
              created_at: now,
              updated_at: now,
              status: 'posted',
              receivable_id: rec.id,
              date: params.date,
              amount: safeAmount,
              account_id: params.accountId,
              transaction_id: txId,
              is_late: isLate,
              notes: params.notes,
            },
            ...prev.ReceivablePayments,
          ],
          Receivables: prev.Receivables.map((r) =>
            r.id === rec.id ? { ...r, status: isPaidOff ? 'paid' : 'unpaid', updated_at: now } : r
          ),
          AuditLogs: [
            makeAudit(
              'ReceivablePayments',
              payId,
              'create',
              `Terima piutang ${rec.title} Rp ${safeAmount.toLocaleString('id-ID')} (1x kas)`
            ),
            ...prev.AuditLogs,
          ],
        };
      });
    },
    []
  );

  const addWishlistItem = useCallback((w: Omit<WishlistItem, 'id' | 'created_at' | 'updated_at'>) => {
    const id = generateUuid();
    const now = nowIsoJakarta();
    setDb((prev) => ({
      ...prev,
      Wishlists: [
        { ...w, id, estimated_price: Math.max(1, Math.round(w.estimated_price)), created_at: now, updated_at: now },
        ...prev.Wishlists,
      ],
      AuditLogs: [makeAudit('Wishlists', id, 'create', `Wishlist baru: ${w.name}`), ...prev.AuditLogs],
    }));
  }, []);

  const updateWishlistItem = useCallback((id: string, patch: Partial<WishlistItem>) => {
    const now = nowIsoJakarta();
    setDb((prev) => ({
      ...prev,
      Wishlists: prev.Wishlists.map((w) => (w.id === id ? { ...w, ...patch, updated_at: now } : w)),
      AuditLogs: [makeAudit('Wishlists', id, 'update', `Perbarui wishlist ${id.slice(0, 8)}`), ...prev.AuditLogs],
    }));
  }, []);

  const addFamilyMember = useCallback((m: Omit<FamilyMember, 'id' | 'created_at' | 'updated_at'>) => {
    const id = generateUuid();
    const now = nowIsoJakarta();
    setDb((prev) => ({
      ...prev,
      FamilyMembers: [...prev.FamilyMembers, { ...m, id, created_at: now, updated_at: now }],
      AuditLogs: [makeAudit('FamilyMembers', id, 'create', `Tambah anggota keluarga: ${m.name}`), ...prev.AuditLogs],
    }));
  }, []);

  const updateFamilyMember = useCallback((id: string, patch: Partial<FamilyMember>) => {
    const now = nowIsoJakarta();
    setDb((prev) => ({
      ...prev,
      FamilyMembers: prev.FamilyMembers.map((m) => (m.id === id ? { ...m, ...patch, updated_at: now } : m)),
      AuditLogs: [makeAudit('FamilyMembers', id, 'update', `Ubah anggota keluarga ${id.slice(0, 8)}`), ...prev.AuditLogs],
    }));
  }, []);

  const addFinancialEvent = useCallback((ev: Omit<FinancialEvent, 'id' | 'created_at' | 'updated_at'>) => {
    const id = generateUuid();
    const now = nowIsoJakarta();
    setDb((prev) => ({
      ...prev,
      FinancialEvents: [{ ...ev, id, created_at: now, updated_at: now }, ...prev.FinancialEvents],
      AuditLogs: [makeAudit('FinancialEvents', id, 'create', `Agenda kalender: ${ev.title}`), ...prev.AuditLogs],
    }));
  }, []);

  const toggleEventStatus = useCallback((id: string) => {
    const now = nowIsoJakarta();
    setDb((prev) => ({
      ...prev,
      FinancialEvents: prev.FinancialEvents.map((e) =>
        e.id === id ? { ...e, status: e.status === 'completed' ? 'pending' : 'completed', updated_at: now } : e
      ),
    }));
  }, []);

  const deleteFinancialEvent = useCallback((id: string) => {
    setDb((prev) => ({
      ...prev,
      FinancialEvents: prev.FinancialEvents.filter((e) => e.id !== id),
      AuditLogs: [makeAudit('FinancialEvents', id, 'delete', `Hapus agenda ${id.slice(0, 8)}`), ...prev.AuditLogs],
    }));
  }, []);

  const addAttachment = useCallback(
    (doc: Omit<AttachmentDoc, 'id' | 'created_at' | 'updated_at' | 'status'>) => {
      const id = generateUuid();
      const now = nowIsoJakarta();
      setDb((prev) => ({
        ...prev,
        Attachments: [{ ...doc, id, created_at: now, updated_at: now, status: 'active' }, ...prev.Attachments],
        AuditLogs: [makeAudit('Attachments', id, 'create', `Unggah dokumen: ${doc.name}`), ...prev.AuditLogs],
      }));
      return id;
    },
    []
  );

  const deleteAttachment = useCallback((id: string) => {
    const now = nowIsoJakarta();
    setDb((prev) => ({
      ...prev,
      Attachments: prev.Attachments.map((d) => (d.id === id ? { ...d, status: 'deleted', updated_at: now } : d)),
      AuditLogs: [makeAudit('Attachments', id, 'delete', `Hapus dokumen ${id.slice(0, 8)}`), ...prev.AuditLogs],
    }));
  }, []);

  const importTransactionsBatch = useCallback(
    (
      rows: Array<Omit<Transaction, 'id' | 'created_at' | 'updated_at' | 'status'>>,
      sourceName: string,
      fileType: 'csv' | 'excel_tsv' | 'json',
      duplicateSkipped: number,
      failedCount: number
    ) => {
      const now = nowIsoJakarta();
      const importId = generateUuid();
      const newTxs: Transaction[] = rows.map((r) => ({
        ...r,
        id: generateUuid(),
        amount: Math.max(1, Math.round(r.amount)),
        created_at: now,
        updated_at: now,
        status: 'posted',
      }));
      setDb((prev) => ({
        ...prev,
        Transactions: [...newTxs, ...prev.Transactions],
        ImportLogs: [
          {
            id: importId,
            created_at: now,
            updated_at: now,
            status: failedCount > 0 ? 'partial' : 'completed',
            source_name: sourceName,
            file_type: fileType,
            success_count: newTxs.length,
            failed_count: failedCount,
            duplicate_skipped: duplicateSkipped,
            notes: `Impor ${newTxs.length} transaksi valid, ${duplicateSkipped} duplikat dilewati`,
          },
          ...prev.ImportLogs,
        ],
        AuditLogs: [
          makeAudit('ImportLogs', importId, 'import', `Impor ${newTxs.length} transaksi dari ${sourceName}`),
          ...prev.AuditLogs,
        ],
      }));
    },
    []
  );

  const createBackupSnapshot = useCallback(
    (type: 'daily' | 'manual' | 'pre_migration', notes: string) => {
      const now = nowIsoJakarta();
      const backupId = generateUuid();
      const json = JSON.stringify(db, null, 2);
      const sizeKb = Math.max(1, Math.round(json.length / 1024));
      const totalRecords =
        db.Transactions.length +
        db.Transfers.length +
        db.Accounts.length +
        db.Budgets.length +
        db.Debts.length +
        db.Receivables.length +
        db.SavingsGoals.length;

      setDb((prev) => ({
        ...prev,
        BackupLogs: [
          {
            id: backupId,
            created_at: now,
            updated_at: now,
            status: 'completed',
            backup_type: type,
            record_count: totalRecords,
            size_kb: sizeKb,
            notes,
          },
          ...prev.BackupLogs,
        ],
        AuditLogs: [makeAudit('BackupLogs', backupId, 'backup', `Backup ${type} (${sizeKb} KB)`), ...prev.AuditLogs],
      }));
      return json;
    },
    [db]
  );

  const restoreDatabaseFromJson = useCallback((jsonText: string) => {
    try {
      const parsed = JSON.parse(jsonText) as FinanceDatabase;
      const requiredKeys: Array<keyof FinanceDatabase> = [
        'Profiles',
        'Accounts',
        'Categories',
        'Transactions',
        'Transfers',
        'Budgets',
        'Debts',
        'Receivables',
      ];
      for (const k of requiredKeys) {
        if (!Array.isArray(parsed[k])) {
          return { ok: false, error: `Struktur backup tidak valid: sheet ${k} hilang.` };
        }
      }
      const now = nowIsoJakarta();
      setDb({
        ...createInitialDatabase(),
        ...parsed,
        AuditLogs: [makeAudit('System', 'restore', 'restore', 'Pemulihan database dari file backup JSON'), ...(parsed.AuditLogs || [])],
        BackupLogs: [
          {
            id: generateUuid(),
            created_at: now,
            updated_at: now,
            status: 'completed',
            backup_type: 'pre_migration',
            record_count: parsed.Transactions.length,
            size_kb: Math.round(jsonText.length / 1024),
            notes: 'Restorasi data berhasil divalidasi',
          },
          ...(parsed.BackupLogs || []),
        ],
      });
      return { ok: true };
    } catch {
      return { ok: false, error: 'File JSON rusak atau format tidak dikenali.' };
    }
  }, []);

  const resetDemoDatabase = useCallback(() => {
    const fresh = createInitialDatabase();
    setDb(fresh);
  }, []);

  const value = useMemo<FinanceContextValue>(
    () => ({
      db,
      activeModule,
      setActiveModule,
      profile,
      lang,
      theme,
      isLocked,
      unlockWithPin,
      unlockWithBiometric,
      lockNow,
      syncStatus,
      syncPushToGas,
      syncPullFromGas,
      applyPulledDatabase,
      toast,
      showToast,
      updateProfile,
      setLanguage,
      setThemeMode,
      toggleHideBalances,
      addTransaction,
      updateTransaction,
      voidTransaction,
      addTransfer,
      voidTransfer,
      addRecurring,
      toggleRecurringStatus,
      executeRecurring,
      addAccount,
      updateAccount,
      reconcileAccount,
      addCategory,
      updateCategory,
      addBudget,
      updateBudget,
      copyBudgetsFromPeriod,
      addSavingsGoal,
      recordSavingsContribution,
      toggleSavingsAchieved,
      recordEmergencyFund,
      updateEmergencyTargetMonths,
      addDebt,
      recordDebtPayment,
      addReceivable,
      recordReceivablePayment,
      addWishlistItem,
      updateWishlistItem,
      addFamilyMember,
      updateFamilyMember,
      addFinancialEvent,
      toggleEventStatus,
      deleteFinancialEvent,
      addAttachment,
      deleteAttachment,
      importTransactionsBatch,
      createBackupSnapshot,
      restoreDatabaseFromJson,
      resetDemoDatabase,
    }),
    [
      db,
      activeModule,
      profile,
      lang,
      theme,
      isLocked,
      unlockWithPin,
      unlockWithBiometric,
      lockNow,
      syncStatus,
      syncPushToGas,
      syncPullFromGas,
      applyPulledDatabase,
      toast,
      showToast,
      updateProfile,
      setLanguage,
      setThemeMode,
      toggleHideBalances,
      addTransaction,
      updateTransaction,
      voidTransaction,
      addTransfer,
      voidTransfer,
      addRecurring,
      toggleRecurringStatus,
      executeRecurring,
      addAccount,
      updateAccount,
      reconcileAccount,
      addCategory,
      updateCategory,
      addBudget,
      updateBudget,
      copyBudgetsFromPeriod,
      addSavingsGoal,
      recordSavingsContribution,
      toggleSavingsAchieved,
      recordEmergencyFund,
      updateEmergencyTargetMonths,
      addDebt,
      recordDebtPayment,
      addReceivable,
      recordReceivablePayment,
      addWishlistItem,
      updateWishlistItem,
      addFamilyMember,
      updateFamilyMember,
      addFinancialEvent,
      toggleEventStatus,
      deleteFinancialEvent,
      addAttachment,
      deleteAttachment,
      importTransactionsBatch,
      createBackupSnapshot,
      restoreDatabaseFromJson,
      resetDemoDatabase,
    ]
  );

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
};

export function useFinance() {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error('useFinance must be used inside FinanceProvider');
  return ctx;
}
