/**
 * ============================================================================
 * ALLERA GROVE SIDOARJO — BACKEND REST API (Google Apps Script)
 * File        : code.gs
 * Database    : Google Spreadsheet  DB_AlleraGrove_Sales
 * Frontend    : index.html (Single Page Application)
 * Panduan     : PANDUAN.md
 * ----------------------------------------------------------------------------
 * CARA PAKAI (RINGKAS — detail lengkap di PANDUAN.md):
 *   1. Buat Google Spreadsheet baru, salin ID-nya dari URL.
 *   2. Buka script.google.com → proyek baru → tempel SELURUH file ini.
 *   3. Isi CONFIG.SPREADSHEET_ID di bawah (atau jalankan setup() sekali).
 *   4. Jalankan fungsi setup() sekali (izinkan akses).
 *   5. Deploy → Web App → Execute as: Me → Who has access: Anyone.
 *   6. Salin URL Web App (.../exec) ke CONFIG.WEB_APP_URL di index.html.
 *
 * ENDPOINT (semua via POST JSON, Content-Type: text/plain):
 *   submitLead        (publik)  simpan prospek dari formulir WA
 *   registerAdmin     (invite)  daftar admin baru
 *   loginAdmin        (publik)  login admin → token sesi
 *   getLeads          (admin)   ambil semua prospek
 *   addLead           (admin)   tambah prospek manual (CRUD Create)
 *   updateLead        (admin)   ubah data prospek (CRUD Update)
 *   updateLeadStatus  (admin)   ubah status tindak lanjut
 *   deleteLead        (admin)   hapus prospek (CRUD Delete)
 *   getStats          (admin)   statistik ringkas dashboard
 *   ping              (publik)  cek koneksi / health-check
 * ============================================================================
 */

'use strict';

/* ============================ KONFIGURASI =============================== */

var CONFIG = {
  // ID Google Spreadsheet (bagian URL: .../spreadsheets/d/<ID>/edit).
  // Kosongkan = gunakan Spreadsheet yang terikat ke proyek script ini
  // (hanya bekerja jika script dibuat dari dalam Spreadsheet).
  SPREADSHEET_ID: '',

  SHEET_LEADS: 'Leads_Survei',
  SHEET_ADMINS: 'Admins',

  // Kode undangan registrasi admin. GANTI via PropertiesService:
  //   PropertiesService.getScriptProperties().setProperty('INVITE_CODE', '...')
  // Nilai di bawah hanya nilai awal sebelum diganti.
  INVITE_CODE_DEFAULT: 'ALLERA-ADMIN-2026',

  // Masa berlaku token sesi admin (jam).
  TOKEN_TTL_HOURS: 12,

  // Batas submitLead per nomor+nama (anti-spam sederhana).
  RATE_LIMIT_MAX: 5,
  RATE_LIMIT_WINDOW_SEC: 600,

  // Zona waktu penyimpanan timestamp.
  TIMEZONE: 'Asia/Jakarta',

  // Daftar status yang diizinkan (validasi server-side).
  ALLOWED_STATUS: [
    'Baru',
    'Sudah Dihubungi',
    'Jadwal Survey',
    'Survei Selesai',
    'Booking / UTJ',
    'Closing',
    'Batal'
  ],

  // Batas panjang input (anti payload raksasa).
  MAX_LEN: {
    nama: 80,
    phone: 20,
    unit: 120,
    kebutuhan: 80,
    domisili: 80,
    pesan: 1000,
    sumber: 120,
    email: 120,
    password: 128
  }
};

/* ========================== TITIK MASUK HTTP ============================ */

/**
 * GET — dipakai untuk health-check dan debugging.
 * Contoh: <WEB_APP_URL>?action=ping
 *         <WEB_APP_URL>?action=getLeads&token=...
 */
function doGet(e) {
  try {
    var params = (e && e.parameter) || {};
    var action = String(params.action || 'ping');
    return handleRequest_(action, params);
  } catch (err) {
    return jsonResponse_({ success: false, message: 'Server error: ' + err.message });
  }
}

/**
 * POST — jalur utama frontend (index.html).
 * Body dikirim sebagai text/plain berisi JSON (menghindari CORS preflight).
 */
function doPost(e) {
  try {
    var payload = parseBody_(e);
    var action = String(payload.action || '');
    if (!action) {
      return jsonResponse_({ success: false, message: 'Parameter action wajib diisi.' });
    }
    return handleRequest_(action, payload);
  } catch (err) {
    return jsonResponse_({ success: false, message: 'Server error: ' + err.message });
  }
}

/**
 * Router pusat — satu pintu untuk semua action.
 */
function handleRequest_(action, payload) {
  switch (action) {
    case 'ping':
      return jsonResponse_({ success: true, message: 'Allera Grove API aktif.', time: nowWib_() });

    case 'submitLead':
      return actionSubmitLead_(payload);

    case 'registerAdmin':
      return actionRegisterAdmin_(payload);

    case 'loginAdmin':
      return actionLoginAdmin_(payload);

    case 'getLeads':
      return actionGetLeads_(payload);

    case 'addLead':
      return actionAddLead_(payload);

    case 'updateLead':
      return actionUpdateLead_(payload);

    case 'updateLeadStatus':
      return actionUpdateLeadStatus_(payload);

    case 'deleteLead':
      return actionDeleteLead_(payload);

    case 'getStats':
      return actionGetStats_(payload);

    default:
      return jsonResponse_({ success: false, message: 'Action tidak dikenal: ' + action });
  }
}

/* ============================ ACTION: LEADS ============================= */

/**
 * Simpan prospek dari formulir WhatsApp publik.
 * Body: { action, nama, phone, unit, kebutuhan, domisili, pesan, sumber, website? }
 */
function actionSubmitLead_(p) {
  // Honeypot anti-bot: field "website" tidak boleh terisi.
  if (p.website && String(p.website).trim() !== '') {
    return jsonResponse_({ success: true, message: 'Data diterima.', lead_id: 'AG-HONEYPOT' });
  }

  var v = validateLeadInput_(p, true);
  if (!v.ok) return jsonResponse_({ success: false, message: v.message });

  if (isRateLimited_(v.data.phone + '|' + v.data.nama)) {
    return jsonResponse_({ success: false, message: 'Terlalu banyak pengiriman. Coba lagi beberapa menit lagi.' });
  }

  var lead = buildLeadRow_(v.data, 'Baru', '');
  appendRow_(getSheet_(CONFIG.SHEET_LEADS), lead);

  return jsonResponse_({
    success: true,
    message: 'Data survei berhasil disimpan. Terima kasih!',
    lead_id: lead[0]
  });
}

/**
 * Ambil seluruh prospek (khusus admin terautentikasi).
 * Body: { action, token }
 */
function actionGetLeads_(p) {
  var auth = requireAuth_(p.token);
  if (!auth.ok) return jsonResponse_({ success: false, message: auth.message });

  var leads = readLeads_();
  return jsonResponse_({ success: true, data: leads, total: leads.length });
}

/**
 * Tambah prospek manual oleh admin (CRUD — Create).
 * Body: { action, token, nama, phone, unit, kebutuhan, domisili, pesan, sumber?, status? }
 */
function actionAddLead_(p) {
  var auth = requireAuth_(p.token);
  if (!auth.ok) return jsonResponse_({ success: false, message: auth.message });

  var v = validateLeadInput_(p, true);
  if (!v.ok) return jsonResponse_({ success: false, message: v.message });

  var status = sanitize_(p.status, 40) || 'Baru';
  if (CONFIG.ALLOWED_STATUS.indexOf(status) === -1) status = 'Baru';

  var lead = buildLeadRow_(v.data, status, auth.admin.nama);
  appendRow_(getSheet_(CONFIG.SHEET_LEADS), lead);

  return jsonResponse_({ success: true, message: 'Prospek berhasil ditambahkan.', lead_id: lead[0] });
}

/**
 * Ubah seluruh data prospek (CRUD — Update).
 * Body: { action, token, lead_id, nama, phone, unit, kebutuhan, domisili, pesan, status }
 */
function actionUpdateLead_(p) {
  var auth = requireAuth_(p.token);
  if (!auth.ok) return jsonResponse_({ success: false, message: auth.message });

  var leadId = sanitize_(p.lead_id, 40);
  if (!leadId) return jsonResponse_({ success: false, message: 'lead_id wajib diisi.' });

  var v = validateLeadInput_(p, true);
  if (!v.ok) return jsonResponse_({ success: false, message: v.message });

  var sheet = getSheet_(CONFIG.SHEET_LEADS);
  var row = findLeadRow_(sheet, leadId);
  if (!row) return jsonResponse_({ success: false, message: 'Data prospek tidak ditemukan.' });

  var status = sanitize_(p.status, 40) || 'Baru';
  if (CONFIG.ALLOWED_STATUS.indexOf(status) === -1) {
    return jsonResponse_({ success: false, message: 'Status tidak valid.' });
  }

  // Kolom: A lead_id | B timestamp | C nama | D phone | E unit | F kebutuhan
  //        G domisili | H pesan | I sumber | J status | K handled_by
  sheet.getRange(row, 3).setValue(v.data.nama);
  sheet.getRange(row, 4).setValue(v.data.phone);
  sheet.getRange(row, 5).setValue(v.data.unit);
  sheet.getRange(row, 6).setValue(v.data.kebutuhan);
  sheet.getRange(row, 7).setValue(v.data.domisili);
  sheet.getRange(row, 8).setValue(v.data.pesan);
  sheet.getRange(row, 10).setValue(status);
  sheet.getRange(row, 11).setValue(auth.admin.nama);

  return jsonResponse_({ success: true, message: 'Data prospek berhasil diperbarui.', lead_id: leadId });
}

/**
 * Ubah status tindak lanjut (CRUD — Update cepat dari dashboard).
 * Body: { action, token, lead_id, status, handled_by? }
 */
function actionUpdateLeadStatus_(p) {
  var auth = requireAuth_(p.token);
  if (!auth.ok) return jsonResponse_({ success: false, message: auth.message });

  var leadId = sanitize_(p.lead_id, 40);
  var status = sanitize_(p.status, 40);
  if (!leadId) return jsonResponse_({ success: false, message: 'lead_id wajib diisi.' });
  if (CONFIG.ALLOWED_STATUS.indexOf(status) === -1) {
    return jsonResponse_({ success: false, message: 'Status tidak valid.' });
  }

  var sheet = getSheet_(CONFIG.SHEET_LEADS);
  var row = findLeadRow_(sheet, leadId);
  if (!row) return jsonResponse_({ success: false, message: 'Data prospek tidak ditemukan.' });

  sheet.getRange(row, 10).setValue(status);
  sheet.getRange(row, 11).setValue(sanitize_(p.handled_by, 80) || auth.admin.nama);

  return jsonResponse_({ success: true, message: 'Status berhasil diperbarui.', lead_id: leadId, status: status });
}

/**
 * Hapus prospek (CRUD — Delete).
 * Body: { action, token, lead_id }
 */
function actionDeleteLead_(p) {
  var auth = requireAuth_(p.token);
  if (!auth.ok) return jsonResponse_({ success: false, message: auth.message });

  var leadId = sanitize_(p.lead_id, 40);
  if (!leadId) return jsonResponse_({ success: false, message: 'lead_id wajib diisi.' });

  var sheet = getSheet_(CONFIG.SHEET_LEADS);
  var row = findLeadRow_(sheet, leadId);
  if (!row) return jsonResponse_({ success: false, message: 'Data prospek tidak ditemukan.' });

  sheet.deleteRow(row);
  return jsonResponse_({ success: true, message: 'Prospek berhasil dihapus.', lead_id: leadId });
}

/**
 * Statistik ringkas untuk kartu dashboard.
 * Body: { action, token }
 */
function actionGetStats_(p) {
  var auth = requireAuth_(p.token);
  if (!auth.ok) return jsonResponse_({ success: false, message: auth.message });

  var leads = readLeads_();
  var today = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy-MM-dd');
  var stats = {
    total: leads.length,
    baru: 0,
    surveyHariIni: 0,
    closing: 0,
    booking: 0
  };

  leads.forEach(function (l) {
    if (l.status === 'Baru') stats.baru++;
    if (l.status === 'Closing') stats.closing++;
    if (l.status === 'Booking / UTJ') stats.booking++;
    var day = String(l.timestamp || '').slice(0, 10);
    if (day === today && (l.kebutuhan === 'Jadwal Survey' || l.status === 'Jadwal Survey')) {
      stats.surveyHariIni++;
    }
  });

  return jsonResponse_({ success: true, stats: stats });
}

/* ============================ ACTION: ADMIN ============================= */

/**
 * Registrasi admin baru (terproteksi kode undangan).
 * Body: { action, nama, email, phone, password, invite_code }
 */
function actionRegisterAdmin_(p) {
  var nama = sanitize_(p.nama, CONFIG.MAX_LEN.nama);
  var email = sanitize_(p.email, CONFIG.MAX_LEN.email).toLowerCase();
  var phone = normalizePhone_(p.phone);
  var password = String(p.password || '');
  var invite = sanitize_(p.invite_code, 80);

  if (nama.length < 3) return jsonResponse_({ success: false, message: 'Nama minimal 3 karakter.' });
  if (!isValidEmail_(email)) return jsonResponse_({ success: false, message: 'Format email tidak valid.' });
  if (!isValidPhone_(phone)) return jsonResponse_({ success: false, message: 'Nomor WhatsApp tidak valid.' });
  if (password.length < 8) return jsonResponse_({ success: false, message: 'Password minimal 8 karakter.' });
  if (invite !== getInviteCode_()) {
    return jsonResponse_({ success: false, message: 'Kode registrasi rahasia salah.' });
  }

  var sheet = getSheet_(CONFIG.SHEET_ADMINS);
  if (findAdminRow_(sheet, email)) {
    return jsonResponse_({ success: false, message: 'Email sudah terdaftar. Silakan login.' });
  }

  var salt = Utilities.getUuid();
  var hash = hashPassword_(password, salt);
  var adminId = generateAdminId_(sheet);

  appendRow_(sheet, [
    adminId,
    nama,
    email,
    phone,
    salt + '$' + hash,
    'marketing',
    nowWib_()
  ]);

  var token = createToken_({ admin_id: adminId, nama: nama, email: email, role: 'marketing' });
  return jsonResponse_({
    success: true,
    message: 'Akun admin berhasil dibuat.',
    token: token,
    admin: { admin_id: adminId, nama: nama, email: email, role: 'marketing' }
  });
}

/**
 * Login admin.
 * Body: { action, email, password }
 */
function actionLoginAdmin_(p) {
  var email = sanitize_(p.email, CONFIG.MAX_LEN.email).toLowerCase();
  var password = String(p.password || '');
  if (!email || !password) {
    return jsonResponse_({ success: false, message: 'Email dan password wajib diisi.' });
  }

  var sheet = getSheet_(CONFIG.SHEET_ADMINS);
  var row = findAdminRow_(sheet, email);
  if (!row) return jsonResponse_({ success: false, message: 'Email atau password salah.' });

  var stored = String(sheet.getRange(row, 5).getValue() || '');
  var parts = stored.split('$');
  if (parts.length !== 2 || hashPassword_(password, parts[0]) !== parts[1]) {
    return jsonResponse_({ success: false, message: 'Email atau password salah.' });
  }

  var admin = {
    admin_id: String(sheet.getRange(row, 1).getValue()),
    nama: String(sheet.getRange(row, 2).getValue()),
    email: String(sheet.getRange(row, 3).getValue()),
    role: String(sheet.getRange(row, 6).getValue()) || 'marketing'
  };

  return jsonResponse_({
    success: true,
    message: 'Login berhasil. Selamat datang, ' + admin.nama + '!',
    token: createToken_(admin),
    admin: admin
  });
}

/* ======================== VALIDASI & UTIL LEADS ========================= */

/**
 * Validasi + normalisasi input prospek.
 * @return {{ok:boolean, message?:string, data?:Object}}
 */
function validateLeadInput_(p, required) {
  var nama = sanitize_(p.nama, CONFIG.MAX_LEN.nama);
  var phone = normalizePhone_(p.phone);
  var unit = sanitize_(p.unit, CONFIG.MAX_LEN.unit) || 'Semua Tipe (36/72, 40/72, 45/72)';
  var kebutuhan = sanitize_(p.kebutuhan, CONFIG.MAX_LEN.kebutuhan) || 'Konsultasi Umum';
  var domisili = sanitize_(p.domisili, CONFIG.MAX_LEN.domisili);
  var pesan = sanitize_(p.pesan, CONFIG.MAX_LEN.pesan);
  var sumber = sanitize_(p.sumber, CONFIG.MAX_LEN.sumber) || 'Landing Page';

  if (required && nama.length < 3) {
    return { ok: false, message: 'Nama lengkap minimal 3 karakter.' };
  }
  if (required && !isValidPhone_(phone)) {
    return { ok: false, message: 'Nomor WhatsApp tidak valid. Contoh: 081234567890.' };
  }

  return {
    ok: true,
    data: {
      nama: nama,
      phone: phone,
      unit: unit,
      kebutuhan: kebutuhan,
      domisili: domisili,
      pesan: pesan,
      sumber: sumber
    }
  };
}

/**
 * Susun satu baris Leads_Survei sesuai urutan kolom A–K.
 */
function buildLeadRow_(data, status, handledBy) {
  return [
    generateLeadId_(),
    nowWib_(),
    data.nama,
    data.phone,
    data.unit,
    data.kebutuhan,
    data.domisili,
    data.pesan,
    data.sumber,
    status || 'Baru',
    handledBy || ''
  ];
}

/**
 * Baca semua baris prospek, diurutkan dari yang terbaru.
 */
function readLeads_() {
  var sheet = getSheet_(CONFIG.SHEET_LEADS);
  var last = sheet.getLastRow();
  if (last < 2) return [];

  var values = sheet.getRange(2, 1, last - 1, 11).getValues();
  var leads = values.map(function (r) {
    return {
      lead_id: String(r[0] || ''),
      timestamp: formatCellDate_(r[1]),
      nama: String(r[2] || ''),
      phone: String(r[3] || ''),
      unit: String(r[4] || ''),
      kebutuhan: String(r[5] || ''),
      domisili: String(r[6] || ''),
      pesan: String(r[7] || ''),
      sumber: String(r[8] || ''),
      status: String(r[9] || 'Baru'),
      handled_by: String(r[10] || '')
    };
  }).filter(function (l) { return l.lead_id !== ''; });

  leads.reverse(); // terbaru di atas
  return leads;
}

/**
 * Cari nomor baris prospek berdasarkan lead_id (0 = tidak ketemu).
 */
function findLeadRow_(sheet, leadId) {
  var last = sheet.getLastRow();
  if (last < 2) return 0;
  var ids = sheet.getRange(2, 1, last - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === leadId) return i + 2;
  }
  return 0;
}

/**
 * ID unik prospek: AG-YYYYMMDD-001, 002, ... (cek tabrakan).
 */
function generateLeadId_() {
  var sheet = getSheet_(CONFIG.SHEET_LEADS);
  var datePart = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyyMMdd');
  var prefix = 'AG-' + datePart + '-';
  var last = sheet.getLastRow();
  var seq = 1;

  if (last >= 2) {
    var ids = sheet.getRange(2, 1, last - 1, 1).getValues();
    ids.forEach(function (r) {
      var id = String(r[0] || '');
      if (id.indexOf(prefix) === 0) {
        var n = parseInt(id.slice(prefix.length), 10);
        if (!isNaN(n) && n >= seq) seq = n + 1;
      }
    });
  }

  var candidate = prefix + pad_(seq, 3);
  // Pastikan benar-benar unik (antisipasi baris terhapus / edit manual).
  var guard = 0;
  while (findLeadRow_(sheet, candidate) && guard < 500) {
    seq++;
    candidate = prefix + pad_(seq, 3);
    guard++;
  }
  return candidate;
}

/* ======================== VALIDASI & UTIL ADMIN ========================= */

function findAdminRow_(sheet, email) {
  var last = sheet.getLastRow();
  if (last < 2) return 0;
  var emails = sheet.getRange(2, 3, last - 1, 1).getValues();
  for (var i = 0; i < emails.length; i++) {
    if (String(emails[i][0]).toLowerCase() === email) return i + 2;
  }
  return 0;
}

function generateAdminId_(sheet) {
  var last = sheet.getLastRow();
  return 'ADM-' + pad_(Math.max(last, 1), 3);
}

/**
 * Hash kata sandi: SHA-256(password + '|' + salt), disimpan sebagai salt$hash.
 * Password TIDAK PERNAH disimpan dalam bentuk teks biasa.
 */
function hashPassword_(password, salt) {
  var digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(password) + '|' + String(salt)
  );
  return bytesToHex_(digest);
}

function bytesToHex_(bytes) {
  var hex = '';
  for (var i = 0; i < bytes.length; i++) {
    var b = bytes[i] < 0 ? bytes[i] + 256 : bytes[i];
    hex += ('0' + b.toString(16)).slice(-2);
  }
  return hex;
}

/* ============================ TOKEN SESI ================================ */

/**
 * Token format: base64(payload) + '.' + signature
 * payload: admin_id|email|expiryEpoch
 * signature: SHA-256(TOKEN_SECRET + '|' + payload) dalam hex.
 */
function createToken_(admin) {
  var expiry = Date.now() + CONFIG.TOKEN_TTL_HOURS * 60 * 60 * 1000;
  var payload = [admin.admin_id, admin.email, String(expiry)].join('|');
  var sig = bytesToHex_(Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    getTokenSecret_() + '|' + payload
  ));
  return Utilities.base64Encode(payload) + '.' + sig;
}

function verifyToken_(token) {
  try {
    if (!token || String(token).indexOf('.') === -1) return null;
    var parts = String(token).split('.');
    var payload = Utilities.base64Decode(parts[0]);
    var payloadStr = Utilities.newBlob(payload).getAs('text');
    var expected = bytesToHex_(Utilities.computeDigest(
      Utilities.DigestAlgorithm.SHA_256,
      getTokenSecret_() + '|' + payloadStr
    ));
    if (expected !== parts[1]) return null;

    var fields = payloadStr.split('|');
    if (fields.length !== 3) return null;
    if (Date.now() > parseInt(fields[2], 10)) return null; // kedaluwarsa

    var sheet = getSheet_(CONFIG.SHEET_ADMINS);
    var row = findAdminRow_(sheet, fields[1].toLowerCase());
    if (!row) return null;

    return {
      admin_id: String(sheet.getRange(row, 1).getValue()),
      nama: String(sheet.getRange(row, 2).getValue()),
      email: String(sheet.getRange(row, 3).getValue()),
      role: String(sheet.getRange(row, 6).getValue()) || 'marketing'
    };
  } catch (err) {
    return null;
  }
}

function requireAuth_(token) {
  var admin = verifyToken_(token);
  if (!admin) {
    return { ok: false, message: 'Sesi berakhir atau tidak valid. Silakan login kembali.' };
  }
  return { ok: true, admin: admin };
}

function getTokenSecret_() {
  var props = PropertiesService.getScriptProperties();
  var secret = props.getProperty('TOKEN_SECRET');
  if (!secret) {
    secret = Utilities.getUuid() + Utilities.getUuid();
    props.setProperty('TOKEN_SECRET', secret);
  }
  return secret;
}

function getInviteCode_() {
  var props = PropertiesService.getScriptProperties();
  return props.getProperty('INVITE_CODE') || CONFIG.INVITE_CODE_DEFAULT;
}

/* ====================== SPREADSHEET & SHEET ============================= */

function getSpreadsheet_() {
  if (CONFIG.SPREADSHEET_ID) {
    return SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  }
  // Fallback: spreadsheet terikat ke proyek script.
  return SpreadsheetApp.getActiveSpreadsheet();
}

function getSheet_(name) {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    writeHeaders_(sheet, name);
  } else if (sheet.getLastRow() === 0) {
    // Sheet ada tapi benar-benar kosong → tulis header otomatis.
    writeHeaders_(sheet, name);
  }
  return sheet;
}

function writeHeaders_(sheet, name) {
  if (name === CONFIG.SHEET_LEADS) {
    sheet.getRange(1, 1, 1, 11).setValues([[
      'lead_id', 'timestamp', 'nama', 'phone', 'unit', 'kebutuhan',
      'domisili', 'pesan', 'sumber', 'status', 'handled_by'
    ]]);
  } else if (name === CONFIG.SHEET_ADMINS) {
    sheet.getRange(1, 1, 1, 7).setValues([[
      'admin_id', 'nama', 'email', 'phone', 'password_hash', 'role', 'created_at'
    ]]);
  }
  sheet.setFrozenRows(1);
}

function appendRow_(sheet, row) {
  sheet.appendRow(row);
}

/* ============================ UTIL UMUM ================================= */

/**
 * Parse body POST: dukung JSON (text/plain) maupun form-encoded.
 */
function parseBody_(e) {
  var payload = {};
  if (e && e.postData && e.postData.contents) {
    var raw = String(e.postData.contents || '').trim();
    if (raw) {
      try {
        payload = JSON.parse(raw);
      } catch (err) {
        payload = {}; // bukan JSON → jatuh ke parameter form di bawah
      }
    }
  }
  if ((!payload || Object.keys(payload).length === 0) && e && e.parameter) {
    payload = e.parameter;
  }
  return payload || {};
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function sanitize_(value, maxLen) {
  var s = String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
  if (maxLen && s.length > maxLen) s = s.slice(0, maxLen);
  return s;
}

/**
 * Normalisasi nomor Indonesia ke format 08xxxxxxxxxx.
 * Menerima 08..., +628..., 628..., dengan spasi/strip/titik.
 */
function normalizePhone_(raw) {
  var digits = String(raw || '').replace(/[^0-9]/g, '');
  if (digits.indexOf('62') === 0 && digits.length > 2) {
    digits = '0' + digits.slice(2);
  }
  return digits;
}

function isValidPhone_(phone) {
  return /^08[1-9][0-9]{6,11}$/.test(String(phone || ''));
}

function isValidEmail_(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || ''));
}

function nowWib_() {
  return Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
}

function formatCellDate_(value) {
  if (value instanceof Date) {
    return Utilities.formatDate(value, CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
  }
  return String(value || '');
}

function pad_(n, len) {
  var s = String(n);
  while (s.length < len) s = '0' + s;
  return s;
}

/**
 * Rate limiting sederhana via CacheService (maks N kiriman per jendela waktu).
 */
function isRateLimited_(key) {
  try {
    var cache = CacheService.getScriptCache();
    var cacheKey = 'rate_' + bytesToHex_(Utilities.computeDigest(
      Utilities.DigestAlgorithm.SHA_256, String(key)
    )).slice(0, 24);
    var count = parseInt(cache.get(cacheKey) || '0', 10);
    if (count >= CONFIG.RATE_LIMIT_MAX) return true;
    cache.put(cacheKey, String(count + 1), CONFIG.RATE_LIMIT_WINDOW_SEC);
    return false;
  } catch (err) {
    return false; // jangan blokir pengunjung jika cache bermasalah
  }
}

/* ============================ SETUP SEKALI ============================== */

/**
 * Jalankan fungsi ini SEKALI dari editor Apps Script (Run → setup)
 * untuk membuat sheet + header otomatis dan menyiapkan properties.
 *
 * Setelah setup, ganti kode undangan lewat:
 *   PropertiesService.getScriptProperties().setProperty('INVITE_CODE', 'KODE-BARU-ANDA')
 */
function setup() {
  var ss = getSpreadsheet_();
  getSheet_(CONFIG.SHEET_LEADS);
  getSheet_(CONFIG.SHEET_ADMINS);

  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('INVITE_CODE')) {
    props.setProperty('INVITE_CODE', CONFIG.INVITE_CODE_DEFAULT);
  }
  if (!props.getProperty('TOKEN_SECRET')) {
    props.setProperty('TOKEN_SECRET', Utilities.getUuid() + Utilities.getUuid());
  }

  Logger.log('Setup selesai. Spreadsheet: ' + ss.getUrl());
  Logger.log('Invite code aktif: ' + getInviteCode_());
  return 'Setup selesai: ' + ss.getUrl();
}
