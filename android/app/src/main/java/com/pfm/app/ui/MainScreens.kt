package com.pfm.app.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.pfm.app.model.*
import com.pfm.app.ui.theme.AmberWarn
import com.pfm.app.ui.theme.RoseAlert

@Composable
fun LockScreenView(
    hasPin: Boolean,
    hasBiometric: Boolean,
    onUnlockPin: (String) -> Boolean,
    onRequestBiometric: () -> Unit
) {
    var pin by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .padding(24.dp),
        contentAlignment = Alignment.Center
    ) {
        Surface(
            shape = RoundedCornerShape(24.dp),
            tonalElevation = 2.dp,
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier.padding(24.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Icon(
                    imageVector = Icons.Rounded.Lock,
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.primary,
                    modifier = Modifier.size(36.dp)
                )
                Text(
                    text = "Aplikasi Terkunci",
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = if (hasPin) "Masukkan PIN keamanan atau verifikasi biometrik perangkat."
                    else "Verifikasi sidik jari / Face ID untuk membuka data keuangan.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                if (hasPin) {
                    OutlinedTextField(
                        value = pin,
                        onValueChange = {
                            pin = it.filter { ch -> ch.isDigit() }.take(6)
                            error = null
                        },
                        label = { Text("PIN Keamanan (4–6 digit)") },
                        visualTransformation = PasswordVisualTransformation(),
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Button(
                        onClick = {
                            if (!onUnlockPin(pin)) error = "PIN tidak sesuai."
                        },
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(48.dp)
                    ) {
                        Text("Buka dengan PIN")
                    }
                }

                if (hasBiometric) {
                    OutlinedButton(
                        onClick = onRequestBiometric,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(48.dp)
                    ) {
                        Icon(Icons.Rounded.Fingerprint, contentDescription = null)
                        Spacer(Modifier.width(8.dp))
                        Text("Buka dengan Biometrik")
                    }
                }

                if (error != null) {
                    Text(
                        text = error!!,
                        color = RoseAlert,
                        style = MaterialTheme.typography.bodySmall
                    )
                }
            }
        }
    }
}

@Composable
fun FloatingBottomDock(
    activeTab: NavTab,
    onSelectTab: (NavTab) -> Unit,
    onQuickAdd: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier
            .padding(horizontal = 16.dp, vertical = 14.dp)
            .height(64.dp),
        shape = CircleShape,
        color = MaterialTheme.colorScheme.surface,
        shadowElevation = 10.dp,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
    ) {
        Row(
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceEvenly
        ) {
            DockItem(
                icon = Icons.Rounded.Home,
                label = "Home",
                selected = activeTab == NavTab.DASHBOARD,
                onClick = { onSelectTab(NavTab.DASHBOARD) }
            )
            DockItem(
                icon = Icons.Rounded.SwapHoriz,
                label = "Transaksi",
                selected = activeTab == NavTab.TRANSACTIONS,
                onClick = { onSelectTab(NavTab.TRANSACTIONS) }
            )
            FloatingActionButton(
                onClick = onQuickAdd,
                shape = CircleShape,
                containerColor = MaterialTheme.colorScheme.primary,
                contentColor = MaterialTheme.colorScheme.onPrimary,
                modifier = Modifier.size(46.dp)
            ) {
                Icon(Icons.Rounded.Add, contentDescription = "Catat Transaksi")
            }
            DockItem(
                icon = Icons.Rounded.AccountBalanceWallet,
                label = "Rekening",
                selected = activeTab == NavTab.ACCOUNTS,
                onClick = { onSelectTab(NavTab.ACCOUNTS) }
            )
            DockItem(
                icon = Icons.Rounded.Settings,
                label = "Menu",
                selected = activeTab == NavTab.SETTINGS || activeTab == NavTab.PLANNING,
                onClick = { onSelectTab(if (activeTab == NavTab.SETTINGS) NavTab.PLANNING else NavTab.SETTINGS) }
            )
        }
    }
}

@Composable
private fun RowScope.DockItem(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    label: String,
    selected: Boolean,
    onClick: () -> Unit
) {
    val tint = if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant
    TextButton(
        onClick = onClick,
        modifier = Modifier.weight(1f),
        contentPadding = PaddingValues(vertical = 4.dp)
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Icon(icon, contentDescription = label, tint = tint, modifier = Modifier.size(20.dp))
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall,
                color = tint,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@Composable
fun DashboardTab(
    db: FinanceDatabase,
    hideBalances: Boolean,
    onNavigatePlanning: () -> Unit
) {
    val totalBalance = remember(db) { FinanceEngine.computeTotalBalance(db) }
    val cashflow = remember(db) { FinanceEngine.computePeriodCashflow(db) }
    val alerts = remember(db) { FinanceEngine.buildH3DueAlerts(db) }
    val catMap = remember(db) { db.Categories.associateBy { it.id } }

    LazyColumn(
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 104.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Surface(
                shape = RoundedCornerShape(20.dp),
                color = MaterialTheme.colorScheme.primary,
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(20.dp)) {
                    Text(
                        text = "Total Saldo Rekening",
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onPrimary.copy(alpha = 0.85f)
                    )
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = FinanceEngine.formatIdr(totalBalance, hideBalances),
                        style = MaterialTheme.typography.headlineMedium,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onPrimary
                    )
                    Spacer(Modifier.height(14.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column {
                            Text("Pemasukan Bulan Ini", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onPrimary.copy(0.8f))
                            Text(FinanceEngine.formatIdr(cashflow.income, hideBalances), fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.onPrimary)
                        }
                        Column(horizontalAlignment = Alignment.End) {
                            Text("Pengeluaran Bulan Ini", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onPrimary.copy(0.8f))
                            Text(FinanceEngine.formatIdr(cashflow.expense, hideBalances), fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.onPrimary)
                        }
                    }
                }
            }
        }

        if (alerts.isNotEmpty()) {
            item {
                Surface(
                    shape = RoundedCornerShape(18.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text("Pengingat Jatuh Tempo H-3", fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleSmall)
                            TextButton(onClick = onNavigatePlanning) { Text("Kelola") }
                        }
                        alerts.take(4).forEach { alert ->
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(alert.title, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodyMedium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                    Text(alert.message, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                }
                                Text(
                                    text = alert.badge,
                                    color = if (alert.isCritical) RoseAlert else AmberWarn,
                                    fontWeight = FontWeight.Bold,
                                    style = MaterialTheme.typography.labelMedium
                                )
                            }
                        }
                    }
                }
            }
        }

        item {
            Text(
                text = "Transaksi Terbaru",
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.Bold,
                modifier = Modifier.padding(top = 4.dp)
            )
        }

        items(db.Transactions.filter { it.status == "posted" }.take(6), key = { it.id }) { tx ->
            Surface(
                shape = RoundedCornerShape(16.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier.padding(14.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(tx.merchant.ifBlank { tx.description }, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text(
                            text = "${FinanceEngine.formatDateDDMMYYYY(tx.date)} · ${catMap[tx.category_id]?.name ?: "Umum"}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    Text(
                        text = (if (tx.type == "income") "+" else "-") + FinanceEngine.formatIdr(tx.amount, hideBalances),
                        fontWeight = FontWeight.Bold,
                        color = if (tx.type == "income") MaterialTheme.colorScheme.primary else RoseAlert
                    )
                }
            }
        }
    }
}

@Composable
fun TransactionsTab(
    db: FinanceDatabase,
    hideBalances: Boolean,
    onVoid: (String) -> Unit
) {
    var search by remember { mutableStateOf("") }
    val catMap = remember(db) { db.Categories.associateBy { it.id } }
    val accMap = remember(db) { db.Accounts.associateBy { it.id } }
    val filtered = remember(db.Transactions, search) {
        db.Transactions.filter {
            search.isBlank() ||
                it.merchant.contains(search, ignoreCase = true) ||
                it.description.contains(search, ignoreCase = true)
        }
    }

    LazyColumn(
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 104.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        item {
            OutlinedTextField(
                value = search,
                onValueChange = { search = it },
                placeholder = { Text("Cari merchant atau deskripsi...") },
                leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null) },
                singleLine = true,
                shape = RoundedCornerShape(16.dp),
                modifier = Modifier.fillMaxWidth()
            )
        }

        items(filtered, key = { it.id }) { tx ->
            Surface(
                shape = RoundedCornerShape(16.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier.padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = tx.merchant.ifBlank { tx.description },
                            fontWeight = FontWeight.SemiBold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = "${FinanceEngine.formatDateDDMMYYYY(tx.date)} · ${accMap[tx.account_id]?.name ?: "-"} · ${catMap[tx.category_id]?.name ?: "-"}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        if (tx.status == "voided") {
                            Text("Dibatalkan (Void)", style = MaterialTheme.typography.labelSmall, color = RoseAlert)
                        }
                    }
                    Column(horizontalAlignment = Alignment.End) {
                        Text(
                            text = (if (tx.type == "income") "+" else "-") + FinanceEngine.formatIdr(tx.amount, hideBalances),
                            fontWeight = FontWeight.Bold,
                            color = if (tx.status == "voided") MaterialTheme.colorScheme.onSurfaceVariant
                            else if (tx.type == "income") MaterialTheme.colorScheme.primary else RoseAlert
                        )
                        if (tx.status == "posted") {
                            TextButton(
                                onClick = { onVoid(tx.id) },
                                contentPadding = PaddingValues(horizontal = 6.dp, vertical = 0.dp)
                            ) {
                                Text("Void", style = MaterialTheme.typography.labelSmall)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun AccountsTab(
    db: FinanceDatabase,
    hideBalances: Boolean,
    onTransfer: (String, String, Long, Long, String) -> Unit
) {
    var showTransfer by remember { mutableStateOf(false) }

    LazyColumn(
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 104.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Daftar Rekening & Dompet", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                FilledTonalButton(onClick = { showTransfer = true }) {
                    Icon(Icons.Rounded.SyncAlt, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Transfer")
                }
            }
        }

        items(db.Accounts.filter { it.status == "active" }, key = { it.id }) { acc ->
            val bal = remember(db, acc.id) { FinanceEngine.computeAccountBalance(db, acc.id) }
            Surface(
                shape = RoundedCornerShape(16.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier.padding(16.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(acc.name, fontWeight = FontWeight.Bold)
                        Text(
                            text = "${acc.institution} · ${acc.type.uppercase()}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    Text(
                        text = FinanceEngine.formatIdr(bal, hideBalances),
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.primary
                    )
                }
            }
        }
    }

    if (showTransfer && db.Accounts.size >= 2) {
        var fromId by remember { mutableStateOf(db.Accounts.first().id) }
        var toId by remember { mutableStateOf(db.Accounts[1].id) }
        var amountStr by remember { mutableStateOf("") }
        var feeStr by remember { mutableStateOf("0") }
        AlertDialog(
            onDismissRequest = { showTransfer = false },
            title = { Text("Transfer Antar Rekening") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Dari: ${db.Accounts.find { it.id == fromId }?.name}", style = MaterialTheme.typography.bodySmall)
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        db.Accounts.take(3).forEach { a ->
                            FilterChip(selected = fromId == a.id, onClick = { fromId = a.id }, label = { Text(a.name, maxLines = 1) })
                        }
                    }
                    Text("Ke: ${db.Accounts.find { it.id == toId }?.name}", style = MaterialTheme.typography.bodySmall)
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        db.Accounts.take(3).forEach { a ->
                            FilterChip(selected = toId == a.id, onClick = { toId = a.id }, label = { Text(a.name, maxLines = 1) })
                        }
                    }
                    OutlinedTextField(
                        value = amountStr,
                        onValueChange = { amountStr = it.filter { c -> c.isDigit() } },
                        label = { Text("Nominal (Rp)") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true
                    )
                    OutlinedTextField(
                        value = feeStr,
                        onValueChange = { feeStr = it.filter { c -> c.isDigit() } },
                        label = { Text("Biaya Admin (Rp)") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true
                    )
                }
            },
            confirmButton = {
                Button(onClick = {
                    val amt = amountStr.toLongOrNull() ?: 0L
                    val fee = feeStr.toLongOrNull() ?: 0L
                    if (amt > 0 && fromId != toId) {
                        onTransfer(fromId, toId, amt, fee, "Transfer mobile Android")
                        showTransfer = false
                    }
                }) { Text("Simpan") }
            },
            dismissButton = {
                TextButton(onClick = { showTransfer = false }) { Text("Batal") }
            }
        )
    }
}

@Composable
fun PlanningAndDebtsTab(
    db: FinanceDatabase,
    hideBalances: Boolean,
    onPayDebt: (String, String, Long) -> Unit
) {
    val emergencyBal = remember(db) { FinanceEngine.computeEmergencyBalance(db) }
    val catMap = remember(db) { db.Categories.associateBy { it.id } }

    LazyColumn(
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 104.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text("Dana Darurat Terkumpul", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Text(FinanceEngine.formatIdr(emergencyBal, hideBalances), style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary)
                }
            }
        }

        item { Text("Anggaran Bulan Ini", fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleSmall) }
        items(db.Budgets.filter { it.status == "active" }, key = { it.id }) { b ->
            val spent = remember(db, b) { FinanceEngine.computeBudgetSpent(db, b) }
            val ratio = (spent.toFloat() / b.amount_limit.coerceAtLeast(1L).toFloat()).coerceIn(0f, 1f)
            Surface(
                shape = RoundedCornerShape(16.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(catMap[b.category_id]?.name ?: "Kategori", fontWeight = FontWeight.SemiBold)
                        Text("${FinanceEngine.formatIdr(spent, hideBalances)} / ${FinanceEngine.formatIdr(b.amount_limit, hideBalances)}", style = MaterialTheme.typography.bodySmall)
                    }
                    LinearProgressIndicator(progress = { ratio }, modifier = Modifier.fillMaxWidth())
                }
            }
        }

        item { Text("Utang Berjalan", fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleSmall) }
        items(db.Debts.filter { it.status != "paid" }, key = { it.id }) { d ->
            val rem = remember(db, d) { FinanceEngine.computeDebtRemaining(db, d) }
            Surface(
                shape = RoundedCornerShape(16.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier.padding(14.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(d.title, fontWeight = FontWeight.Bold)
                        Text("${d.lender_name} · Sisa ${FinanceEngine.formatIdr(rem, hideBalances)}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    val firstAcc = db.Accounts.firstOrNull()?.id.orEmpty()
                    if (rem > 0 && firstAcc.isNotEmpty()) {
                        FilledTonalButton(onClick = { onPayDebt(d.id, firstAcc, rem.coerceAtMost(500_000L)) }) {
                            Text("Bayar Cicilan")
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun SettingsTab(
    db: FinanceDatabase,
    isSyncing: Boolean,
    canUseBiometric: Boolean,
    onPushCloud: () -> Unit,
    onPullCloud: () -> Unit,
    onSaveSettings: (gasUrl: String?, biometric: Boolean?, h3: Boolean?, newPin: String?, disablePin: Boolean) -> Unit,
    onTestH3: () -> Unit,
    onOpenPlanning: () -> Unit
) {
    val profile = db.Profiles.firstOrNull() ?: Profile()
    var gasUrl by remember(profile.gas_webapp_url) { mutableStateOf(profile.gas_webapp_url) }
    var newPin by remember { mutableStateOf("") }

    LazyColumn(
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 104.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            OutlinedButton(onClick = onOpenPlanning, modifier = Modifier.fillMaxWidth()) {
                Text("Buka Anggaran, Dana Darurat & Utang")
            }
        }

        item {
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Sinkronisasi Cloud Google Apps Script", fontWeight = FontWeight.Bold)
                    OutlinedTextField(
                        value = gasUrl,
                        onValueChange = { gasUrl = it },
                        label = { Text("URL Web App GAS") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = {
                                onSaveSettings(gasUrl.trim(), null, null, null, false)
                                onPushCloud()
                            },
                            enabled = !isSyncing,
                            modifier = Modifier.weight(1f)
                        ) {
                            Text(if (isSyncing) "Sync..." else "Push Cloud")
                        }
                        OutlinedButton(
                            onClick = {
                                onSaveSettings(gasUrl.trim(), null, null, null, false)
                                onPullCloud()
                            },
                            enabled = !isSyncing,
                            modifier = Modifier.weight(1f)
                        ) {
                            Text("Pull Cloud")
                        }
                    }
                    if (profile.last_synced_at.isNotEmpty()) {
                        Text(
                            text = "Terakhir sinkron: ${FinanceEngine.formatDateDDMMYYYY(profile.last_synced_at)}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }
        }

        item {
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Keamanan Biometrik & Pengingat H-3", fontWeight = FontWeight.Bold)
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Kunci Biometrik (Sidik Jari / Face ID)")
                        Switch(
                            checked = profile.biometric_enabled,
                            enabled = canUseBiometric,
                            onCheckedChange = { onSaveSettings(null, it, null, null, false) }
                        )
                    }
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Pengingat Jatuh Tempo H-3")
                        Switch(
                            checked = profile.h3_notifications_enabled,
                            onCheckedChange = { onSaveSettings(null, null, it, null, false) }
                        )
                    }
                    OutlinedButton(onClick = onTestH3, modifier = Modifier.fillMaxWidth()) {
                        Text("Uji Notifikasi H-3 Sekarang")
                    }
                    OutlinedTextField(
                        value = newPin,
                        onValueChange = { newPin = it.filter { c -> c.isDigit() }.take(6) },
                        label = { Text("Atur PIN Baru (4–6 digit)") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = {
                                if (newPin.length >= 4) {
                                    onSaveSettings(null, null, null, newPin, false)
                                    newPin = ""
                                }
                            },
                            modifier = Modifier.weight(1f)
                        ) { Text("Aktifkan PIN") }
                        if (profile.pin_enabled) {
                            OutlinedButton(
                                onClick = { onSaveSettings(null, null, null, null, true) },
                                modifier = Modifier.weight(1f)
                            ) { Text("Matikan PIN") }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun AddTransactionDialog(
    db: FinanceDatabase,
    onDismiss: () -> Unit,
    onSubmit: (type: String, amount: Long, accountId: String, categoryId: String, merchant: String, desc: String) -> Unit
) {
    var type by remember { mutableStateOf("expense") }
    var amountStr by remember { mutableStateOf("") }
    var merchant by remember { mutableStateOf("") }
    var desc by remember { mutableStateOf("") }
    var accountId by remember { mutableStateOf(db.Accounts.firstOrNull()?.id.orEmpty()) }
    val matchingCats = remember(db.Categories, type) { db.Categories.filter { it.type == type } }
    var categoryId by remember(type) { mutableStateOf(matchingCats.firstOrNull()?.id.orEmpty()) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Catat Transaksi Baru") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(selected = type == "expense", onClick = { type = "expense" }, label = { Text("Pengeluaran") })
                    FilterChip(selected = type == "income", onClick = { type = "income" }, label = { Text("Pemasukan") })
                }
                OutlinedTextField(
                    value = amountStr,
                    onValueChange = { amountStr = it.filter { c -> c.isDigit() } },
                    label = { Text("Nominal (Rp)") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    singleLine = true
                )
                OutlinedTextField(
                    value = merchant,
                    onValueChange = { merchant = it },
                    label = { Text("Merchant / Sumber") },
                    singleLine = true
                )
                OutlinedTextField(
                    value = desc,
                    onValueChange = { desc = it },
                    label = { Text("Deskripsi") },
                    singleLine = true
                )
                Text("Rekening: ${db.Accounts.find { it.id == accountId }?.name ?: "-"}", style = MaterialTheme.typography.bodySmall)
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    db.Accounts.take(3).forEach { a ->
                        FilterChip(selected = accountId == a.id, onClick = { accountId = a.id }, label = { Text(a.name, maxLines = 1) })
                    }
                }
                Text("Kategori: ${matchingCats.find { it.id == categoryId }?.name ?: "-"}", style = MaterialTheme.typography.bodySmall)
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    matchingCats.take(3).forEach { c ->
                        FilterChip(selected = categoryId == c.id, onClick = { categoryId = c.id }, label = { Text(c.name, maxLines = 1) })
                    }
                }
            }
        },
        confirmButton = {
            Button(onClick = {
                val amt = amountStr.toLongOrNull() ?: 0L
                if (amt > 0 && accountId.isNotEmpty()) {
                    onSubmit(type, amt, accountId, categoryId, merchant, desc)
                    onDismiss()
                }
            }) { Text("Simpan") }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Batal") }
        }
    )
}
