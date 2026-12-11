import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useFinance } from '../context/FinanceContext';

export const PWAInstallButton: React.FC<{ variant?: 'sidebar' | 'settings' }> = ({
  variant = 'sidebar',
}) => {
  const { lang } = useFinance();
  const { canInstall, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  if (isInstalled) {
    if (variant === 'settings') {
      return (
        <div className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50/70 px-3.5 py-2.5 text-xs font-medium text-teal-800 dark:border-teal-900 dark:bg-teal-950/40 dark:text-teal-300">
          <Smartphone className="h-4 w-4 shrink-0" />
          <span>
            {lang === 'id'
              ? 'Aplikasi sudah terpasang sebagai PWA di perangkat ini.'
              : 'App is installed as a PWA on this device.'}
          </span>
        </div>
      );
    }
    return null;
  }

  const handleClick = async () => {
    if (canInstall) {
      const outcome = await promptInstall();
      if (outcome === 'unavailable') {
        setGuideOpen(true);
      }
      return;
    }
    setGuideOpen(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          variant === 'settings'
            ? 'flex min-h-[40px] items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-teal-800 dark:bg-teal-600'
            : 'flex min-h-[40px] w-full items-center gap-3 rounded-xl border border-teal-200 bg-teal-50/70 px-3.5 py-2 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-100 dark:border-teal-900/70 dark:bg-teal-950/50 dark:text-teal-300 dark:hover:bg-teal-900/60'
        }
      >
        <Download className="h-4 w-4 shrink-0" />
        <span className="truncate">
          {lang === 'id' ? 'Pasang Aplikasi (PWA)' : 'Install App (PWA)'}
        </span>
      </button>

      {guideOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Smartphone className="h-5 w-5 text-teal-700 dark:text-teal-400" />
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  {lang === 'id' ? 'Pasang ke Layar Utama' : 'Install to Home Screen'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-3 space-y-2 text-xs text-slate-600 dark:text-slate-300">
                <li className="flex items-start gap-2">
                  <span className="font-mono font-bold text-teal-700 dark:text-teal-400">1.</span>
                  <span>
                    {lang === 'id' ? 'Buka aplikasi ini langsung di Safari, lalu ketuk ikon' : 'Open this app in Safari and tap'}{' '}
                    <Share className="inline h-3.5 w-3.5 text-teal-600" />{' '}
                    <strong>{lang === 'id' ? 'Bagikan (Share)' : 'Share'}</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono font-bold text-teal-700 dark:text-teal-400">2.</span>
                  <span>
                    {lang === 'id'
                      ? 'Gulir ke bawah dan pilih "Tambahkan ke Layar Utama" (Add to Home Screen).'
                      : 'Scroll down and tap "Add to Home Screen".'}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono font-bold text-teal-700 dark:text-teal-400">3.</span>
                  <span>{lang === 'id' ? 'Ketuk "Tambah" untuk menyelesaikan pemasangan.' : 'Tap "Add" to finish installation.'}</span>
                </li>
              </ol>
            ) : (
              <ol className="mt-3 space-y-2 text-xs text-slate-600 dark:text-slate-300">
                <li className="flex items-start gap-2">
                  <span className="font-mono font-bold text-teal-700 dark:text-teal-400">1.</span>
                  <span>
                    {lang === 'id'
                      ? 'Buka aplikasi di tab browser Chrome/Edge secara langsung (bukan mode pratinjau tersemat).'
                      : 'Open this app directly in a Chrome/Edge tab.'}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono font-bold text-teal-700 dark:text-teal-400">2.</span>
                  <span>
                    {lang === 'id'
                      ? 'Klik ikon "Install" di bilah alamat browser atau menu tiga titik > "Tambahkan ke Layar Utama".'
                      : 'Click the Install icon in the address bar or browser menu > "Install App".'}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono font-bold text-teal-700 dark:text-teal-400">3.</span>
                  <span>
                    {lang === 'id'
                      ? 'Setelah terpasang, aplikasi dapat berjalan penuh dan diakses saat offline.'
                      : 'Once installed, the app runs standalone and supports offline access.'}
                  </span>
                </li>
              </ol>
            )}

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
              >
                {lang === 'id' ? 'Mengerti' : 'Got it'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
