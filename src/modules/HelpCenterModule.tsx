import React, { useState } from 'react';
import { BookOpen, HelpCircle, Terminal } from 'lucide-react';

export const HelpCenterModule: React.FC = () => {
  const [tab, setTab] = useState<'guide' | 'faq' | 'glossary' | 'clasp'>('guide');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { key: 'guide', label: 'Panduan & Pemulihan' },
            { key: 'faq', label: 'FAQ & Troubleshooting' },
            { key: 'glossary', label: 'Glosarium Keuangan' },
            { key: 'clasp', label: 'Panduan GitHub & clasp' },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold ${
              tab === item.key
                ? 'bg-teal-700 text-white'
                : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'guide' && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 font-display text-sm font-bold">
              <BookOpen className="h-4 w-4 text-teal-600" />
              <span>Panduan Penggunaan Harian</span>
            </div>
            <ol className="mt-3 list-decimal space-y-2 pl-4 text-sm text-slate-600 dark:text-slate-300">
              <li>Pastikan seluruh rekening & dompet terdaftar di menu <strong>Rekening & Dompet</strong>.</li>
              <li>Gunakan tombol <strong>Catat Transaksi</strong> atau <strong>Scan Nota (OCR)</strong> untuk pemasukan dan pengeluaran.</li>
              <li>Gunakan fitur <strong>Transfer</strong> untuk memindahkan dana antar rekening agar tidak terhitung ganda sebagai pengeluaran.</li>
              <li>Pantau peringatan anggaran 75%, 90%, dan 100% di menu <strong>Anggaran</strong>.</li>
            </ol>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-sm font-bold">Panduan Backup & Pemulihan Data</h3>
            <ol className="mt-3 list-decimal space-y-2 pl-4 text-sm text-slate-600 dark:text-slate-300">
              <li>Buka menu <strong>Pengaturan → Backup, Pemulihan & Reset Data</strong>.</li>
              <li>Klik <strong>Unduh Backup JSON</strong> secara berkala untuk menyimpan salinan lengkap 23 tabel data.</li>
              <li>Untuk memulihkan data, pilih <strong>Pulihkan dari JSON</strong>; sistem memvalidasi integritas struktur sebelum menimpa data.</li>
            </ol>
          </div>
        </div>
      )}

      {tab === 'faq' && (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 text-sm">
          <div className="flex items-center gap-2 font-display font-bold">
            <HelpCircle className="h-4 w-4 text-teal-600" />
            <span>Pertanyaan Umum & Troubleshooting</span>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            <div className="py-3">
              <p className="font-semibold">Mengapa transaksi yang sudah sah tidak bisa dihapus?</p>
              <p className="mt-1 text-slate-600 dark:text-slate-300">
                Sesuai prinsip akuntansi single-source ledger, gunakan aksi <strong>Void / Batalkan</strong> agar riwayat audit tetap terjaga dan saldo otomatis terkoreksi.
              </p>
            </div>
            <div className="py-3">
              <p className="font-semibold">Apakah pembayaran utang dihitung dua kali?</p>
              <p className="mt-1 text-slate-600 dark:text-slate-300">
                Tidak. Saat Anda mencatat pembayaran di menu Utang & Piutang, sistem membuat tepat satu transaksi kas yang terhubung 1-ke-1 dengan catatan cicilan.
              </p>
            </div>
            <div className="py-3">
              <p className="font-semibold">Bagaimana jika saldo rekening berbeda dengan mutasi bank?</p>
              <p className="mt-1 text-slate-600 dark:text-slate-300">
                Gunakan tombol <strong>Rekonsiliasi Saldo</strong> di menu Rekening & Dompet untuk mencatat penyesuaian selisih secara otomatis.
              </p>
            </div>
          </div>
        </div>
      )}

      {tab === 'glossary' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 text-sm">
          <h3 className="font-display font-bold">Glosarium Keuangan</h3>
          <dl className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            <div className="py-2.5">
              <dt className="font-semibold">Arus Kas Bersih (Net Cashflow)</dt>
              <dd className="text-slate-600 dark:text-slate-300">Selisih antara total pemasukan sah dan pengeluaran sah pada periode tertentu (tidak termasuk transfer antar rekening).</dd>
            </div>
            <div className="py-2.5">
              <dt className="font-semibold">Metode 50 / 30 / 20</dt>
              <dd className="text-slate-600 dark:text-slate-300">Alokasi penghasilan: 50% kebutuhan pokok, 30% gaya hidup/keinginan, dan 20% tabungan serta pelunasan utang.</dd>
            </div>
            <div className="py-2.5">
              <dt className="font-semibold">Void / Reversal</dt>
              <dd className="text-slate-600 dark:text-slate-300">Pembatalan transaksi yang sudah diposting tanpa menghapus rekam jejak auditnya.</dd>
            </div>
          </dl>
        </div>
      )}

      {tab === 'clasp' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 text-sm">
          <div className="flex items-center gap-2 font-display font-bold">
            <Terminal className="h-4 w-4 text-teal-600" />
            <span>Panduan GitHub & Google clasp (Desktop & Android Termux)</span>
          </div>
          <pre className="mt-3 overflow-x-auto rounded-lg bg-slate-950 p-4 font-mono text-xs text-slate-100">
{`# 1. Instal Node.js & clasp
npm install -g @google/clasp

# 2. Login ke akun Google Apps Script pemilik
clasp login

# 3. Hubungkan ke Script ID Anda & push kode modular
clasp clone <SCRIPT_ID>
git init && git remote add origin https://github.com/<user>/Personal-Finance-Manager.git
clasp push

# 4. Buat versi & deploy Web App tanpa merusak database Spreadsheet
clasp version "v2.0.0 Tahap 4-7"
clasp deploy -d "Production v2.0"`}
          </pre>
        </div>
      )}
    </div>
  );
};
