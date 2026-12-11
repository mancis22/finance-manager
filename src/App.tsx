import React, { useState } from 'react';
import { Fingerprint, Lock } from 'lucide-react';
import { FinanceProvider, useFinance } from './context/FinanceContext';
import { Layout } from './components/Layout';
import { DashboardModule } from './modules/DashboardModule';
import { TransactionsModule } from './modules/TransactionsModule';
import { AccountsModule } from './modules/AccountsModule';
import { BudgetsModule } from './modules/BudgetsModule';
import { SavingsModule } from './modules/SavingsModule';
import { EmergencyFundModule } from './modules/EmergencyFundModule';
import { DebtsReceivablesModule } from './modules/DebtsReceivablesModule';
import { WishlistModule } from './modules/WishlistModule';
import { FamilyModule } from './modules/FamilyModule';
import { CalendarModule } from './modules/CalendarModule';
import { PlanningModule } from './modules/PlanningModule';
import { ReportsModule } from './modules/ReportsModule';
import { DocumentsModule } from './modules/DocumentsModule';
import { SettingsModule } from './modules/SettingsModule';
import { HelpCenterModule } from './modules/HelpCenterModule';
import { t } from './utils/i18n';

const FinanceWorkspace: React.FC = () => {
  const { activeModule, setActiveModule, isLocked, profile, unlockWithPin, unlockWithBiometric, lang } =
    useFinance();
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [biometricBusy, setBiometricBusy] = useState(false);
  const [quickTxSignal, setQuickTxSignal] = useState(0);

  const hasPin = Boolean(profile?.pin_enabled && profile?.pin_hash);
  const hasBiometric = Boolean(profile?.biometric_enabled && profile?.biometric_credential_id);

  if (isLocked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 dark:bg-slate-950">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!hasPin) return;
            if (unlockWithPin(pinInput)) {
              setPinInput('');
              setPinError(null);
            } else {
              setPinError(lang === 'id' ? 'PIN tidak sesuai.' : 'Incorrect PIN.');
            }
          }}
          className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-400">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="mt-4 font-display text-lg font-bold text-slate-900 dark:text-white">
            {t('lockScreenTitle', lang)}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {hasPin
              ? t('enterPin', lang)
              : lang === 'id'
              ? 'Verifikasi biometrik perangkat untuk membuka aplikasi.'
              : 'Verify device biometrics to unlock.'}
          </p>

          {hasPin && (
            <>
              <input
                type="password"
                maxLength={6}
                autoFocus
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value.replace(/\D/g, ''));
                  setPinError(null);
                }}
                placeholder="••••••"
                className="mt-4 h-11 w-full rounded-xl border border-slate-200 px-3 text-center font-mono text-lg tracking-widest dark:border-slate-700 dark:bg-slate-800"
              />
              <button
                type="submit"
                className="mt-3 h-11 w-full rounded-xl bg-teal-700 text-sm font-semibold text-white hover:bg-teal-800"
              >
                {t('unlock', lang)}
              </button>
            </>
          )}

          {hasBiometric && (
            <button
              type="button"
              disabled={biometricBusy}
              onClick={async () => {
                setBiometricBusy(true);
                setPinError(null);
                const res = await unlockWithBiometric();
                if (!res.ok) {
                  setPinError(res.error || 'Verifikasi biometrik gagal.');
                }
                setBiometricBusy(false);
              }}
              className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-teal-700/40 bg-teal-50 text-sm font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-50 dark:bg-teal-950/60 dark:text-teal-300"
            >
              <Fingerprint className="h-4 w-4" />
              <span>
                {biometricBusy
                  ? lang === 'id'
                    ? 'Memverifikasi...'
                    : 'Verifying...'
                  : lang === 'id'
                  ? 'Buka dengan Biometrik'
                  : 'Unlock with Biometrics'}
              </span>
            </button>
          )}

          {pinError && <p className="mt-3 text-xs font-medium text-rose-600">{pinError}</p>}
        </form>
      </div>
    );
  }

  const handleQuickAddTransaction = () => {
    setActiveModule('transactions');
    setQuickTxSignal((n) => n + 1);
  };

  return (
    <Layout onQuickAddTransaction={handleQuickAddTransaction}>
      {activeModule === 'dashboard' && <DashboardModule />}
      {activeModule === 'transactions' && <TransactionsModule openCreateSignal={quickTxSignal} />}
      {activeModule === 'accounts' && <AccountsModule />}
      {activeModule === 'budgets' && <BudgetsModule />}
      {activeModule === 'savings' && <SavingsModule />}
      {activeModule === 'emergency' && <EmergencyFundModule />}
      {activeModule === 'debts' && <DebtsReceivablesModule />}
      {activeModule === 'wishlist' && <WishlistModule />}
      {activeModule === 'family' && <FamilyModule />}
      {activeModule === 'calendar' && <CalendarModule />}
      {activeModule === 'planning' && <PlanningModule />}
      {activeModule === 'reports' && <ReportsModule />}
      {activeModule === 'documents' && <DocumentsModule />}
      {activeModule === 'settings' && <SettingsModule />}
      {activeModule === 'help' && <HelpCenterModule />}
    </Layout>
  );
};

export default function App() {
  return (
    <FinanceProvider>
      <FinanceWorkspace />
    </FinanceProvider>
  );
}
