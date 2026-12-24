# WashUp

> **WashUp — A modern laundry management mobile application built with React Native, Expo, and Supabase.**  
> *Tagline: "Laundry lebih mudah, kapan saja."*

WashUp adalah aplikasi mobile manajemen laundry modern yang dirancang untuk mempermudah pelanggan memesan layanan cuci, menentukan titik penjemputan berbasis GPS, mendokumentasikan kondisi pakaian lewat kamera, melacak tahapan pencucian secara *real-time* dari cloud, menerima notifikasi pengingat lokal maupun *remote push* (FCM V1), hingga mengelola riwayat dan profil pelanggan secara aman.

Aplikasi ini dikembangkan secara berkelanjutan untuk tugas mata kuliah **Praktikum Pemrograman Mobile — Modul 1 hingga Modul 6**.

---

## 📋 Daftar Isi
1. [Tentang Aplikasi (About)](#-tentang-aplikasi-about)
2. [Fitur Utama (Features)](#-fitur-utama-features)
3. [Cakupan Konsep Modul 1 – Modul 6](#-cakupan-konsep-modul-1--modul-6)
4. [Teknologi (Technologies)](#-teknologi-technologies)
5. [Struktur Project (Project Structure)](#-struktur-project-project-structure)
6. [Panduan Instalasi & Development Build (Getting Started)](#-panduan-instalasi--development-build-getting-started)
7. [Struktur Data & Skema Database](#-struktur-data--skema-database)
8. [Tim Pengembang (Team)](#-tim-pengembang-team)
9. [Status Project (Project Status)](#-status-project-project-status)

---

## 💡 Tentang Aplikasi (About)
WashUp menghadirkan antarmuka *mobile-first* bertema pastel **Biru Langit (Sky Blue)** dan **Putih bersih** yang ringan, konsisten, dan responsif. Di balik tampilannya, WashUp terintegrasi penuh dengan **Supabase Auth**, penyimpanan token terenkripsi berbasis perangkat keras (**`expo-secure-store`**), database cloud **PostgreSQL** yang dilindungi **Row Level Security (RLS)**, API cuaca **Open-Meteo**, akses perangkat keras native (**GPS**, **Kamera**, **Galeri**, **Haptics**, **Clipboard**), serta sistem **Local & Remote Push Notification** berbasis **Expo Notifications** & **Firebase Cloud Messaging (FCM V1)**.

---

## ✨ Fitur Utama (Features)

### 🌊 0. Animasi Pembuka (`src/components/AnimatedSplash.tsx` & `app/_layout.tsx`)
- **Motion-Logo Splash 3 Tahap** berbasis `Animated` API bawaan React Native (`useNativeDriver: true`) di atas latar biru pastel lembut (`#F0F9FF`):
  1. **Tetesan Pembuka & Riak**: tetesan air jatuh membal (*spring*) lalu memicu riak lingkaran tipis yang meluas dan memudar.
  2. **Reveal `"WashUp"`**: kata `"Wash"` dan `"Up"` muncul bertahap dari kiri ke kanan dengan pantulan elastis.
  3. **Tetesan Air Penutup**: tetesan air jatuh di akhir kata dengan efek *squash & stretch* + riak kecil di bawahnya, lalu *fade-out* menuju Login atau Beranda.
- Selaras dengan `isLoading` pada `AuthContext` sehingga **bebas kedipan (*flicker-free*)** saat pemulihan sesi.

### 🔐 1. Autentikasi & Proteksi Rute (`app/(auth)/login.tsx`, `src/context/AuthContext.tsx`, `app/_layout.tsx`)
- **Dual-Mode Auth**: **Sign In** (`signInWithPassword`) dan **Sign Up** (`signUp` + metadata `callsign`, `full_name`, `role`, `membership`).
- **Validasi & UX Form Mobile**: `.trim()`, validasi format email, minimal kata sandi 6 karakter, `keyboardType="email-address"`, pencegahan *double submission*, `<ActivityIndicator />`, dan umpan balik *haptic*.
- **Brankas Sesi Terenkripsi (`expo-secure-store`)**: `ExpoSecureStoreAdapter` menyimpan sesi JWT langsung ke Keychain (iOS) / Keystore (Android) tanpa menggunakan `AsyncStorage`.
- **Global Session Sync & Route Guard**: `AuthContext` memantau sesi melalui `getSession()` dan `supabase.auth.onAuthStateChange()`, sementara `RootNavigationGuard` berbasis `useSegments()` menjaga rute privat dan publik secara otomatis.

### 🏠 2. Home / Beranda (`app/(tabs)/index.tsx`)
- **Header Personal**: sapaan pengguna terautentikasi dari `AuthContext` dan avatar profil yang tersinkronisasi langsung dengan pilihan galeri dari halaman Profil.
- **Kartu Cuaca Open-Meteo + GPS Opsional** (`WeatherCard.tsx`): menampilkan suhu, kelembapan, angin, dan status hujan secara asinkron (default UMM Malang) dengan tombol **"Lokasi Saya"** berbasis `expo-location` untuk beralih ke cuaca di titik GPS pengguna (atau reset ke lokasi default).
- **Pesanan Aktif & Katalog Layanan**: menampilkan pesanan berjalan terbaru (prioritas data Cloud RLS) serta 4 paket layanan utama (*Cuci Kering*, *Cuci + Setrika*, *Setrika Saja*, *Laundry Sepatu*) dengan *pull-to-refresh*.

### 🧺 3. Buat Pesanan / Layanan (`app/(tabs)/orders.tsx`)
- **Form Pemesanan & Kalkulasi Otomatis**: input nama pelanggan, pilihan paket layanan, berat/jumlah, opsi pengantaran (*Kurir Antar-Jemput* vs *Antar Mandiri*), catatan khusus, serta estimasi harga otomatis (`calculateEstimatedPrice()` & `formatRupiah()`).
- **Lokasi Penjemputan GPS (`expo-location`)**: tombol **"Ambil Titik GPS"** meminta izin foreground secara aman, mengambil koordinat aktual (`latitude`, `longitude`), akurasi meter, *reverse geocoding* alamat jalan/area otomatis, serta menghitung estimasi jarak ke outlet WashUp menggunakan **rumus Haversine**.
- **Foto Kondisi Pakaian / Nota (`expo-camera` — `CameraCaptureModal.tsx`)**:
  - Modal kamera full-screen dengan 3 bagian vertikal rapi (**Top Bar**, **Viewfinder 3:4 putus-putus**, dan **Bottom Controls**).
  - Fitur **Mute Shutter** (`isMuted` default `true`, prop `mute={isMuted}` & opsi `shutterSound: !isMuted`) dengan tombol toggle **`🔇 Senyap` / `🔊 Bunyi`**.
  - Mendukung ganti kamera depan/belakang, mode flash (`Off` / `On` / `Auto`), pratinjau hasil foto, foto ulang, dan hapus.
- **Supabase Cloud `INSERT` + Auto-Navigasi**: setelah tersimpan ke tabel `laundry_orders` dan memicu *haptic success*, form dibersihkan lalu aplikasi otomatis berpindah ke tab **Status** dengan pesanan baru langsung terpilih.

### 📦 4. Status Laundry (`app/(tabs)/status.tsx`)
- **Pelacakan 4 Tahap (Stepper)**: `Pesanan Diterima` → `Sedang Dicuci` → `Disetrika` → `Selesai`.
- **Mode Data Cloud RLS vs Semua (+5 Dummy)**: mempermudah verifikasi isolasi data antar-akun berbasis RLS.
- **Cloud CRUD (`UPDATE` & `DELETE`) dengan Optimistic UI & Rollback**: tombol **Update** untuk memajukan tahap cucian dan tombol **Hapus** dengan dialog konfirmasi `Alert.alert`.
- **Pengingat Lokal 5 Detik (`expo-notifications`)**: tombol pintas **"Ingatkan 5 Detik"** langsung pada kartu pesanan aktif (dengan payload `{ screen: 'status', orderId }` dan toggle batalkan).
- **Detail GPS, Foto, & Clipboard (`expo-clipboard`)**: menampilkan alamat + koordinat GPS, pratinjau foto cucian (jika dilampirkan), serta tombol **Salin ID** dan **Salin Alamat**.

### 🕘 5. Riwayat Pesanan (`app/(tabs)/history.tsx`)
- **Statistik, Pencarian, & Filter Tab**: rekapitulasi jumlah pesanan, bilah pencarian instan, filter `Semua | Diproses | Selesai | Dibatalkan`, serta saklar sumber data Cloud RLS vs Semua.
- **Modal Detail Nota (Receipt Modal)**: menampilkan rincian lengkap pesanan, alamat/GPS, lampiran foto cucian, serta tombol **Salin ID** dan **Salin Alamat** (`expo-clipboard` + *haptic feedback*).

### 👤 6. Profil Pelanggan (`app/(tabs)/profile.tsx`)
- **Ubah Foto Profil (`expo-image-picker`)**: ketuk avatar/ikon kamera untuk memilih foto dari galeri dengan crop rasio `1:1`, tersimpan per-pengguna dan langsung sinkron ke header Beranda (lengkap dengan tombol **Reset Foto**).
- **Kartu Accordion Ringkas**: kartu **"Keamanan Sesi & Brankas Token"** dan **"Notifikasi & Push Token"** dapat dibuka/tutup dengan mengetuk header kartunya (lengkap dengan ikon chevron dan *haptic feedback*) agar halaman tetap rapi.
- **Brankas Sesi Terenkripsi (`expo-secure-store`)**: panel inspeksi token terenkripsi (*Simpan*, *Muat*, *Hapus*) dan tombol **Keluar & Kunci Aplikasi (Sign Out)** dengan dialog konfirmasi `Alert.alert`.
- **7 Menu Pengaturan Reusable** (`ProfileMenuItem`): Data Diri, Alamat, Notifikasi, Riwayat Pesanan, Metode Pembayaran, Bantuan, dan Tentang Aplikasi.

### 🔔 7. Fitur Notifikasi — Modul 6 (`src/lib/notificationService.ts`, `app/_layout.tsx`, `profile.tsx`, `status.tsx`)
- **Pengingat Cucian Lokal Terjadwal 5 Detik**: menggunakan `expo-notifications` (`SchedulableTriggerInputTypes.TIME_INTERVAL`, 5 detik) dan Android notification channel `'default'` (dibungkus `try/catch` aman + tombol batalkan pengingat).
- **Deep-Linking Otomatis ke Tab Status + `orderId`**: saat notifikasi diketuk, aplikasi otomatis membuka rute target berdasarkan `data.screen` & `data.orderId` — mendukung kondisi **foreground** (`addNotificationReceivedListener`), **background/active tap** (`addNotificationResponseReceivedListener`), serta **cold-start** via `Notifications.getLastNotificationResponse()` + `clearLastNotificationResponse()` yang tersinkronisasi aman dengan `AnimatedSplash` dan `RootNavigationGuard`.
- **Remote Push Notification (FCM V1)**: terintegrasi dengan Firebase Cloud Messaging V1 (`google-services.json` & `eas.projectId`) untuk mengambil `ExponentPushToken[...]` dan menyalinnya langsung ke clipboard untuk pengujian di [expo.dev/notifications](https://expo.dev/notifications).
- **Panel Accordion di Tab Profil**: memudahkan pengecekan izin, pemuatan/penyalinan `ExponentPushToken`, dan uji coba pengingat lokal 5 detik tanpa memenuhi layar.

---

## 🎓 Cakupan Konsep Modul 1 – Modul 6

| Modul | Topik Utama | Implementasi Nyata di WashUp |
| :---: | :--- | :--- |
| **Modul 1** | **Sintaks & UI Dasar** | Komponen RN (`View`, `Text`, `Image`, `TextInput`, `Pressable`, `ScrollView`, `Modal`), TypeScript Strict Interfaces, `.map()`, `StyleSheet`, inline styling dinamis, & reusable components (`ServiceCard`, `OrderCard`, `StatusBadge`, `ProfileMenuItem`, `CustomButton`, `WashUpLogo`). |
| **Modul 2** | **Navigasi & State/Lifecycle** | Expo Router file-based routing (`Stack`, `Tabs`, Route Groups `(auth)` & `(tabs)`), `useRouter`, `useLocalSearchParams`, `router.replace`/`push`/`back`, serta `useEffect` dengan cleanup timer auto-dismiss. |
| **Modul 3** | **Asynchronous & External API** | Integrasi **Open-Meteo Weather API** dengan custom Promise (`fetchWithTimeout` + `AbortController`), custom `async/await` (`fetchWeather`), validasi payload JSON, serta state UI `loading` / `success` / `error` + tombol *Retry*. |
| **Modul 4** | **Database & Autentikasi** | **Supabase Auth** (Sign Up, Sign In, Sign Out), `expo-secure-store` sebagai `ExpoSecureStoreAdapter`, `.env` (`EXPO_PUBLIC_*`), `AuthContext` (`onAuthStateChange`), Route Guard `useSegments()`, serta Cloud CRUD (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) tabel `laundry_orders` dengan Optimistic UI, Rollback, dan **Row Level Security (RLS)**. |
| **Modul 5** | **Device Access & Polish** | **`expo-location`** (GPS penjemputan, *reverse geocoding*, Haversine, cuaca lokasi aktual), **`expo-camera`** (`CameraView`, `useCameraPermissions`, viewfinder 3:4, fitur mute shutter `🔇 Senyap`/`🔊 Bunyi`), **`expo-image-picker`** (avatar 1:1), **`expo-haptics`**, **`expo-clipboard`**, dan **`AnimatedSplash`**. |
| **Modul 6** | **Push & Local Notifications** | **`expo-notifications`** + **`expo-device`** + **`expo-dev-client`**, Android channel `'default'`, pengingat cucian lokal 5 detik, deep-linking *foreground* / *background tap* / *cold-start* (`getLastNotificationResponse()`), serta **Remote Push FCM V1** (`ExponentPushToken[...]`) pada **Development Build Android**. |

---

## 🛠️ Teknologi (Technologies)

- **Framework**: React Native `0.88.1` & React `19.3.0`
- **Platform, Routing, & Dev Client**: Expo SDK `58` (`~58.0.23`), Expo Router (`~58.0.30`), `expo-dev-client` (`~58.0.23`)
- **Bahasa**: TypeScript (`~6.0.3`, Strict Mode)
- **Backend, Auth, & Secure Storage**: `@supabase/supabase-js` (`^2.119.2`), `expo-secure-store` (`~58.0.3`)
- **Device Access (Modul 5)**: `expo-location` (`~58.0.20`), `expo-camera` (`~58.0.14`), `expo-image-picker` (`~58.0.10`), `expo-haptics` (`~58.0.7`), `expo-clipboard` (`~58.0.4`)
- **Notifications (Modul 6)**: `expo-notifications` (`~58.1.12`), `expo-device` (`~58.0.5`), `expo-constants` (`~58.0.15`), Firebase Cloud Messaging (FCM V1)
- **UI & Utilitas**: `@expo/vector-icons` (Ionicons), `react-native-safe-area-context`, `expo-status-bar`

---

## 📂 Struktur Project (Project Structure)

```text
WashUp/
├── app/                                 # File-based Routing (Expo Router)
│   ├── (auth)/                          # Route Group Otentikasi
│   │   ├── _layout.tsx                  # Stack Layout halaman auth
│   │   └── login.tsx                    # 🔐 Halaman Sign In & Sign Up Supabase
│   ├── (tabs)/                          # Route Group Bottom Navigation Tabs
│   │   ├── _layout.tsx                  # Konfigurasi 5 Bottom Tabs WashUp
│   │   ├── index.tsx                    # 🏠 Beranda (Greeting, Cuaca GPS, Layanan)
│   │   ├── orders.tsx                   # 🧺 Buat Pesanan (GPS, Kamera, Cloud INSERT)
│   │   ├── status.tsx                   # 📦 Status Laundry (Stepper, Cloud CRUD, Pengingat 5 dtk)
│   │   ├── history.tsx                  # 🕘 Riwayat Pesanan (Filter, Search, Receipt Modal)
│   │   └── profile.tsx                  # 👤 Profil (Image Picker, Accordion Vault & Push Token)
│   ├── _layout.tsx                      # Root Layout, AuthProvider, Route Guard, Splash & Notif Listener
│   └── index.tsx                        # Entry redirect berdasarkan status sesi
├── src/
│   ├── components/                      # Reusable Custom Components
│   │   ├── AnimatedSplash.tsx           # 🌊 Animasi Motion-Logo Splash 3 Tahap
│   │   ├── CameraCaptureModal.tsx       # 📷 Modal Kamera Native (Viewfinder 3:4, Flash, Flip, Mute)
│   │   ├── CustomButton.tsx             # Tombol Reusable (Primary / Secondary / Outline / Ghost)
│   │   ├── IconSymbol.tsx               # Wrapper Konsisten Ionicons
│   │   ├── OrderCard.tsx                # Kartu Riwayat Pesanan
│   │   ├── ProfileMenuItem.tsx          # Baris Menu Pengaturan Profil
│   │   ├── ServiceCard.tsx              # Kartu Paket Layanan Laundry
│   │   ├── StatusBadge.tsx              # Badge Status Pesanan Dinamis
│   │   ├── WashUpLogo.tsx               # Logo Tetesan Air + Wordmark WashUp
│   │   └── WeatherCard.tsx              # Kartu Cuaca Open-Meteo + Tombol Lokasi GPS
│   ├── constants/
│   │   ├── dummyData.ts                 # Data Awal Layanan, 5 Pesanan Dummy, & Menu Profil
│   │   └── theme.ts                     # Design System (Colors, Spacing, Radius, Typography, Shadows)
│   ├── context/
│   │   ├── AuthContext.tsx              # Global Auth State, onAuthStateChange, Avatar Sync, Sign Out
│   │   └── OrdersContext.tsx            # Cloud CRUD PostgreSQL (RLS) + Optimistic UI & Rollback
│   ├── lib/
│   │   ├── notificationService.ts       # 🔔 Service Modul 6 (Channel, Izin, Push Token, Local 5 dtk, Deep Link)
│   │   └── supabase.ts                  # Klien Supabase Singleton & ExpoSecureStoreAdapter
│   ├── services/
│   │   ├── locationService.ts           # 📍 Service expo-location (GPS, Reverse Geocode, Haversine)
│   │   └── weatherService.ts            # 🌤️ Service Open-Meteo API (Promise Timeout & Async/Await)
│   ├── types/
│   │   ├── laundry.ts                   # Interface Service, Order, CloudLaundryOrderRow, Props
│   │   └── weather.ts                   # Interface OpenMeteoResponse, WeatherData, WeatherLocation
│   └── utils/
│       ├── deviceAccess.ts              # Wrapper Aman Haptics, Clipboard, Settings, & Haversine
│       └── helpers.ts                   # Helper formatRupiah, Estimasi Harga, Filter & Stepper
├── supabase/
│   └── schema.sql                       # 🗄️ DDL Tabel `public.laundry_orders` & Policy RLS
├── .env.example                         # Template Variabel Environment Supabase
├── .gitignore                           # Pengabaian file sensitif (.env, node_modules, .expo)
├── app.json                             # Konfigurasi Expo, Plugins, EAS projectId & Firebase Android
├── babel.config.js                      # Konfigurasi Babel Preset Expo
├── eas.json                             # Konfigurasi EAS Build (development / preview / production)
├── google-services.json                 # Konfigurasi Firebase Android (`com.nawaissteam.washup`)
├── package.json                         # Dependensi & Script Proyek
├── tsconfig.json                        # Konfigurasi TypeScript Strict Mode & Path Alias
└── README.md                            # Dokumentasi Proyek WashUp
```

---

## 🚀 Panduan Instalasi & Development Build (Getting Started)

### ⚠️ Catatan Penting: Expo Go vs Development Build
- Sejak **Expo SDK 53+** (termasuk SDK 58), dukungan **Remote Push Notification Android telah dihapus dari Expo Go**.
- **Notifikasi Lokal 5 detik** tetap dapat diuji menggunakan **Expo Go** (`npx expo start -c --go`).
- Pengambilan **`ExponentPushToken[...]`** dan pengujian **Remote Push Notification (FCM V1)** di Android **wajib menggunakan Development Build (`expo-dev-client`)**.

### Setup Awal (Supabase & `.env`)
1. Salin `.env.example` menjadi `.env` di root proyek, lalu isi `EXPO_PUBLIC_SUPABASE_URL` dan `EXPO_PUBLIC_SUPABASE_ANON_KEY` dari Dashboard Supabase (**Project Settings → API**).
2. Jalankan skrip [`supabase/schema.sql`](./supabase/schema.sql) di **SQL Editor** Supabase untuk membuat tabel `public.laundry_orders` beserta kebijakan **Row Level Security (RLS)**.

### Panduan Menjalankan untuk Anggota Tim (Setelah `git pull`)
1. **Instal seluruh dependensi**:
   ```bash
   npm install --legacy-peer-deps
   ```
2. **Pastikan file `google-services.json`** berada di **root folder proyek** (sejajar dengan `app.json`).
3. **Instal APK Development Build (`com.nawaissteam.washup`)** yang dibagikan pada HP Android fisik Anda *(atau bangun ulang lewat `eas build --profile development --platform android`)*.
4. **Jalankan Metro server untuk Development Client**:
   ```bash
   npx expo start --dev-client
   ```
   Lalu buka aplikasi **WashUp** (Development Build) di HP Android dan hubungkan dengan memindai QR code atau memasukkan URL Metro.
5. **Uji Notifikasi & Remote Push**:
   - **Notifikasi Lokal (5 Detik)**: buka tab **Profil → Notifikasi & Push Token → Tes Pengingat Cucian (5 Detik)** atau tombol **Ingatkan 5 Detik** di tab **Status**.
   - **Remote Push Token & Deep Link**: buka tab **Profil → Notifikasi & Push Token → Muat Token → Salin Token**, lalu kirim notifikasi uji coba melalui [https://expo.dev/notifications](https://expo.dev/notifications) dengan payload JSON Data:
     ```json
     { "screen": "status", "orderId": "#WU0067" }
     ```
     Ketuk notifikasi yang masuk untuk memverifikasi *deep-link* langsung menuju tab **Status** pesanan `#WU0067`.

### 🔒 Pengingat Keamanan
> **JANGAN PERNAH** melakukan *commit* file **Firebase Service Account Key (`.json`)** maupun file `.env` ke repositori GitHub. File Service Account Key FCM V1 hanya diunggah secara privat melalui kredensial EAS (`eas credentials -p android`).

---

## 📊 Struktur Data & Skema Database

### 1. Tabel Cloud `public.laundry_orders` (`supabase/schema.sql`)
- Dilindungi **Row Level Security (RLS)** untuk seluruh operasi `SELECT`, `INSERT`, `UPDATE`, dan `DELETE` dengan syarat `auth.uid() = user_id`.
- Kolom utama: `id (uuid)`, `user_id (uuid FK auth.users)`, `order_code`, `customer_name`, `service`, `date`, `amount`, `unit`, `price`, `status`, `notes`, `progress_step (1–4)`, `address` (menyimpan alamat + tag koordinat `[GPS: lat, lng]`), `payment_method`, dan `created_at`.

### 2. Interface `Order` (`src/types/laundry.ts`)
```typescript
export interface Order {
  id: string;
  customerName?: string;
  service: string;
  date: string;
  amount: number;
  unit: string;
  price: number;
  status: 'Sedang Dicuci' | 'Selesai' | 'Dibatalkan' | 'Diproses' | 'Disetrika';
  notes?: string;
  progressStep?: number;
  address?: string;
  paymentMethod?: string;
  // Modul 4: Cloud PostgreSQL & RLS
  cloudId?: string;
  userId?: string;
  isCloud?: boolean;
  createdAt?: string;
  // Modul 5: Device Access (GPS & Foto Kondisi Cucian)
  pickupLatitude?: number;
  pickupLongitude?: number;
  photoUri?: string;
}
```

---

## 👥 Tim Pengembang (Team)

*Praktikum Pemrograman Mobile — Modul 1 s/d Modul 6*

| No | Nama Anggota | NIM |
| :---: | :--- | :---: |
| 1 | **Rhiwugha Dwi. S** | [202410370110161] |
| 2 | **Nawa Istiqomah** | [202410370110372] |

---

## 📌 Status Project (Project Status)

- **Modul 1 (Sintaks & UI Dasar)**: **Selesai** ✅
- **Modul 2 (Navigasi & State Management / Lifecycle)**: **Selesai** ✅
- **Modul 3 (Asynchronous Programming & External API)**: **Selesai** ✅
- **Modul 4 (Database Supabase, RLS & Autentikasi SecureStore)**: **Selesai** ✅
- **Modul 5 (Device Access: Location, Camera + Mute, Image Picker, Haptics, Clipboard & AnimatedSplash)**: **Selesai** ✅
- **Modul 6 (Push & Local Notifications: Expo Notifications, Deep Link, FCM V1 & Development Build Android)**: **Selesai** ✅
- **Status Keseluruhan**: **Selesai hingga Modul 6 (100%)** ✅
- **Lisensi**: Proyek Akademik — Praktikum Pemrograman Mobile.
