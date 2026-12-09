# PANDUAN LENGKAP — Aplikasi Penjualan Properti Allera Grove Sidoarjo

> **Single Page Application (SPA) + REST API Google Apps Script + Google Spreadsheet**
> Desain cerah, bersih, modern, mobile-first, responsif penuh (desktop & mobile).
> Semua tombol WhatsApp membuka **pop-up form** yang terisi sesuai section properti terkait,
> lalu mengirim data ke **WhatsApp Marketing 0877-4859-6134** dan **menyimpan otomatis**
> ke Google Spreadsheet melalui REST API.

---

## Daftar Isi

1. [Ringkasan & Arsitektur](#1-ringkasan--arsitektur)
2. [Isi 3 File & Fungsi Masing-Masing](#2-isi-3-file--fungsi-masing-masing)
3. [Kebutuhan Awal](#3-kebutuhan-awal)
4. [Langkah Deploy Backend (code.gs)](#4-langkah-deploy-backend-codegs)
5. [Langkah Hubungkan Frontend (index.html)](#5-langkah-hubungkan-frontend-indexhtml)
6. [Struktur Database Spreadsheet](#6-struktur-database-spreadsheet)
7. [Daftar Endpoint REST API](#7-daftar-endpoint-rest-api)
8. [Cara Akses Portal Admin Tersembunyi](#8-cara-akses-portal-admin-tersembunyi)
9. [Panduan CRUD (Create, Read, Update, Delete)](#9-panduan-crud-create-read-update-delete)
10. [Alur Formulir WhatsApp (Semua Tombol WA)](#10-alur-formulir-whatsapp-semua-tombol-wa)
11. [Katalog Gambar & Keterangan (Alt Text)](#11-katalog-gambar--keterangan-alt-text)
12. [SEO Checklist](#12-seo-checklist)
13. [Mode Demo (Tanpa Backend) & Cara Uji](#13-mode-demo-tanpa-backend--cara-uji)
14. [Keamanan, Anti-Spam & Privasi](#14-keamanan-anti-spam--privasi)
15. [Troubleshooting (Masalah Umum)](#15-troubleshooting-masalah-umum)
16. [Maintenance & Pengembangan Lanjutan](#16-maintenance--pengembangan-lanjutan)

---

## 1. Ringkasan & Arsitektur

Aplikasi ini adalah **landing page penjualan properti** Allera Grove Sidoarjo (Cluster Magnolia & Camelia)
yang dirancang untuk **konversi maksimal**: setiap CTA mengarahkan pengunjung mengisi formulir singkat,
datanya tersimpan ke spreadsheet, lalu diteruskan ke WhatsApp marketing.

```
┌─────────────────────────────┐      POST JSON (text/plain)      ┌──────────────────────┐
│  index.html (SPA Frontend)  │ ───────────────────────────────▶ │  code.gs (Apps Script)│
│  • Landing page publik      │ ◀─────────────────────────────── │  • Validasi & auth    │
│  • Modal form WhatsApp      │        JSON {success, data...}   │  • Token sesi admin   │
│  • Portal admin tersembunyi │                                  │  • Rate limiting        │
└─────────────────────────────┘                                  └──────────┬───────────┘
                                                                        │ baca/tulis
                                                                        ▼
                                                              ┌──────────────────────┐
                                                              │ Google Spreadsheet    │
                                                              │ DB_AlleraGrove_Sales  │
                                                              │ • Leads_Survei        │
                                                              │ • Admins              │
                                                              └──────────────────────┘

Alur kirim formulir (Dual-Action):
  Pengunjung klik tombol WA → Modal form terbuka (terisi sesuai section)
  → Isi nama + no. WA → Klik "Kirim via WhatsApp"
  → (1) Data disimpan ke Spreadsheet via API  +  (2) WhatsApp terbuka berisi rangkuman data
  → Jika pop-up diblokir browser → muncul tombol "Buka WhatsApp Manual" (fallback)
```

**Yang SENGAJA tidak ada** (sesuai PRD): sewa properti, booking online mandiri, payment gateway,
ulasan/rating, akun pelanggan, favorit, dan chat langsung di dalam aplikasi.
Fokus aplikasi: **informasi lengkap → formulir survei/konsultasi → WhatsApp → pencatatan prospek terpusat**.

**Teknologi:** HTML5 + CSS3 (variabel tema `--ag-primary: #154734`) + Vanilla JavaScript ES6+.
Tanpa framework, tanpa build step, tanpa biaya server bulanan. Siap dibungkus PWA/WebView.

---

## 2. Isi 3 File & Fungsi Masing-Masing

| File | Peran | Keterangan |
|---|---|---|
| `index.html` | **Frontend SPA** | Seluruh tampilan publik + modal WA + portal admin (login/register/dashboard) dalam 1 file. CSS & JS inline. |
| `code.gs` | **Backend REST API** | Google Apps Script: endpoint `submitLead`, `registerAdmin`, `loginAdmin`, `getLeads`, `addLead`, `updateLead`, `updateLeadStatus`, `deleteLead`, `getStats`, `ping`. |
| `PANDUAN.md` | **Dokumen panduan** | File ini — seluruh panduan deploy, konfigurasi, CRUD, SEO, dan troubleshooting. |

> **Aturan penting:** jangan pisahkan CSS/JS ke file lain. Aplikasi dirancang **hanya 3 file**
> agar mudah di-deploy ke GitHub Pages, Netlify, Vercel, hosting WordPress (Custom HTML),
> atau dibuka langsung sebagai file lokal.

---

## 3. Kebutuhan Awal

- Akun Google (untuk Spreadsheet + Apps Script).
- Browser modern (Chrome/Edge/Safari/Firefox terbaru).
- (Opsional) Hosting statis untuk `index.html`: GitHub Pages / Netlify / Vercel / cPanel.
- Nomor WhatsApp marketing aktif: **0877-4859-6134** (sudah terpasang sebagai default).

Tidak perlu: Node.js, database server, domain khusus, atau biaya bulanan.

---

## 4. Langkah Deploy Backend (code.gs)

### Langkah 1 — Buat Google Spreadsheet

1. Buka [sheets.google.com](https://sheets.google.com) → Blank spreadsheet.
2. Beri nama: **`DB_AlleraGrove_Sales`**.
3. Salin **ID Spreadsheet** dari URL:
   `https://docs.google.com/spreadsheets/d/<ID_INI>/edit` → salin `<ID_INI>`.

### Langkah 2 — Buat Proyek Apps Script

1. Buka [script.google.com](https://script.google.com) → **New project**.
2. Hapus isi `Code.gs` bawaan, lalu **tempel seluruh isi file `code.gs`** dari repo ini.
3. Di bagian atas file, isi:
   ```javascript
   SPREADSHEET_ID: 'PASTE_ID_SPREADSHEET_ANDA_DI_SINI',
   ```
   > Alternatif: biarkan kosong `''` jika script dibuat **dari dalam Spreadsheet**
   > (Extensions → Apps Script). Cara ID eksplisit lebih aman untuk multi-proyek.

### Langkah 3 — Jalankan setup() sekali

1. Di editor, pilih fungsi **`setup`** dari dropdown → klik **Run**.
2. Izinkan akses (Review permissions → Advanced → Go to project → Allow).
3. Cek **Executions / Logs**: harus muncul `Setup selesai` + URL spreadsheet.
4. Fungsi ini otomatis membuat 2 sheet (`Leads_Survei`, `Admins`) + header kolom + `TOKEN_SECRET`.

### Langkah 4 — Deploy sebagai Web App

1. **Deploy → New deployment → Web app**.
2. **Description:** `Allera Grove API v1`.
3. **Execute as:** `Me`.
4. **Who has access:** `Anyone`.
5. Klik **Deploy** → salin **Web App URL** (berakhiran `/exec`).
6. Simpan URL ini — akan ditempel ke `index.html` (Langkah 5).

> **Catatan update kode:** setiap mengubah `code.gs`, lakukan **Deploy → Manage deployments →
> Edit (ikon pensil) → Version: New version → Deploy**. URL `/exec` tetap sama.

### Langkah 5 — Ganti Kode Undangan Admin (WAJIB)

Kode undangan default `ALLERA-ADMIN-2026` **harus diganti** sebelum produksi:

1. Di editor Apps Script, jalankan sekali di console eksekusi (atau buat fungsi sementara):
   ```javascript
   PropertiesService.getScriptProperties().setProperty('INVITE_CODE', 'KODE-RAHASIA-ANDA-2026');
   ```
2. Simpan kode ini di tempat aman. Tanpa kode ini, **tidak ada yang bisa mendaftar admin baru**.

---

## 5. Langkah Hubungkan Frontend (index.html)

1. Buka `index.html`, cari blok konfigurasi di awal `<script>`:
   ```javascript
   var CONFIG = {
     WEB_APP_URL: '',              // ← paste URL /exec dari Langkah 4 di sini
     WA_NUMBER: '6287748596134',  // nomor WhatsApp marketing (format internasional)
     ...
   };
   ```
2. Isi `WEB_APP_URL` dengan URL Web App, contoh:
   `https://script.google.com/macros/s/AKfyc.../exec`
3. Simpan. Selesai — frontend kini terhubung ke backend sungguhan.

### Verifikasi koneksi

- Buka browser → buka URL: `<WEB_APP_URL>?action=ping`
- Harus muncul: `{"success":true,"message":"Allera Grove API aktif.",...}`
- Jika muncul error izin, ulangi Langkah 4 (pastikan **Who has access: Anyone**).

### Deploy frontend

Pilih salah satu (semua gratis):

| Opsi | Cara |
|---|---|
| **GitHub Pages** | Push `index.html` ke repo → Settings → Pages → Branch `main` → Open |
| **Netlify / Vercel** | Drag & drop folder berisi `index.html`, atau hubungkan repo |
| **Hosting WordPress** | Tempel isi `index.html` ke blok Custom HTML (tanpa `<html>/<head>` jika tema sudah ada — lihat catatan) |
| **Lokal / preview** | Buka file langsung di browser (mode demo otomatis aktif, lihat §13) |

> **Catatan WordPress:** file `index.html` sudah mandiri (doctype, head, SEO).
> Jika ditempel ke Gutenberg, hapus baris `<!DOCTYPE html>`, `<html>`, `<head>...</head>`, `<body>`
> dan sisakan isi `<body>` + `<script>`. Untuk hasil terbaik, gunakan **template halaman kosong (blank canvas)**.

---

## 6. Struktur Database Spreadsheet

Satu file `DB_AlleraGrove_Sales` berisi 2 sheet utama (dibuat otomatis oleh `setup()`).

### Sheet 1 — `Leads_Survei` (data prospek dari formulir WA)

| Kolom | Field | Tipe | Keterangan |
|---|---|---|---|
| A | `lead_id` | String | ID unik otomatis, mis. `AG-20261209-001` |
| B | `timestamp` | DateTime | Waktu kirim (WIB / Asia/Jakarta) |
| C | `nama` | String | Nama lengkap calon pembeli |
| D | `phone` | String | No. WA ternormalisasi `08xxxxxxxxxx` |
| E | `unit` | String | Tipe unit diminati (36/72, 40/72, 45/72, dll.) |
| F | `kebutuhan` | String | Kategori kebutuhan (Jadwal Survey, Simulasi KPR, dll.) |
| G | `domisili` | String | Kota/kabupaten domisili |
| H | `pesan` | Text | Catatan / jadwal survey / hasil simulasi KPR |
| I | `sumber` | String | Tombol/section asal klik di landing page |
| J | `status` | String | Default `Baru`, diubah admin |
| K | `handled_by` | String | Nama admin/marketing penindaklanjut |

**Daftar status yang diizinkan:**
`Baru` · `Sudah Dihubungi` · `Jadwal Survey` · `Survei Selesai` · `Booking / UTJ` · `Closing` · `Batal`

### Sheet 2 — `Admins` (akun admin/marketing)

| Kolom | Field | Tipe | Keterangan |
|---|---|---|---|
| A | `admin_id` | String | ID unik, mis. `ADM-001` |
| B | `nama` | String | Nama lengkap admin/marketing |
| C | `email` | String | Email login (unik) |
| D | `phone` | String | Nomor WhatsApp admin |
| E | `password_hash` | String | Hash SHA-256 + salt (`salt$hash`), **bukan plaintext** |
| F | `role` | String | `superadmin` atau `marketing` |
| G | `created_at` | DateTime | Tanggal registrasi akun |

> **Jangan hapus baris header (baris 1).** Jangan ubah urutan kolom.
> Untuk backup, gunakan File → Download → CSV/XLSX, atau aktifkan version history Spreadsheet.

---

## 7. Daftar Endpoint REST API

Semua komunikasi memakai **HTTPS + JSON**. Request POST dikirim dengan
`Content-Type: text/plain;charset=utf-8` berisi string JSON (menghindari CORS preflight Apps Script).

### 7.1 Simpan prospek — `submitLead` (publik, tanpa login)

```http
POST {WEB_APP_URL}
Content-Type: text/plain;charset=utf-8

{
  "action": "submitLead",
  "nama": "Budi Santoso",
  "phone": "081234567890",
  "unit": "Tipe 36/72 - Cluster Magnolia (1 Lantai)",
  "kebutuhan": "Jadwal Survey",
  "domisili": "Sidoarjo",
  "pesan": "Saya ingin survey hari Sabtu jam 10 pagi.",
  "sumber": "JADWAL SURVEY — Jadwalkan Survey Allera Grove"
}
```

Respons sukses:
```json
{ "success": true, "message": "Data survei berhasil disimpan. Terima kasih!", "lead_id": "AG-20261209-001" }
```

### 7.2 Registrasi admin — `registerAdmin` (butuh invite code)

```json
{
  "action": "registerAdmin",
  "nama": "Marketing Allera",
  "email": "marketing@alleragrovesidoarjo.com",
  "phone": "087748596134",
  "password": "PasswordKuat123",
  "invite_code": "ALLERA-ADMIN-2026"
}
```
Backend memvalidasi invite code, keunikan email, dan menyimpan password sebagai hash SHA-256.

### 7.3 Login admin — `loginAdmin`

```json
{ "action": "loginAdmin", "email": "marketing@alleragrovesidoarjo.com", "password": "PasswordKuat123" }
```
Respons: `{ "success": true, "token": "base64payload.signature", "admin": { "admin_id": "ADM-001", "nama": "...", "email": "...", "role": "marketing" } }`

### 7.4 Ambil semua prospek — `getLeads` (admin)

```json
{ "action": "getLeads", "token": "TOKEN_DARI_LOGIN" }
```
Mengembalikan array `data` terurut dari terbaru. Tanpa token valid → `success: false`.

### 7.5 Tambah prospek manual — `addLead` (admin, CRUD Create)

```json
{
  "action": "addLead", "token": "TOKEN",
  "nama": "Andi Santoso", "phone": "081234567890",
  "unit": "Tipe 36/72 - Cluster Magnolia (1 Lantai)",
  "kebutuhan": "Harga & Pricelist", "domisili": "Sidoarjo",
  "pesan": "Prospek dari telepon.", "status": "Baru"
}
```

### 7.6 Ubah data prospek — `updateLead` (admin, CRUD Update)

```json
{
  "action": "updateLead", "token": "TOKEN", "lead_id": "AG-20261209-001",
  "nama": "Andi Santoso", "phone": "081234567890",
  "unit": "Tipe 36/72 - Cluster Magnolia (1 Lantai)",
  "kebutuhan": "Jadwal Survey", "domisili": "Sidoarjo",
  "pesan": "Survey Sabtu 10:00.", "status": "Jadwal Survey"
}
```

### 7.7 Ubah status cepat — `updateLeadStatus` (admin)

```json
{ "action": "updateLeadStatus", "token": "TOKEN", "lead_id": "AG-20261209-001", "status": "Sudah Dihubungi" }
```

### 7.8 Hapus prospek — `deleteLead` (admin, CRUD Delete)

```json
{ "action": "deleteLead", "token": "TOKEN", "lead_id": "AG-20261209-001" }
```

### 7.9 Statistik — `getStats` (admin) & cek koneksi — `ping` (publik)

```json
{ "action": "getStats", "token": "TOKEN" }
{ "action": "ping" }
```

---

## 8. Cara Akses Portal Admin Tersembunyi

Portal admin **tidak tampil** di menu publik. Ada 3 cara masuk:

| Cara | Langkah |
|---|---|
| **Hash URL** | Tambahkan `#admin` di akhir URL → `index.html#admin` (langsung ke Login) |
| **Parameter URL** | Buka `index.html?portal=admin` |
| **Tap tersembunyi** | Klik/tap **logo Allera Grove di footer sebanyak 5 kali** dalam 2 detik |

Rute internal (SPA, tanpa reload halaman):

| Hash | Halaman |
|---|---|
| `#admin` / `#admin/login` | Login Admin |
| `#admin/register` | Register Admin (hanya dari link di layar Login) |
| `#admin/dashboard` | Dashboard (wajib login; otomatis kembali ke Login jika belum) |

**Akun pertama:** buka `#admin` → klik **"Daftar akun admin"** → isi Nama, Email, No. WA,
Password (min. 8 karakter), dan **Kode Registrasi Rahasia** (default `ALLERA-ADMIN-2026`,
ganti sesuai §4 Langkah 5) → akun langsung login ke dashboard.

**Keamanan sesi:** token disimpan di `localStorage` (`ag_admin_token`), berlaku 12 jam.
Klik **Keluar** untuk menghapus sesi. Menutup browser tidak otomatis logout — gunakan tombol Keluar.

---

## 9. Panduan CRUD (Create, Read, Update, Delete)

Seluruh CRUD prospek tersedia di **Dashboard Admin** (`#admin/dashboard`).

### Create (Tambah)

- **Publik:** setiap pengiriman modal WA otomatis `Create` baris baru berstatus `Baru`.
- **Admin:** klik **"+ Tambah Prospek"** → isi form (nama, no. WA, unit, kebutuhan, domisili, pesan, status) → Simpan.

### Read (Baca)

- Dashboard menampilkan semua prospek terbaru di atas (tabel di desktop, kartu di mobile).
- Gunakan **pencarian** (nama / no. WA / unit / pesan) dan **filter** (Status, Kebutuhan, Tipe Unit).
- Kartu statistik: Total Prospek, Prospek Baru, Jadwal Survey Hari Ini, Closing.

### Update (Ubah)

- **Ubah status cepat:** pilih status dari dropdown langsung di baris prospek → tersimpan real-time ke Spreadsheet.
- **Ubah data lengkap:** klik **Edit** → ubah semua field → Simpan.
- Kolom `handled_by` otomatis terisi nama admin yang mengubah.

### Delete (Hapus)

- Klik **Hapus** → konfirmasi → baris dihapus permanen dari Spreadsheet.
- ⚠️ Hapus tidak bisa dibatalkan. Gunakan ekspor CSV berkala sebagai cadangan.

### Ekspor CSV

- Klik **"Ekspor CSV"** → file `leads-allera-grove-YYYYMMDD-HHmm.csv` terunduh berisi data yang sedang tampil (setelah filter).
- Cocok untuk laporan, rekap marketing, atau import ke CRM lain.

### Contoh alur tindak lanjut yang disarankan

```
Baru → Sudah Dihubungi → Jadwal Survey → Survei Selesai → Booking / UTJ → Closing
                                                        ↘ Batal (jika tidak lanjut)
```

---

## 10. Alur Formulir WhatsApp (Semua Tombol WA)

**Setiap tombol WhatsApp** di halaman (navbar, hero, kartu tipe, promo, KPR, FAQ, banner survey,
footer, sticky bar mobile, floating button desktop, lightbox denah) membuka **modal form yang sama**
(`#agWaModal`) dengan konteks berbeda:

| Asal klik | Badge modal | Unit terisi otomatis | Kebutuhan terpilih |
|---|---|---|---|
| Navbar / Footer / Sticky / Float | KONSULTASI LANGSUNG | Semua Tipe | Harga & Pricelist |
| Hero "Tanya Pricelist" | PROMO LAUNCHING PERDANA | Tipe 36/72 | Harga & Pricelist |
| Kartu Tipe 36/72 | CLUSTER MAGNOLIA · 1 LANTAI | Tipe 36/72 | Konsultasi Umum |
| Kartu Tipe 40/72 | CLUSTER MAGNOLIA · BONUS AC & KANOPI | Tipe 40/72 | Konsultasi Umum |
| Kartu Tipe 45/72 | CLUSTER CAMELIA · 2 LANTAI | Tipe 45/72 | Konsultasi Umum |
| Promo Free All Biaya | PROMO FREE ALL BIAYA | Semua Tipe | Promo & Diskon |
| Simulasi KPR | SIMULASI KPR | Sesuai pilihan simulator | Simulasi KPR (+ ringkasan hasil di pesan) |
| UTJ / Booking | UTJ & BOOKING UNIT | Semua Tipe | Konsultasi Umum |
| Banner Survey | JADWAL SURVEY | Semua Tipe | Jadwal Survey |
| Lightbox Denah | DENAH & SPESIFIKASI | Semua Tipe | Konsultasi Umum |

**Isi form:** Nama Lengkap* (min. 3 karakter), No. WhatsApp* (format `08...` / `+62...`),
Tipe Unit (dropdown), Kebutuhan Utama (chips), Domisili (opsional), Pesan (opsional),
plus field tersembunyi `sumber` (asal klik) dan honeypot anti-spam `website`.

**Saat dikirim (Dual-Action):**

1. Validasi di sisi klien (nama & nomor WA).
2. `POST submitLead` ke `code.gs` → tersimpan ke `Leads_Survei` berstatus `Baru`.
   Pengiriman memakai `keepalive` + timeout singkat agar WhatsApp tetap terbuka cepat
   meski koneksi lambat.
3. Buka `https://wa.me/6287748596134?text=...` berisi rangkuman rapi:
   ```
   Halo Marketing Allera Grove Sidoarjo 👋
   Saya ingin konsultasi properti.
   • Nama: Budi Santoso
   • No. WhatsApp: 081234567890
   • Tipe Unit: Tipe 36/72 - Cluster Magnolia (1 Lantai)
   • Kebutuhan: Jadwal Survey
   • Domisili: Sidoarjo
   • Catatan: ...
   • Sumber: ...
   Mohon dibantu info pricelist, promo, dan jadwal survey. Terima kasih.
   ```
4. Tampil panel sukses **"Berhasil!"** + tombol **"Buka WhatsApp Manual"** (fallback jika pop-up diblokir).
5. Jika `WEB_APP_URL` belum diisi, data disimpan ke `localStorage` (mode demo) dan WhatsApp tetap terbuka.

> **Ganti nomor WA:** ubah `WA_NUMBER` di `CONFIG` (index.html), mis. `'62812xxxxxxxxx'`
> (tanpa `+`, tanpa spasi, diawali `62`).

---

## 11. Katalog Gambar & Keterangan (Alt Text)

Semua gambar dimuat dari `https://allera-grove.com/wp-content/uploads/2026/12/`.
Setiap gambar memakai `alt` + `title` deskriptif (SEO & aksesibilitas) dan `loading="lazy"`
(kecuali hero: `fetchpriority="high"`). Berikut pemetaan lengkap:

### Logo & Identitas

| File | Dipakai di | Keterangan (alt/title) |
|---|---|---|
| `allera-grove-logo.webp` | Navbar, header admin | Logo resmi Perumahan Allera Grove Sidoarjo — Hunian Tropis Modern |
| `allera-grove-logo-putih.webp` | Footer (latar gelap) | Logo Allera Grove Sidoarjo versi putih |
| `allera-grove-icon.webp` | Favicon + ikon loading | Ikon aplikasi Allera Grove Sidoarjo |
| `imada-bintang-indonesia.webp` | Footer "Developed by" | Logo Imada Development — Bintang Indonesia Group, developer Allera Grove |

### Hero, Kawasan & Tipe Hunian

| File | Dipakai di | Keterangan |
|---|---|---|
| `render-magnolia-36-72.webp` | Hero utama + OG image | Fasad depan rumah 1 lantai tropis modern Cluster Magnolia Tipe 36/72 dengan carport & taman depan |
| `allera-grove-deretan.webp` | Banner survey | Deretan rumah tropis modern Allera Grove siap huni (Cluster Magnolia & Camelia) |
| `allera-grove-tampak-udara.webp` | Galeri kawasan | Tampak udara masterplan dengan boulevard 12 m, row jalan 8 m, ruang terbuka hijau |
| `allera-grove-clubhouse.webp` | Galeri kawasan + kartu fasilitas | Clubhouse eksklusif berarsitektur tropis kontemporer saat senja |
| `allera-grove-kids-playground.webp` | Galeri kawasan + kartu fasilitas | Kids Playground terpadu yang teduh dan aman, bebas lalu-lalang kendaraan umum |
| `spesifikasi-magnolia-36-72.webp` | Kartu Tipe 36/72 + lightbox | Render 3D, denah tata ruang 2 KT, spesifikasi material Tipe 36/72 (6×12 m) |
| `spesifikasi-magnolia-40-72.webp` | Kartu Tipe 40/72 + lightbox | Render 3D, denah lebih luas, spesifikasi Tipe 40/72 + bonus AC 1 PK & Kanopi |
| `spesifikasi-camelia-45-72.webp` | Kartu Tipe 45/72 + lightbox | Render 3D, denah 2 lantai, spesifikasi Tipe 45/72 Cluster Camelia + Kanopi |

### 14 Fasilitas Kawasan

| File | Fasilitas | Keterangan |
|---|---|---|
| `fasilitas-one-gate-system.webp` | One Gate System | Satu akses masuk utama untuk keamanan kawasan |
| `fasilitas-access-card.webp` | Access Card | Akses gerbang dengan kartu khusus penghuni |
| `fasilitas-security-24-jam.webp` | Security 24 Jam | Petugas keamanan siaga penuh sepanjang hari |
| `fasilitas-cctv-24-jam.webp` | CCTV 24 Jam | Pemantauan area kawasan secara terus-menerus |
| `fasilitas-boulevard-12-meter.webp` | Boulevard 12 Meter | Jalur utama lebar dan nyaman untuk kawasan |
| `fasilitas-jalan-8-meter.webp` | Jalan 8 Meter | Row jalan lingkungan lega, mudah berpapasan |
| `fasilitas-area-hijau.webp` | Area Hijau | Ruang terbuka hijau yang asri dan menyejukkan |
| `fasilitas-jogging-track.webp` | Jogging Track | Lintasan lari nyaman di dalam kawasan |
| `fasilitas-outdoor-gym.webp` | Outdoor Gym | Area olahraga terbuka untuk penghuni dewasa |
| `fasilitas-masjid.webp` | Masjid Kawasan | Tempat ibadah nyaman di dalam lingkungan |
| `fasilitas-area-komunal.webp` | Area Komunal | Ruang berkumpul dan bersosialisasi antarwarga |
| `fasilitas-area-komersial.webp` | Area Komersial | Kemudahan akses kebutuhan harian penghuni |
| `allera-grove-clubhouse.webp` | 3 Area Clubhouse | Ruang bersantai & bersosialisasi berarsitektur tropis |
| `allera-grove-kids-playground.webp` | Kids Playground | Area bermain anak yang aman dan teduh |

### 14 Lokasi Strategis (carousel)

| File | Lokasi | Waktu tempuh |
|---|---|---|
| `lokasi-rsud-notopuro.webp` | RSUD Notopuro | 7 menit |
| `lokasi-kampus-umsida.webp` | Kampus UMSIDA | 7 menit |
| `lokasi-exit-tol-tanggulangin.webp` | Exit Tol Tanggulangin | 10 menit |
| `lokasi-pasar-larangan.webp` | Pasar Larangan | 10 menit |
| `lokasi-suncity-mall.webp` | Suncity Mall | 10 menit |
| `lokasi-stadion-sidoarjo.webp` | Stadion Sidoarjo (Gelora Delta) | 10 menit |
| `lokasi-ciplaz-sidoarjo.webp` | Ciplaz Sidoarjo | 10 menit |
| `lokasi-rs-delta-surya.webp` | RS Delta Surya | 12 menit |
| `lokasi-alun-alun-sidoarjo.webp` | Alun-alun Sidoarjo | 12 menit |
| `lokasi-stasiun-sidoarjo.webp` | Stasiun Sidoarjo | 12 menit |
| `lokasi-tol-sidoarjo.webp` | Tol Sidoarjo | 12 menit |
| `lokasi-lippo-mall-sidoarjo.webp` | Lippo Mall Sidoarjo | 15 menit |
| `lokasi-bandara-juanda.webp` | Bandara Juanda | 20 menit |
| `lokasi-surabaya-kota.webp` | Surabaya Kota | 25 menit |

### Bank Penyalur KPR

| File | Bank |
|---|---|
| `logo-bank-bri.webp` | Bank BRI |
| `logo-bank-bsi.webp` | Bank BSI |
| `logo-bank-btn.webp` | Bank BTN |
| `logo-bank-bsn.webp` | Bank BSN |

> **Tips ganti gambar:** cukup ganti URL di `index.html` (cari nama file di atas).
> Pertahankan `width`/`height` + `alt`/`title` agar SEO & layout tetap optimal.
> Gunakan format `.webp` dan kompres < 300 KB per gambar untuk kecepatan muat.

---

## 12. SEO Checklist

Sudah terpasang di `index.html` (jangan dihapus):

- [x] `<title>` unik: *Perumahan Allera Grove Sidoarjo — Mulai Rp 300 Jutaan, SHM, DP 0%, Cicilan 1 Jutaan*
- [x] Meta description: *Perumahan Allera Grove Sidoarjo: mulai Rp.300 jutaan, SHM, DP 0%, Cicilan mulai 1 jutaan, banyak Free biaya biaya, 10 menit ke Exit Tol Tanggulangin.*
- [x] Meta keywords, robots (`index, follow`), canonical, `theme-color #154734`
- [x] Open Graph + Twitter Card (judul, deskripsi, gambar `render-magnolia-36-72.webp`)
- [x] JSON-LD Schema: `RealEstateAgent`, `Residence`, `ItemList` (3 tipe hunian), `FAQPage` (6 Q&A), `WebSite`
- [x] Satu `<h1>` per halaman, hierarki heading `<h2>` per section, semantic HTML5 (`header/nav/main/section/article/figure/figcaption/footer`)
- [x] Semua gambar: `alt` deskriptif + `title` + `width`/`height` (cegah CLS) + `loading="lazy"` (hero `fetchpriority="high"`)
- [x] Bahasa `lang="id"`, viewport responsif, URL hash ramah (`#tipe`, `#lokasi`, `#fasilitas`, `#promo`, `#pembayaran`, `#faq`)
- [x] Performa: tanpa framework, font `display=swap`, CSS/JS inline (1 request HTML), animasi GPU-friendly

**Setelah deploy, lakukan:**

1. Submit URL ke Google Search Console + Bing Webmaster.
2. Uji Rich Results: [search.google.com/test/rich-results](https://search.google.com/test/rich-results).
3. Uji kecepatan: [pagespeed.web.dev](https://pagespeed.web.dev).
4. Pastikan `sitemap.xml`/`robots.txt` hosting mengizinkan crawl (jangan blokir `#admin` secara khusus — cukup tidak ditautkan publik).

---

## 13. Mode Demo (Tanpa Backend) & Cara Uji

Jika `CONFIG.WEB_APP_URL` masih kosong, aplikasi otomatis berjalan dalam **Mode Demo**:

- Formulir WA tetap membuka WhatsApp sungguhan ke 0877-4859-6134.
- Data prospek disimpan di `localStorage` browser (`ag_demo_leads`).
- Portal admin bisa diuji dengan akun demo:
  - Email: `admin@alleragrovesidoarjo.com`
  - Password: `Admin123!`
  - Invite code (register): `ALLERA-ADMIN-2026`
- Dashboard sudah berisi 5 data contoh untuk mencoba pencarian, filter, edit, hapus, dan ekspor CSV.

**Cara uji cepat (tanpa deploy):**

1. Buka `index.html` di browser.
2. Klik tombol WA mana pun → isi nama + nomor `081234567890` → Kirim → WhatsApp terbuka.
3. Buka `index.html#admin` → login dengan akun demo di atas → coba ubah status, edit, tambah, hapus.
4. Klik **Ekspor CSV** → periksa file terunduh.
5. Buka DevTools → Application → Local Storage untuk melihat data demo.

> ⚠️ Mode demo **hanya untuk pengujian**. Data tidak tersinkron antar perangkat.
> Untuk produksi, wajib deploy `code.gs` dan isi `WEB_APP_URL` (§4–§5).

---

## 14. Keamanan, Anti-Spam & Privasi

| Aspek | Implementasi |
|---|---|
| Password admin | Hash SHA-256 + salt (`Utilities.computeDigest`), tidak pernah plaintext |
| Token sesi | Tanda tangan SHA-256 + masa berlaku 12 jam; diverifikasi di server setiap request admin |
| Data prospek | **Tidak ada endpoint baca publik.** `getLeads` wajib token valid |
| Registrasi admin | Dilindungi **Invite Code** (ganti dari default!) |
| Anti-spam | Honeypot field `website` + rate limiting (maks 5 kiriman/10 menit per nama+nomor) + validasi panjang input |
| Validasi ganda | Nama (min. 3 karakter), nomor WA (`08...`), email, status whitelist — dicek di klien **dan** server |
| Privasi | Teks persetujuan di form: data hanya untuk konsultasi properti, tidak dibagikan |
| Transport | HTTPS wajib (Apps Script + hosting statis) |

**Rekomendasi tambahan:**

- Ganti invite code & jangan bagikan ke publik.
- Batasi akses Spreadsheet hanya ke akun pemilik (File → Share).
- Aktifkan 2-Step Verification akun Google pemilik.
- Ekspor CSV berkala sebagai cadangan data prospek.

---

## 15. Troubleshooting (Masalah Umum)

| Gejala | Penyebab & Solusi |
|---|---|
| Formulir terkirim tapi **tidak masuk Spreadsheet** | `WEB_APP_URL` kosong/salah, atau deploy belum **New version**. Cek `?action=ping`, perbaiki URL, redeploy. |
| WhatsApp **tidak terbuka** setelah kirim | Pop-up diblokir browser. Klik **"Buka WhatsApp Manual"** di panel sukses. Izinkan pop-up untuk situs ini. |
| Dashboard: **"Sesi berakhir"** | Token kedaluwarsa (12 jam) atau `TOKEN_SECRET` berubah. Login ulang. |
| Register: **"Kode registrasi salah"** | Invite code di `index.html` (demo) vs `PropertiesService` (server) tidak sama. Samakan keduanya. |
| Register: **"Email sudah terdaftar"** | Email unik. Gunakan email lain atau langsung login. |
| `?action=ping` error izin | Deploy belum `Anyone`. Ulangi Deploy → Who has access: **Anyone**. |
| Data demo **tidak hilang** setelah isi URL | Bersihkan Local Storage (`ag_demo_*`) atau gunakan browser incognito. Data produksi selalu dari API. |
| Gambar **tidak muncul** | URL gambar berubah / hotlink diblokir. Ganti URL di `index.html` (lihat §11), pastikan HTTPS. |
| Tampilan **berantakan di WordPress** | Tema WP menimpa CSS. Gunakan template blank canvas / Custom HTML tanpa wrapper, atau deploy sebagai file statis terpisah. |
| Nomor WA **salah tujuan** | `WA_NUMBER` harus `62...` tanpa `+`/spasi. Contoh benar: `6287748596134`. |

**Debug API cepat:** buka `<WEB_APP_URL>?action=ping` di tab baru.
Respons `success:true` = backend sehat. Jika tidak, cek Apps Script → Executions untuk log error.

---

## 16. Maintenance & Pengembangan Lanjutan

### Maintenance rutin

- **Mingguan:** cek sheet `Leads_Survei` untuk prospek baru; tindak lanjuti status `Baru`.
- **Bulanan:** ekspor CSV cadangan; periksa log Apps Script (Executions) untuk error berulang.
- **Setiap update `code.gs`:** Deploy → New version (jangan edit deployment lama).
- **Setiap update harga/promo:** edit teks di `index.html` (hero, kartu tipe, promo, FAQ) + sesuaikan JSON-LD jika harga berubah.

### Ide pengembangan (di luar scope PRD saat ini)

- PWA: tambah `manifest.json` + service worker untuk instalasi "Add to Home Screen".
- Notifikasi admin real-time: kirim email/Telegram otomatis setiap `submitLead` baru.
- CRM ringan: kolom tambahan (sumber iklan, skor prospek, riwayat kontak).
- Multi-bahasa: duplikasi konten ID/EN dengan toggle bahasa.
- Analytics: pasang GA4 / Meta Pixel pada event klik WA & submit sukses.

### Struktur repo yang disarankan

```
allera/
├── index.html      ← Frontend SPA (deploy ke hosting statis)
├── code.gs         ← Backend Apps Script (deploy via script.google.com)
└── PANDUAN.md      ← Dokumen ini
```

---

*Dokumen versi 2.0 — 9 Desember 2026 · Allera Grove Sidoarjo · Imada Development (Bintang Indonesia Group)*
*WhatsApp Marketing: 0877-4859-6134 · Jam operasional: 08.00–20.00 WIB*
