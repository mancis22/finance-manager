package com.pfm.app

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import com.pfm.app.notifications.DueReminderWorker
import com.pfm.app.security.BiometricHelper
import com.pfm.app.ui.*
import com.pfm.app.ui.theme.PersonalFinanceTheme

class MainActivity : FragmentActivity() {

    private val viewModel: MainViewModel by viewModels()

    private val notifPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { _ -> }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        DueReminderWorker.createChannel(this)
        DueReminderWorker.scheduleDaily(this)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                notifPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        }

        val canUseBiometric = BiometricHelper.canAuthenticate(this)

        setContent {
            val db by viewModel.db.collectAsState()
            val activeTab by viewModel.activeTab.collectAsState()
            val isLocked by viewModel.isLocked.collectAsState()
            val isSyncing by viewModel.isSyncing.collectAsState()
            val statusMessage by viewModel.statusMessage.collectAsState()
            val profile = db.Profiles.firstOrNull()
            val hideBalances = profile?.hide_balances ?: false

            var showQuickAdd by remember { mutableStateOf(false) }
            val snackbarHostState = remember { SnackbarHostState() }

            LaunchedEffect(statusMessage) {
                val msg = statusMessage ?: return@LaunchedEffect
                snackbarHostState.showSnackbar(msg)
                viewModel.clearStatus()
            }

            PersonalFinanceTheme(themeMode = profile?.theme ?: "auto") {
                Surface(modifier = Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
                    if (isLocked) {
                        LockScreenView(
                            hasPin = (profile?.pin_enabled == true && profile.pin_hash.isNotEmpty()),
                            hasBiometric = (profile?.biometric_enabled == true && canUseBiometric),
                            onUnlockPin = { viewModel.unlockWithPin(it) },
                            onRequestBiometric = {
                                BiometricHelper.authenticate(
                                    activity = this@MainActivity,
                                    onSuccess = { viewModel.unlockWithBiometricSuccess() },
                                    onError = { /* Stay locked */ }
                                )
                            }
                        )
                    } else {
                        Box(modifier = Modifier.fillMaxSize()) {
                            Scaffold(
                                snackbarHost = { SnackbarHost(snackbarHostState) },
                                topBar = {
                                    @OptIn(ExperimentalMaterial3Api::class)
                                    TopAppBar(
                                        title = {
                                            Text(
                                                text = when (activeTab) {
                                                    NavTab.DASHBOARD -> "Personal Finance Manager"
                                                    NavTab.TRANSACTIONS -> "Transaksi"
                                                    NavTab.ACCOUNTS -> "Rekening & Dompet"
                                                    NavTab.PLANNING -> "Anggaran & Utang"
                                                    NavTab.SETTINGS -> "Pengaturan"
                                                },
                                                fontWeight = FontWeight.Bold
                                            )
                                        },
                                        actions = {
                                            IconButton(onClick = { viewModel.toggleHideBalances() }) {
                                                Icon(
                                                    imageVector = if (hideBalances) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
                                                    contentDescription = "Sembunyikan Saldo"
                                                )
                                            }
                                            if ((profile?.pin_enabled == true && profile.pin_hash.isNotEmpty()) || profile?.biometric_enabled == true) {
                                                IconButton(onClick = { viewModel.lockNow() }) {
                                                    Icon(Icons.Rounded.Lock, contentDescription = "Kunci")
                                                }
                                            }
                                        }
                                    )
                                }
                            ) { padding ->
                                Box(
                                    modifier = Modifier
                                        .fillMaxSize()
                                        .padding(padding)
                                ) {
                                    when (activeTab) {
                                        NavTab.DASHBOARD -> DashboardTab(
                                            db = db,
                                            hideBalances = hideBalances,
                                            onNavigatePlanning = { viewModel.selectTab(NavTab.PLANNING) }
                                        )
                                        NavTab.TRANSACTIONS -> TransactionsTab(
                                            db = db,
                                            hideBalances = hideBalances,
                                            onVoid = { viewModel.voidTransaction(it) }
                                        )
                                        NavTab.ACCOUNTS -> AccountsTab(
                                            db = db,
                                            hideBalances = hideBalances,
                                            onTransfer = { f, t, a, fee, n -> viewModel.addTransfer(f, t, a, fee, n) }
                                        )
                                        NavTab.PLANNING -> PlanningAndDebtsTab(
                                            db = db,
                                            hideBalances = hideBalances,
                                            onPayDebt = { id, acc, amt -> viewModel.recordDebtPayment(id, acc, amt) }
                                        )
                                        NavTab.SETTINGS -> SettingsTab(
                                            db = db,
                                            isSyncing = isSyncing,
                                            canUseBiometric = canUseBiometric,
                                            onPushCloud = { viewModel.syncPush() },
                                            onPullCloud = { viewModel.syncPull() },
                                            onSaveSettings = { url, bio, h3, pin, disPin ->
                                                viewModel.updateProfileSettings(url, bio, h3, pin, disPin)
                                            },
                                            onTestH3 = { viewModel.testH3NotificationNow() },
                                            onOpenPlanning = { viewModel.selectTab(NavTab.PLANNING) }
                                        )
                                    }
                                }
                            }

                            FloatingBottomDock(
                                activeTab = activeTab,
                                onSelectTab = { viewModel.selectTab(it) },
                                onQuickAdd = { showQuickAdd = true },
                                modifier = Modifier
                                    .align(Alignment.BottomCenter)
                                    .navigationBarsPadding()
                            )
                        }

                        if (showQuickAdd) {
                            AddTransactionDialog(
                                db = db,
                                onDismiss = { showQuickAdd = false },
                                onSubmit = { type, amt, acc, cat, merch, desc ->
                                    viewModel.addTransaction(type, amt, acc, cat, merch, desc)
                                }
                            )
                        }
                    }
                }
            }
        }
    }
}
