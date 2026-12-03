# Spesifikasi Aplikasi — SIM-HIBAH Keagamaan (HTML/CSS/JS + Google Apps Script & Spreadsheets)

Dokumen ini merupakan spesifikasi rancangan aplikasi **SIM-HIBAH Keagamaan** yang mengadopsi tampilan UI/UX semirip mungkin dengan web referensi (`https://sites.google.com/view/sim-hibah-keagamaan/full-page-embed`), namun dibangun ulang menggunakan arsitektur **HTML, CSS, JS** yang terhubung ke **Google Apps Script (`code.gs`)** dan database **Google Spreadsheets**, serta dilengkapi sistem hak akses **Role (`User` & `Admin`)**.

---

## 1. Gambaran Umum & Arsitektur Sistem

### A. Stack Teknologi & Struktur File
- **Frontend (`index.html` — HTML, CSS, JavaScript):**
  - Dibangun menggunakan HTML5, CSS (Tailwind CSS v3.4.17 & custom print stylesheet), dan Vanilla JavaScript.
  - Menggunakan **Lucide Icons v1.86.0** dan Google Fonts **Inter** agar tampilan, tata letak, warna, tipografi, kartu, tabel, dan modal **semirip mungkin** dengan web referensi.
  - Dilengkapi variabel konfigurasi **`GAS_URL`** di dalam `index.html` sebagai endpoint penghubung ke Google Apps Script Web App.
- **Backend / API Penghubung (`code.gs` — Google Apps Script):**
  - Bertindak sebagai REST-like JSON API melalui `doGet(e)` dan `doPost(e)` untuk operasi autentikasi admin, pembacaan data, penulisan CRUD, pengaturan instansi, serta setup/seeding database.
  - Menyediakan fungsi **`setupDatabase()`** untuk membuat seluruh sheet/tabel beserta header kolom secara otomatis di Google Spreadsheets.
  - Menyediakan fungsi **`generateSeed()`** untuk mengisi data contoh (*seed data*) ke Google Spreadsheets.
- **Database (Google Spreadsheets):**
  - Menyimpan seluruh data proposal hibah, pengaturan kop instansi, dan akun admin secara terpusat di spreadsheet (menggantikan `localStorage` pada web referensi).

### B. Rencana Struktur File Project
- `app.md` — Dokumen spesifikasi fitur, arsitektur, skema database, dan alur role.
- `index.html` — Antarmuka frontend lengkap (HTML + CSS + JS, termasuk konfigurasi `GAS_URL`).
- `code.gs` — Skrip backend Google Apps Script (API `doGet`/`doPost`, `setupDatabase()`, `generateSeed()`, validasi login admin, dan operasi CRUD Spreadsheet).

---

## 2. Sistem Role & Hak Akses (`User` vs `Admin`)

Aplikasi membedakan dua peran pengguna pada antarmuka yang sama:

| Fitur / Aksi | Role `User` (Publik / Read-Only) | Role `Admin` (Login Diperlukan / Full CRUD) |
| :--- | :--- | :--- |
| **Autentikasi** | **Tidak perlu login** (akses langsung saat halaman dibuka) | **Perlu login** melalui modal `Login Admin` (divalidasi oleh `code.gs`) |
| **Lihat Dashboard & Statistik (4 Kartu)** | Ya | Ya |
| **Tab `Data Register & Verifikasi`** | Ya (Read-Only) | Ya (Full Access) |
| **Tab `Ringkasan & Statistik Anggaran`** | Ya (Read-Only) | Ya (Full Access) |
| **Filter, Pencarian & Lihat Detail Proposal** | Ya | Ya |
| **Cetak Tanda Terima & Cetak Rekap A4** | Ya | Ya |
| **Ekspor Laporan (Excel/CSV, Backup JSON)** | Ya (Ekspor data tampil) | Ya |
| **Input Proposal Baru (`Input Proposal`)** | Tidak (Disembunyikan) | Ya (Create ke Spreadsheet) |
| **Edit Data Proposal (`Edit`)** | Tidak (Disembunyikan) | Ya (Update ke Spreadsheet) |
| **Ubah Status Verifikasi Cepat di Tabel** | Tidak (Badge statis / non-interaktif) | Ya (Update status langsung ke Spreadsheet) |
| **Hapus Proposal (`Hapus`)** | Tidak (Disembunyikan) | Ya (Delete di Spreadsheet) |
| **Pengaturan `Kop Instansi`** | Tidak (Disembunyikan) | Ya (Update ke sheet `settings`) |
| **Restore JSON & Reset Data Contoh (`Seed`)** | Tidak (Disembunyikan) | Ya (Sinkronisasi ke Spreadsheet) |

### Alur Autentikasi Admin
1. Pada header kanan atas terdapat badge status mode (misal: `Mode: Publik (Read-Only)` dengan tombol **`Login Admin`**).
2. Saat `Admin` mengklik **`Login Admin`**, muncul modal form login (`Username` & `Password`).
3. Frontend mengirim kredensial ke `GAS_URL` (`action: 'login'`), lalu `code.gs` memverifikasi kecocokan username/password terhadap sheet `admins` dan mengembalikan token sesi sementara.
4. Sesi login disimpan di `sessionStorage` / memori browser agar tetap aktif saat refresh, disertai tombol **`Logout`** untuk kembali ke mode `User` (Read-Only).
5. Seluruh endpoint mutasi (`create`, `update`, `delete`, `updateStatus`, `saveSettings`, `restore`, `seed`) di `code.gs` memverifikasi token/kredensial admin di sisi server sebelum mengubah data di Google Spreadsheets.

---

## 3. Desain UI & Tata Letak (Mengacu pada Web Referensi)

Tampilan dibuat semirip mungkin dengan `https://sites.google.com/view/sim-hibah-keagamaan/full-page-embed`:

### A. Header & Identitas Aplikasi
- **Header:** Judul `SIM-HIBAH KEAGAMAAN`, badge `TA 2026 • ENTERPRISE`, subjudul dinamis (`PEMERINTAH KABUPATEN / KOTA • BAGIAN KESEJAHTERAAN RAKYAT • Sistem Pencatatan Hibah`), indikator status koneksi database (`Terhubung ke Google Sheets` / status sinkronisasi), serta kontrol akun (`Login Admin` / status `Admin` + `Logout`).
- **Footer:** `SIM-HIBAH KEAGAMAAN — Sistem Manajemen Data Penerima Bantuan Hibah Rumah Ibadah, Ormas & TPQ` beserta keterangan `Standar Verifikasi 6 Dokumen Wajib (NPWP, Kemenag, Domisili, Wakaf, SPTJM, KTP Ketua)`.

### B. Menu Navigasi Utama (`Menu Utama Aplikasi`)
1. **`Data Register & Verifikasi`** — Halaman kerja utama berisi 4 kartu ringkasan statistik, filter kategori & status, kolom pencarian, dan tabel register proposal.
2. **`Ringkasan & Statistik Anggaran`** — Halaman visualisasi distribusi pengajuan RAB per kategori lembaga (progress bar HTML/CSS) dan kartu rekap jumlah/nominal per status verifikasi.

### C. Toolbar Aksi Header
- **`Cetak Rekap`** (*Cetak Rekapitulasi Proposal A4 Landscape*) — Tersedia untuk `User` & `Admin`.
- **`Backup`** (*Unduh Cadangan JSON*) — Tersedia untuk `User` & `Admin`.
- **`Excel`** (*Unduh Laporan CSV / Excel*) — Tersedia untuk `User` & `Admin`.
- **`Kop Instansi`** (*Pengaturan Kop Surat & Instansi*) — Khusus `Admin`.
- **`Restore`** (*Pulihkan Database dari File JSON*) — Khusus `Admin`.
- **`Input Proposal`** (*Tambah Proposal Baru*) — Khusus `Admin`.
- **`Login Admin` / `Logout`** — Pengalih akses antara mode `User` (Read-Only) dan `Admin` (CRUD).

---

## 4. Komponen Fitur Detail

### A. 4 Kartu Ringkasan Statistik (Tampil di Kedua Tab)
1. **TOTAL PROPOSAL MASUK** — Total seluruh proposal masuk beserta rincian jumlah per kategori (`Rumah Ibadah`, `Ormas`, `TPQ`).
2. **TOTAL NOMINAL RAB DIAJUKAN** — Akumulasi nominal RAB yang diajukan beserta total nominal berstatus `Disetujui`.
3. **KELENGKAPAN DOKUMEN (6/6)** — Jumlah proposal dengan dokumen lengkap (`6/6`) beserta jumlah proposal yang kurang berkas.
4. **PROPOSAL DISETUJUI** — Jumlah proposal berstatus `Disetujui` beserta jumlah proposal yang masih dalam proses verifikasi.

### B. Filter & Pencarian (`Data Register & Verifikasi`)
- **Filter Tab/Pill Kategori Lembaga:** `Semua Lembaga`, `Rumah Ibadah`, `Organisasi Keagamaan`, `TPQ / Pendidikan Al-Qur'an`.
- **Kolom Pencarian Teks:** Mencari berdasarkan nama lembaga, nama ketua, petugas penerima, nomor rekening, nomor Kemenag, atau NPWP.
- **Filter Dropdown Kelengkapan Berkas:** `Semua Kelengkapan Berkas`, `Berkas Lengkap (6/6)`, `Kurang Berkas (< 6/6)`.
- **Filter Dropdown Status Pengajuan:** `Semua Status Pengajuan`, `Menunggu Verifikasi`, `Berkas Lengkap`, `Perlu Perbaikan`, `Disetujui`, `Ditolak`.
- **`Reset Data Contoh`** *(Khusus Admin)*: Memanggil fungsi seeding di GAS untuk mereset data ke 3 data sampel awal.

### C. Tabel Register (`Daftar Pengajuan Bantuan Hibah`)
Menampilkan counter data (`Menampilkan X dari Y proposal`) dengan 7 kolom:
1. **`NO. REG & TANGGAL`**: Nomor registrasi otomatis (misal `HBH-2026-001`), tanggal masuk berkas, dan tanggal surat proposal.
2. **`LEMBAGA & REKENING PENERIMA`**: Badge kategori, nama lembaga, alamat, nama bank, dan nomor rekening.
3. **`KETUA & PENERIMA BERKAS`**: Nama ketua lembaga, NIK, nomor HP, dan nama petugas penerima berkas.
4. **`NOMINAL RAB`**: Nominal RAB diajukan serta nominal disetujui (`ACC`) atau ringkasan peruntukan dana.
5. **`KELENGKAPAN (6 SYARAT)`**: Badge indikator kelengkapan berkas (`6/6 Lengkap` atau `X/6 Kurang`).
6. **`STATUS PENGAJUAN`**:
   - Pada mode `User`: badge status statis (read-only).
   - Pada mode `Admin`: tombol status interaktif untuk ubah status verifikasi cepat.
7. **`AKSI`**:
   - **Lihat Detail & Cetak Tanda Terima** (ikon mata/cetak) — Tersedia untuk `User` & `Admin`.
   - **Edit Data Proposal** (ikon edit) — Khusus `Admin`.
   - **Hapus Data** (ikon hapus) — Khusus `Admin`.

### D. Modal `Lembar Verifikasi & Tanda Terima Proposal`
- Kop instansi dan alamat kantor sekretariat (dari pengaturan `Kop Instansi`).
- Nomor registrasi, tanggal surat, dan tanggal masuk berkas.
- Bagian **Data Lembaga Pemohon** dan **Ketua Lembaga & Peruntukan**.
- Tabel **Checklist Verifikasi 6 Dokumen Persyaratan Wajib** (nomor legalitas dan status `Terlampir` / `Belum Ada`).
- Tabel **Rincian Anggaran Biaya (RAB) Diajukan**, total RAB, nominal hibah disetujui, status verifikasi, dan catatan verifikator.
- Blok tanda tangan (**Pemohon / Ketua Lembaga** dan **Petugas Penerima Proposal**) serta tombol **`Cetak Tanda Terima`**.

### E. Form Input & Edit Proposal (Khusus `Admin`)
Terdiri dari 5 bagian:
1. **Bagian 1 — Identitas Proposal, Penerima Berkas & Rekening:**
   `Kategori Penerima` (wajib), `Tanggal Surat Proposal` (wajib), `Tanggal Masuk Proposal` (wajib), `Nama Penerima Proposal` (wajib), `No. HP / WhatsApp Ketua` (wajib), `Nama Lembaga / Rumah Ibadah / TPQ` (wajib), `Peruntukan Dana Hibah` (wajib), `Alamat Lengkap Lembaga` (wajib), serta sub-blok rekening (`Nama Bank`, `Nomor Rekening`, `Atas Nama Rekening` — wajib).
2. **Bagian 2 — Data Ketua & Verifikasi KTP Ketua:**
   `Fotokopi KTP Ketua Terlampir` (checkbox, syarat ke-6), `Nama Lengkap Ketua` (wajib), `NIK KTP Ketua (16 Digit)` (wajib).
3. **Bagian 3 — Nomor Legalitas & Checklist 6 Berkas Wajib:**
   Penghitung dinamis `Kelengkapan: X / 6 Dokumen`:
   - `1. NPWP Lembaga` (checkbox + nomor)
   - `2. Tanda Daftar Kemenag / IJOP TPQ` (checkbox + nomor)
   - `3. Surat Keterangan Domisili` (checkbox + nomor)
   - `4. Sertifikat / Akta Ikrar Wakaf (AIW)` (checkbox + nomor)
   - `5. SPTJM (Surat Pernyataan Tanggung Jawab Mutlak)` (checkbox bermaterai asli + nomor/tanggal)
   - *Syarat ke-6 terhubung dengan Fotokopi KTP Ketua pada Bagian 2.*
4. **Bagian 4 — Rincian Anggaran Biaya (RAB):**
   Baris item dinamis (`Uraian kebutuhan` + `Nominal (Rp)`) dengan tombol **`Tambah Item RAB`** & **`Hapus Baris`**, serta `TOTAL PENGAJUAN ANGGARAN (RAB)` (wajib, otomatis terhitung dari rincian atau diisi manual).
5. **Bagian 5 — Status Verifikasi, Nominal Disetujui & Catatan:**
   `Status Pengajuan` (`Menunggu Verifikasi`, `Berkas Lengkap`, `Perlu Perbaikan`, `Disetujui`, `Ditolak`), `Nominal Hibah Disetujui (Rp)`, dan `Catatan Verifikator`.

### F. Form Pengaturan `Kop Instansi` (Khusus `Admin`)
- `Nama Instansi / Lembaga Pengelola` (wajib)
- `Tahun Anggaran` (wajib)
- `Nama Koordinator / Ketua Tim Verifikasi` (opsional)
- `Alamat Kantor / Sekretariat` (wajib)

---

## 5. Rancangan Database Google Spreadsheets & `code.gs`

### A. Struktur Sheet / Tabel di Google Spreadsheets
Fungsi **`setupDatabase()`** pada `code.gs` bertugas membuat 3 sheet berikut jika belum ada beserta baris header-nya:

1. **Sheet `proposals`** — Menyimpan seluruh data proposal hibah:
   - `id`, `noReg`, `kategori`, `tglSurat`, `tglMasuk`, `namaPenerimaBerkas`, `noHpKetua`, `namaLembaga`, `peruntukan`, `alamatLembaga`, `namaBank`, `noRekening`, `atasNamaRekening`, `namaKetua`, `nikKetua`, `docKtpKetua`, `docNpwp`, `noNpwp`, `docKemenag`, `noKemenag`, `docDomisili`, `noDomisili`, `docWakaf`, `noWakaf`, `docSptjm`, `noSptjm`, `rabItemsJson` (array JSON item RAB), `totalRab`, `status`, `nominalDisetujui`, `catatanVerifikator`, `createdAt`, `updatedAt`.
2. **Sheet `settings`** — Menyimpan konfigurasi kop instansi (key-value):
   - `key`, `value` (misal: `namaInstansi`, `tahunAnggaran`, `namaKoordinator`, `alamatKantor`).
3. **Sheet `admins`** — Menyimpan akun administrator untuk login:
   - `username`, `passwordHash` (atau password ter-hash SHA-256 via `Utilities.computeDigest`), `namaLengkap`, `role`, `createdAt`.

### B. Fungsi Utama di `code.gs`
1. **`setupDatabase()`**:
   - Dijalankan sekali secara manual dari editor Google Apps Script (atau otomatis saat inisialisasi).
   - Membuat sheet `proposals`, `settings`, dan `admins` beserta header masing-masing dan memformat baris header.
   - Mengisi nilai default pada sheet `settings` dan membuat 1 akun admin default di sheet `admins` jika sheet masih kosong.
2. **`generateSeed()`**:
   - Mengisi 3 data proposal contoh (1 `Rumah Ibadah`, 1 `Organisasi Keagamaan`, 1 `TPQ`) ke sheet `proposals` agar aplikasi langsung siap didemokan/diuji (dengan opsi membersihkan data lama atau hanya mengisi saat kosong).
3. **Endpoint Web App (`doGet(e)` & `doPost(e)`)**:
   - `GET ?action=getAll`: Mengambil seluruh daftar proposal dan pengaturan kop instansi (publik/read-only, tanpa membocorkan data sheet `admins`).
   - `POST` dengan payload JSON (`Content-Type: text/plain;charset=utf-8` untuk menghindari CORS preflight di GAS):
     - `action: 'login'` — Memverifikasi username & password admin, mengembalikan token sesi.
     - `action: 'verifyToken'` — Memvalidasi token sesi admin yang tersimpan di browser.
     - `action: 'createProposal'` — Menyimpan proposal baru & menghasilkan nomor registrasi otomatis (`HBH-<TA>-XXX`). *(Wajib token Admin)*
     - `action: 'updateProposal'` — Memperbarui seluruh data proposal berdasarkan `id`. *(Wajib token Admin)*
     - `action: 'updateStatus'` — Mengubah status pengajuan cepat pada baris proposal. *(Wajib token Admin)*
     - `action: 'deleteProposal'` — Menghapus proposal berdasarkan `id`. *(Wajib token Admin)*
     - `action: 'saveSettings'` — Menyimpan pengaturan `Kop Instansi`. *(Wajib token Admin)*
     - `action: 'restoreData'` — Memulihkan data dari file backup JSON. *(Wajib token Admin)*
     - `action: 'resetSeed'` — Menjalankan `generateSeed()` untuk reset data contoh. *(Wajib token Admin)*

### C. Integrasi `GAS_URL` di `index.html`
- Di bagian atas konfigurasi JavaScript `index.html`, disediakan konstanta:
  ```javascript
  const GAS_URL = "PASTE_URL_WEB_APP_GOOGLE_APPS_SCRIPT_ANDA_DI_SINI";
  ```
- Seluruh permintaan fetch ke `GAS_URL` menangani status loading (spinner/indikator sinkronisasi) dan fallback pesan error yang jelas apabila `GAS_URL` belum diisi atau gagal terhubung.
