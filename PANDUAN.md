# 📘 PANDUAN LENGKAP — Aplikasi Penjualan Properti Allera Grove Sidoarjo

> **Produk:** Aplikasi Mobile-First Web App Penjualan Properti — Allera Grove Sidoarjo
> **Versi:** 2.0 (SPA + Google Apps Script + Google Spreadsheet)
> **Tanggal:** 9 Desember 2026
> **Pengembang:** Imada Development (Bagian dari Bintang Indonesia Group)
> **Arsitektur:** `index.html` (SPA) + `code.gs` (REST API) + Google Spreadsheet (Database)

---

## DAFTAR ISI

1. [Ringkasan Aplikasi](#1-ringkasan-aplikasi)
2. [Struktur File (Hanya 3 File)](#2-struktur-file-hanya-3-file)
3. [Cara Deploy Backend (code.gs + Spreadsheet)](#3-cara-deploy-backend-codegs--spreadsheet)
4. [Cara Menghubungkan Frontend ke Backend](#4-cara-menghubungkan-frontend-ke-backend)
5. [Mode Demo (Tanpa Backend)](#5-mode-demo-tanpa-backend)
6. [Akun Admin: Register & Login](#6-akun-admin-register--login)
7. [Panduan Penggunaan Landing Page](#7-panduan-penggunaan-landing-page)
8. [Panduan Dashboard Admin & CRUD](#8-panduan-dashboard-admin--crud)
9. [Alur Formulir WhatsApp](#9-alur-formulir-whatsapp)
10. [Struktur Database Spreadsheet](#10-struktur-database-spreadsheet)
11. [Daftar Endpoint REST API](#11-daftar-endpoint-rest-api)
12. [SEO & Meta](#12-seo--meta)
13. [Keamanan & Anti-Spam](#13-keamanan--anti-spam)
14. [Troubleshooting (FAQ Teknis)](#14-troubleshooting-faq-teknis)
15. [Checklist Go-Live](#15-checklist-go-live)

---

## 1. Ringkasan Aplikasi

Aplikasi web mobile-first untuk penjualan unit rumah **Perumahan Allera Grove, Candi, Sidoarjo Kota**. Aplikasi berfokus pada **landing page penjualan yang konversif** dengan alur **formulir survei/konsultasi terintegrasi WhatsApp** yang otomatis merekam data prospek (leads) ke Google Spreadsheet, serta **portal admin tersembunyi** untuk memantau dan menindaklanjuti prospek.

**Yang SENGAJA tidak ada (sesuai PRD):** penyewaan properti, pemesanan unit online/payment gateway, ulasan & rating, login pelanggan, favorites, dan chat langsung dengan marketing.

**Fitur utama:**
- Landing page lengkap: hero, statistik, galeri, 8 alasan, katalog 3 tipe hunian + filter lantai + lightbox denah, 14 lokasi strategis (carousel), 14 fasilitas, promo Free All Biaya & DP 0%, skema pembayaran + tabel UTJ + kalkulator KPR interaktif, strip logo bank, FAQ accordion, banner CTA, footer.
- Setiap tombol WhatsApp membuka **modal form** yang terisi sesuai konteks seksi/tombol yang diklik, lalu mengirim data ke Spreadsheet **dan** membuka WhatsApp ke **0877-4859-6134** dengan pesan terisi rapi.
- Dashboard admin tersembunyi: statistik prospek, pencarian, filter, update status real-time, chat balik ke prospek, hapus data, export CSV, dan **CRUD katalog unit**.

---

## 2. Struktur File (Hanya 3 File)

| File | Fungsi |
|---|---|
| `index.html` | Seluruh frontend: HTML + CSS + JavaScript dalam satu file. SPA dengan routing hash (`#beranda`, `#admin`, `#admin/register`). |
| `code.gs` | Backend REST API Google Apps Script: endpoint JSON untuk leads, auth admin, dan CRUD unit. |
| `PANDUAN.md` | Dokumen panduan ini (deploy, penggunaan, troubleshooting). |

**Teknologi:** HTML5, CSS3 (variabel tema `--ag-primary: #154734`), Vanilla JavaScript ES6+, font *Plus Jakarta Sans*. Tanpa framework, tanpa build step — cukup upload `index.html` ke hosting apa pun (atau GitHub Pages / Netlify / Vercel).

---

## 3. Cara Deploy Backend (code.gs + Spreadsheet)

### Langkah 1 — Buat Spreadsheet
1. Buka [Google Sheets](https://sheets.google.com) → buat spreadsheet baru.
2. Beri nama: **`DB_AlleraGrove_Sales`**.

### Langkah 2 — Pasang code.gs
1. Di spreadsheet: **Extensions → Apps Script**.
2. Hapus isi editor, lalu **paste seluruh isi file `code.gs`**.
3. Simpan (Ctrl+S), beri nama proyek: `AlleraGrove-API`.

### Langkah 3 — Jalankan setup() sekali
1. Pilih fungsi **`setup`** di dropdown fungsi → klik **Run**.
2. Setujui izin akses (Google akan meminta izin Drive & Sheets — ini normal untuk Apps Script milik Anda sendiri).
3. Cek spreadsheet Anda: 3 sheet otomatis dibuat — `Leads_Survei`, `Admins`, `Unit_Catalog` — lengkap dengan header dan 3 unit contoh.

### Langkah 4 — Deploy sebagai Web App
1. **Deploy → New deployment → Web app**.
2. **Execute as:** `Me` | **Who has access:** `Anyone` → **Deploy**.
3. Salin **Web App URL** (berakhiran `/exec`).

### Langkah 5 — Ganti kode invite admin (WAJIB sebelum produksi)
Di `code.gs`, ubah `INVITE_CODE_DEFAULT` menjadi kode rahasia Anda, **atau** jalankan sekali di editor:
```javascript
PropertiesService.getScriptProperties().setProperty('INVITE_CODE', 'KODE-RAHASIA-ANDA');
```
> ⚠️ Setelah mengubah invite code, **Deploy ulang** (Deploy → Manage deployments → Edit → New version) agar perubahan aktif.

---

## 4. Cara Menghubungkan Frontend ke Backend

1. Buka `index.html`, cari bagian `CONFIG` di awal `<script>`:
   ```javascript
   const CONFIG = {
     WEB_APP_URL: '',   // <-- tempel URL Web App di sini
     WA_NUMBER: '6287748596134',
     ...
   };
   ```
2. Isi `WEB_APP_URL` dengan URL dari Langkah 4 di atas, contoh:
   `https://script.google.com/macros/s/AKfycb.../exec`
3. Simpan & upload ulang `index.html` ke hosting Anda.
4. Tes: isi form WhatsApp di landing page → data harus muncul di sheet `Leads_Survei`, dan WhatsApp terbuka dengan pesan terisi.

> **Catatan CORS:** Frontend mengirim POST dengan header `Content-Type: text/plain;charset=utf-8` berisi string JSON — ini menghindari kendala CORS preflight pada Google Apps Script. Backend mengembalikan JSON dengan `ContentService.MimeType.JSON`.

---

## 5. Mode Demo (Tanpa Backend)

Selama `WEB_APP_URL` masih kosong/placeholder, aplikasi otomatis berjalan dalam **Mode Demo**:

- Semua data (leads, unit, admin) disimpan di `localStorage` browser.
- Cocok untuk **preview, presentasi, dan testing** tanpa perlu deploy Apps Script.
- Akun demo bawaan: email `admin@alleragrovesidoarjo.com` / password `Admin123!` / invite code `ALLERA-ADMIN-2026`.
- Saat `WEB_APP_URL` diisi, mode demo otomatis nonaktif dan aplikasi memakai backend asli.

---

## 6. Akun Admin: Register & Login

### Cara mengakses portal admin (tersembunyi)
- Buka `index.html#admin` (atau `?portal=admin` — hash `#admin` yang dipakai), **atau**
- **Ketuk 5x cepat logo Allera Grove di footer** landing page.

Tidak ada tautan admin yang terlihat di menu publik.

### Register admin (terproteksi)
1. Di layar Login Admin → klik **"Daftar Admin"**.
2. Isi: Nama Lengkap, Email, No. WhatsApp, Password (min. 8 karakter), dan **Kode Registrasi Rahasia** (default `ALLERA-ADMIN-2026` — ganti sebelum produksi, lihat Langkah 5).
3. Akun tersimpan di sheet `Admins` dengan password ter-hash SHA-256 + salt.

### Login admin
- Masukkan email & password. Sesi berlaku **12 jam** (token bertanda tangan). Setelah login, Anda diarahkan ke Dashboard.

---

## 7. Panduan Penggunaan Landing Page

| Elemen | Fungsi |
|---|---|
| **Navbar** | Logo, tautan smooth-scroll (Tipe Hunian, Lokasi, Fasilitas, Promo, Skema KPR, FAQ), tombol Chat WhatsApp. Di mobile: tombol hamburger + drawer menu. |
| **Hero** | Headline harga mulai Rp300 jutaan, badge SHM / DP 0% / UTJ 1 Juta / 10 menit ke Exit Tol Tanggulangin, CTA "Jadwalkan Survey" & "Lihat Tipe Hunian". |
| **Bar statistik** | 3 Tipe hunian, 14 fasilitas, 7 menit ke RSUD Notopuro, UTJ 1 juta. |
| **Galeri kawasan** | Kids Playground, Tampak Udara (boulevard 12 m & row jalan 8 m), Clubhouse. |
| **8 Alasan** | Kartu keunggulan developer, lokasi, harga, fasilitas, cicilan, investasi. |
| **Katalog tipe + filter** | Tab: Semua Tipe / 1 Lantai (Magnolia) / 2 Lantai (Camelia). Setiap kartu: harga, spesifikasi (KT/KM/LB/LT), bonus, angsuran, total UTJ, tombol **Lihat Denah** (lightbox zoom) dan **Konsultasi Tipe Ini** (modal WA). |
| **14 Lokasi** | Carousel geser dengan tombol kiri/kanan + swipe; waktu tempuh RSUD Notopuro 7 mnt hingga Surabaya Kota 25 mnt. |
| **14 Fasilitas** | Grid visual: One Gate, Access Card, Security & CCTV 24 jam, Boulevard 12 m, Jalan 8 m, Area Hijau, Jogging Track, Outdoor Gym, Masjid, Area Komunal, Area Komersial, 3 Clubhouse, Kids Playground. |
| **Promo** | 4 pilar: Gratis Biaya KPR, Gratis Biaya Akad, Bonus Rumah, Kemudahan Bayar (UTJ 1 jt, DP 0%, angsuran 1 jutaan). |
| **Skema KPR** | 3 skema (Cash Keras, KPR Bank, Inhouse), tabel UTJ Awal vs Total UTJ, **kalkulator interaktif** (tipe, DP 0–30%, tenor 10–20 th, bunga flat 6,5%/thn) + tombol kirim hasil simulasi via WhatsApp. Strip logo bank BRI, BSI, BTN, BSN. |
| **FAQ** | 6 pertanyaan accordion: harga, DP 0%, SHM, lokasi, fasilitas, cara survei. |
| **Bottom bar mobile** | Tombol WhatsApp + Lihat Tipe yang selalu terlihat di layar HP. |

**Desain:** cerah, bersih, modern (hijau `#154734` + emas), teks utama ≥ 15–16px (tidak ada teks terlalu kecil), animasi reveal saat scroll, hover lift pada kartu, modal & drawer beranimasi halus, responsif penuh desktop ↔ mobile.

---

## 8. Panduan Dashboard Admin & CRUD

### Statistik
Total Prospek, Prospek Baru, Survei Hari Ini, Survei Minggu Ini, Closing/Booking.

### Tabel prospek
Menampilkan: Waktu Masuk, Nama & Kontak, Unit & Kebutuhan, Domisili, Pesan/Jadwal, Sumber klik, Status, Aksi.

- **Pencarian:** ketik nama, nomor, unit, atau pesan.
- **Filter:** Kebutuhan, Unit, Status.
- **Update status:** ubah dropdown status langsung di tabel → tersimpan real-time ke Spreadsheet. Status: `Baru`, `Sudah Dihubungi`, `Jadwal Survey`, `Survei Selesai`, `Booking / UTJ`, `Closing`, `Batal`.
- **Chat balik:** tombol 💬 Chat membuka WhatsApp ke nomor prospek.
- **Hapus:** tombol 🗑 Hapus (dengan konfirmasi).
- **Export CSV:** tombol ⬇ Export CSV mengunduh data terfilter (kompatibel Excel).

### CRUD Katalog Unit
- **Tambah:** tombol "+ Tambah Unit" → isi form (nama, cluster, lantai, harga, LB/LT, KT/KM, listrik, bonus, UTJ, label angsuran, URL gambar & denah, status tampil).
- **Edit:** tombol ✏️ Edit pada kartu unit.
- **Hapus:** tombol 🗑 Hapus (dengan konfirmasi).
- Unit aktif langsung tampil di katalog landing page (mode produksi: via `getUnits`).

---

## 9. Alur Formulir WhatsApp

Setiap tombol CTA (hero, katalog per tipe, lokasi, promo, kalkulator KPR, banner, navbar, bottom bar) membuka **Modal Formulir WhatsApp** dengan konteks otomatis:

- **Konteks otomatis:** tipe unit & kebutuhan terisi sesuai tombol yang diklik (mis. tombol "Konsultasi Tipe Ini" pada Tipe 40/72 → unit terpilih 40/72, kebutuhan "Harga & Pricelist").
- **Field:** Nama Lengkap* (min. 3 huruf), No. WhatsApp* (format Indonesia `08...`/`+62...`), Tipe Unit (dropdown), Kebutuhan Utama (chips: Harga & Pricelist, Simulasi KPR, Jadwal Survey, Promo & Diskon, Konsultasi Umum), Domisili (opsional), Pesan/Jadwal (opsional — terisi otomatis dari hasil kalkulator KPR).
- **Hidden:** field `sumber` (asal tombol/seksi) + honeypot anti-spam.
- **Dual-action submit:**
  1. Data dikirim via `fetch()` POST (`action=submitLead`) ke REST API → tersimpan di `Leads_Survei` dengan status `Baru`.
  2. WhatsApp dibuka ke `https://wa.me/6287748596134?text=...` berisi rangkuman rapi data form.
  3. Jika popup diblokir browser → panel **"Buka WhatsApp Manual"** muncul sebagai fallback.
- **Resiliensi:** pengiriman ke Spreadsheet tidak menghalangi pembukaan WhatsApp (tetap lanjut walau koneksi lambat).

---

## 10. Struktur Database Spreadsheet

File: **`DB_AlleraGrove_Sales`**

### Sheet 1: `Leads_Survei`

| Kolom | Field | Tipe | Keterangan |
|---|---|---|---|
| A | `lead_id` | String | ID unik otomatis, mis. `AG-20261209-001` |
| B | `timestamp` | DateTime | Waktu pengiriman (WIB / Asia/Jakarta) |
| C | `nama` | String | Nama lengkap calon pembeli |
| D | `phone` | String | Nomor WhatsApp ternormalisasi `08xxxxxxxxxx` |
| E | `unit` | String | Tipe unit yang diminati |
| F | `kebutuhan` | String | Kategori kebutuhan |
| G | `domisili` | String | Kota/kabupaten domisili |
| H | `pesan` | Text | Catatan / jadwal survei / hasil simulasi KPR |
| I | `sumber` | String | Tombol/seksi asal interaksi |
| J | `status` | String | Default `Baru` (dapat diubah admin) |
| K | `handled_by` | String | Nama admin/marketing penindaklanjut |

### Sheet 2: `Admins`

| Kolom | Field | Tipe | Keterangan |
|---|---|---|---|
| A | `admin_id` | String | ID unik, mis. `ADM-001` |
| B | `nama` | String | Nama lengkap admin/marketing |
| C | `email` | String | Email login (unik) |
| D | `phone` | String | Nomor WhatsApp admin |
| E | `password_hash` | String | Hash SHA-256 + salt (tidak pernah plaintext) |
| F | `salt` | String | Salt unik per akun |
| G | `role` | String | `superadmin` atau `marketing` |
| H | `created_at` | DateTime | Tanggal registrasi akun |

### Sheet 3: `Unit_Catalog` (opsional, untuk CRUD katalog)

`unit_id, nama, cluster, lantai, harga, lb, lt, kt, km, listrik, bonus, utj_total, angsuran_label, gambar, denah, aktif, urutan` — diisi awal dengan 3 unit contoh oleh `setup()`.

---

## 11. Daftar Endpoint REST API

Semua endpoint: `POST {WEB_APP_URL}` dengan body JSON (header `text/plain;charset=utf-8`). Respons selalu JSON `{ success, message, ... }`.

### 1. Simpan prospek (publik)
```json
{ "action": "submitLead", "nama": "Budi Santoso", "phone": "081234567890",
  "unit": "Tipe 36/72 — Cluster Magnolia (1 Lantai)", "kebutuhan": "Jadwal Survey",
  "domisili": "Sidoarjo", "pesan": "Saya ingin survey hari Sabtu jam 10 pagi.",
  "sumber": "HERO — Jadwalkan Survey Allera Grove" }
```
→ `{ "success": true, "message": "Data survei berhasil disimpan", "lead_id": "AG-20261209-001" }`

### 2. Register admin (terproteksi invite code)
```json
{ "action": "registerAdmin", "nama": "Marketing Allera",
  "email": "marketing@alleragrovesidoarjo.com", "phone": "087748596134",
  "password": "PasswordKuat123", "invite_code": "ALLERA-ADMIN-2026" }
```

### 3. Login admin
```json
{ "action": "loginAdmin", "email": "marketing@alleragrovesidoarjo.com", "password": "PasswordKuat123" }
```
→ `{ "success": true, "token": "...", "admin": { "admin_id": "ADM-001", "nama": "...", "email": "...", "role": "superadmin" } }`

### 4. Ambil prospek (admin, wajib token)
```json
{ "action": "getLeads", "token": "..." }
```

### 5. Update status prospek (admin)
```json
{ "action": "updateLeadStatus", "token": "...", "lead_id": "AG-20261209-001",
  "status": "Jadwal Survey", "handled_by": "Marketing Allera" }
```

### 6. Hapus prospek (admin)
```json
{ "action": "deleteLead", "token": "...", "lead_id": "AG-20261209-001" }
```

### 7. Statistik (admin)
```json
{ "action": "getStats", "token": "..." }
```

### 8. Katalog unit
- Publik: `GET {WEB_APP_URL}?action=getUnits` atau POST `{ "action": "getUnits" }`
- Admin CRUD: `{ "action": "saveUnit", "token": "...", "unit": { ... } }` dan `{ "action": "deleteUnit", "token": "...", "unit_id": "UNIT-36" }`

---

## 12. SEO & Meta

- **Meta description:** *"Perumahan Allera Grove Sidoarjo: mulai Rp.300 jutaan, SHM, DP 0%, Cicilan mulai 1 jutaan, banyak Free biaya biaya, 10 menit ke Exit Tol Tanggulangin."*
- Title, keywords, author, robots, canonical, theme-color.
- Open Graph + Twitter Card (judul, deskripsi, gambar tampak udara).
- **JSON-LD Schema.org `RealEstate`** (nama, harga, alamat Sidoarjo, geo, telepon, developer, amenity).
- HTML semantik (`header/nav/main/section/article/footer`), `alt` deskriptif pada semua gambar, `loading="lazy"` pada gambar non-hero, `fetchpriority="high"` pada hero.
- Gambar memakai URL resmi `allera-grove.com/wp-content/uploads/2026/12/...` dengan keterangan alt yang disesuaikan per gambar (fasilitas, lokasi, denah, logo bank, dll.).

---

## 13. Keamanan & Anti-Spam

- **Password** admin di-hash SHA-256 + salt via `Utilities.computeDigest` — tidak pernah disimpan plaintext.
- **Token sesi** bertanda tangan secret (`SCRIPT_SECRET` di PropertiesService), kedaluwarsa 12 jam.
- **Tidak ada endpoint baca publik** untuk `Leads_Survei` — semua baca wajib token admin valid.
- **Registrasi admin** wajib Invite Code rahasia (ganti sebelum produksi).
- **Honeypot** pada form publik + **rate limiting** sederhana (maks. 10 submit/jam per nomor HP) di `code.gs`.
- Validasi nomor Indonesia (`08...`/`+62...` dinormalisasi ke `08...`) di frontend & backend.
- Data prospek bersifat rahasia — hanya diakses admin/marketing terdaftar.

---

## 14. Troubleshooting (FAQ Teknis)

| Gejala | Penyebab & Solusi |
|---|---|
| Form WA terbuka tapi data tidak masuk Spreadsheet | `WEB_APP_URL` belum diisi / salah. Isi URL `/exec` yang benar, lalu deploy ulang Apps Script (New version). |
| "Action tidak dikenal" | Pastikan body JSON berisi field `action` yang benar dan header `Content-Type: text/plain;charset=utf-8`. |
| Login gagal terus | Cek email/password. Di mode demo gunakan `admin@alleragrovesidoarjo.com` / `Admin123!`. Di produksi, register dulu via `#admin/register`. |
| "Kode registrasi admin tidak valid" | Invite code tidak cocok dengan `INVITE_CODE` di PropertiesService. Samakan kodenya, lalu deploy ulang. |
| WhatsApp tidak terbuka otomatis | Browser memblokir popup → gunakan tombol **"Buka WhatsApp Manual"** yang muncul di modal. |
| Katalog unit tidak berubah setelah edit | Pastikan unit berstatus **Aktif**, lalu muat ulang halaman. Di produksi, perubahan tersimpan di sheet `Unit_Catalog`. |
| Spreadsheet tidak muncul sheet-nya | Jalankan fungsi `setup()` sekali dari editor Apps Script. |
| Error izin saat Run `setup()` | Setujui semua izin yang diminta Google (Drive + Sheets) pada akun pemilik proyek. |
| Halaman admin tidak ketemu | Akses via `index.html#admin` atau ketuk 5x logo di footer. Tidak ada menu publik menuju admin. |

---

## 15. Checklist Go-Live

- [ ] Spreadsheet `DB_AlleraGrove_Sales` dibuat & `setup()` dijalankan.
- [ ] `code.gs` di-deploy sebagai Web App (Execute as: Me, Access: Anyone) — versi terbaru.
- [ ] `INVITE_CODE` diganti dengan kode rahasia & `SCRIPT_SECRET` terisi otomatis.
- [ ] `WEB_APP_URL` di `index.html` diisi URL `/exec` yang benar.
- [ ] Tes end-to-end: isi form WA → data masuk sheet → WhatsApp terbuka dengan pesan rapi.
- [ ] Tes register → login → dashboard → update status → export CSV → CRUD unit.
- [ ] Ganti nomor WhatsApp (`CONFIG.WA_NUMBER`) jika nomor marketing berubah.
- [ ] Upload `index.html` ke hosting (GitHub Pages/Netlify/Vercel/domain sendiri).
- [ ] Verifikasi SEO: title, meta description, OG image, JSON-LD tampil benar (cek dengan View Source / social share debugger).
- [ ] Uji tampilan di HP & desktop (responsif, bottom bar mobile, drawer menu, modal, lightbox).

---

*Allera Grove Sidoarjo — Rumah Nyaman, Investasi Masa Depan. Dikembangkan oleh Imada Development (Bintang Indonesia Group). © 2026.*
