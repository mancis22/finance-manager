import React, { useState } from 'react';
import { Lock } from 'lucide-react';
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
  const { activeModule, setActiveModule, isLocked, unlockWithPin, lang } = useFinance();
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState(false);
  const [quickTxSignal, setQuickTxSignal] = useState(0);

  if (isLocked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 dark:bg-slate-950">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (unlockWithPin(pinInput)) {
              setPinInput('');
              setPinError(false);
            } else {
              setPinError(true);
            }
          }}
          className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-400">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="mt-4 font-display text-lg font-bold text-slate-900 dark:text-white">
            {t('lockScreenTitle', lang)}
          </h1>
          <p className="mt-1 text-xs text-slate-500">{t('enterPin', lang)}</p>

          <input
            type="password"
            maxLength={6}
            autoFocus
            value={pinInput}
            onChange={(e) => {
              setPinInput(e.target.value.replace(/\D/g, ''));
              setPinError(false);
            }}
            placeholder="••••••"
            className="mt-4 h-11 w-full rounded-lg border border-slate-200 px-3 text-center font-mono text-lg tracking-widest dark:border-slate-700 dark:bg-slate-800"
          />
          {pinError && (
            <p className="mt-2 text-xs font-medium text-rose-600">
              {lang === 'id' ? 'PIN tidak sesuai.' : 'Incorrect PIN.'}
            </p>
          )}
          <button
            type="submit"
            className="mt-4 h-11 w-full rounded-lg bg-teal-700 text-sm font-semibold text-white hover:bg-teal-800"
          >
            {t('unlock', lang)}
          </button>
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
