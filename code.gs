/**
 * SIM-HIBAH KEAGAMAAN — Google Apps Script Backend (code.gs)
 * Penghubung Frontend (index.html) dengan Database Google Spreadsheets.
 *
 * Cara Setup Awal:
 * 1. Tempel kode ini ke editor Google Apps Script (Extensions > Apps Script dari Google Sheets).
 * 2. Jalankan fungsi `setupDatabase()` sekali untuk membuat sheet & akun admin default.
 * 3. (Opsional) Jalankan fungsi `generateSeed()` untuk mengisi 3 data contoh awal.
 * 4. Deploy > New deployment > Type: Web app
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 5. Salin Web App URL dan tempel ke konstanta `GAS_URL` di `index.html`.
 */

const SPREADSHEET_ID = "1TBGu_HMr5G3nvYUWOHLa4EYGkDmpJPbf_PsVYn84edI";
const SHEETS = {
  PROPOSALS: "proposals",
  SETTINGS: "settings",
  ADMINS: "admins",
};

const PROPOSAL_HEADERS = [
  "id",
  "noReg",
  "kategori",
  "tglSurat",
  "tglMasuk",
  "namaPenerimaBerkas",
  "noHpKetua",
  "namaLembaga",
  "peruntukan",
  "alamatLembaga",
  "namaBank",
  "noRekening",
  "atasNamaRekening",
  "namaKetua",
  "nikKetua",
  "docKtpKetua",
  "docNpwp",
  "noNpwp",
  "docKemenag",
  "noKemenag",
  "docDomisili",
  "noDomisili",
  "docWakaf",
  "noWakaf",
  "docSptjm",
  "noSptjm",
  "rabItemsJson",
  "totalRab",
  "status",
  "nominalDisetujui",
  "catatanVerifikator",
  "createdAt",
  "updatedAt",
];

const TEXT_COLUMNS = [
  "noReg",
  "tglSurat",
  "tglMasuk",
  "noHpKetua",
  "noRekening",
  "nikKetua",
  "noNpwp",
  "noKemenag",
  "noDomisili",
  "noWakaf",
  "noSptjm",
];

const TOKEN_TTL_SECONDS = 21600; // 6 jam

// ============================================================================
// FUNGSI PUBLIK SETUP & SEEDING DATABASE
// ============================================================================

/**
 * Membuat seluruh sheet/tabel, header kolom, format sel, pengaturan awal,
 * serta akun admin default apabila belum ada.
 */
function setupDatabase() {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    return setupDatabaseInternal_();
  } finally {
    try {
      lock.releaseLock();
    } catch (ignore) {}
  }
}

function setupDatabaseInternal_() {
  const ss = getSpreadsheet_();

  // Bersihkan sheet *_conflict* akibat eksekusi paralel sebelumnya (pindahkan data settings jika perlu)
  const allSheets = ss.getSheets();
  allSheets.forEach(function (sh) {
    const name = sh.getName();
    if (
      name.indexOf("settings_conflict") === 0 &&
      !ss.getSheetByName(SHEETS.SETTINGS)
    ) {
      sh.setName(SHEETS.SETTINGS);
    }
  });

  // 1. Sheet proposals
  const propSheet = ensureSheetWithHeaders_(
    ss,
    SHEETS.PROPOSALS,
    PROPOSAL_HEADERS,
  );
  applyTextColumnFormats_(propSheet);

  // 2. Sheet settings
  const settingsSheet = ensureSheetWithHeaders_(ss, SHEETS.SETTINGS, [
    "key",
    "value",
  ]);
  if (settingsSheet.getLastRow() <= 1) {
    const defaultSettings = [
      [
        "namaInstansi",
        "PEMERINTAH KABUPATEN / KOTA • BAGIAN KESEJAHTERAAN RAKYAT",
      ],
      ["tahunAnggaran", "2026"],
      ["namaKoordinator", "H. Ahmad Fauzi, S.Ag., M.Si."],
      [
        "alamatKantor",
        "Jl. Merdeka No. 1, Komplek Perkantoran Pemda, Telp. (021) 555-0123",
      ],
    ];
    settingsSheet
      .getRange(2, 1, defaultSettings.length, 2)
      .setNumberFormat("@")
      .setValues(defaultSettings);
  }

  // 3. Sheet admins
  const adminsSheet = ensureSheetWithHeaders_(ss, SHEETS.ADMINS, [
    "username",
    "passwordHash",
    "namaLengkap",
    "role",
    "createdAt",
  ]);
  if (adminsSheet.getLastRow() <= 1) {
    const nowIso = new Date().toISOString();
    const defaultAdmin = [
      [
        "admin",
        hashPassword_("admin123"),
        "Administrator Kesra",
        "admin",
        nowIso,
      ],
    ];
    adminsSheet
      .getRange(2, 1, 1, 5)
      .setNumberFormat("@")
      .setValues(defaultAdmin);
  }

  // Hapus sisa tab *_conflict* yang tidak terpakai
  ss.getSheets().forEach(function (sh) {
    if (sh.getName().indexOf("_conflict") !== -1) {
      ss.deleteSheet(sh);
    }
  });

  SpreadsheetApp.flush();

  return {
    success: true,
    message:
      "Database berhasil disiapkan (sheets: proposals, settings, admins).",
  };
}

/**
 * Mengisi 3 data proposal contoh (Rumah Ibadah, Organisasi Keagamaan, TPQ)
 * ke sheet `proposals`. Membersihkan data proposal lama terlebih dahulu.
 */
function generateSeed() {
  setupDatabaseInternal_();
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(SHEETS.PROPOSALS);
  const nowIso = new Date().toISOString();

  const lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, PROPOSAL_HEADERS.length).clearContent();
  }

  const seedProposals = [
    {
      id: "seed-hbh-2026-001",
      noReg: "HBH-2026-001",
      kategori: "Rumah Ibadah",
      tglSurat: "2026-01-12",
      tglMasuk: "2026-01-15",
      namaPenerimaBerkas: "Budi Santoso, S.Sos",
      noHpKetua: "081234567890",
      namaLembaga: "Masjid Agung Al-Ikhlas",
      peruntukan: "Renovasi Atap Utama, Plafon & Sistem Tata Suara Masjid",
      alamatLembaga: "Jl. Masjid Raya No. 45, Kel. Sukamaju, Kec. Tengah",
      namaBank: "Bank BPD Syariah",
      noRekening: "700123456789",
      atasNamaRekening: "Takmir Masjid Agung Al-Ikhlas",
      namaKetua: "H. Muhammad Ridwan",
      nikKetua: "3275011205750003",
      docKtpKetua: true,
      docNpwp: true,
      noNpwp: "01.234.567.8-412.000",
      docKemenag: true,
      noKemenag: "KD.10.05/BA.01/112/2024",
      docDomisili: true,
      noDomisili: "470/14/SKD/I/2026",
      docWakaf: true,
      noWakaf: "W.2/045/1998",
      docSptjm: true,
      noSptjm: "SPTJM/012/I/2026",
      rabItems: [
        { uraian: "Perbaikan Rangka Baja Ringan & Genteng", nominal: 35000000 },
        { uraian: "Pemasangan Plafon PVC & Lampu LED", nominal: 20000000 },
        {
          uraian: "Pengadaan Sound System Indoor & Outdoor",
          nominal: 15000000,
        },
      ],
      totalRab: 70000000,
      status: "Disetujui",
      nominalDisetujui: 70000000,
      catatanVerifikator:
        "Seluruh 6 dokumen wajib lengkap dan telah diverifikasi faktual di lapangan.",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "seed-hbh-2026-002",
      noReg: "HBH-2026-002",
      kategori: "Organisasi Keagamaan",
      tglSurat: "2026-01-20",
      tglMasuk: "2026-01-22",
      namaPenerimaBerkas: "Siti Aminah, S.E",
      noHpKetua: "085298765432",
      namaLembaga: "Yayasan Dakwah & Pendidikan Islam Al-Hidayah",
      peruntukan:
        "Pengadaan Sarana Prasarana Balai Dakwah & Kegiatan Sosial Keagamaan",
      alamatLembaga: "Jl. KH. Ahmad Dahlan No. 18, Kel. Harapan Baru",
      namaBank: "Bank Mandiri Syariah (BSI)",
      noRekening: "711223344556",
      atasNamaRekening: "Yayasan Al-Hidayah",
      namaKetua: "Drs. H. Sulaiman Hakim",
      nikKetua: "3275020809700008",
      docKtpKetua: true,
      docNpwp: true,
      noNpwp: "02.876.543.1-412.000",
      docKemenag: true,
      noKemenag: "AHU-0012451.AH.01.04",
      docDomisili: true,
      noDomisili: "470/29/SKD/I/2026",
      docWakaf: true,
      noWakaf: "SHM No. 00412/Harapan Baru",
      docSptjm: true,
      noSptjm: "SPTJM/028/I/2026",
      rabItems: [
        {
          uraian: "Pengadaan Kursi Aula & Meja Rapat (100 Unit)",
          nominal: 30000000,
        },
        {
          uraian: "Proyektor, Layar & Perlengkapan Multimedia Dakwah",
          nominal: 20000000,
        },
      ],
      totalRab: 50000000,
      status: "Berkas Lengkap",
      nominalDisetujui: 0,
      catatanVerifikator:
        "Berkas administratif lengkap 6/6, menunggu rapat pleno penetapan anggaran.",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "seed-hbh-2026-003",
      noReg: "HBH-2026-003",
      kategori: "TPQ",
      tglSurat: "2026-02-01",
      tglMasuk: "2026-02-03",
      namaPenerimaBerkas: "Budi Santoso, S.Sos",
      noHpKetua: "087811223344",
      namaLembaga: "TPQ Nurul Qur'an",
      peruntukan:
        "Pengadaan Meja Ngaji, Buku Iqro/Al-Qur'an & Perbaikan Ruang Belajar",
      alamatLembaga: "Gg. Melati RT 04/RW 02, Kel. Mekarjaya",
      namaBank: "Bank BRI",
      noRekening: "034101009988502",
      atasNamaRekening: "TPQ Nurul Qur'an",
      namaKetua: "Ustadz Abdullah Karim",
      nikKetua: "3275041503820011",
      docKtpKetua: true,
      docNpwp: true,
      noNpwp: "03.555.666.7-412.000",
      docKemenag: true,
      noKemenag: "411232750089 (IJOP)",
      docDomisili: true,
      noDomisili: "470/07/SKD/II/2026",
      docWakaf: false,
      noWakaf: "",
      docSptjm: true,
      noSptjm: "SPTJM/004/II/2026",
      rabItems: [
        {
          uraian: "Meja Belajar Santri Kayu Jati (50 Unit)",
          nominal: 17500000,
        },
        { uraian: "Pengecatan & Keramik 2 Ruang Kelas TPQ", nominal: 12500000 },
      ],
      totalRab: 30000000,
      status: "Perlu Perbaikan",
      nominalDisetujui: 0,
      catatanVerifikator:
        "Mohon melampirkan fotokopi Sertifikat / Akta Ikrar Wakaf atau surat status pinjam pakai lahan.",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const rows = seedProposals.map(proposalToRow_);
  sheet.getRange(2, 1, rows.length, PROPOSAL_HEADERS.length).setValues(rows);
  applyTextColumnFormats_(sheet);
  SpreadsheetApp.flush();

  return {
    success: true,
    message: "Berhasil mengisi 3 data contoh ke sheet proposals.",
    proposals: getProposals_(),
  };
}

// ============================================================================
// ENTRYPOINT WEB APP (doGet & doPost)
// ============================================================================

function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    const action = params.action || "getAll";

    if (action === "ping") {
      return jsonResponse_({
        success: true,
        message: "SIM-HIBAH GAS API Ready",
        timestamp: new Date().toISOString(),
      });
    }

    if (action === "getAll") {
      ensureInitialized_();
      return jsonResponse_({
        success: true,
        proposals: getProposals_(),
        settings: getSettings_(),
      });
    }

    return jsonResponse_({
      success: false,
      error: "Action GET tidak dikenali: " + action,
    });
  } catch (err) {
    return jsonResponse_({ success: false, error: err.message || String(err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const rawBody =
      e && e.postData && e.postData.contents ? e.postData.contents : "{}";
    const body = JSON.parse(rawBody);
    const action = body.action || "";
    const token = body.token || "";

    // Endpoint autentikasi tidak membutuhkan lock Spreadsheet jika hanya baca cache/sheet
    if (action === "login") {
      ensureInitialized_();
      return jsonResponse_(handleLogin_(body.username, body.password));
    }

    if (action === "verifyToken") {
      const user = verifyToken_(token);
      if (!user) {
        return jsonResponse_({
          success: false,
          valid: false,
          error: "Sesi berakhir atau tidak valid.",
        });
      }
      return jsonResponse_({ success: true, valid: true, user: user });
    }

    if (action === "logout") {
      handleLogout_(token);
      return jsonResponse_({ success: true, message: "Logout berhasil." });
    }

    // Semua operasi mutasi wajib melewati otorisasi admin
    const adminUser = verifyToken_(token);
    if (!adminUser) {
      return jsonResponse_({
        success: false,
        code: 401,
        error: "Akses ditolak. Silakan login sebagai Admin terlebih dahulu.",
      });
    }

    lock.waitLock(10000);
    setupDatabaseInternal_();

    if (action === "createProposal") {
      const created = createProposal_(body.proposal || {});
      return jsonResponse_({
        success: true,
        message: "Proposal berhasil ditambahkan (" + created.noReg + ").",
        proposal: created,
        proposals: getProposals_(),
      });
    }

    if (action === "updateProposal") {
      const updated = updateProposal_(body.proposal || {});
      return jsonResponse_({
        success: true,
        message: "Data proposal berhasil diperbarui.",
        proposal: updated,
        proposals: getProposals_(),
      });
    }

    if (action === "updateStatus") {
      const updated = updateStatus_(
        body.id,
        body.status,
        body.nominalDisetujui,
        body.catatanVerifikator,
      );
      return jsonResponse_({
        success: true,
        message: "Status verifikasi berhasil diperbarui.",
        proposal: updated,
        proposals: getProposals_(),
      });
    }

    if (action === "deleteProposal") {
      deleteProposal_(body.id);
      return jsonResponse_({
        success: true,
        message: "Data proposal berhasil dihapus.",
        proposals: getProposals_(),
      });
    }

    if (action === "saveSettings") {
      const savedSettings = saveSettings_(body.settings || {});
      return jsonResponse_({
        success: true,
        message: "Pengaturan Kop Instansi berhasil disimpan.",
        settings: savedSettings,
      });
    }

    if (action === "restoreData") {
      restoreData_(body.data || {});
      return jsonResponse_({
        success: true,
        message: "Database berhasil dipulihkan dari file JSON.",
        proposals: getProposals_(),
        settings: getSettings_(),
      });
    }

    if (action === "resetSeed") {
      const result = generateSeed();
      return jsonResponse_({
        success: true,
        message: "Data contoh berhasil di-reset ke 3 proposal awal.",
        proposals: result.proposals,
        settings: getSettings_(),
      });
    }

    if (action === "updateAdminProfile") {
      const updatedUser = updateAdminProfile_(token, adminUser, body);
      return jsonResponse_({
        success: true,
        message: "Profil dan akun Admin berhasil diperbarui.",
        user: updatedUser,
      });
    }

    return jsonResponse_({
      success: false,
      error: "Action POST tidak dikenali: " + action,
    });
  } catch (err) {
    return jsonResponse_({ success: false, error: err.message || String(err) });
  } finally {
    try {
      lock.releaseLock();
    } catch (ignore) {}
  }
}

// ============================================================================
// AUTENTIKASI ADMIN
// ============================================================================

function handleLogin_(username, password) {
  const cleanUser = String(username || "").trim();
  const cleanPass = String(password || "");
  if (!cleanUser || !cleanPass) {
    return { success: false, error: "Username dan password wajib diisi." };
  }

  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(SHEETS.ADMINS);
  if (!sheet || sheet.getLastRow() <= 1) {
    return { success: false, error: "Data akun admin belum tersedia." };
  }

  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 5).getValues();
  const inputHash = hashPassword_(cleanPass);

  for (let i = 0; i < rows.length; i++) {
    const rowUser = String(rows[i][0] || "").trim();
    const rowHash = String(rows[i][1] || "").trim();
    const rowName = String(rows[i][2] || "Administrator").trim();
    const rowRole = String(rows[i][3] || "admin").trim();

    if (
      rowUser === cleanUser &&
      (rowHash === inputHash || rowHash === cleanPass)
    ) {
      const token = Utilities.getUuid() + "-" + Date.now();
      const userObj = {
        username: rowUser,
        namaLengkap: rowName,
        role: rowRole,
      };
      CacheService.getScriptCache().put(
        "TOKEN_" + token,
        JSON.stringify(userObj),
        TOKEN_TTL_SECONDS,
      );
      return {
        success: true,
        message: "Login Admin berhasil.",
        token: token,
        user: userObj,
      };
    }
  }

  return { success: false, error: "Username atau password salah." };
}

function verifyToken_(token) {
  if (!token) return null;
  const cached = CacheService.getScriptCache().get(
    "TOKEN_" + String(token).trim(),
  );
  if (!cached) return null;
  try {
    return JSON.parse(cached);
  } catch (e) {
    return null;
  }
}

function handleLogout_(token) {
  if (!token) return;
  CacheService.getScriptCache().remove("TOKEN_" + String(token).trim());
}

function updateAdminProfile_(token, adminUser, body) {
  const currentPassword = String(body.currentPassword || "");
  const newUsername = String(body.newUsername || "").trim();
  const newNamaLengkap = String(body.newNamaLengkap || "").trim();
  const newPassword = String(body.newPassword || "");

  if (!currentPassword) {
    throw new Error("Password saat ini wajib diisi untuk verifikasi.");
  }
  if (!newUsername) {
    throw new Error("Username baru wajib diisi.");
  }
  if (!newNamaLengkap) {
    throw new Error("Nama lengkap admin wajib diisi.");
  }

  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(SHEETS.ADMINS);
  if (!sheet || sheet.getLastRow() <= 1) {
    throw new Error("Data akun admin tidak ditemukan.");
  }

  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 5).getValues();
  const currentHash = hashPassword_(currentPassword);
  let targetRowIdx = -1;
  let existingRow = null;

  for (let i = 0; i < rows.length; i++) {
    const rowUser = String(rows[i][0] || "").trim();
    if (rowUser === String(adminUser.username || "").trim()) {
      targetRowIdx = i + 2;
      existingRow = rows[i];
      break;
    }
  }

  if (targetRowIdx === -1 || !existingRow) {
    throw new Error("Akun admin yang sedang login tidak ditemukan.");
  }

  const storedHash = String(existingRow[1] || "").trim();
  if (storedHash !== currentHash && storedHash !== currentPassword) {
    throw new Error("Password saat ini tidak sesuai.");
  }

  // Pastikan username baru tidak bentrok dengan akun lain
  for (let i = 0; i < rows.length; i++) {
    if (
      i + 2 !== targetRowIdx &&
      String(rows[i][0] || "").trim() === newUsername
    ) {
      throw new Error("Username tersebut sudah digunakan oleh akun lain.");
    }
  }

  const finalHash = newPassword ? hashPassword_(newPassword) : storedHash;
  const roleVal = String(existingRow[3] || "admin").trim();
  const createdVal = String(existingRow[4] || new Date().toISOString());

  sheet
    .getRange(targetRowIdx, 1, 1, 5)
    .setNumberFormat("@")
    .setValues([[newUsername, finalHash, newNamaLengkap, roleVal, createdVal]]);

  const updatedUser = {
    username: newUsername,
    namaLengkap: newNamaLengkap,
    role: roleVal,
  };

  CacheService.getScriptCache().put(
    "TOKEN_" + String(token).trim(),
    JSON.stringify(updatedUser),
    TOKEN_TTL_SECONDS,
  );

  return updatedUser;
}

// ============================================================================
// OPERASI CRUD PROPOSALS & SETTINGS
// ============================================================================

function getProposals_() {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(SHEETS.PROPOSALS);
  if (!sheet || sheet.getLastRow() <= 1) return [];

  const rows = sheet
    .getRange(2, 1, sheet.getLastRow() - 1, PROPOSAL_HEADERS.length)
    .getValues();
  const list = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (!row[0] && !row[1] && !row[7]) continue;
    list.push(rowToProposal_(row));
  }
  return list;
}

function createProposal_(payload) {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(SHEETS.PROPOSALS);
  const settings = getSettings_();
  const tahun = String(settings.tahunAnggaran || new Date().getFullYear());
  const existing = getProposals_();

  const nowIso = new Date().toISOString();
  const proposal = normalizeProposalPayload_(payload, {
    id: Utilities.getUuid(),
    noReg: generateNextNoReg_(existing, tahun),
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  const nextRow = sheet.getLastRow() + 1;
  sheet
    .getRange(nextRow, 1, 1, PROPOSAL_HEADERS.length)
    .setValues([proposalToRow_(proposal)]);
  applyTextColumnFormats_(sheet);
  SpreadsheetApp.flush();
  return proposal;
}

function updateProposal_(payload) {
  if (!payload || !payload.id) {
    throw new Error("ID proposal tidak ditemukan untuk pembaruan.");
  }

  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(SHEETS.PROPOSALS);
  const rowIndex = findRowIndexById_(sheet, payload.id);
  if (rowIndex === -1) {
    throw new Error("Proposal dengan ID tersebut tidak ditemukan di database.");
  }

  const existingRow = sheet
    .getRange(rowIndex, 1, 1, PROPOSAL_HEADERS.length)
    .getValues()[0];
  const existingObj = rowToProposal_(existingRow);

  const merged = normalizeProposalPayload_(payload, {
    id: existingObj.id,
    noReg: payload.noReg || existingObj.noReg,
    createdAt: existingObj.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });

  sheet
    .getRange(rowIndex, 1, 1, PROPOSAL_HEADERS.length)
    .setValues([proposalToRow_(merged)]);
  applyTextColumnFormats_(sheet);
  SpreadsheetApp.flush();
  return merged;
}

function updateStatus_(id, status, nominalDisetujui, catatanVerifikator) {
  if (!id) throw new Error("ID proposal wajib disertakan.");

  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(SHEETS.PROPOSALS);
  const rowIndex = findRowIndexById_(sheet, id);
  if (rowIndex === -1) {
    throw new Error("Proposal tidak ditemukan.");
  }

  const existingRow = sheet
    .getRange(rowIndex, 1, 1, PROPOSAL_HEADERS.length)
    .getValues()[0];
  const existingObj = rowToProposal_(existingRow);

  existingObj.status = String(
    status || existingObj.status || "Menunggu Verifikasi",
  );
  if (
    nominalDisetujui !== undefined &&
    nominalDisetujui !== null &&
    nominalDisetujui !== ""
  ) {
    existingObj.nominalDisetujui = Number(nominalDisetujui) || 0;
  } else if (existingObj.status !== "Disetujui" && nominalDisetujui === 0) {
    existingObj.nominalDisetujui = 0;
  }
  if (catatanVerifikator !== undefined && catatanVerifikator !== null) {
    existingObj.catatanVerifikator = String(catatanVerifikator);
  }
  existingObj.updatedAt = new Date().toISOString();

  sheet
    .getRange(rowIndex, 1, 1, PROPOSAL_HEADERS.length)
    .setValues([proposalToRow_(existingObj)]);
  SpreadsheetApp.flush();
  return existingObj;
}

function deleteProposal_(id) {
  if (!id) throw new Error("ID proposal wajib disertakan.");
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(SHEETS.PROPOSALS);
  const rowIndex = findRowIndexById_(sheet, id);
  if (rowIndex === -1) {
    throw new Error("Proposal tidak ditemukan.");
  }
  sheet.deleteRow(rowIndex);
  SpreadsheetApp.flush();
}

function getSettings_() {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(SHEETS.SETTINGS);
  const defaults = {
    namaInstansi: "PEMERINTAH KABUPATEN / KOTA • BAGIAN KESEJAHTERAAN RAKYAT",
    tahunAnggaran: "2026",
    namaKoordinator: "H. Ahmad Fauzi, S.Ag., M.Si.",
    alamatKantor:
      "Jl. Merdeka No. 1, Komplek Perkantoran Pemda, Telp. (021) 555-0123",
  };

  if (!sheet || sheet.getLastRow() <= 1) return defaults;

  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues();
  rows.forEach(function (r) {
    const key = String(r[0] || "").trim();
    if (key) {
      defaults[key] = String(r[1] || "");
    }
  });
  return defaults;
}

function saveSettings_(settingsPayload) {
  const ss = getSpreadsheet_();
  const sheet = ensureSheetWithHeaders_(ss, SHEETS.SETTINGS, ["key", "value"]);
  const current = getSettings_();

  const merged = {
    namaInstansi: String(settingsPayload.namaInstansi || current.namaInstansi),
    tahunAnggaran: String(
      settingsPayload.tahunAnggaran || current.tahunAnggaran,
    ),
    namaKoordinator: String(
      settingsPayload.namaKoordinator !== undefined
        ? settingsPayload.namaKoordinator
        : current.namaKoordinator,
    ),
    alamatKantor: String(settingsPayload.alamatKantor || current.alamatKantor),
  };

  const lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, 2).clearContent();
  }

  const rows = Object.keys(merged).map(function (k) {
    return [k, merged[k]];
  });
  sheet.getRange(2, 1, rows.length, 2).setNumberFormat("@").setValues(rows);
  SpreadsheetApp.flush();

  return merged;
}

function restoreData_(dataPayload) {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(SHEETS.PROPOSALS);
  const incomingProposals = Array.isArray(dataPayload.proposals)
    ? dataPayload.proposals
    : Array.isArray(dataPayload)
      ? dataPayload
      : null;

  if (!incomingProposals) {
    throw new Error(
      "Format file JSON backup tidak valid (harus berisi array proposals).",
    );
  }

  const lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, PROPOSAL_HEADERS.length).clearContent();
  }

  if (incomingProposals.length > 0) {
    const nowIso = new Date().toISOString();
    const rows = incomingProposals.map(function (item, idx) {
      const normalized = normalizeProposalPayload_(item, {
        id: item.id || Utilities.getUuid(),
        noReg: item.noReg || "HBH-2026-" + pad3_(idx + 1),
        createdAt: item.createdAt || nowIso,
        updatedAt: nowIso,
      });
      return proposalToRow_(normalized);
    });
    sheet.getRange(2, 1, rows.length, PROPOSAL_HEADERS.length).setValues(rows);
    applyTextColumnFormats_(sheet);
  }

  if (dataPayload.settings && typeof dataPayload.settings === "object") {
    saveSettings_(dataPayload.settings);
  }
}

// ============================================================================
// HELPER INTERNAL
// ============================================================================

function getSpreadsheet_() {
  const id = String(SPREADSHEET_ID || "").trim();
  if (!id) {
    throw new Error("SPREADSHEET_ID belum diisi pada code.gs.");
  }
  return SpreadsheetApp.openById(id);
}

function ensureInitialized_() {
  const ss = getSpreadsheet_();
  if (
    !ss.getSheetByName(SHEETS.PROPOSALS) ||
    !ss.getSheetByName(SHEETS.SETTINGS) ||
    !ss.getSheetByName(SHEETS.ADMINS)
  ) {
    setupDatabase();
  }
}

function ensureSheetWithHeaders_(ss, sheetName, headers) {
  let sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    SpreadsheetApp.flush();
  }

  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet
      .getRange(1, 1, 1, headers.length)
      .setFontWeight("bold")
      .setBackground("#065f46")
      .setFontColor("#ffffff");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function applyTextColumnFormats_(sheet) {
  const maxRows = Math.max(sheet.getMaxRows() - 1, 1);
  TEXT_COLUMNS.forEach(function (colName) {
    const colIdx = PROPOSAL_HEADERS.indexOf(colName) + 1;
    if (colIdx > 0) {
      sheet.getRange(2, colIdx, maxRows, 1).setNumberFormat("@");
    }
  });
}

function findRowIndexById_(sheet, id) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return -1;
  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === String(id)) {
      return i + 2;
    }
  }
  return -1;
}

function generateNextNoReg_(existingProposals, tahun) {
  let maxNum = 0;
  const prefix = "HBH-" + tahun + "-";
  existingProposals.forEach(function (p) {
    const reg = String(p.noReg || "");
    if (reg.indexOf(prefix) === 0) {
      const tail = parseInt(reg.substring(prefix.length), 10);
      if (!isNaN(tail) && tail > maxNum) {
        maxNum = tail;
      }
    }
  });
  return prefix + pad3_(maxNum + 1);
}

function pad3_(num) {
  const s = String(num);
  if (s.length >= 3) return s;
  return ("000" + s).slice(-3);
}

function normalizeProposalPayload_(p, fallback) {
  const rabItems = Array.isArray(p.rabItems)
    ? p.rabItems
    : parseRabItems_(p.rabItemsJson);
  const computedRab = rabItems.reduce(function (sum, item) {
    return sum + (Number(item.nominal) || 0);
  }, 0);
  const totalRab = Number(p.totalRab) > 0 ? Number(p.totalRab) : computedRab;

  return {
    id: String(fallback.id || p.id || ""),
    noReg: String(fallback.noReg || p.noReg || ""),
    kategori: String(p.kategori || "Rumah Ibadah"),
    tglSurat: formatDateCell_(p.tglSurat),
    tglMasuk: formatDateCell_(p.tglMasuk),
    namaPenerimaBerkas: String(p.namaPenerimaBerkas || ""),
    noHpKetua: String(p.noHpKetua || ""),
    namaLembaga: String(p.namaLembaga || ""),
    peruntukan: String(p.peruntukan || ""),
    alamatLembaga: String(p.alamatLembaga || ""),
    namaBank: String(p.namaBank || ""),
    noRekening: String(p.noRekening || ""),
    atasNamaRekening: String(p.atasNamaRekening || ""),
    namaKetua: String(p.namaKetua || ""),
    nikKetua: String(p.nikKetua || ""),
    docKtpKetua: toBool_(p.docKtpKetua),
    docNpwp: toBool_(p.docNpwp),
    noNpwp: String(p.noNpwp || ""),
    docKemenag: toBool_(p.docKemenag),
    noKemenag: String(p.noKemenag || ""),
    docDomisili: toBool_(p.docDomisili),
    noDomisili: String(p.noDomisili || ""),
    docWakaf: toBool_(p.docWakaf),
    noWakaf: String(p.noWakaf || ""),
    docSptjm: toBool_(p.docSptjm),
    noSptjm: String(p.noSptjm || ""),
    rabItems: rabItems,
    totalRab: totalRab,
    status: String(p.status || "Menunggu Verifikasi"),
    nominalDisetujui: Number(p.nominalDisetujui) || 0,
    catatanVerifikator: String(p.catatanVerifikator || ""),
    createdAt: String(fallback.createdAt || p.createdAt || ""),
    updatedAt: String(fallback.updatedAt || p.updatedAt || ""),
  };
}

function proposalToRow_(p) {
  return [
    p.id,
    p.noReg,
    p.kategori,
    p.tglSurat,
    p.tglMasuk,
    p.namaPenerimaBerkas,
    p.noHpKetua,
    p.namaLembaga,
    p.peruntukan,
    p.alamatLembaga,
    p.namaBank,
    p.noRekening,
    p.atasNamaRekening,
    p.namaKetua,
    p.nikKetua,
    Boolean(p.docKtpKetua),
    Boolean(p.docNpwp),
    p.noNpwp,
    Boolean(p.docKemenag),
    p.noKemenag,
    Boolean(p.docDomisili),
    p.noDomisili,
    Boolean(p.docWakaf),
    p.noWakaf,
    Boolean(p.docSptjm),
    p.noSptjm,
    JSON.stringify(Array.isArray(p.rabItems) ? p.rabItems : []),
    Number(p.totalRab) || 0,
    p.status || "Menunggu Verifikasi",
    Number(p.nominalDisetujui) || 0,
    p.catatanVerifikator || "",
    p.createdAt || "",
    p.updatedAt || "",
  ];
}

function rowToProposal_(row) {
  return {
    id: String(row[0] || ""),
    noReg: String(row[1] || ""),
    kategori: String(row[2] || "Rumah Ibadah"),
    tglSurat: formatDateCell_(row[3]),
    tglMasuk: formatDateCell_(row[4]),
    namaPenerimaBerkas: String(row[5] || ""),
    noHpKetua: String(row[6] || ""),
    namaLembaga: String(row[7] || ""),
    peruntukan: String(row[8] || ""),
    alamatLembaga: String(row[9] || ""),
    namaBank: String(row[10] || ""),
    noRekening: String(row[11] || ""),
    atasNamaRekening: String(row[12] || ""),
    namaKetua: String(row[13] || ""),
    nikKetua: String(row[14] || ""),
    docKtpKetua: toBool_(row[15]),
    docNpwp: toBool_(row[16]),
    noNpwp: String(row[17] || ""),
    docKemenag: toBool_(row[18]),
    noKemenag: String(row[19] || ""),
    docDomisili: toBool_(row[20]),
    noDomisili: String(row[21] || ""),
    docWakaf: toBool_(row[22]),
    noWakaf: String(row[23] || ""),
    docSptjm: toBool_(row[24]),
    noSptjm: String(row[25] || ""),
    rabItems: parseRabItems_(row[26]),
    totalRab: Number(row[27]) || 0,
    status: String(row[28] || "Menunggu Verifikasi"),
    nominalDisetujui: Number(row[29]) || 0,
    catatanVerifikator: String(row[30] || ""),
    createdAt: String(row[31] || ""),
    updatedAt: String(row[32] || ""),
  };
}

function parseRabItems_(val) {
  if (Array.isArray(val)) return val;
  if (!val) return [];
  try {
    const parsed = JSON.parse(String(val));
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

function toBool_(val) {
  if (typeof val === "boolean") return val;
  const str = String(val || "")
    .trim()
    .toLowerCase();
  return str === "true" || str === "1" || str === "yes" || str === "ya";
}

function formatDateCell_(val) {
  if (!val) return "";
  if (
    Object.prototype.toString.call(val) === "[object Date]" &&
    !isNaN(val.getTime())
  ) {
    return Utilities.formatDate(
      val,
      Session.getScriptTimeZone() || "Asia/Jakarta",
      "yyyy-MM-dd",
    );
  }
  const str = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.substring(0, 10);
  }
  return str;
}

function hashPassword_(plainText) {
  const digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(plainText || ""),
    Utilities.Charset.UTF_8,
  );
  return digest
    .map(function (byte) {
      const v = byte < 0 ? byte + 256 : byte;
      return ("0" + v.toString(16)).slice(-2);
    })
    .join("");
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON,
  );
}
