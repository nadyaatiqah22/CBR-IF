# TASK – Rencana Implementasi Bertahap

Gunakan dokumen ini sebagai checklist di Antigravity. Kerjakan **berurutan per fase**. Centang `[x]` hanya jika kriteria *Acceptance* fase tersebut terpenuhi.

Legenda prioritas: **P0** wajib · **P1** penting · **P2** tambahan

---

## Fase 0 – Perencanaan & Arsitektur (P0)

- [x] 0.1 Buat `docs/ARCHITECTURE.md`: arsitektur MVC sederhana, alur request (front controller → router → controller → service/model → view)
- [x] 0.2 Buat struktur folder sesuai `README.md`
- [x] 0.3 Buat `docs/ERD.md` (diagram Mermaid) berisi 11 tabel dan relasinya
- [x] 0.4 Daftar halaman & routing (tabel: URL, method, role, controller)
- [x] 0.5 Rancangan alur algoritma (diagram: preprocessing → indexing → search → expansion → evaluasi)
- [x] 0.6 Catat keterbatasan stemmer PHP dan pendekatan reproducible

**Acceptance:** semua dokumen ada, ERD konsisten dengan daftar tabel, routing mencakup semua fitur Admin & Pengguna.

---

## Fase 1 – Database (P0)

- [x] 1.1 `database/schema.sql` dengan 11 tabel: `users`, `categories`, `documents`, `synonym_groups`, `synonyms`, `queries`, `relevance_labels`, `experiments`, `experiment_results`, `evaluation_metrics`, `search_history`
- [x] 1.2 Foreign key (`ON DELETE` yang tepat), indeks pada kolom relasi dan pencarian, `UNIQUE (query_id, document_id)` pada `relevance_labels`
- [x] 1.3 Kolom `created_at`, `updated_at` bila relevan; charset `utf8mb4`
- [x] 1.4 `database/seed.sql`: hanya akun admin awal (hash bcrypt) dan data dasar minimal (bukan data dummy permanen)

**Acceptance:** schema ter-import tanpa error di phpMyAdmin; relasi terlihat di Designer view; menghapus kategori/dokumen tidak meninggalkan data yatim.

---

## Fase 2 – Core & Keamanan (P0)

- [x] 2.1 `Database.php` (PDO singleton, `ERRMODE_EXCEPTION`, emulate prepares off)
- [x] 2.2 `Router.php` + `public/index.php` + `.htaccess` (URL bersih)
- [x] 2.3 `Auth.php`: login, logout, `session_regenerate_id`, cookie aman
- [x] 2.4 RBAC: middleware `requireLogin()`, `requireRole('admin')`
- [x] 2.5 `Csrf.php` (token per sesi, verifikasi semua POST)
- [x] 2.6 `Validator.php` + helper `e()` untuk escape output
- [x] 2.7 Halaman login, registrasi pengguna, logout
- [x] 2.8 Layout dasar (admin & user) mengikuti palet warna di spesifikasi

**Acceptance:** pengguna biasa tidak bisa membuka URL admin (403/redirect); POST tanpa token ditolak; password tersimpan sebagai hash; input `<script>` tampil sebagai teks.

---

## Fase 3 – Modul Data Master Admin (P0)

- [x] 3.1 CRUD kategori
- [x] 3.2 CRUD dokumen (judul, isi, kategori, sumber URL, tanggal publikasi) + pagination + pencarian
- [x] 3.3 Import CSV dokumen: validasi header/MIME/ukuran/encoding → **preview** → konfirmasi → penanganan duplikasi → **laporan baris gagal** (unduh CSV)
- [x] 3.4 CRUD kata utama & sinonim (satu kata utama → banyak sinonim), pencarian sinonim
- [x] 3.5 Import CSV kamus sinonim (format: `kata_utama,sinonim1;sinonim2;...`) + laporan gagal
- [x] 3.6 CRUD query pengujian + pengelompokan kategori
- [x] 3.7 Manajemen akun pengguna (tambah, ubah role, nonaktifkan, reset password) dan profil

**Acceptance:** CSV cacat menghasilkan laporan baris gagal yang jelas; duplikasi tidak menggandakan data; semua form tervalidasi dan ber-CSRF.

---

## Fase 4 – Preprocessing (P0)

- [x] 4.1 `Preprocessor.php`: case folding → cleaning → tokenisasi → stopword removal → stemming
- [x] 4.2 `StopwordList.php` (daftar stopword Indonesia, dapat dikelola/diperluas)
- [x] 4.3 `Stemmer.php` Indonesia (aturan afiks: prefiks, sufiks, konfiks, partikel, kepunyaan + pengecekan kamus kata dasar; deterministik)
- [x] 4.4 Halaman admin Preprocessing: pilih dokumen, tampilkan **teks asli vs hasil tiap tahap**
- [x] 4.5 Proses massal dokumen; simpan hasil token ke database (kolom terpisah dari teks asli)
- [x] 4.6 Unit test sederhana (skrip PHP CLI) untuk kasus stemming umum (contoh: *pembelajaran → ajar*, *keamanan → aman*, *mengembangkan → kembang*)

**Acceptance:** input sama selalu menghasilkan output sama; frasa multi-kata dan istilah asing (AI, cybersecurity) tidak rusak.

---

## Fase 5 – Indexing & Mesin Pencari (P0)

- [x] 5.1 `Indexer.php`: hitung TF, DF, IDF (smoothing terdokumentasi), bobot TF-IDF, simpan/caching indeks
- [x] 5.2 Rebuild indeks otomatis saat dokumen berubah (atau tombol "Bangun Ulang Indeks")
- [x] 5.3 `CosineSimilarity.php` (vektor query vs dokumen, normalisasi L2, tangani vektor nol)
- [x] 5.4 `QueryExpander.php`: deteksi kata utama & sinonim (termasuk frasa), hasilkan: query asli, kata utama terdeteksi, sinonim ditambahkan, query ekspansi
- [x] 5.5 `SearchEngine.php`: `search($query, $method)` dengan method `original` | `expansion`, **indeks & preprocessing identik**
- [x] 5.6 Verifikasi manual satu contoh perhitungan TF-IDF/cosine dengan hitungan tangan di `docs/`

**Acceptance:** hasil perhitungan cocok dengan hitungan manual; query tanpa hasil ditangani dengan pesan; skor 0–1.

---

## Fase 6 – Ground Truth & Evaluasi (P0)

- [x] 6.1 Antarmuka pelabelan: pilih query → daftar dokumen kandidat → toggle 1/0 → simpan massal; edit label yang ada
- [x] 6.2 Pastikan dokumen kandidat **tidak diurutkan/disaring berdasarkan skor algoritma** (independen; gunakan urutan netral/acak tetap)
- [x] 6.3 `Evaluator.php`: Precision@K, Recall@K, F1, Average Precision, MAP, nDCG@K (relevansi biner)
- [x] 6.4 Halaman Pengujian: pilih query (satu/semua), K, jalankan Metode A & B, simpan konfigurasi, waktu pengujian, ranking, skor ke `experiments`/`experiment_results`
- [x] 6.5 Simpan metrik ke `evaluation_metrics` per query & metode, plus rata-rata/MAP
- [x] 6.6 Tangani kasus tepi: query tanpa dokumen relevan (recall tak terdefinisi), K > jumlah dokumen
- [x] 6.7 Unit test evaluator dengan contoh ranking kecil yang hasilnya dihitung manual

**Acceptance:** nilai metrik identik dengan perhitungan manual contoh uji; tidak ada angka hard-coded; eksperimen dapat dibuka ulang.

---

## Fase 7 – Antarmuka Pengguna (P0)

- [x] 7.1 Beranda: logo, navigasi, search bar, deskripsi, contoh pencarian, kategori
- [x] 7.2 Halaman hasil: panel **Query Expansion** (asli, kata utama, sinonim, hasil ekspansi)
- [x] 7.3 Tab **Query Asli** / **Query Expansion**: judul, ringkasan, kategori, sumber, skor, ranking, tombol detail
- [x] 7.4 Perbandingan jumlah hasil, perbedaan ranking, dan skor kedua metode
- [x] 7.5 Detail dokumen
- [x] 7.6 Riwayat pencarian (kata kunci, tanggal, metode) + profil pengguna

**Acceptance:** satu pencarian menjalankan kedua metode; riwayat tersimpan; tampilan nyaman di mobile/tablet/desktop.

---

## Fase 8 – Dashboard & Laporan (P1)

- [x] 8.1 Dashboard: total dokumen, kategori, kata utama, sinonim, query, eksperimen; grafik statistik pencarian (Chart.js); ringkasan eksperimen terakhir
- [x] 8.2 Laporan: tabel perbandingan metode, grafik evaluasi (bar/line), rincian per query
- [x] 8.3 Ekspor CSV (UTF-8 BOM agar terbaca Excel)
- [x] 8.4 Ekspor PDF (`PdfExporter.php`; gunakan pustaka ringan seperti FPDF/Dompdf yang disalin manual, atau cetak-ke-PDF dari halaman laporan khusus)

**Acceptance:** angka dashboard bersumber dari query DB; CSV/PDF memuat data eksperimen yang sama dengan layar.

---

## Fase 9 – UI/UX & Polishing (P1)

- [x] 9.1 Terapkan palet: Navy `#172554`, Blue `#2563EB`, Teal `#0F766E`, Background `#F8FAFC`, Surface `#FFFFFF`, Text `#1E293B`, Muted `#64748B`
- [x] 9.2 Gaya editorial minimalis; glass UI hanya pada elemen tertentu (mis. search bar beranda); hindari gradient/glow berlebihan
- [x] 9.3 Komponen konsisten (tombol, form, tabel, badge, alert); animasi ringan
- [x] 9.4 Responsif (breakpoint mobile/tablet/desktop), navigasi mobile
- [x] 9.5 Empty state, loading state, pesan error yang ramah

**Acceptance:** tidak tampak seperti template dashboard generik; kontras teks memadai; tidak ada tombol mati.

---

## Fase 10 – Pengujian & Serah Terima (P0)

- [x] 10.1 Uji keamanan: SQL injection, XSS, CSRF, akses lintas-role, upload file berbahaya
- [x] 10.2 Uji fungsional seluruh fitur Admin & Pengguna (checklist manual)
- [x] 10.3 Uji dengan dataset nyata: minimal ±100 dokumen, ±10–20 query, ground truth lengkap
- [x] 10.4 Verifikasi: tidak ada data dummy permanen & angka evaluasi buatan
- [x] 10.5 Lengkapi `DEPLOYMENT.md` dan `README.md` sesuai kondisi akhir
- [x] 10.6 Siapkan ekspor database final (`database/dump_final.sql`)

**Acceptance:** semua checklist P0 tercentang; instalasi dari nol mengikuti `DEPLOYMENT.md` berhasil.

---

## Prompt Siap Pakai untuk Agent Antigravity

**Pembuka sesi (sekali):**

> Baca `docs/SPEC.md`, `README.md`, dan `docs/TASK.md`. Patuhi aturan: PHP Native tanpa framework, PDO prepared statements, tanpa data dummy permanen, Metode A dan B memakai indeks dan preprocessing yang sama, ground truth independen dari algoritma. Buat Implementation Plan untuk **Fase N** saja, tunggu persetujuan saya, lalu implementasikan dan centang item di `docs/TASK.md` yang sudah memenuhi kriteria Acceptance.

**Penutup tiap fase:**

> Jalankan pengujian untuk Fase N, laporkan hasilnya, dan sebutkan item yang belum memenuhi Acceptance beserta penyebabnya.
