import React, { useState } from 'react';
import {
  LayoutDashboard,
  ArrowLeftRight,
  Wallet,
  PieChart,
  PiggyBank,
  ShieldAlert,
  Handshake,
  Sparkles,
  Users,
  CalendarDays,
  TrendingUp,
  FileBarChart2,
  FolderOpen,
  Settings,
  HelpCircle,
  Search,
  Eye,
  EyeOff,
  Sun,
  Moon,
  Monitor,
  Plus,
  Menu,
  X,
  Lock,
  CloudUpload,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { ModuleKey } from '../types/finance';
import { MODULE_LABELS, t } from '../utils/i18n';
import { GlobalSearchModal } from './GlobalSearchModal';
import { OfflineIndicator } from './OfflineIndicator';
import { PWAInstallButton } from './PWAInstallButton';

const MAIN_MENU: Array<{ key: ModuleKey; icon: React.FC<{ className?: string }> }> = [
  { key: 'dashboard', icon: LayoutDashboard },
  { key: 'transactions', icon: ArrowLeftRight },
  { key: 'accounts', icon: Wallet },
  { key: 'budgets', icon: PieChart },
  { key: 'savings', icon: PiggyBank },
  { key: 'emergency', icon: ShieldAlert },
  { key: 'debts', icon: Handshake },
  { key: 'wishlist', icon: Sparkles },
  { key: 'family', icon: Users },
  { key: 'calendar', icon: CalendarDays },
  { key: 'planning', icon: TrendingUp },
  { key: 'reports', icon: FileBarChart2 },
  { key: 'documents', icon: FolderOpen },
  { key: 'settings', icon: Settings },
];

export const Layout: React.FC<{
  children: React.ReactNode;
  onQuickAddTransaction: () => void;
}> = ({ children, onQuickAddTransaction }) => {
  const {
    activeModule,
    setActiveModule,
    lang,
    setLanguage,
    theme,
    setThemeMode,
    profile,
    toggleHideBalances,
    lockNow,
    syncStatus,
    syncPushToGas,
    toast,
  } = useFinance();

  const hasSecurityLock = Boolean(
    (profile.pin_enabled && profile.pin_hash) ||
      (profile.biometric_enabled && profile.biometric_credential_id)
  );

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const cycleTheme = () => {
    const next = theme === 'light' ? 'dark' : theme === 'dark' ? 'auto' : 'light';
    setThemeMode(next);
  };

  const ThemeIcon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 lg:flex">
        <div className="flex h-16 items-center border-b border-slate-200/80 px-5 dark:border-slate-800">
          <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            Personal Finance Manager
          </span>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Main Navigation">
          {MAIN_MENU.map((item) => {
            const Icon = item.icon;
            const active = activeModule === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveModule(item.key)}
                className={`flex min-h-[40px] w-full items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-teal-700 text-white shadow-sm shadow-teal-700/20 dark:bg-teal-600 dark:text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{MODULE_LABELS[item.key][lang]}</span>
              </button>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-slate-200/80 p-3 dark:border-slate-800">
          <PWAInstallButton variant="sidebar" />
          <button
            type="button"
            onClick={() => setActiveModule('help')}
            className={`flex min-h-[40px] w-full items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
              activeModule === 'help'
                ? 'bg-teal-700 text-white dark:bg-teal-600'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white'
            }`}
          >
            <HelpCircle className="h-4 w-4 shrink-0" />
            <span>{MODULE_LABELS.help[lang]}</span>
          </button>
          <div className="px-3.5 text-xs text-slate-500 dark:text-slate-400 truncate">
            {profile.household_name} · IDR
          </div>
        </div>
      </aside>

      {/* Mobile Slide-Over Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col rounded-r-3xl bg-white shadow-2xl dark:bg-slate-900">
            <div className="flex h-14 items-center justify-between border-b border-slate-200/80 px-5 dark:border-slate-800">
              <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Personal Finance Manager
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="flex h-11 w-11 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto p-3">
              {[...MAIN_MENU, { key: 'help' as ModuleKey, icon: HelpCircle }].map((item) => {
                const Icon = item.icon;
                const active = activeModule === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setActiveModule(item.key);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                      active
                        ? 'bg-teal-700 text-white dark:bg-teal-600'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{MODULE_LABELS[item.key][lang]}</span>
                  </button>
                );
              })}
            </nav>
            <div className="space-y-2 border-t border-slate-200/80 p-3 dark:border-slate-800">
              <PWAInstallButton variant="sidebar" />
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-h-screen flex-col lg:pl-64">
        <header className="no-print sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/85 px-4 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-900/85 sm:h-16 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <h1 className="font-display truncate text-base font-bold tracking-tight text-slate-900 dark:text-white sm:text-lg">
              {MODULE_LABELS[activeModule][lang]}
            </h1>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex h-10 min-w-[40px] items-center justify-center gap-2 rounded-xl border border-slate-200/90 bg-white/70 px-2.5 text-sm text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800 sm:px-3"
              title={t('search', lang)}
            >
              <Search className="h-4 w-4" />
              <span className="hidden md:inline">{t('search', lang)}</span>
            </button>

            <button
              type="button"
              onClick={toggleHideBalances}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/90 bg-white/70 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800"
              title={profile.hide_balances ? t('showBalances', lang) : t('hideBalances', lang)}
              aria-label={profile.hide_balances ? t('showBalances', lang) : t('hideBalances', lang)}
            >
              {profile.hide_balances ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => setLanguage(lang === 'id' ? 'en' : 'id')}
              className="flex h-10 items-center justify-center rounded-xl border border-slate-200/90 bg-white/70 px-2.5 font-mono text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
              title="Bahasa / Language"
            >
              {lang.toUpperCase()}
            </button>

            <button
              type="button"
              onClick={cycleTheme}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/90 bg-white/70 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800"
              title={`Theme: ${theme}`}
              aria-label={`Theme: ${theme}`}
            >
              <ThemeIcon className="h-4 w-4" />
            </button>

            {profile.gas_webapp_url && (
              <button
                type="button"
                disabled={syncStatus === 'syncing'}
                onClick={() => void syncPushToGas(false)}
                className="hidden h-10 w-10 items-center justify-center rounded-xl border border-slate-200/90 bg-white/70 text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800 sm:flex"
                title={lang === 'id' ? 'Sync ke Cloud Apps Script' : 'Sync to Apps Script Cloud'}
                aria-label={lang === 'id' ? 'Sync ke Cloud Apps Script' : 'Sync to Apps Script Cloud'}
              >
                <CloudUpload className={`h-4 w-4 ${syncStatus === 'syncing' ? 'animate-bounce' : ''}`} />
              </button>
            )}

            {hasSecurityLock && (
              <button
                type="button"
                onClick={lockNow}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/90 bg-white/70 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800"
                title="Lock App"
                aria-label="Lock App"
              >
                <Lock className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={onQuickAddTransaction}
              className="hidden h-10 items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 text-sm font-semibold text-white shadow-sm shadow-teal-700/20 transition-colors hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 sm:flex whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>{t('quickAddTx', lang)}</span>
            </button>
          </div>
        </header>

        <OfflineIndicator />

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 pb-28 sm:p-6 lg:pb-10">{children}</main>
      </div>

      {/* Floating Rounded Mobile Bottom Dock */}
      <nav
        aria-label="Mobile Quick Navigation"
        className="no-print fixed inset-x-3 bottom-3 z-30 mx-auto flex h-14 max-w-md items-center justify-between rounded-full border border-slate-200/90 bg-white/90 px-2 shadow-xl shadow-slate-900/10 backdrop-blur-md dark:border-slate-700/80 dark:bg-slate-900/90 dark:shadow-black/50 lg:hidden"
      >
        {[
          { key: 'dashboard' as ModuleKey, icon: LayoutDashboard, label: 'Home' },
          { key: 'transactions' as ModuleKey, icon: ArrowLeftRight, label: lang === 'id' ? 'Transaksi' : 'Tx' },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeModule === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveModule(tab.key)}
              className={`flex min-h-[44px] flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-2 text-[10px] font-semibold transition-all duration-150 ${
                active
                  ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={onQuickAddTransaction}
          aria-label={t('quickAddTx', lang)}
          className="mx-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-teal-700 text-white shadow-md shadow-teal-700/30 transition-transform duration-150 active:scale-95 dark:bg-teal-600"
        >
          <Plus className="h-5 w-5" />
        </button>

        {[
          { key: 'accounts' as ModuleKey, icon: Wallet, label: lang === 'id' ? 'Rekening' : 'Accounts' },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeModule === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveModule(tab.key)}
              className={`flex min-h-[44px] flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-2 text-[10px] font-semibold transition-all duration-150 ${
                active
                  ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className={`flex min-h-[44px] flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-2 text-[10px] font-semibold transition-all duration-150 ${
            mobileMenuOpen
              ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300'
              : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          <Menu className="h-4 w-4" />
          <span>Menu</span>
        </button>
      </nav>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`no-print fixed bottom-24 right-4 z-50 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg lg:bottom-6 ${
            toast.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200'
              : toast.type === 'info'
              ? 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950 dark:text-sky-200'
              : 'border-teal-200 bg-teal-50 text-teal-900 dark:border-teal-800 dark:bg-teal-950 dark:text-teal-200'
          }`}
        >
          {toast.message}
        </div>
      )}

      <GlobalSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
};
