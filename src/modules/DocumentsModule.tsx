import React, { useMemo, useState } from 'react';
import { Download, Eye, FileText, Search, Trash2, Upload } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { AttachmentDoc, DocumentCategory } from '../types/finance';
import { formatDateDDMMYYYY } from '../utils/formatters';
import { ConfirmModal } from '../components/ConfirmModal';

const DOC_CATS: Record<DocumentCategory, string> = {
  receipt: 'Bukti Transaksi / Struk',
  invoice: 'Nota / Kwitansi',
  family: 'Dokumen Keluarga',
  financial: 'Dokumen Keuangan',
  other: 'Dokumen Pendukung',
};

export const DocumentsModule: React.FC = () => {
  const { db, addAttachment, deleteAttachment, showToast } = useFinance();
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | DocumentCategory>('all');
  const [uploadCat, setUploadCat] = useState<DocumentCategory>('receipt');
  const [uploadNotes, setUploadNotes] = useState('');
  const [previewDoc, setPreviewDoc] = useState<AttachmentDoc | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AttachmentDoc | null>(null);

  const docs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.Attachments.filter((d) => {
      if (d.status !== 'active') return false;
      if (catFilter !== 'all' && d.doc_category !== catFilter) return false;
      if (q && !`${d.name} ${d.notes}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [db.Attachments, catFilter, search]);

  function handleUploadFile(file: File) {
    if (file.size > 4 * 1024 * 1024) {
      showToast('Ukuran file maksimal 4 MB untuk penyimpanan lokal browser', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      addAttachment({
        name: file.name,
        doc_category: uploadCat,
        mime_type: file.type || 'application/octet-stream',
        size_bytes: file.size,
        data_url: String(reader.result || ''),
        linked_transaction_id: null,
        notes: uploadNotes.trim() || DOC_CATS[uploadCat],
      });
      setUploadNotes('');
      showToast(`Dokumen ${file.name} berhasil disimpan`);
    };
    reader.readAsDataURL(file);
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="font-display text-sm font-semibold">Unggah Dokumen / Bukti Transaksi (Foto & PDF)</h3>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <select
            value={uploadCat}
            onChange={(e) => setUploadCat(e.target.value as DocumentCategory)}
            className="h-10 rounded-lg border border-slate-200 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
          >
            {Object.entries(DOC_CATS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Catatan dokumen (opsional)"
            value={uploadNotes}
            onChange={(e) => setUploadNotes(e.target.value)}
            className="h-10 flex-1 min-w-[200px] rounded-lg border border-slate-200 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
          <label className="flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-teal-700 px-4 text-xs font-semibold text-white hover:bg-teal-800">
            <Upload className="h-4 w-4" />
            <span>Pilih Foto / PDF</span>
            <input
              type="file"
              accept="image/*,application/pdf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleUploadFile(f);
                e.currentTarget.value = '';
              }}
            />
          </label>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama dokumen atau catatan..."
              className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value as 'all' | DocumentCategory)}
            className="h-10 rounded-lg border border-slate-200 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="all">Semua Kategori</option>
            {Object.entries(DOC_CATS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>

        {docs.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">Belum ada dokumen tersimpan.</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {docs.map((doc) => (
              <div
                key={doc.id}
                className="flex flex-col justify-between rounded-lg border border-slate-200 p-4 dark:border-slate-800"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="h-5 w-5 shrink-0 text-teal-600" />
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{doc.name}</p>
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {DOC_CATS[doc.doc_category]} · {Math.round(doc.size_bytes / 1024)} KB ·{' '}
                    {formatDateDDMMYYYY(doc.created_at)}
                  </p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{doc.notes}</p>
                </div>

                <div className="mt-4 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewDoc(doc)}
                    className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Preview</span>
                  </button>
                  <a
                    href={doc.data_url}
                    download={doc.name}
                    className="flex items-center justify-center rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                    title="Unduh"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(doc)}
                    className="flex items-center justify-center rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50 dark:border-rose-900"
                    title="Hapus"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-hidden rounded-xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="truncate font-semibold text-slate-900 dark:text-white">{previewDoc.name}</h3>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="rounded-lg border border-slate-200 px-3 py-1 text-xs dark:border-slate-700"
              >
                Tutup
              </button>
            </div>
            {previewDoc.mime_type.includes('pdf') ? (
              <iframe src={previewDoc.data_url} title={previewDoc.name} className="h-[70vh] w-full rounded border" />
            ) : (
              <img
                src={previewDoc.data_url}
                alt={previewDoc.name}
                referrerPolicy="no-referrer"
                className="max-h-[70vh] w-full rounded object-contain"
              />
            )}
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Dokumen?"
        description={
          deleteTarget
            ? `Dokumen "${deleteTarget.name}" akan dihapus dari arsip dokumen dengan jejak audit.`
            : ''
        }
        confirmLabel="Hapus Dokumen"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            deleteAttachment(deleteTarget.id);
            showToast('Dokumen dihapus');
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};
