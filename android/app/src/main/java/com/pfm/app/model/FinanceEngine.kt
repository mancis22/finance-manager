package com.pfm.app.model

import java.text.NumberFormat
import java.time.LocalDate
import java.time.ZoneId
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.Locale

data class DueAlert(
    val id: String,
    val title: String,
    val message: String,
    val badge: String,
    val isCritical: Boolean
)

data class PeriodCashflow(
    val income: Long,
    val expense: Long,
    val net: Long
)

object FinanceEngine {
    val JAKARTA_ZONE: ZoneId = ZoneId.of("Asia/Jakarta")
    private val DATE_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy")
    private val ISO_DATE_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd")
    private val MONTH_FMT = DateTimeFormatter.ofPattern("yyyy-MM")

    fun todayIso(): String = LocalDate.now(JAKARTA_ZONE).format(ISO_DATE_FMT)

    fun currentMonthKey(): String = LocalDate.now(JAKARTA_ZONE).format(MONTH_FMT)

    fun nowIsoTimestamp(): String = ZonedDateTime.now(JAKARTA_ZONE).toOffsetDateTime().toString()

    fun formatDateDDMMYYYY(iso: String): String {
        return try {
            val clean = iso.take(10)
            LocalDate.parse(clean, ISO_DATE_FMT).format(DATE_FMT)
        } catch (_: Exception) {
            iso
        }
    }

    fun formatIdr(amount: Long, hide: Boolean = false): String {
        if (hide) return "Rp ••••••"
        val nf = NumberFormat.getNumberInstance(Locale("id", "ID"))
        nf.maximumFractionDigits = 0
        return if (amount < 0) "-Rp ${nf.format(kotlin.math.abs(amount))}" else "Rp ${nf.format(amount)}"
    }

    fun hashPinSimple(pin: String): String {
        var hash = 0
        val salted = "pfm-jakarta:$pin"
        for (ch in salted) {
            hash = (hash shl 5) - hash + ch.code
        }
        return hash.toString(16)
    }

    fun computeAccountBalance(db: FinanceDatabase, accountId: String): Long {
        val acc = db.Accounts.find { it.id == accountId } ?: return 0L
        var balance = acc.initial_balance
        for (tx in db.Transactions) {
            if (tx.status != "posted" || tx.account_id != accountId) continue
            if (tx.type == "income") balance += tx.amount else balance -= tx.amount
        }
        for (tr in db.Transfers) {
            if (tr.status != "posted") continue
            if (tr.from_account_id == accountId) balance -= (tr.amount + tr.admin_fee)
            if (tr.to_account_id == accountId) balance += tr.amount
        }
        return balance
    }

    fun computeTotalBalance(db: FinanceDatabase): Long {
        return db.Accounts
            .filter { it.status == "active" }
            .sumOf { computeAccountBalance(db, it.id) }
    }

    fun computePeriodCashflow(db: FinanceDatabase, monthKey: String = currentMonthKey()): PeriodCashflow {
        var inc = 0L
        var exp = 0L
        for (tx in db.Transactions) {
            if (tx.status != "posted" || !tx.date.startsWith(monthKey)) continue
            if (tx.type == "income") inc += tx.amount else exp += tx.amount
        }
        return PeriodCashflow(inc, exp, inc - exp)
    }

    fun computeDebtRemaining(db: FinanceDatabase, debt: Debt): Long {
        val paid = db.DebtPayments
            .filter { it.status == "posted" && it.debt_id == debt.id }
            .sumOf { it.amount }
        return (debt.initial_amount - paid).coerceAtLeast(0L)
    }

    fun computeReceivableRemaining(db: FinanceDatabase, rec: Receivable): Long {
        val paid = db.ReceivablePayments
            .filter { it.status == "posted" && it.receivable_id == rec.id }
            .sumOf { it.amount }
        return (rec.initial_amount - paid).coerceAtLeast(0L)
    }

    fun computeGoalSaved(db: FinanceDatabase, goal: SavingsGoal): Long {
        if (goal.mode == "real_account" && goal.linked_account_id != null) {
            return computeAccountBalance(db, goal.linked_account_id).coerceAtLeast(0L)
        }
        var total = 0L
        for (c in db.SavingsContributions) {
            if (c.status != "posted" || c.goal_id != goal.id) continue
            total += if (c.direction == "deposit") c.amount else -c.amount
        }
        return total.coerceAtLeast(0L)
    }

    fun computeEmergencyBalance(db: FinanceDatabase): Long {
        var total = 0L
        for (e in db.EmergencyFunds) {
            if (e.status != "posted") continue
            total += if (e.direction == "deposit") e.amount else -e.amount
        }
        return total.coerceAtLeast(0L)
    }

    fun computeBudgetSpent(db: FinanceDatabase, budget: Budget): Long {
        return db.Transactions
            .filter {
                it.status == "posted" &&
                    it.type == "expense" &&
                    it.category_id == budget.category_id &&
                    it.date.startsWith(budget.period_key)
            }
            .sumOf { it.amount }
    }

    fun buildH3DueAlerts(db: FinanceDatabase): List<DueAlert> {
        val today = LocalDate.now(JAKARTA_ZONE)
        val alerts = mutableListOf<DueAlert>()

        fun diffDays(isoDate: String): Long? {
            return try {
                ChronoUnit.DAYS.between(today, LocalDate.parse(isoDate.take(10), ISO_DATE_FMT))
            } catch (_: Exception) {
                null
            }
        }

        fun badgeFor(diff: Long): String = when {
            diff < 0 -> "Terlambat ${kotlin.math.abs(diff)}h"
            diff == 0L -> "Hari Ini"
            else -> "H-$diff"
        }

        for (rec in db.RecurringTransactions) {
            if (rec.status != "active") continue
            val diff = diffDays(rec.next_due_date) ?: continue
            if (diff <= 3L) {
                alerts.add(
                    DueAlert(
                        id = "rec-${rec.id}",
                        title = rec.title,
                        message = "Tagihan berulang · ${formatIdr(rec.amount)} (${formatDateDDMMYYYY(rec.next_due_date)})",
                        badge = badgeFor(diff),
                        isCritical = diff <= 0L
                    )
                )
            }
        }

        for (debt in db.Debts) {
            if (debt.status == "paid") continue
            val rem = computeDebtRemaining(db, debt)
            if (rem <= 0L) continue
            val diff = diffDays(debt.due_date) ?: continue
            if (diff <= 3L) {
                alerts.add(
                    DueAlert(
                        id = "debt-${debt.id}",
                        title = "Utang: ${debt.title}",
                        message = "${debt.lender_name} · Sisa ${formatIdr(rem)}",
                        badge = badgeFor(diff),
                        isCritical = diff <= 0L
                    )
                )
            }
        }

        for (r in db.Receivables) {
            if (r.status == "paid") continue
            val rem = computeReceivableRemaining(db, r)
            if (rem <= 0L) continue
            val diff = diffDays(r.due_date) ?: continue
            if (diff <= 3L) {
                alerts.add(
                    DueAlert(
                        id = "recv-${r.id}",
                        title = "Piutang: ${r.title}",
                        message = "Dari ${r.borrower_name} · Sisa ${formatIdr(rem)}",
                        badge = badgeFor(diff),
                        isCritical = false
                    )
                )
            }
        }

        for (ev in db.FinancialEvents) {
            if (ev.status != "pending") continue
            val diff = diffDays(ev.date) ?: continue
            if (diff <= 3L) {
                alerts.add(
                    DueAlert(
                        id = "ev-${ev.id}",
                        title = ev.title,
                        message = "Agenda · ${formatDateDDMMYYYY(ev.date)}",
                        badge = badgeFor(diff),
                        isCritical = diff <= 0L
                    )
                )
            }
        }

        return alerts
    }
}
