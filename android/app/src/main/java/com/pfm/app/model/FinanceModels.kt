package com.pfm.app.model

import kotlinx.serialization.Serializable

@Serializable
data class Profile(
    val id: String = "",
    val created_at: String = "",
    val updated_at: String = "",
    val status: String = "active",
    val owner_name: String = "Iman Pratama",
    val household_name: String = "Keluarga Pratama",
    val currency: String = "IDR",
    val timezone: String = "Asia/Jakarta",
    val language: String = "id",
    val theme: String = "auto",
    val pin_enabled: Boolean = false,
    val pin_hash: String = "",
    val auto_lock_minutes: Int = 5,
    val hide_balances: Boolean = false,
    val gas_webapp_url: String = "https://script.google.com/macros/s/AKfycbzDfXvGs2fLDSTfbMRHwxziEeON5K6aslBd4DbO-vn94WIxvH4BiRtTKHCAzbXIKB97-w/exec",
    val biometric_enabled: Boolean = false,
    val biometric_credential_id: String = "",
    val auto_sync_gas: Boolean = false,
    val last_synced_at: String = "",
    val h3_notifications_enabled: Boolean = true
)

@Serializable
data class FamilyMember(
    val id: String = "",
    val created_at: String = "",
    val updated_at: String = "",
    val status: String = "active",
    val name: String = "",
    val role: String = "",
    val monthly_budget_limit: Long = 0,
    val notes: String = ""
)

@Serializable
data class Account(
    val id: String = "",
    val created_at: String = "",
    val updated_at: String = "",
    val status: String = "active",
    val name: String = "",
    val type: String = "bank",
    val group_name: String = "",
    val institution: String = "",
    val initial_balance: Long = 0,
    val notes: String = ""
)

@Serializable
data class Category(
    val id: String = "",
    val created_at: String = "",
    val updated_at: String = "",
    val status: String = "active",
    val name: String = "",
    val type: String = "expense",
    val subcategories: List<String> = emptyList(),
    val bucket_50_30_20: String = "needs"
)

@Serializable
data class SystemConfig(
    val id: String = "",
    val created_at: String = "",
    val updated_at: String = "",
    val status: String = "active",
    val key: String = "",
    val value: String = "",
    val description: String = ""
)

@Serializable
data class Transaction(
    val id: String = "",
    val created_at: String = "",
    val updated_at: String = "",
    val status: String = "posted",
    val date: String = "",
    val type: String = "expense",
    val amount: Long = 0,
    val account_id: String = "",
    val category_id: String = "",
    val subcategory: String = "",
    val family_member_id: String? = null,
    val merchant: String = "",
    val description: String = "",
    val notes: String = "",
    val attachment_id: String? = null,
    val linked_entity_type: String = "none",
    val linked_entity_id: String? = null,
    val void_reason: String? = null,
    val reversed_from_id: String? = null
)

@Serializable
data class Transfer(
    val id: String = "",
    val created_at: String = "",
    val updated_at: String = "",
    val status: String = "posted",
    val date: String = "",
    val from_account_id: String = "",
    val to_account_id: String = "",
    val amount: Long = 0,
    val admin_fee: Long = 0,
    val notes: String = ""
)

@Serializable
data class Budget(
    val id: String = "",
    val created_at: String = "",
    val updated_at: String = "",
    val status: String = "active",
    val period_type: String = "monthly",
    val period_key: String = "",
    val category_id: String = "",
    val subcategory: String = "",
    val family_member_id: String? = null,
    val amount_limit: Long = 0,
    val notes: String = ""
)

@Serializable
data class RecurringTransaction(
    val id: String = "",
    val created_at: String = "",
    val updated_at: String = "",
    val status: String = "active",
    val title: String = "",
    val type: String = "expense",
    val amount: Long = 0,
    val account_id: String = "",
    val category_id: String = "",
    val subcategory: String = "",
    val frequency: String = "monthly",
    val next_due_date: String = "",
    val last_run_date: String? = null,
    val notes: String = ""
)

@Serializable
data class SavingsGoal(
    val id: String = "",
    val created_at: String = "",
    val updated_at: String = "",
    val status: String = "active",
    val name: String = "",
    val target_amount: Long = 0,
    val target_date: String = "",
    val mode: String = "virtual",
    val linked_account_id: String? = null,
    val notes: String = ""
)

@Serializable
data class SavingsContribution(
    val id: String = "",
    val created_at: String = "",
    val updated_at: String = "",
    val status: String = "posted",
    val goal_id: String = "",
    val date: String = "",
    val direction: String = "deposit",
    val amount: Long = 0,
    val account_id: String? = null,
    val transaction_id: String? = null,
    val notes: String = ""
)

@Serializable
data class EmergencyFundEntry(
    val id: String = "",
    val created_at: String = "",
    val updated_at: String = "",
    val status: String = "posted",
    val date: String = "",
    val direction: String = "deposit",
    val amount: Long = 0,
    val account_id: String = "",
    val transaction_id: String? = null,
    val target_months: Int = 6,
    val notes: String = ""
)

@Serializable
data class Debt(
    val id: String = "",
    val created_at: String = "",
    val updated_at: String = "",
    val status: String = "unpaid",
    val lender_name: String = "",
    val title: String = "",
    val initial_amount: Long = 0,
    val loan_date: String = "",
    val due_date: String = "",
    val notes: String = ""
)

@Serializable
data class DebtPayment(
    val id: String = "",
    val created_at: String = "",
    val updated_at: String = "",
    val status: String = "posted",
    val debt_id: String = "",
    val date: String = "",
    val amount: Long = 0,
    val account_id: String = "",
    val transaction_id: String = "",
    val is_late: Boolean = false,
    val notes: String = ""
)

@Serializable
data class Receivable(
    val id: String = "",
    val created_at: String = "",
    val updated_at: String = "",
    val status: String = "unpaid",
    val borrower_name: String = "",
    val title: String = "",
    val initial_amount: Long = 0,
    val loan_date: String = "",
    val due_date: String = "",
    val notes: String = ""
)

@Serializable
data class ReceivablePayment(
    val id: String = "",
    val created_at: String = "",
    val updated_at: String = "",
    val status: String = "posted",
    val receivable_id: String = "",
    val date: String = "",
    val amount: Long = 0,
    val account_id: String = "",
    val transaction_id: String = "",
    val is_late: Boolean = false,
    val notes: String = ""
)

@Serializable
data class WishlistItem(
    val id: String = "",
    val created_at: String = "",
    val updated_at: String = "",
    val status: String = "planned",
    val name: String = "",
    val description: String = "",
    val photo_data_url: String = "",
    val estimated_price: Long = 0,
    val allocated_savings: Long = 0,
    val priority: String = "medium",
    val target_date: String = "",
    val installment_months: Int = 6
)

@Serializable
data class FinancialEvent(
    val id: String = "",
    val created_at: String = "",
    val updated_at: String = "",
    val status: String = "pending",
    val title: String = "",
    val event_type: String = "bill",
    val date: String = "",
    val amount: Long = 0,
    val family_member_id: String? = null,
    val notes: String = ""
)

@Serializable
data class AttachmentDoc(
    val id: String = "",
    val created_at: String = "",
    val updated_at: String = "",
    val status: String = "active",
    val name: String = "",
    val doc_category: String = "receipt",
    val mime_type: String = "",
    val size_bytes: Long = 0,
    val data_url: String = "",
    val linked_transaction_id: String? = null,
    val notes: String = ""
)

@Serializable
data class AppNotification(
    val id: String = "",
    val created_at: String = "",
    val updated_at: String = "",
    val status: String = "active",
    val title: String = "",
    val message: String = "",
    val category: String = "system",
    val severity: String = "info",
    val is_read: Boolean = false,
    val target_module: String = "dashboard"
)

@Serializable
data class AuditLog(
    val id: String = "",
    val created_at: String = "",
    val updated_at: String = "",
    val status: String = "logged",
    val entity: String = "",
    val entity_id: String = "",
    val action: String = "",
    val summary: String = "",
    val actor: String = "Owner"
)

@Serializable
data class BackupLog(
    val id: String = "",
    val created_at: String = "",
    val updated_at: String = "",
    val status: String = "completed",
    val backup_type: String = "manual",
    val record_count: Int = 0,
    val size_kb: Int = 0,
    val notes: String = ""
)

@Serializable
data class ImportLog(
    val id: String = "",
    val created_at: String = "",
    val updated_at: String = "",
    val status: String = "completed",
    val source_name: String = "",
    val file_type: String = "csv",
    val success_count: Int = 0,
    val failed_count: Int = 0,
    val duplicate_skipped: Int = 0,
    val notes: String = ""
)

@Serializable
data class FinanceDatabase(
    val schema_version: String = "2.0.0",
    val Profiles: List<Profile> = emptyList(),
    val FamilyMembers: List<FamilyMember> = emptyList(),
    val Accounts: List<Account> = emptyList(),
    val Categories: List<Category> = emptyList(),
    val SystemConfig: List<SystemConfig> = emptyList(),
    val Transactions: List<Transaction> = emptyList(),
    val Transfers: List<Transfer> = emptyList(),
    val Budgets: List<Budget> = emptyList(),
    val RecurringTransactions: List<RecurringTransaction> = emptyList(),
    val SavingsGoals: List<SavingsGoal> = emptyList(),
    val SavingsContributions: List<SavingsContribution> = emptyList(),
    val EmergencyFunds: List<EmergencyFundEntry> = emptyList(),
    val Debts: List<Debt> = emptyList(),
    val DebtPayments: List<DebtPayment> = emptyList(),
    val Receivables: List<Receivable> = emptyList(),
    val ReceivablePayments: List<ReceivablePayment> = emptyList(),
    val Wishlists: List<WishlistItem> = emptyList(),
    val FinancialEvents: List<FinancialEvent> = emptyList(),
    val Attachments: List<AttachmentDoc> = emptyList(),
    val Notifications: List<AppNotification> = emptyList(),
    val AuditLogs: List<AuditLog> = emptyList(),
    val BackupLogs: List<BackupLog> = emptyList(),
    val ImportLogs: List<ImportLog> = emptyList()
)
