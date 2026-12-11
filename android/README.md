# Personal Finance Manager — Android Native (Kotlin + Jetpack Compose)

Project Android native resmi untuk **Personal Finance Manager** menggunakan Kotlin, Jetpack Compose Material 3, BiometricPrompt, WorkManager (pengingat H-3), dan sinkronisasi dua arah ke Google Apps Script.

## Cara Build APK

### Opsi 1: Android Studio (Lokal)
1. Buka folder `android` ini di **Android Studio** (versi Ladybug atau lebih baru, JDK 17).
2. Tunggu Gradle sync selesai otomatis.
3. Pilih **Build > Build Bundle(s) / APK(s) > Build APK(s)**.
4. File APK akan tersedia di `app/build/outputs/apk/debug/app-debug.apk`.

### Opsi 2: Build APK Otomatis di GitHub (Tanpa Install Android Studio)
1. Upload isi folder `android` ini ke repositori GitHub Anda.
2. Buka tab **Actions > Build Android APK > Run workflow**.
3. Unduh hasil APK dari bagian **Artifacts** (`PersonalFinanceManager-debug-apk`).
