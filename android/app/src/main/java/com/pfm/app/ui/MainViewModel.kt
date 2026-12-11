package com.pfm.app.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.pfm.app.data.FinanceRepository
import com.pfm.app.model.*
import com.pfm.app.notifications.DueReminderWorker
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import java.util.UUID

enum class NavTab {
    DASHBOARD,
    TRANSACTIONS,
    ACCOUNTS,
    PLANNING,
    SETTINGS
}

class MainViewModel(application: Application) : AndroidViewModel(application) {
    private val repo = FinanceRepository(application)

    private val _db = MutableStateFlow(repo.loadDatabase())
    val db: StateFlow<FinanceDatabase> = _db.asStateFlow()

    private val _activeTab = MutableStateFlow(NavTab.DASHBOARD)
    val activeTab: StateFlow<NavTab> = _activeTab.asStateFlow()

    private val _isLocked = MutableStateFlow(
        _db.value.Profiles.firstOrNull()?.let {
            (it.pin_enabled && it.pin_hash.isNotEmpty()) || it.biometric_enabled
        } ?: false
    )
    val isLocked: StateFlow<Boolean> = _isLocked.asStateFlow()

    private val _statusMessage = MutableStateFlow<String?>(null)
    val statusMessage: StateFlow<String?> = _statusMessage.asStateFlow()

    private val _isSyncing = MutableStateFlow(false)
    val isSyncing: StateFlow<Boolean> = _isSyncing.asStateFlow()

    fun selectTab(tab: NavTab) {
        _activeTab.value = tab
    }

    fun clearStatus() {
        _statusMessage.value = null
    }

    fun unlockWithBiometricSuccess() {
        _isLocked.value = false
    }

    fun unlockWithPin(pin: String): Boolean {
        val prof = _db.value.Profiles.firstOrNull() ?: return true
        if (prof.pin_hash.isEmpty() || FinanceEngine.hashPinSimple(pin) == prof.pin_hash) {
            _isLocked.value = false
            return true
        }
        return false
    }

    fun lockNow() {
        val prof = _db.value.Profiles.firstOrNull() ?: return
        if ((prof.pin_enabled && prof.pin_hash.isNotEmpty()) || prof.biometric_enabled) {
            _isLocked.value = true
        }
    }

    private fun updateDatabase(auditSummary: String? = null, transform: (FinanceDatabase) -> FinanceDatabase) {
        val current = _db.value
        val updated = transform(current).let { next ->
            if (auditSummary != null) {
                val now = FinanceEngine.nowIsoTimestamp()
                val log = AuditLog(
                    id = UUID.randomUUID().toString(),
                    created_at = now,
                    updated_at = now,
                    entity = "AndroidNative",
                    entity_id = UUID.randomUUID().toString(),
                    action = "update",
                    summary = auditSummary
                )
                next.copy(AuditLogs = listOf(log) + next.AuditLogs)
            } else {
                next
            }
        }
        _db.value = updated
        repo.saveDatabase(updated)
    }

    fun toggleHideBalances() {
        updateDatabase { cur ->
            cur.copy(
                Profiles = cur.Profiles.mapIndexed { idx, p ->
                    if (idx == 0) p.copy(hide_balances = !p.hide_balances, updated_at = FinanceEngine.nowIsoTimestamp()) else p
                }
            )
        }
    }

    fun updateProfileSettings(
        gasUrl: String? = null,
        biometricEnabled: Boolean? = null,
        h3Enabled: Boolean? = null,
        newPin: String? = null,
        disablePin: Boolean = false
    ) {
        val now = FinanceEngine.nowIsoTimestamp()
        updateDatabase("Pembaruan pengaturan Android") { cur ->
            cur.copy(
                Profiles = cur.Profiles.mapIndexed { idx, p ->
                    if (idx != 0) p else p.copy(
                        gas_webapp_url = gasUrl ?: p.gas_webapp_url,
                        biometric_enabled = biometricEnabled ?: p.biometric_enabled,
                        h3_notifications_enabled = h3Enabled ?: p.h3_notifications_enabled,
                        pin_enabled = when {
                            disablePin -> false
                            newPin != null -> true
                            else -> p.pin_enabled
                        },
                        pin_hash = when {
                            disablePin -> ""
                            newPin != null -> FinanceEngine.hashPinSimple(newPin)
                            else -> p.pin_hash
                        },
                        updated_at = now
                    )
                }
            )
        }
        _statusMessage.value = "Pengaturan disimpan"
    }

    fun addTransaction(
        type: String,
        amount: Long,
        accountId: String,
        categoryId: String,
        merchant: String,
        description: String
    ) {
        if (amount <= 0) return
        val now = FinanceEngine.nowIsoTimestamp()
        val tx = Transaction(
            id = UUID.randomUUID().toString(),
            created_at = now,
            updated_at = now,
            status = "posted",
            date = FinanceEngine.todayIso(),
            type = type,
            amount = amount,
            account_id = accountId,
            category_id = categoryId,
            merchant = merchant.ifBlank { if (type == "income") "Pemasukan" else "Pengeluaran" },
            description = description
        )
        updateDatabase("Catat $type ${FinanceEngine.formatIdr(amount)}") { cur ->
            cur.copy(Transactions = listOf(tx) + cur.Transactions)
        }
        _statusMessage.value = "Transaksi berhasil dicatat"
    }

    fun voidTransaction(txId: String) {
        val now = FinanceEngine.nowIsoTimestamp()
        updateDatabase("Void transaksi ${txId.take(8)}") { cur ->
            cur.copy(
                Transactions = cur.Transactions.map {
                    if (it.id == txId) it.copy(status = "voided", void_reason = "Koreksi pengguna", updated_at = now) else it
                }
            )
        }
        _statusMessage.value = "Transaksi dibatalkan (Void)"
    }

    fun addTransfer(fromAccountId: String, toAccountId: String, amount: Long, adminFee: Long, notes: String) {
        if (fromAccountId == toAccountId || amount <= 0) return
        val now = FinanceEngine.nowIsoTimestamp()
        val tr = Transfer(
            id = UUID.randomUUID().toString(),
            created_at = now,
            updated_at = now,
            status = "posted",
            date = FinanceEngine.todayIso(),
            from_account_id = fromAccountId,
            to_account_id = toAccountId,
            amount = amount,
            admin_fee = adminFee.coerceAtLeast(0L),
            notes = notes
        )
        updateDatabase("Transfer antar rekening ${FinanceEngine.formatIdr(amount)}") { cur ->
            cur.copy(Transfers = listOf(tr) + cur.Transfers)
        }
        _statusMessage.value = "Transfer antar rekening dicatat"
    }

    fun recordDebtPayment(debtId: String, accountId: String, amount: Long) {
        if (amount <= 0) return
        val now = FinanceEngine.nowIsoTimestamp()
        val today = FinanceEngine.todayIso()
        updateDatabase("Bayar utang ${FinanceEngine.formatIdr(amount)} (1x kas)") { cur ->
            val debt = cur.Debts.find { it.id == debtId } ?: return@updateDatabase cur
            val payId = UUID.randomUUID().toString()
            val txId = UUID.randomUUID().toString()
            val expCatId = cur.Categories.find { it.id == "cat-exp-debt" }?.id
                ?: cur.Categories.find { it.type == "expense" }?.id.orEmpty()
            val remBefore = FinanceEngine.computeDebtRemaining(cur, debt)
            val isPaidOff = amount >= remBefore

            val linkedTx = Transaction(
                id = txId,
                created_at = now,
                updated_at = now,
                status = "posted",
                date = today,
                type = "expense",
                amount = amount,
                account_id = accountId,
                category_id = expCatId,
                subcategory = if (isPaidOff) "Pelunasan Utang" else "Cicilan Pinjaman",
                merchant = debt.lender_name,
                description = "Pembayaran utang: ${debt.title}",
                linked_entity_type = "debt_payment",
                linked_entity_id = payId
            )

            val pay = DebtPayment(
                id = payId,
                created_at = now,
                updated_at = now,
                status = "posted",
                debt_id = debt.id,
                date = today,
                amount = amount,
                account_id = accountId,
                transaction_id = txId,
                is_late = today > debt.due_date,
                notes = "Pembayaran via Android"
            )

            cur.copy(
                Transactions = listOf(linkedTx) + cur.Transactions,
                DebtPayments = listOf(pay) + cur.DebtPayments,
                Debts = cur.Debts.map { d ->
                    if (d.id == debt.id) d.copy(status = if (isPaidOff) "paid" else "unpaid", updated_at = now) else d
                }
            )
        }
        _statusMessage.value = "Pembayaran utang dicatat (1x arus kas)"
    }

    fun syncPush() {
        viewModelScope.launch {
            _isSyncing.value = true
            val result = repo.pushToAppsScript(_db.value)
            _isSyncing.value = false
            result.onSuccess { syncedAt ->
                updateDatabase { cur ->
                    cur.copy(
                        Profiles = cur.Profiles.mapIndexed { idx, p ->
                            if (idx == 0) p.copy(last_synced_at = syncedAt, updated_at = syncedAt) else p
                        }
                    )
                }
                _statusMessage.value = "Berhasil push snapshot ke Google Drive"
            }.onFailure { err ->
                _statusMessage.value = err.message ?: "Gagal push ke Apps Script"
            }
        }
    }

    fun syncPull() {
        viewModelScope.launch {
            _isSyncing.value = true
            val result = repo.pullFromAppsScript(_db.value)
            _isSyncing.value = false
            result.onSuccess { remote ->
                val localProf = _db.value.Profiles.firstOrNull()
                val mergedProfiles = remote.Profiles.mapIndexed { idx, p ->
                    if (idx == 0 && localProf != null) {
                        p.copy(
                            biometric_enabled = localProf.biometric_enabled,
                            last_synced_at = FinanceEngine.nowIsoTimestamp()
                        )
                    } else p
                }.ifEmpty { _db.value.Profiles }
                val merged = remote.copy(Profiles = mergedProfiles)
                _db.value = merged
                repo.saveDatabase(merged)
                _statusMessage.value = "Data berhasil dipulihkan dari Cloud Apps Script"
            }.onFailure { err ->
                _statusMessage.value = err.message ?: "Gagal menarik data cloud"
            }
        }
    }

    fun testH3NotificationNow() {
        val alerts = FinanceEngine.buildH3DueAlerts(_db.value)
        val body = if (alerts.isEmpty()) {
            "Tidak ada tagihan atau utang jatuh tempo dalam 3 hari."
        } else {
            alerts.take(3).joinToString("\n") { "• [${it.badge}] ${it.title}" }
        }
        DueReminderWorker.dispatchNotification(getApplication(), alerts.size, body)
        _statusMessage.value = "Notifikasi H-3 dikirim ke panel Android"
    }
}
