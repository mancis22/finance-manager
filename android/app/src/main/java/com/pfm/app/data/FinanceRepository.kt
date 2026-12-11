package com.pfm.app.data

import android.content.Context
import com.pfm.app.model.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.UUID

@Serializable
private data class GasPushRequest(
    val action: String,
    val schema_version: String,
    val pushed_at: String,
    val snapshot: FinanceDatabase
)

@Serializable
private data class GasGenericResponse(
    val ok: Boolean = false,
    val synced_at: String? = null,
    val snapshot: FinanceDatabase? = null,
    val error: String? = null,
    val message: String? = null
)

class FinanceRepository(private val context: Context) {

    private val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
        prettyPrint = false
    }

    private val storageFile: File
        get() = File(context.filesDir, "pfm_v2_database_store.json")

    fun loadDatabase(): FinanceDatabase {
        return try {
            if (storageFile.exists()) {
                val raw = storageFile.readText()
                val parsed = json.decodeFromString<FinanceDatabase>(raw)
                if (parsed.Accounts.isNotEmpty() || parsed.Profiles.isNotEmpty()) {
                    return parsed
                }
            }
            createInitialDatabase().also { saveDatabase(it) }
        } catch (_: Exception) {
            createInitialDatabase()
        }
    }

    fun saveDatabase(db: FinanceDatabase) {
        try {
            storageFile.writeText(json.encodeToString(db))
        } catch (_: Exception) {
        }
    }

    suspend fun pushToAppsScript(db: FinanceDatabase): Result<String> = withContext(Dispatchers.IO) {
        val urlStr = db.Profiles.firstOrNull()?.gas_webapp_url?.trim().orEmpty()
        if (!urlStr.startsWith("https://script.google.com/macros/")) {
            return@withContext Result.failure(IllegalArgumentException("URL Web App Google Apps Script tidak valid."))
        }
        try {
            val now = FinanceEngine.nowIsoTimestamp()
            val payload = json.encodeToString(
                GasPushRequest(
                    action = "sync_push",
                    schema_version = db.schema_version,
                    pushed_at = now,
                    snapshot = db
                )
            )
            val responseText = executeHttpPostFollowingRedirects(urlStr, payload)
            val parsed = json.decodeFromString<GasGenericResponse>(responseText)
            if (!parsed.ok) {
                return@withContext Result.failure(IllegalStateException(parsed.error ?: "Push ke GAS gagal."))
            }
            Result.success(parsed.synced_at ?: now)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun pullFromAppsScript(db: FinanceDatabase): Result<FinanceDatabase> = withContext(Dispatchers.IO) {
        val urlStr = db.Profiles.firstOrNull()?.gas_webapp_url?.trim().orEmpty()
        if (!urlStr.startsWith("https://script.google.com/macros/")) {
            return@withContext Result.failure(IllegalArgumentException("URL Web App Google Apps Script tidak valid."))
        }
        try {
            val sep = if (urlStr.contains("?")) "&" else "?"
            val pullUrl = "${urlStr}${sep}action=sync_pull"
            val conn = (URL(pullUrl).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                instanceFollowRedirects = true
                connectTimeout = 20000
                readTimeout = 20000
            }
            val code = conn.responseCode
            val body = (if (code in 200..299) conn.inputStream else conn.errorStream)
                ?.bufferedReader()?.readText().orEmpty()
            val parsed = json.decodeFromString<GasGenericResponse>(body)
            if (!parsed.ok || parsed.snapshot == null) {
                return@withContext Result.failure(
                    IllegalStateException(parsed.error ?: parsed.message ?: "Belum ada snapshot cloud di Drive.")
                )
            }
            Result.success(parsed.snapshot)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    private fun executeHttpPostFollowingRedirects(urlStr: String, bodyJson: String): String {
        var currentUrl = urlStr
        var redirects = 0
        while (redirects < 5) {
            val conn = (URL(currentUrl).openConnection() as HttpURLConnection).apply {
                instanceFollowRedirects = false
                connectTimeout = 20000
                readTimeout = 20000
                if (redirects == 0) {
                    requestMethod = "POST"
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                } else {
                    requestMethod = "GET"
                }
            }
            if (redirects == 0) {
                conn.outputStream.use { it.write(bodyJson.toByteArray(Charsets.UTF_8)) }
            }
            val code = conn.responseCode
            if (code in listOf(301, 302, 303, 307, 308)) {
                val loc = conn.getHeaderField("Location") ?: break
                currentUrl = loc
                redirects++
                conn.disconnect()
                continue
            }
            return (if (code in 200..299) conn.inputStream else conn.errorStream)
                ?.bufferedReader()?.readText().orEmpty()
        }
        throw IllegalStateException("Terlalu banyak redirect dari server Apps Script.")
    }

    fun createInitialDatabase(): FinanceDatabase {
        val now = FinanceEngine.nowIsoTimestamp()
        val today = LocalDate.now(FinanceEngine.JAKARTA_ZONE)
        val todayStr = today.format(DateTimeFormatter.ofPattern("yyyy-MM-dd"))
        val monthKey = today.format(DateTimeFormatter.ofPattern("yyyy-MM"))
        val h2Str = today.plusDays(2).format(DateTimeFormatter.ofPattern("yyyy-MM-dd"))

        return FinanceDatabase(
            schema_version = "2.0.0",
            Profiles = listOf(
                Profile(
                    id = "prof-owner-1",
                    created_at = now,
                    updated_at = now,
                    owner_name = "Iman Pratama",
                    household_name = "Keluarga Pratama",
                    h3_notifications_enabled = true
                )
            ),
            FamilyMembers = listOf(
                FamilyMember("fam-1", now, now, "active", "Iman Pratama", "Kepala Keluarga", 4_500_000L, "Operasional & transportasi"),
                FamilyMember("fam-2", now, now, "active", "Siti Rahmawati", "Pasangan", 5_000_000L, "Belanja rumah tangga")
            ),
            Accounts = listOf(
                Account("acc-bca", now, now, "active", "BCA Utama", "bank", "Bank Harian", "Bank BCA", 18_500_000L, "Rekening gaji & tagihan"),
                Account("acc-cash", now, now, "active", "Dompet Tunai", "cash", "Tunai", "Tunai", 1_250_000L, "Uang tunai harian"),
                Account("acc-gopay", now, now, "active", "GoPay / QRIS", "ewallet", "Dompet Digital", "GoPay", 950_000L, "Transaksi QRIS & transportasi"),
                Account("acc-darurat", now, now, "active", "Tabungan Khusus", "savings", "Simpanan", "Jenius", 15_000_000L, "Rekening dana cadangan")
            ),
            Categories = listOf(
                Category("cat-inc-salary", now, now, "active", "Gaji & Tunjangan", "income", listOf("Gaji Pokok", "Tunjangan"), "savings"),
                Category("cat-exp-food", now, now, "active", "Makanan & Minuman", "expense", listOf("Belanja Dapur", "Makan Luar"), "needs"),
                Category("cat-exp-bills", now, now, "active", "Utilitas & Tagihan", "expense", listOf("Listrik PLN", "Internet"), "needs"),
                Category("cat-exp-trans", now, now, "active", "Transportasi", "expense", listOf("BBM", "Parkir"), "needs"),
                Category("cat-exp-life", now, now, "active", "Gaya Hidup", "expense", listOf("Hiburan", "Belanja"), "wants"),
                Category("cat-exp-debt", now, now, "active", "Pembayaran Utang", "expense", listOf("Cicilan", "Pelunasan"), "needs")
            ),
            Transactions = listOf(
                Transaction(
                    id = UUID.randomUUID().toString(),
                    created_at = now,
                    updated_at = now,
                    status = "posted",
                    date = "${monthKey}-01",
                    type = "income",
                    amount = 16_500_000L,
                    account_id = "acc-bca",
                    category_id = "cat-inc-salary",
                    subcategory = "Gaji Pokok",
                    family_member_id = "fam-1",
                    merchant = "PT Nusantara Digital",
                    description = "Gaji Bulanan",
                    notes = ""
                ),
                Transaction(
                    id = UUID.randomUUID().toString(),
                    created_at = now,
                    updated_at = now,
                    status = "posted",
                    date = todayStr,
                    type = "expense",
                    amount = 425_000L,
                    account_id = "acc-gopay",
                    category_id = "cat-exp-food",
                    subcategory = "Belanja Dapur",
                    family_member_id = "fam-2",
                    merchant = "Superindo",
                    description = "Belanja kebutuhan dapur mingguan",
                    notes = ""
                )
            ),
            Budgets = listOf(
                Budget("bud-food", now, now, "active", "monthly", monthKey, "cat-exp-food", "", null, 4_000_000L, "Anggaran makan keluarga"),
                Budget("bud-bills", now, now, "active", "monthly", monthKey, "cat-exp-bills", "", null, 2_000_000L, "Tagihan bulanan")
            ),
            RecurringTransactions = listOf(
                RecurringTransaction(
                    id = "rec-internet",
                    created_at = now,
                    updated_at = now,
                    status = "active",
                    title = "Internet Rumah Fiber",
                    type = "expense",
                    amount = 385_000L,
                    account_id = "acc-bca",
                    category_id = "cat-exp-bills",
                    subcategory = "Internet",
                    frequency = "monthly",
                    next_due_date = h2Str,
                    last_run_date = null,
                    notes = "Jatuh tempo H-2 untuk demo pengingat"
                )
            ),
            SavingsGoals = listOf(
                SavingsGoal("goal-1", now, now, "active", "Liburan Keluarga", 12_000_000L, "${today.year}-12-20", "virtual", null, "Tabungan liburan akhir tahun")
            ),
            SavingsContributions = listOf(
                SavingsContribution("sc-1", now, now, "posted", "goal-1", todayStr, "deposit", 4_500_000L, "acc-bca", null, "Setoran awal")
            ),
            EmergencyFunds = listOf(
                EmergencyFundEntry("ef-1", now, now, "posted", todayStr, "deposit", 15_000_000L, "acc-darurat", null, 6, "Dana darurat awal")
            ),
            Debts = listOf(
                Debt("debt-1", now, now, "unpaid", "Bank Mandiri", "Cicilan Renovasi Dapur", 6_000_000L, "${monthKey}-01", h2Str, "Cicilan ringan")
            ),
            DebtPayments = listOf(
                DebtPayment("dp-1", now, now, "posted", "debt-1", todayStr, 1_500_000L, "acc-bca", "tx-dp-1", false, "Angsuran pertama")
            )
        )
    }
}
