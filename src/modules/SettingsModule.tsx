import React, { useState } from 'react';
import { Code2, Download, RefreshCw, Shield, Upload } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { BudgetRuleBucket, CategoryType, LanguageCode, ThemeMode } from '../types/finance';
import { formatDateDDMMYYYY, hashPinSimple, todayJakartaIsoDate } from '../utils/formatters';
import { ConfirmModal } from '../components/ConfirmModal';

const GAS_STAGE_4_TO_7_CODE = `// =========================================================================
// PERSONAL FINANCE MANAGER — MODULAR GOOGLE APPS SCRIPT (TAHAP 4 s.d. 7)
// File: services/FinanceDomainServices.gs & controllers/WebAppRouter.gs
// Zona Waktu: Asia/Jakarta | Mata Uang: IDR | Single Source of Truth
// =========================================================================

/**
 * TAHAP 4: MODUL KEUANGAN (Transaksi, Rekening, Anggaran, Tabungan, Dana Darurat, Utang/Piutang)
 */
var FinanceDomainService = {
  recordTransaction: function(payload) {
    var lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      var amount = Math.round(Number(payload.amount));
      if (!amount || amount <= 0) throw new Error('Nominal transaksi harus bilangan bulat positif.');
      var id = Utilities.getUuid();
      var now = new Date();
      var row = [
        id, payload.date, payload.type, amount, payload.account_id,
        payload.category_id, payload.subcategory || '', payload.family_member_id || '',
        payload.merchant || '', payload.description || '', payload.notes || '',
        payload.attachment_id || '', payload.linked_entity_type || 'none',
        payload.linked_entity_id || '', 'posted', now, now
      ];
      SpreadsheetService.appendRow('Transactions', row);
      AuditService.log('Transactions', id, 'create', 'Catat transaksi Rp ' + amount);
      return { ok: true, id: id };
    } finally {
      lock.releaseLock();
    }
  },

  voidTransaction: function(txId, reason) {
    var lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      SpreadsheetService.updateStatusByUuid('Transactions', txId, 'voided', reason);
      AuditService.log('Transactions', txId, 'void', 'Void transaksi: ' + (reason || 'Koreksi'));
      return { ok: true };
    } finally {
      lock.releaseLock();
    }
  },

  recordTransfer: function(payload) {
    var lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      if (payload.from_account_id === payload.to_account_id) {
        throw new Error('Rekening asal dan tujuan harus berbeda.');
      }
      var amount = Math.round(Number(payload.amount));
      var fee = Math.round(Number(payload.admin_fee || 0));
      var id = Utilities.getUuid();
      SpreadsheetService.appendRow('Transfers', [
        id, payload.date, payload.from_account_id, payload.to_account_id,
        amount, fee, payload.notes || '', 'posted', new Date(), new Date()
      ]);
      AuditService.log('Transfers', id, 'create', 'Transfer antar rekening Rp ' + amount);
      return { ok: true, id: id };
    } finally {
      lock.releaseLock();
    }
  },

  recordDebtPaymentSingleSource: function(payload) {
    // Menjamin pembayaran utang dicatat 1x di Transactions + 1x di DebtPayments
    var lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      var txRes = this.recordTransaction({
        date: payload.date,
        type: 'expense',
        amount: payload.amount,
        account_id: payload.account_id,
        category_id: payload.debt_category_id,
        subcategory: 'Pembayaran Utang',
        merchant: payload.lender_name,
        description: 'Pembayaran Utang: ' + payload.title,
        linked_entity_type: 'debt_payment',
        linked_entity_id: payload.debt_id
      });
      var payId = Utilities.getUuid();
      SpreadsheetService.appendRow('DebtPayments', [
        payId, payload.debt_id, payload.date, Math.round(payload.amount),
        payload.account_id, txRes.id, payload.is_late ? 'YES' : 'NO',
        payload.notes || '', 'posted', new Date(), new Date()
      ]);
      return { ok: true, paymentId: payId, transactionId: txRes.id };
    } finally {
      lock.releaseLock();
    }
  }
};

/**
 * TAHAP 5 & 6: LAPORAN, BACKUP DRIVE, & PENCARIAN GLOBAL
 */
var ReportAndBackupService = {
  runManualBackupToDrive: function(type) {
    var props = PropertiesService.getScriptProperties();
    var dbId = props.getProperty('DATABASE_ID');
    var backupFolderId = props.getProperty('BACKUP_FOLDER_ID');
    if (!dbId || !backupFolderId) throw new Error('Database Builder belum dijalankan.');

    var ssFile = DriveApp.getFileById(dbId);
    var stamp = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMMdd_HHmmss');
    var copy = ssFile.makeCopy('Backup_' + (type || 'Manual') + '_' + stamp, DriveApp.getFolderById(backupFolderId));
    var logId = Utilities.getUuid();
    SpreadsheetService.appendRow('BackupLogs', [
      logId, type || 'manual', copy.getId(), copy.getUrl(), new Date(), 'completed'
    ]);
    return { ok: true, fileId: copy.getId(), url: copy.getUrl() };
  }
};

/**
 * TAHAP 7: ENDPOINT WEB APP + PENGUJIAN INTEGRITAS
 */
function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) || 'health';
  if (action === 'health') {
    return ContentService.createTextOutput(JSON.stringify({
      ok: true,
      app: 'Personal Finance Manager GAS Backend',
      schemaVersion: PropertiesService.getScriptProperties().getProperty('DATABASE_SCHEMA_VERSION') || '2.0.0',
      timezone: 'Asia/Jakarta'
    })).setMimeType(ContentService.MimeType.JSON);
  }
  return HtmlService.createTemplateFromFile('frontend/Index').evaluate()
    .setTitle('Personal Finance Manager')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (body.action === 'backup') {
      return ContentService.createTextOutput(JSON.stringify(ReportAndBackupService.runManualBackupToDrive('manual')))
        .setMimeType(ContentService.MimeType.JSON);
    }
    return ContentService.createTextOutput(JSON.stringify({ ok: true, receivedAction: body.action || 'ping' }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}`;

export const SettingsModule: React.FC = () => {
  const {
    db,
    lang,
    profile,
    updateProfile,
    setLanguage,
    setThemeMode,
    addCategory,
    createBackupSnapshot,
    restoreDatabaseFromJson,
    resetDemoDatabase,
    showToast,
  } = useFinance();

  const [ownerName, setOwnerName] = useState(profile.owner_name);
  const [householdName, setHouseholdName] = useState(profile.household_name);
  const [gasUrl, setGasUrl] = useState(profile.gas_webapp_url);
  const [gasTestOutput, setGasTestOutput] = useState<string | null>(null);
  const [gasTesting, setGasTesting] = useState(false);

  // PIN management
  const [newPin, setNewPin] = useState('');
  const [autoLockMin, setAutoLockMin] = useState(String(profile.auto_lock_minutes || 5));

  // New Category
  const [catName, setCatName] = useState('');
  const [catType, setCatType] = useState<CategoryType>('expense');
  const [catBucket, setCatBucket] = useState<BudgetRuleBucket>('needs');
  const [catSubs, setCatSubs] = useState('');

  // Restore confirm
  const [pendingRestoreJson, setPendingRestoreJson] = useState<string | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [showGasCode, setShowGasCode] = useState(false);

  function handleDownloadBackup() {
    const json = createBackupSnapshot('manual', 'Backup manual JSON oleh pemilik');
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pfm-backup-${todayJakartaIsoDate()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup JSON berhasil diunduh');
  }

  async function testGasConnection() {
    setGasTesting(true);
    setGasTestOutput(null);
    try {
      const targetUrl = gasUrl.trim();
      updateProfile({ gas_webapp_url: targetUrl }, 'Perbarui URL Web App Google Apps Script');
      const res = await fetch('/api/gas-proxy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: `${targetUrl}${targetUrl.includes('?') ? '&' : '?'}action=health`,
          method: 'GET',
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal terhubung');
      setGasTestOutput(JSON.stringify(json, null, 2));
      showToast('Koneksi ke Google Apps Script berhasil diuji', 'info');
    } catch (err: unknown) {
      setGasTestOutput(err instanceof Error ? err.message : 'Gagal menghubungi endpoint');
    } finally {
      setGasTesting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Profile & Preferences */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-display text-sm font-semibold">Profil & Preferensi Tampilan</h3>
          <div className="mt-4 space-y-3 text-sm">
            <div>
              <label className="text-xs text-slate-500">Nama Pemilik</label>
              <input
                type="text"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="text-xs text-slate-500">Nama Keluarga / Rumah Tangga</label>
              <input
                type="text"
                value={householdName}
                onChange={(e) => setHouseholdName(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-500">Bahasa</label>
                <select
                  value={lang}
                  onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="id">Bahasa Indonesia</option>
                  <option value="en">English</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-500">Tema</label>
                <select
                  value={profile.theme}
                  onChange={(e) => setThemeMode(e.target.value as ThemeMode)}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="auto">Otomatis (Sistem)</option>
                  <option value="light">Terang (Light)</option>
                  <option value="dark">Gelap (Dark)</option>
                </select>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                updateProfile({ owner_name: ownerName.trim(), household_name: householdName.trim() }, 'Perbarui profil');
                showToast('Profil disimpan');
              }}
              className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
            >
              Simpan Profil
            </button>
          </div>
        </div>

        {/* Security & PIN */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-teal-600" />
            <h3 className="font-display text-sm font-semibold">Keamanan & Pengunci Tampilan</h3>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            PIN merupakan pengunci tampilan lokal di perangkat dan tidak menggantikan autentikasi pemilik.
          </p>
          <div className="mt-4 space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span>Status PIN Aplikasi</span>
              <span className="font-mono text-xs font-semibold">
                {profile.pin_enabled ? 'Aktif' : 'Nonaktif'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="password"
                maxLength={6}
                placeholder="PIN baru (4-6 digit)"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                className="h-10 rounded-lg border border-slate-200 px-3 font-mono dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="number"
                min={1}
                max={60}
                value={autoLockMin}
                onChange={(e) => setAutoLockMin(e.target.value)}
                placeholder="Auto-lock (menit)"
                className="h-10 rounded-lg border border-slate-200 px-3 font-mono dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  if (newPin.length < 4) {
                    showToast('PIN minimal 4 digit angka', 'error');
                    return;
                  }
                  updateProfile(
                    {
                      pin_enabled: true,
                      pin_hash: hashPinSimple(newPin),
                      auto_lock_minutes: Math.max(1, Number(autoLockMin) || 5),
                    },
                    'Aktifkan PIN pengunci tampilan'
                  );
                  setNewPin('');
                  showToast('PIN keamanan diaktifkan');
                }}
                className="rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white"
              >
                Aktifkan / Ubah PIN
              </button>
              {profile.pin_enabled && (
                <button
                  type="button"
                  onClick={() => {
                    updateProfile({ pin_enabled: false, pin_hash: '' }, 'Nonaktifkan PIN');
                    showToast('PIN dinonaktifkan');
                  }}
                  className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium dark:border-slate-700"
                >
                  Nonaktifkan PIN
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Category Manager */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="font-display text-sm font-semibold">Pengaturan Kategori & Subkategori</h3>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-5">
          <input
            type="text"
            placeholder="Nama kategori"
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            className="h-10 rounded-lg border border-slate-200 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
          <select
            value={catType}
            onChange={(e) => setCatType(e.target.value as CategoryType)}
            className="h-10 rounded-lg border border-slate-200 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="expense">Pengeluaran</option>
            <option value="income">Pemasukan</option>
          </select>
          <select
            value={catBucket}
            onChange={(e) => setCatBucket(e.target.value as BudgetRuleBucket)}
            className="h-10 rounded-lg border border-slate-200 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="needs">50% Kebutuhan</option>
            <option value="wants">30% Keinginan</option>
            <option value="savings">20% Tabungan</option>
          </select>
          <input
            type="text"
            placeholder="Subkategori (pisah koma)"
            value={catSubs}
            onChange={(e) => setCatSubs(e.target.value)}
            className="h-10 rounded-lg border border-slate-200 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
          <button
            type="button"
            onClick={() => {
              if (!catName.trim()) return;
              addCategory({
                name: catName.trim(),
                type: catType,
                bucket_50_30_20: catBucket,
                subcategories: catSubs
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean),
                status: 'active',
              });
              setCatName('');
              setCatSubs('');
              showToast('Kategori baru ditambahkan');
            }}
            className="h-10 rounded-lg bg-teal-700 text-xs font-semibold text-white hover:bg-teal-800"
          >
            + Tambah Kategori
          </button>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {db.Categories.map((c) => (
            <div key={c.id} className="rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-800">
              <div className="font-semibold text-slate-900 dark:text-white">{c.name}</div>
              <div className="text-slate-500">
                {c.type} · {c.bucket_50_30_20}
              </div>
              <div className="mt-1 truncate text-slate-400">{c.subcategories.join(', ') || '-'}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Backup, Restore & Apps Script Backend Connector (Stage 4-7) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-display text-sm font-semibold">Backup, Pemulihan & Reset Data</h3>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleDownloadBackup}
              className="flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white"
            >
              <Download className="h-4 w-4" />
              <span>Unduh Backup JSON</span>
            </button>

            <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-700">
              <Upload className="h-4 w-4" />
              <span>Pulihkan dari JSON</span>
              <input
                type="file"
                accept=".json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const r = new FileReader();
                  r.onload = () => setPendingRestoreJson(String(r.result || ''));
                  r.readAsText(f);
                  e.currentTarget.value = '';
                }}
              />
            </label>

            <button
              type="button"
              onClick={() => setResetOpen(true)}
              className="rounded-lg border border-rose-200 px-3.5 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:border-rose-900"
            >
              Reset Data Awal
            </button>
          </div>

          <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
            <p className="text-xs font-semibold text-slate-500">Riwayat Backup ({db.BackupLogs.length})</p>
            <div className="mt-2 max-h-36 space-y-1 overflow-y-auto text-xs">
              {db.BackupLogs.slice(0, 6).map((b) => (
                <div key={b.id} className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>
                    {b.backup_type} · {b.notes}
                  </span>
                  <span className="font-mono text-slate-400">
                    {formatDateDDMMYYYY(b.created_at)} ({b.size_kb} KB)
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Google Apps Script Tahap 4-7 Integration */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold">Sinkronisasi Web App Google Apps Script</h3>
            <button
              type="button"
              onClick={() => setShowGasCode((v) => !v)}
              className="flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
            >
              <Code2 className="h-4 w-4" />
              <span>{showGasCode ? 'Tutup Kode GAS' : 'Lihat Kode GAS Tahap 4–7'}</span>
            </button>
          </div>
          <div className="mt-3 space-y-3 text-xs">
            <input
              type="url"
              value={gasUrl}
              onChange={(e) => setGasUrl(e.target.value)}
              placeholder="https://script.google.com/macros/s/.../exec"
              className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <button
              type="button"
              disabled={gasTesting}
              onClick={testGasConnection}
              className="flex items-center gap-1.5 rounded-lg border border-teal-700/40 bg-teal-50 px-3.5 py-2 font-semibold text-teal-800 hover:bg-teal-100 dark:bg-teal-950/60 dark:text-teal-300"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${gasTesting ? 'animate-spin' : ''}`} />
              <span>{gasTesting ? 'Menguji...' : 'Uji Koneksi Web App GAS'}</span>
            </button>
            {gasTestOutput && (
              <pre className="max-h-40 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-slate-200">
                {gasTestOutput}
              </pre>
            )}
          </div>
        </div>
      </div>

      {showGasCode && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold">
              Kode Modular Google Apps Script (Tahap 4, 5, 6, 7)
            </h3>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(GAS_STAGE_4_TO_7_CODE);
                showToast('Kode Apps Script Tahap 4–7 disalin ke clipboard');
              }}
              className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white"
            >
              Salin Kode
            </button>
          </div>
          <pre className="max-h-96 overflow-auto rounded-lg bg-slate-950 p-4 font-mono text-xs text-slate-100">
            {GAS_STAGE_4_TO_7_CODE}
          </pre>
        </div>
      )}

      {/* Audit Log Viewer */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="font-display text-sm font-semibold">Audit Log Aktivitas Sistem ({db.AuditLogs.length})</h3>
        <div className="mt-3 max-h-60 divide-y divide-slate-100 overflow-y-auto text-xs dark:divide-slate-800">
          {db.AuditLogs.slice(0, 30).map((log) => (
            <div key={log.id} className="flex items-center justify-between gap-4 py-2">
              <div>
                <span className="font-mono font-semibold text-teal-700 dark:text-teal-400">
                  [{log.entity}:{log.action}]
                </span>{' '}
                <span>{log.summary}</span>
              </div>
              <span className="font-mono text-slate-400 whitespace-nowrap">
                {formatDateDDMMYYYY(log.created_at)}
              </span>
            </div>
          ))}
        </div>
      </div>

      <ConfirmModal
        open={Boolean(pendingRestoreJson)}
        title="Pulihkan Database dari JSON?"
        description="Data saat ini akan diganti dengan isi file backup JSON yang telah divalidasi."
        confirmLabel="Pulihkan Sekarang"
        variant="warning"
        onCancel={() => setPendingRestoreJson(null)}
        onConfirm={() => {
          if (pendingRestoreJson) {
            const res = restoreDatabaseFromJson(pendingRestoreJson);
            showToast(res.ok ? 'Pemulihan database berhasil' : res.error || 'Gagal', res.ok ? 'success' : 'error');
          }
          setPendingRestoreJson(null);
        }}
      />

      <ConfirmModal
        open={resetOpen}
        title="Reset Seluruh Data ke Kondisi Awal?"
        description="Tindakan ini akan menghapus transaksi yang Anda tambahkan secara lokal dan mengembalikan data contoh awal."
        confirmLabel="Reset Data"
        onCancel={() => setResetOpen(false)}
        onConfirm={() => {
          resetDemoDatabase();
          setResetOpen(false);
          showToast('Database dikembalikan ke kondisi awal');
        }}
      />
    </div>
  );
};
