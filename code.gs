/**
 * ============================================================================
 *  ALLERA GROVE SIDOARJO — BACKEND REST API (Google Apps Script)
 *  File        : code.gs
 *  Database    : Google Spreadsheet "DB_AlleraGrove_Sales"
 *  Sheet       : Leads_Survei | Admins | Unit_Catalog
 *  Deploy      : Web App — Execute as: Me — Access: Anyone
 *  Frontend    : index.html (SPA) — POST JSON via Content-Type: text/plain
 *  Versi       : 2.0 — 9 Desember 2026
 * ============================================================================
 *
 * CARA PAKAI (ringkas — detail lengkap di PANDUAN.md):
 *  1. Buat Google Spreadsheet baru bernama: DB_AlleraGrove_Sales
 *  2. Di spreadsheet: Extensions > Apps Script — hapus isi editor, paste
 *     SELURUH file ini, simpan (Ctrl+S).
 *  3. Jalankan fungsi setup() sekali (Run > setup) — sheet + header dibuat
 *     otomatis. Setujui izin akses saat diminta.
 *  4. Deploy > New deployment > Web app:
 *       Execute as: Me | Who has access: Anyone  > Deploy.
 *  5. Salin URL Web App (.../exec) lalu tempel ke index.html:
 *       const CONFIG = { WEB_APP_URL: "URL_TADI" }
 *  6. GANTI kode invite admin di bawah (INVITE_CODE_DEFAULT) sebelum dipakai
 *     produksi, atau set lewat PropertiesService.
 *
 * KEAMANAN:
 *  - Password admin disimpan sebagai SHA-256 + salt (tidak pernah plaintext).
 *  - Data Leads_Survei TIDAK punya endpoint baca publik — wajib token admin.
 *  - Registrasi admin wajib Invite Code rahasia.
 *  - Rate-limit sederhana + honeypot anti-spam pada submitLead.
 * ============================================================================
 */

// ---------------------------------------------------------------------------
// KONFIGURASI — UBAH BAGIAN INI
// ---------------------------------------------------------------------------
var SPREADSHEET_NAME   = 'DB_AlleraGrove_Sales';
var SHEET_LEADS        = 'Leads_Survei';
var SHEET_ADMINS       = 'Admins';
var SHEET_UNITS        = 'Unit_Catalog';
var TIMEZONE           = 'Asia/Jakarta';

// Kode invite pendaftaran admin. GANTI dengan kode rahasia Anda sebelum
// deploy produksi. Bisa juga diganti tanpa edit kode lewat:
//   PropertiesService.getScriptProperties().setProperty('INVITE_CODE', '...')
var INVITE_CODE_DEFAULT = 'ALLERA-ADMIN-2026';

// Batas submitLead per nomor HP per jam (anti-spam sederhana)
var RATE_LIMIT_MAX = 10;

// Daftar status prospek yang diizinkan
var LEAD_STATUSES = [
  'Baru', 'Sudah Dihubungi', 'Jadwal Survey', 'Survei Selesai',
  'Booking / UTJ', 'Closing', 'Batal'
];

// ---------------------------------------------------------------------------
// SETUP — jalankan SEKALI dari editor Apps Script (Run > setup)
// ---------------------------------------------------------------------------
function setup() {
  var ss = getSpreadsheet_();
  ensureSheet_(ss, SHEET_LEADS, [
    'lead_id', 'timestamp', 'nama', 'phone', 'unit', 'kebutuhan',
    'domisili', 'pesan', 'sumber', 'status', 'handled_by'
  ]);
  ensureSheet_(ss, SHEET_ADMINS, [
    'admin_id', 'nama', 'email', 'phone', 'password_hash', 'salt',
    'role', 'created_at'
  ]);
  ensureSheet_(ss, SHEET_UNITS, [
    'unit_id', 'nama', 'cluster', 'lantai', 'harga', 'lb', 'lt',
    'kt', 'km', 'listrik', 'bonus', 'utj_total', 'angsuran_label',
    'gambar', 'denah', 'aktif', 'urutan'
  ]);
  seedUnitsIfEmpty_(ss);

  // Secret untuk tanda tangan token sesi (dibuat otomatis sekali saja)
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('SCRIPT_SECRET')) {
    props.setProperty('SCRIPT_SECRET', Utilities.getUuid() + Utilities.getUuid());
  }
  if (!props.getProperty('INVITE_CODE')) {
    props.setProperty('INVITE_CODE', INVITE_CODE_DEFAULT);
  }
  Logger.log('Setup selesai. Spreadsheet: ' + ss.getUrl());
  return 'Setup selesai: ' + ss.getUrl();
}

// ---------------------------------------------------------------------------
// HTTP ENTRY POINTS
// ---------------------------------------------------------------------------

/** GET — info API / katalog unit publik / ping */
function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) || 'ping';
  try {
    if (action === 'ping') {
      return jsonResponse_({ success: true, message: 'Allera Grove API aktif', time: nowIso_() });
    }
    if (action === 'getUnits') {
      return jsonResponse_({ success: true, data: getUnits_() });
    }
    return jsonResponse_({
      success: true,
      message: 'Allera Grove Sales API v2.0',
      actions: ['submitLead', 'registerAdmin', 'loginAdmin', 'getLeads',
                'updateLeadStatus', 'deleteLead', 'getUnits', 'saveUnit',
                'deleteUnit', 'getStats']
    });
  } catch (err) {
    return jsonResponse_({ success: false, message: 'Server error: ' + err.message });
  }
}

/** POST — semua aksi utama (JSON string via text/plain agar bebas CORS preflight) */
function doPost(e) {
  var body = {};
  try {
    body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return jsonResponse_({ success: false, message: 'Body JSON tidak valid.' });
  }

  var action = body.action || '';
  try {
    switch (action) {
      case 'submitLead':       return handleSubmitLead_(body);
      case 'registerAdmin':    return handleRegisterAdmin_(body);
      case 'loginAdmin':       return handleLoginAdmin_(body);
      case 'getLeads':         return handleGetLeads_(body);
      case 'updateLeadStatus': return handleUpdateLeadStatus_(body);
      case 'deleteLead':       return handleDeleteLead_(body);
      case 'getUnits':         return jsonResponse_({ success: true, data: getUnits_() });
      case 'saveUnit':         return handleSaveUnit_(body);
      case 'deleteUnit':       return handleDeleteUnit_(body);
      case 'getStats':         return handleGetStats_(body);
      default:
        return jsonResponse_({ success: false, message: 'Action tidak dikenal: ' + action });
    }
  } catch (err) {
    Logger.log('doPost error [' + action + ']: ' + err.message);
    return jsonResponse_({ success: false, message: 'Server error: ' + err.message });
  }
}

/** OPTIONS — dukungan preflight CORS (jika client mengirim header khusus) */
function doOptions() {
  return ContentService.createTextOutput('')
    .setMimeType(ContentService.MimeType.TEXT);
}

// ---------------------------------------------------------------------------
// ACTION: submitLead (publik) — simpan prospek ke Leads_Survei
// ---------------------------------------------------------------------------
function handleSubmitLead_(body) {
  // Honeypot anti-spam: field ini tidak terlihat manusia. Jika terisi = bot.
  if (body.website && String(body.website).trim() !== '') {
    return jsonResponse_({ success: true, message: 'OK', lead_id: '-' });
  }

  var nama = String(body.nama || '').trim();
  var phone = normalizePhone_(body.phone || '');
  var unit = String(body.unit || 'Umum').trim();
  var kebutuhan = String(body.kebutuhan || 'Konsultasi Umum').trim();
  var domisili = String(body.domisili || '').trim();
  var pesan = String(body.pesan || '').trim();
  var sumber = String(body.sumber || 'Landing Page').trim();

  if (nama.length < 3) {
    return jsonResponse_({ success: false, message: 'Nama lengkap minimal 3 karakter.' });
  }
  if (!/^08\d{8,12}$/.test(phone)) {
    return jsonResponse_({ success: false, message: 'Format nomor WhatsApp tidak valid. Gunakan 08xxxxxxxxxx.' });
  }
  if (!checkRateLimit_('lead_' + phone)) {
    return jsonResponse_({ success: false, message: 'Terlalu banyak pengiriman. Coba lagi nanti.' });
  }

  var ss = getSpreadsheet_();
  var sheet = ensureSheet_(ss, SHEET_LEADS, [
    'lead_id', 'timestamp', 'nama', 'phone', 'unit', 'kebutuhan',
    'domisili', 'pesan', 'sumber', 'status', 'handled_by'
  ]);

  var leadId = 'AG-' + Utilities.formatDate(new Date(), TIMEZONE, 'yyyyMMdd') +
               '-' + String(sheet.getLastRow()).padStart(3, '0');

  sheet.appendRow([
    leadId, new Date(), nama, phone, unit, kebutuhan,
    domisili, pesan, sumber, 'Baru', ''
  ]);

  return jsonResponse_({
    success: true,
    message: 'Data survei berhasil disimpan. Tim kami akan segera menghubungi Anda.',
    lead_id: leadId
  });
}

// ---------------------------------------------------------------------------
// ACTION: registerAdmin (terproteksi Invite Code)
// ---------------------------------------------------------------------------
function handleRegisterAdmin_(body) {
  var nama = String(body.nama || '').trim();
  var email = String(body.email || '').trim().toLowerCase();
  var phone = normalizePhone_(body.phone || '');
  var password = String(body.password || '');
  var invite = String(body.invite_code || '').trim();

  if (nama.length < 3) return jsonResponse_({ success: false, message: 'Nama lengkap minimal 3 karakter.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return jsonResponse_({ success: false, message: 'Format email tidak valid.' });
  if (!/^08\d{8,12}$/.test(phone)) return jsonResponse_({ success: false, message: 'Format nomor WhatsApp tidak valid.' });
  if (password.length < 8) return jsonResponse_({ success: false, message: 'Password minimal 8 karakter.' });
  if (invite !== getInviteCode_()) {
    return jsonResponse_({ success: false, message: 'Kode registrasi admin tidak valid.' });
  }

  var ss = getSpreadsheet_();
  var sheet = ensureSheet_(ss, SHEET_ADMINS, [
    'admin_id', 'nama', 'email', 'phone', 'password_hash', 'salt',
    'role', 'created_at'
  ]);

  var existing = sheet.getDataRange().getValues();
  for (var i = 1; i < existing.length; i++) {
    if (String(existing[i][2]).toLowerCase() === email) {
      return jsonResponse_({ success: false, message: 'Email sudah terdaftar. Silakan login.' });
    }
  }

  var salt = Utilities.getUuid();
  var adminId = 'ADM-' + String(sheet.getLastRow()).padStart(3, '0');
  sheet.appendRow([
    adminId, nama, email, phone, hashPassword_(password, salt),
    salt, 'marketing', new Date()
  ]);

  var admin = { admin_id: adminId, nama: nama, email: email, role: 'marketing' };
  return jsonResponse_({
    success: true,
    message: 'Akun admin berhasil dibuat.',
    token: generateToken_(admin),
    admin: admin
  });
}

// ---------------------------------------------------------------------------
// ACTION: loginAdmin
// ---------------------------------------------------------------------------
function handleLoginAdmin_(body) {
  var email = String(body.email || '').trim().toLowerCase();
  var password = String(body.password || '');
  if (!email || !password) {
    return jsonResponse_({ success: false, message: 'Email dan password wajib diisi.' });
  }

  var rows = getSheetRows_(SHEET_ADMINS);
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (String(r.email).toLowerCase() === email &&
        String(r.password_hash) === hashPassword_(password, String(r.salt))) {
      var admin = {
        admin_id: r.admin_id, nama: r.nama, email: r.email, role: r.role
      };
      return jsonResponse_({
        success: true,
        message: 'Login berhasil.',
        token: generateToken_(admin),
        admin: admin
      });
    }
  }
  return jsonResponse_({ success: false, message: 'Email atau password salah.' });
}

// ---------------------------------------------------------------------------
// ACTION: getLeads (admin) — daftar prospek terbaru dulu
// ---------------------------------------------------------------------------
function handleGetLeads_(body) {
  var admin = verifyToken_(body.token || '');
  if (!admin) return jsonResponse_({ success: false, message: 'Sesi berakhir. Silakan login kembali.' });

  var rows = getSheetRows_(SHEET_LEADS).map(function (r) {
    return {
      lead_id: r.lead_id,
      timestamp: r.timestamp instanceof Date ? r.timestamp.toISOString() : String(r.timestamp),
      nama: r.nama, phone: r.phone, unit: r.unit, kebutuhan: r.kebutuhan,
      domisili: r.domisili, pesan: r.pesan, sumber: r.sumber,
      status: r.status || 'Baru', handled_by: r.handled_by || ''
    };
  });
  rows.reverse(); // terbaru di atas
  return jsonResponse_({ success: true, data: rows });
}

// ---------------------------------------------------------------------------
// ACTION: updateLeadStatus (admin)
// ---------------------------------------------------------------------------
function handleUpdateLeadStatus_(body) {
  var admin = verifyToken_(body.token || '');
  if (!admin) return jsonResponse_({ success: false, message: 'Sesi berakhir. Silakan login kembali.' });

  var leadId = String(body.lead_id || '').trim();
  var status = String(body.status || '').trim();
  if (!leadId) return jsonResponse_({ success: false, message: 'lead_id wajib diisi.' });
  if (LEAD_STATUSES.indexOf(status) === -1) {
    return jsonResponse_({ success: false, message: 'Status tidak dikenal.' });
  }

  var sheet = getSpreadsheet_().getSheetByName(SHEET_LEADS);
  if (!sheet) return jsonResponse_({ success: false, message: 'Sheet Leads_Survei tidak ditemukan.' });

  var values = sheet.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === leadId) {
      sheet.getRange(i + 1, 10).setValue(status);                    // kolom J status
      sheet.getRange(i + 1, 11).setValue(body.handled_by || admin.nama); // kolom K handled_by
      return jsonResponse_({ success: true, message: 'Status prospek diperbarui.' });
    }
  }
  return jsonResponse_({ success: false, message: 'Data prospek tidak ditemukan.' });
}

// ---------------------------------------------------------------------------
// ACTION: deleteLead (admin)
// ---------------------------------------------------------------------------
function handleDeleteLead_(body) {
  var admin = verifyToken_(body.token || '');
  if (!admin) return jsonResponse_({ success: false, message: 'Sesi berakhir. Silakan login kembali.' });

  var leadId = String(body.lead_id || '').trim();
  var sheet = getSpreadsheet_().getSheetByName(SHEET_LEADS);
  if (!sheet) return jsonResponse_({ success: false, message: 'Sheet tidak ditemukan.' });

  var values = sheet.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === leadId) {
      sheet.deleteRow(i + 1);
      return jsonResponse_({ success: true, message: 'Data prospek dihapus.' });
    }
  }
  return jsonResponse_({ success: false, message: 'Data prospek tidak ditemukan.' });
}

// ---------------------------------------------------------------------------
// ACTION: getStats (admin)
// ---------------------------------------------------------------------------
function handleGetStats_(body) {
  var admin = verifyToken_(body.token || '');
  if (!admin) return jsonResponse_({ success: false, message: 'Sesi berakhir. Silakan login kembali.' });

  var rows = getSheetRows_(SHEET_LEADS);
  var now = new Date();
  var todayStr = Utilities.formatDate(now, TIMEZONE, 'yyyy-MM-dd');
  var weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  var stats = { total: rows.length, baru: 0, hariIni: 0, mingguIni: 0, closing: 0, survey: 0 };
  rows.forEach(function (r) {
    if (r.status === 'Baru') stats.baru++;
    if (r.status === 'Closing' || r.status === 'Booking / UTJ') stats.closing++;
    if (r.status === 'Jadwal Survey' || r.status === 'Survei Selesai') stats.survey++;
    var ts = r.timestamp instanceof Date ? r.timestamp : new Date(r.timestamp);
    if (!isNaN(ts.getTime())) {
      if (Utilities.formatDate(ts, TIMEZONE, 'yyyy-MM-dd') === todayStr) stats.hariIni++;
      if (ts >= weekAgo) stats.mingguIni++;
    }
  });
  return jsonResponse_({ success: true, data: stats });
}

// ---------------------------------------------------------------------------
// UNIT CATALOG — CRUD (get publik, save/delete khusus admin)
// ---------------------------------------------------------------------------
function getUnits_() {
  var rows = getSheetRows_(SHEET_UNITS);
  var units = rows.map(function (r) {
    return {
      unit_id: r.unit_id, nama: r.nama, cluster: r.cluster,
      lantai: Number(r.lantai) || 1, harga: Number(r.harga) || 0,
      lb: r.lb, lt: r.lt, kt: r.kt, km: r.km, listrik: r.listrik,
      bonus: r.bonus, utj_total: r.utj_total, angsuran_label: r.angsuran_label,
      gambar: r.gambar, denah: r.denah,
      aktif: String(r.aktif).toLowerCase() !== 'nonaktif',
      urutan: Number(r.urutan) || 0
    };
  }).filter(function (u) { return u.aktif; })
    .sort(function (a, b) { return a.urutan - b.urutan; });
  return units;
}

function handleSaveUnit_(body) {
  var admin = verifyToken_(body.token || '');
  if (!admin) return jsonResponse_({ success: false, message: 'Sesi berakhir. Silakan login kembali.' });

  var u = body.unit || {};
  var nama = String(u.nama || '').trim();
  if (!nama) return jsonResponse_({ success: false, message: 'Nama unit wajib diisi.' });

  var sheet = ensureSheet_(getSpreadsheet_(), SHEET_UNITS, [
    'unit_id', 'nama', 'cluster', 'lantai', 'harga', 'lb', 'lt',
    'kt', 'km', 'listrik', 'bonus', 'utj_total', 'angsuran_label',
    'gambar', 'denah', 'aktif', 'urutan'
  ]);

  var rowData = [
    u.unit_id || ('UNIT-' + Utilities.getUuid().slice(0, 6).toUpperCase()),
    nama, u.cluster || '', Number(u.lantai) || 1, Number(u.harga) || 0,
    u.lb || '', u.lt || '', u.kt || '', u.km || '', u.listrik || '',
    u.bonus || '', u.utj_total || '', u.angsuran_label || '',
    u.gambar || '', u.denah || '',
    u.aktif === false ? 'Nonaktif' : 'Aktif', Number(u.urutan) || 0
  ];

  var values = sheet.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(rowData[0]) && u.unit_id) {
      sheet.getRange(i + 1, 1, 1, rowData.length).setValues([rowData]);
      return jsonResponse_({ success: true, message: 'Unit diperbarui.', unit_id: rowData[0] });
    }
  }
  sheet.appendRow(rowData);
  return jsonResponse_({ success: true, message: 'Unit ditambahkan.', unit_id: rowData[0] });
}

function handleDeleteUnit_(body) {
  var admin = verifyToken_(body.token || '');
  if (!admin) return jsonResponse_({ success: false, message: 'Sesi berakhir. Silakan login kembali.' });

  var unitId = String(body.unit_id || '').trim();
  var sheet = getSpreadsheet_().getSheetByName(SHEET_UNITS);
  if (!sheet) return jsonResponse_({ success: false, message: 'Sheet tidak ditemukan.' });

  var values = sheet.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === unitId) {
      sheet.deleteRow(i + 1);
      return jsonResponse_({ success: true, message: 'Unit dihapus.' });
    }
  }
  return jsonResponse_({ success: false, message: 'Unit tidak ditemukan.' });
}

// ---------------------------------------------------------------------------
// HELPERS
// ---------------------------------------------------------------------------

function getSpreadsheet_() {
  var files = DriveApp.getFilesByName(SPREADSHEET_NAME);
  if (files.hasNext()) return SpreadsheetApp.open(files.next());
  return SpreadsheetApp.create(SPREADSHEET_NAME);
}

function ensureSheet_(ss, name, headers) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/** Baca sheet sebagai array objek {header: value} (tanpa baris header). */
function getSheetRows_(name) {
  var sheet = getSpreadsheet_().getSheetByName(name);
  if (!sheet || sheet.getLastRow() < 2) return [];
  var values = sheet.getDataRange().getValues();
  var headers = values[0];
  var rows = [];
  for (var i = 1; i < values.length; i++) {
    var obj = {};
    headers.forEach(function (h, idx) { obj[h] = values[i][idx]; });
    rows.push(obj);
  }
  return rows;
}

function seedUnitsIfEmpty_(ss) {
  var sheet = ss.getSheetByName(SHEET_UNITS);
  if (!sheet || sheet.getLastRow() > 1) return;
  var base = 'https://allera-grove.com/wp-content/uploads/2026/12/';
  var seed = [
    ['UNIT-36', 'Tipe 36/72', 'Cluster Magnolia', 1, 300000000, '36 m²', '72 m² (6×12 m)', '2', '1', '1.300 W',
     'Tembok belakang 1,5 m', 'Rp3 Juta', '1 Jt-an', base + 'render-magnolia-36-72.webp',
     base + 'spesifikasi-magnolia-36-72.webp', 'Aktif', 1],
    ['UNIT-40', 'Tipe 40/72', 'Cluster Magnolia', 1, 325000000, '40 m²', '72 m² (6×12 m)', '2', '1', '1.300 W',
     'Free AC 1 PK & Free Kanopi', 'Rp3 Juta', '2 Jt-an', base + 'render-magnolia-36-72.webp',
     base + 'spesifikasi-magnolia-40-72.webp', 'Aktif', 2],
    ['UNIT-45', 'Tipe 45/72', 'Cluster Camelia', 2, 370000000, '45 m²', '72 m² (6×12 m)', '2', '1', '1.300 W',
     'Free Kanopi', 'Rp5 Juta', '2 Jt-an', base + 'render-magnolia-36-72.webp',
     base + 'spesifikasi-camelia-45-72.webp', 'Aktif', 3]
  ];
  seed.forEach(function (r) { sheet.appendRow(r); });
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function nowIso_() {
  return Utilities.formatDate(new Date(), TIMEZONE, "yyyy-MM-dd'T'HH:mm:ssZ");
}

/** Normalisasi nomor Indonesia: +62/62/08 -> 08xxxxxxxxxx */
function normalizePhone_(phone) {
  var p = String(phone || '').replace(/[\s\-\(\)\.]/g, '');
  if (p.indexOf('+62') === 0) p = '0' + p.slice(3);
  else if (p.indexOf('62') === 0 && p.length > 10) p = '0' + p.slice(2);
  return p;
}

function hashPassword_(password, salt) {
  return Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256, String(salt) + '::' + String(password)
  ).map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}

function getInviteCode_() {
  return PropertiesService.getScriptProperties().getProperty('INVITE_CODE') || INVITE_CODE_DEFAULT;
}

function getSecret_() {
  var props = PropertiesService.getScriptProperties();
  var secret = props.getProperty('SCRIPT_SECRET');
  if (!secret) {
    secret = Utilities.getUuid() + Utilities.getUuid();
    props.setProperty('SCRIPT_SECRET', secret);
  }
  return secret;
}

/** Token sesi: base64(payload).signature — berlaku 12 jam. */
function generateToken_(admin) {
  var payload = [admin.admin_id, admin.email, admin.nama, admin.role,
                 Date.now() + 12 * 60 * 60 * 1000].join('|');
  var sig = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256, getSecret_() + '::' + payload
  ).map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
  return Utilities.base64Encode(payload) + '.' + sig;
}

function verifyToken_(token) {
  try {
    if (!token || token.indexOf('.') === -1) return null;
    var parts = token.split('.');
    var payload = Utilities.base64Decode(parts[0]);
    var expected = Utilities.computeDigest(
      Utilities.DigestAlgorithm.SHA_256, getSecret_() + '::' + payload
    ).map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
    if (expected !== parts[1]) return null;
    var fields = String(payload).split('|');
    if (Number(fields[4]) < Date.now()) return null; // kedaluwarsa
    return { admin_id: fields[0], email: fields[1], nama: fields[2], role: fields[3] };
  } catch (err) {
    return null;
  }
}

/** Rate limit sederhana: maks RATE_LIMIT_MAX request per kunci per jam. */
function checkRateLimit_(key) {
  var cache = CacheService.getScriptCache();
  var count = Number(cache.get(key) || 0);
  if (count >= RATE_LIMIT_MAX) return false;
  cache.put(key, count + 1, 3600);
  return true;
}
