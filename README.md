# WashUp

> **WashUp — A modern laundry management mobile application built with React Native, Expo, and Supabase.**  
> *Tagline: "Laundry lebih mudah, kapan saja."*

WashUp adalah aplikasi mobile manajemen laundry modern yang dirancang untuk mempermudah pelanggan memesan layanan cuci, menentukan titik penjemputan berbasis GPS, mendokumentasikan kondisi pakaian lewat kamera, melacak tahapan pencucian secara *real-time* dari cloud, hingga mengelola riwayat dan profil pelanggan secara aman.

Aplikasi ini dikembangkan secara berkelanjutan untuk tugas mata kuliah **Praktikum Pemrograman Mobile — Modul 1 hingga Modul 5**.

---

## 📋 Daftar Isi
1. [Tentang Aplikasi (About)](#-tentang-aplikasi-about)
2. [Fitur Utama (Features)](#-fitur-utama-features)
3. [Cakupan Konsep Modul 1 – Modul 5](#-cakupan-konsep-modul-1--modul-5)
4. [Teknologi (Technologies)](#-teknologi-technologies)
5. [Struktur Project (Project Structure)](#-struktur-project-project-structure)
6. [Panduan Instalasi & Konfigurasi (Getting Started)](#-panduan-instalasi--konfigurasi-getting-started)
7. [Struktur Data & Skema Database](#-struktur-data--skema-database)
8. [Tim Pengembang (Team)](#-tim-pengembang-team)
9. [Status Project (Project Status)](#-status-project-project-status)

---

## 💡 Tentang Aplikasi (About)
WashUp menghadirkan antarmuka *mobile-first* bertema pastel **Biru Langit (Sky Blue)** dan **Putih bersih** yang ringan, konsisten, dan responsif. Di balik tampilannya, WashUp terintegrasi penuh dengan **Supabase Auth**, penyimpanan token terenkripsi berbasis perangkat keras (**`expo-secure-store`**), database cloud **PostgreSQL** yang dilindungi **Row Level Security (RLS)**, API cuaca **Open-Meteo**, serta akses perangkat keras native (**GPS**, **Kamera**, **Galeri**, **Haptics**, dan **Clipboard**).

---

## ✨ Fitur Utama (Features)

### 🌊 0. Animasi Pembuka (`src/components/AnimatedSplash.tsx` & `app/_layout.tsx`)
- **Splash Screen 3 Tahap** berbasis `Animated` API bawaan React Native di atas latar biru pastel lembut (`#F0F9FF`):
  1. **Gelombang Air**: dua lingkaran riak air pastel meluas dan memudar dari pusat.
  2. **Gumpalan Air**: ikon tetesan air WashUp muncul membal (*spring*) dengan efek morph cair lembut.
  3. **Tulisan `WashUp.`**: fade-in + slide halus diikuti fade-out menuju Login atau Beranda.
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
- **Lokasi Penjemputan GPS (`expo-location`)**: tombol **"Ambil Titik GPS"** meminta izin foreground secara aman, mengambil koordinat aktual (`latitude`, `longitude`), akurasi meter, *reverse geocoding* alamat jalan/area otomatis, serta menghitung estimasi jarak ke outlet WashUp menggunakan **rumus Haversine**. Jika izin ditolak permanen, tersedia tombol langsung menuju Pengaturan Perangkat tanpa crash.
- **Foto Kondisi Pakaian / Nota (`expo-camera` — `CameraCaptureModal.tsx`)**:
  - Modal kamera full-screen dengan 3 bagian vertikal rapi (**Top Bar**, **Viewfinder 3:4 putus-putus**, dan **Bottom Controls**).
  - Fitur **Mute Shutter** (`isMuted` default `true`, prop `mute={isMuted}` & opsi `shutterSound: !isMuted`) dengan tombol toggle **`🔇 Senyap` / `🔊 Bunyi`**.
  - Mendukung ganti kamera depan/belakang, mode flash (`Off` / `On` / `Auto`), pratinjau hasil foto, foto ulang, dan hapus.
- **Supabase Cloud `INSERT` + Auto-Navigasi**: setelah tersimpan ke tabel `laundry_orders` dan memicu *haptic success*, form dibersihkan lalu aplikasi otomatis berpindah ke tab **Status** dengan pesanan baru langsung terpilih.

### 📦 4. Status Laundry (`app/(tabs)/status.tsx`)
- **Pelacakan 4 Tahap (Stepper)**: `Pesanan Diterima` → `Sedang Dicuci` → `Disetrika` → `Selesai`.
- **Mode Data Cloud RLS vs Semua (+5 Dummy)**: mempermudah verifikasi isolasi data antar-akun berbasis RLS.
- **Cloud CRUD (`UPDATE` & `DELETE`) dengan Optimistic UI & Rollback**: tombol **Update** untuk memajukan tahap cucian dan tombol **Hapus** dengan dialog konfirmasi `Alert.alert`.
- **Detail GPS, Foto, & Clipboard (`expo-clipboard`)**: menampilkan alamat + koordinat GPS, pratinjau foto cucian (jika dilampirkan), serta tombol **Salin ID** dan **Salin Alamat**.

### 🕘 5. Riwayat Pesanan (`app/(tabs)/history.tsx`)
- **Statistik, Pencarian, & Filter Tab**: rekapitulasi jumlah pesanan, bilah pencarian instan, filter `Semua | Diproses | Selesai | Dibatalkan`, serta saklar sumber data Cloud RLS vs Semua.
- **Modal Detail Nota (Receipt Modal)**: menampilkan rincian lengkap pesanan, alamat/GPS, lampiran foto cucian, serta tombol **Salin ID** dan **Salin Alamat** (`expo-clipboard` + *haptic feedback*).

### 👤 6. Profil Pelanggan (`app/(tabs)/profile.tsx`)
- **Ubah Foto Profil (`expo-image-picker`)**: ketuk avatar/ikon kamera untuk memilih foto dari galeri dengan crop rasio `1:1`, tersimpan per-pengguna dan langsung sinkron ke header Beranda (lengkap dengan tombol **Reset Foto**).
- **Brankas Sesi Terenkripsi (`expo-secure-store`)**: panel inspeksi token terenkripsi (*Simpan*, *Muat*, *Hapus*) dan tombol **Keluar & Kunci Aplikasi (Sign Out)** dengan dialog konfirmasi `Alert.alert`.
- **7 Menu Pengaturan Reusable** (`ProfileMenuItem`): Data Diri, Alamat, Notifikasi, Riwayat Pesanan, Metode Pembayaran, Bantuan, dan Tentang Aplikasi.

---

## 🎓 Cakupan Konsep Modul 1 – Modul 5

| Modul | Topik Utama | Implementasi Nyata di WashUp |
| :---: | :--- | :--- |
| **Modul 1** | **Sintaks & UI Dasar** | Komponen RN (`View`, `Text`, `Image`, `TextInput`, `Pressable`, `ScrollView`, `Modal`), TypeScript Strict Interfaces, `.map()`, `StyleSheet`, inline styling dinamis, & reusable components (`ServiceCard`, `OrderCard`, `StatusBadge`, `ProfileMenuItem`, `CustomButton`, `WashUpLogo`). |
| **Modul 2** | **Navigasi & State/Lifecycle** | Expo Router file-based routing (`Stack`, `Tabs`, Route Groups `(auth)` & `(tabs)`), `useRouter`, `useLocalSearchParams`, `router.replace`/`push`/`back`, serta `useEffect` dengan cleanup timer auto-dismiss. |
| **Modul 3** | **Asynchronous & External API** | Integrasi **Open-Meteo Weather API** dengan custom Promise (`fetchWithTimeout` + `AbortController`), custom `async/await` (`fetchWeather`), validasi payload JSON, serta state UI `loading` / `success` / `error` + tombol *Retry*. |
| **Modul 4** | **Database & Autentikasi** | **Supabase Auth** (Sign Up, Sign In, Sign Out), `expo-secure-store` sebagai `ExpoSecureStoreAdapter`, `.env` (`EXPO_PUBLIC_*`), `AuthContext` (`onAuthStateChange`), Route Guard `useSegments()`, serta Cloud CRUD (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) tabel `laundry_orders` dengan Optimistic UI, Rollback, dan **Row Level Security (RLS)**. |
| **Modul 5** | **Device Access & Polish** | **`expo-location`** (GPS penjemputan, *reverse geocoding*, Haversine, cuaca lokasi aktual), **`expo-camera`** (`CameraView`, `useCameraPermissions`, viewfinder 3:4, fitur mute shutter `🔇 Senyap`/`🔊 Bunyi`), **`expo-image-picker`** (avatar 1:1), **`expo-haptics`** (tactile & notification feedback), **`expo-clipboard`** (salin ID & alamat/GPS), dan **`AnimatedSplash`**. |

---

## 🛠️ Teknologi (Technologies)

- **Framework**: React Native `0.88.1` & React `19.3.0`
- **Platform & Routing**: Expo SDK `58` (`~58.0.23`) & Expo Router (`~58.0.30`)
- **Bahasa**: TypeScript (`~6.0.3`, Strict Mode)
- **Backend, Auth, & Secure Storage**: `@supabase/supabase-js` (`^2.119.2`), `expo-secure-store` (`~58.0.3`)
- **Device Access (Modul 5)**:
  - `expo-location` (`~58.0.20`)
  - `expo-camera` (`~58.0.14`)
  - `expo-image-picker` (`~58.0.10`)
  - `expo-haptics` (`~58.0.7`)
  - `expo-clipboard` (`~58.0.4`)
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
│   │   ├── status.tsx                   # 📦 Status Laundry (Stepper, Cloud UPDATE/DELETE, Clipboard)
│   │   ├── history.tsx                  # 🕘 Riwayat Pesanan (Filter, Search, Receipt Modal)
│   │   └── profile.tsx                  # 👤 Profil (Image Picker 1:1, SecureStore Vault, Sign Out)
│   ├── _layout.tsx                      # Root Layout, AuthProvider, OrdersProvider, Route Guard & Splash
│   └── index.tsx                        # Entry redirect berdasarkan status sesi
├── src/
│   ├── components/                      # Reusable Custom Components
│   │   ├── AnimatedSplash.tsx           # 🌊 Animasi Splash 3 Tahap (Gelombang -> Air -> WashUp.)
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
├── app.json                             # Konfigurasi Expo, Plugins & Deskripsi Izin Native
├── babel.config.js                      # Konfigurasi Babel Preset Expo
├── package.json                         # Dependensi & Script Proyek
├── tsconfig.json                        # Konfigurasi TypeScript Strict Mode & Path Alias
└── README.md                            # Dokumentasi Proyek WashUp
```

---

## 🚀 Panduan Instalasi & Konfigurasi (Getting Started)

### Prasyarat
1. **Node.js** (versi 18 atau 20 LTS disarankan) & **npm**.
2. Akun & proyek **Supabase** aktif (untuk fitur Modul 4: Auth & Database Cloud).
3. Aplikasi **Expo Go** di perangkat fisik Android / iOS (sangat disarankan agar GPS, Kamera, Galeri, dan Haptics dapat diuji secara penuh).

### Langkah Instalasi
1. **Masuk ke folder proyek `WashUp`**:
   ```bash
   cd WashUp
   ```

2. **Instal seluruh dependensi**:
   ```bash
   npm install --legacy-peer-deps
   ```

3. **Konfigurasi Environment Supabase (`.env`)**:
   - Salin file `.env.example` menjadi `.env` di root proyek:
     ```bash
     cp .env.example .env
     ```
     *(Di Windows PowerShell / CMD, Anda dapat menggunakan `copy .env.example .env`)*
   - Buka `.env` lalu isi `EXPO_PUBLIC_SUPABASE_URL` dan `EXPO_PUBLIC_SUPABASE_ANON_KEY` dari **Dashboard Supabase → Project Settings → API**:
     ```env
     EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
     EXPO_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_your_anon_public_key_here
     ```

4. **Siapkan Tabel & Row Level Security (RLS) di Supabase**:
   - Buka **SQL Editor** pada Dashboard Supabase Anda.
   - Jalankan isi skrip [`supabase/schema.sql`](./supabase/schema.sql) untuk membuat tabel `public.laundry_orders`, indeks, serta kebijakan RLS (`auth.uid() = user_id`).

5. **Verifikasi TypeScript (opsional, direkomendasikan)**:
   ```bash
   npx tsc --noEmit
   ```

6. **Jalankan Development Server Expo Go (dengan clear cache)**:
   ```bash
   npx expo start -c --go
   ```

7. **Buka aplikasi**:
   - Scan QR code yang tampil di terminal menggunakan **Expo Go** pada smartphone Android/iOS.
   - Atau tekan `a` (Emulator Android), `i` (Simulator iOS), atau `w` (Browser Web).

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

*Praktikum Pemrograman Mobile — Modul 1 s/d Modul 5*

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
- **Status Keseluruhan**: **Selesai hingga Modul 5 (100%)** ✅
- **Lisensi**: Proyek Akademik — Praktikum Pemrograman Mobile.
