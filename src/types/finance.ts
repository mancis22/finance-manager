export type LanguageCode = 'id' | 'en';
export type ThemeMode = 'auto' | 'light' | 'dark';

export type ModuleKey =
  | 'dashboard'
  | 'transactions'
  | 'accounts'
  | 'budgets'
  | 'savings'
  | 'emergency'
  | 'debts'
  | 'wishlist'
  | 'family'
  | 'calendar'
  | 'planning'
  | 'reports'
  | 'documents'
  | 'settings'
  | 'help';

export interface BaseRecord {
  id: string;
  created_at: string;
  updated_at: string;
  status: string;
}

// 1. Profiles
export interface Profile extends BaseRecord {
  owner_name: string;
  household_name: string;
  currency: 'IDR';
  timezone: 'Asia/Jakarta';
  language: LanguageCode;
  theme: ThemeMode;
  pin_enabled: boolean;
  pin_hash: string; // simple SHA/salted hash in client lock UI only
  auto_lock_minutes: number;
  hide_balances: boolean;
  gas_webapp_url: string;
  biometric_enabled?: boolean;
  biometric_credential_id?: string;
  auto_sync_gas?: boolean;
  last_synced_at?: string;
  h3_notifications_enabled?: boolean;
}

// 2. FamilyMembers
export interface FamilyMember extends BaseRecord {
  name: string;
  role: string;
  monthly_budget_limit: number;
  notes: string;
  status: 'active' | 'inactive';
}

// 3. Accounts
export type AccountType = 'bank' | 'cash' | 'ewallet' | 'savings' | 'other';
export interface Account extends BaseRecord {
  name: string;
  type: AccountType;
  group_name: string;
  institution: string;
  initial_balance: number;
  notes: string;
  status: 'active' | 'inactive';
}

// 4. Categories
export type CategoryType = 'income' | 'expense';
export type BudgetRuleBucket = 'needs' | 'wants' | 'savings';
export interface Category extends BaseRecord {
  name: string;
  type: CategoryType;
  subcategories: string[];
  bucket_50_30_20: BudgetRuleBucket;
  status: 'active' | 'inactive';
}

// 5. SystemConfig
export interface SystemConfig extends BaseRecord {
  key: string;
  value: string;
  description: string;
  status: 'active';
}

// 6. Transactions
export type TransactionType = 'income' | 'expense';
export interface Transaction extends BaseRecord {
  date: string; // YYYY-MM-DD
  type: TransactionType;
  amount: number; // integer IDR
  account_id: string;
  category_id: string;
  subcategory: string;
  family_member_id: string | null;
  merchant: string;
  description: string;
  notes: string;
  attachment_id: string | null;
  linked_entity_type: 'none' | 'debt_payment' | 'receivable_payment' | 'savings_contribution' | 'emergency_fund' | 'reconciliation' | 'recurring';
  linked_entity_id: string | null;
  void_reason?: string;
  reversed_from_id?: string | null;
  status: 'posted' | 'voided';
}

// 7. Transfers (Never counted as income/expense)
export interface Transfer extends BaseRecord {
  date: string;
  from_account_id: string;
  to_account_id: string;
  amount: number;
  admin_fee: number;
  notes: string;
  status: 'posted' | 'voided';
}

// 8. Budgets
export interface Budget extends BaseRecord {
  period_type: 'monthly' | 'annual';
  period_key: string; // YYYY-MM or YYYY
  category_id: string;
  subcategory: string;
  family_member_id: string | null;
  amount_limit: number;
  notes: string;
  status: 'active' | 'archived';
}

// 9. RecurringTransactions
export type RecurringFrequency = 'weekly' | 'monthly' | 'yearly';
export interface RecurringTransaction extends BaseRecord {
  title: string;
  type: TransactionType;
  amount: number;
  account_id: string;
  category_id: string;
  subcategory: string;
  frequency: RecurringFrequency;
  next_due_date: string;
  last_run_date: string | null;
  notes: string;
  status: 'active' | 'paused';
}

// 10. SavingsGoals
export interface SavingsGoal extends BaseRecord {
  name: string;
  target_amount: number;
  target_date: string;
  mode: 'virtual' | 'real_account';
  linked_account_id: string | null;
  notes: string;
  status: 'active' | 'achieved' | 'archived';
}

// 11. SavingsContributions
export interface SavingsContribution extends BaseRecord {
  goal_id: string;
  date: string;
  direction: 'deposit' | 'withdraw';
  amount: number;
  account_id: string | null;
  transaction_id: string | null;
  notes: string;
  status: 'posted' | 'voided';
}

// 12. EmergencyFunds
export interface EmergencyFundEntry extends BaseRecord {
  date: string;
  direction: 'deposit' | 'withdraw';
  amount: number;
  account_id: string;
  transaction_id: string | null;
  target_months: 3 | 6 | 9 | 12;
  notes: string;
  status: 'posted' | 'voided';
}

// 13. Debts
export interface Debt extends BaseRecord {
  lender_name: string;
  title: string;
  initial_amount: number;
  loan_date: string;
  due_date: string;
  notes: string;
  status: 'unpaid' | 'paid';
}

// 14. DebtPayments
export interface DebtPayment extends BaseRecord {
  debt_id: string;
  date: string;
  amount: number;
  account_id: string;
  transaction_id: string; // single source cash transaction
  is_late: boolean;
  notes: string;
  status: 'posted' | 'voided';
}

// 15. Receivables
export interface Receivable extends BaseRecord {
  borrower_name: string;
  title: string;
  initial_amount: number;
  loan_date: string;
  due_date: string;
  notes: string;
  status: 'unpaid' | 'paid';
}

// 16. ReceivablePayments
export interface ReceivablePayment extends BaseRecord {
  receivable_id: string;
  date: string;
  amount: number;
  account_id: string;
  transaction_id: string; // single source cash transaction
  is_late: boolean;
  notes: string;
  status: 'posted' | 'voided';
}

// 17. Wishlists
export type WishlistPriority = 'high' | 'medium' | 'low';
export interface WishlistItem extends BaseRecord {
  name: string;
  description: string;
  photo_data_url: string;
  estimated_price: number;
  allocated_savings: number;
  priority: WishlistPriority;
  target_date: string;
  installment_months: number;
  status: 'planned' | 'purchased' | 'cancelled';
}

// 18. FinancialEvents
export type FinancialEventType =
  | 'bill'
  | 'income'
  | 'recurring'
  | 'installment'
  | 'debt_due'
  | 'receivable_due'
  | 'savings_target'
  | 'family_agenda';
export interface FinancialEvent extends BaseRecord {
  title: string;
  event_type: FinancialEventType;
  date: string;
  amount: number;
  family_member_id: string | null;
  notes: string;
  status: 'pending' | 'completed';
}

// 19. Attachments
export type DocumentCategory = 'receipt' | 'invoice' | 'family' | 'financial' | 'other';
export interface AttachmentDoc extends BaseRecord {
  name: string;
  doc_category: DocumentCategory;
  mime_type: string;
  size_bytes: number;
  data_url: string;
  linked_transaction_id: string | null;
  notes: string;
  status: 'active' | 'deleted';
}

// 20. Notifications
export type NotificationSeverity = 'info' | 'warning' | 'critical';
export interface AppNotification extends BaseRecord {
  title: string;
  message: string;
  category: 'bill' | 'debt' | 'receivable' | 'recurring' | 'budget' | 'savings' | 'backup' | 'system';
  severity: NotificationSeverity;
  is_read: boolean;
  target_module: ModuleKey;
  status: 'active' | 'dismissed';
}

// 21. AuditLogs
export interface AuditLog extends BaseRecord {
  entity: string;
  entity_id: string;
  action: 'create' | 'update' | 'void' | 'reverse' | 'reconcile' | 'backup' | 'restore' | 'import' | 'delete';
  summary: string;
  actor: string;
  status: 'logged';
}

// 22. BackupLogs
export interface BackupLog extends BaseRecord {
  backup_type: 'daily' | 'manual' | 'pre_migration';
  record_count: number;
  size_kb: number;
  notes: string;
  status: 'completed';
}

// 23. ImportLogs
export interface ImportLog extends BaseRecord {
  source_name: string;
  file_type: 'csv' | 'excel_tsv' | 'json';
  success_count: number;
  failed_count: number;
  duplicate_skipped: number;
  notes: string;
  status: 'completed' | 'partial';
}

export interface FinanceDatabase {
  schema_version: string;
  Profiles: Profile[];
  FamilyMembers: FamilyMember[];
  Accounts: Account[];
  Categories: Category[];
  SystemConfig: SystemConfig[];
  Transactions: Transaction[];
  Transfers: Transfer[];
  Budgets: Budget[];
  RecurringTransactions: RecurringTransaction[];
  SavingsGoals: SavingsGoal[];
  SavingsContributions: SavingsContribution[];
  EmergencyFunds: EmergencyFundEntry[];
  Debts: Debt[];
  DebtPayments: DebtPayment[];
  Receivables: Receivable[];
  ReceivablePayments: ReceivablePayment[];
  Wishlists: WishlistItem[];
  FinancialEvents: FinancialEventsList;
  Attachments: AttachmentDoc[];
  Notifications: AppNotification[];
  AuditLogs: AuditLog[];
  BackupLogs: BackupLog[];
  ImportLogs: ImportLog[];
}

export type FinancialEventsList = FinancialEvent[];
