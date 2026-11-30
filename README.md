# Sistem Temu Kembali Informasi Berbasis Query Expansion

**Evaluasi Query Expansion Berbasis Sinonim untuk Meningkatkan Relevansi Pencarian Dokumen Bahasa Indonesia**

Website Information Retrieval (IR) yang membandingkan dua metode pencarian pada korpus dokumen berbahasa Indonesia:

| Metode | Deskripsi |
|---|---|
| **A – Original Query** | Query asli pengguna diproses (preprocessing, TF-IDF, Cosine Similarity). |
| **B – Synonym-Based Query Expansion** | Query diperluas dengan sinonim dari kamus, lalu diproses dengan pipeline yang sama. |

Kedua metode memakai **indeks dokumen dan konfigurasi preprocessing yang identik**, sehingga perbedaan hasil murni berasal dari ekspansi query.

---

## 1. Teknologi

- **Backend:** PHP 8.x Native (tanpa framework), PDO + prepared statements
- **Database:** MySQL / MariaDB (Laragon)
- **Frontend:** HTML5, CSS3, JavaScript (vanilla), Chart.js
- **Import/Export:** CSV (import & export), PDF (export laporan)
- **Server lokal:** Laragon (Apache + MySQL)

## 2. Fitur Utama

### Admin
1. Dashboard statistik (dokumen, kategori, kata utama, sinonim, query, eksperimen, grafik, ringkasan eksperimen terakhir)
2. CRUD dokumen + import CSV (validasi, preview, deteksi duplikasi, laporan baris gagal)
3. CRUD kategori
4. CRUD kamus sinonim (kata utama + sinonim) + import CSV + pencarian
5. CRUD query pengujian (dikelompokkan per kategori)
6. Ground truth (label relevan 1 / tidak relevan 0 per pasangan query–dokumen)
7. Preprocessing dokumen + tampilan perbandingan teks asli vs hasil
8. Pengujian IR (Metode A vs B) dan penyimpanan hasil ranking
9. Evaluasi otomatis: Precision@K, Recall@K, F1, Average Precision, MAP, nDCG
10. Laporan eksperimen (tabel, grafik, rincian per query, ekspor CSV/PDF)
11. Manajemen akun pengguna & pengaturan profil

### Pengguna
1. Beranda (search bar, contoh pencarian, kategori)
2. Pencarian dengan dua metode sekaligus
3. Tampilan query expansion (query asli, kata utama terdeteksi, sinonim ditambahkan, query hasil ekspansi)
4. Hasil pencarian (judul, ringkasan, kategori, sumber, skor, ranking, detail)
5. Tab perbandingan Query Asli vs Query Expansion
6. Detail dokumen, riwayat pencarian, profil

## 3. Pipeline Algoritma

```
Teks/Query
  → Case Folding
  → Cleaning (hapus tanda baca, angka, URL, spasi berlebih)
  → Tokenisasi
  → Stopword Removal (daftar stopword Indonesia)
  → Stemming Indonesia (Nazief & Adriani / Sastrawi-style, reproducible)
  → Indexing: TF, IDF, bobot TF-IDF
  → Cosine Similarity (query vs dokumen)
  → Ranking
```

**Query Expansion:** token query dicocokkan ke kamus sinonim (kata utama dan sinonim, termasuk frasa multi-kata), sinonim ditambahkan ke query, lalu seluruhnya melewati preprocessing yang sama.

**Evaluasi** (berdasarkan ground truth yang independen dari output algoritma):

- Precision@K = relevan di top-K / K
- Recall@K = relevan di top-K / total relevan
- F1 = 2·P·R / (P+R)
- Average Precision (AP) per query, MAP = rata-rata AP
- nDCG@K = DCG@K / IDCG@K (relevansi biner)

> **Catatan keterbatasan:** PHP Native tidak memiliki library stemmer Indonesia bawaan. Stemmer diimplementasikan sendiri (aturan afiks + kamus kata dasar) dan bersifat deterministik, sehingga hasil dapat direproduksi tanpa mengubah metode penelitian.

## 4. Struktur Folder

```
query-expansion-ir/
├── public/                     # Document root (juga entry point)
│   ├── index.php               # Front controller + router
│   ├── .htaccess
│   └── assets/
│       ├── css/app.css
│       ├── js/app.js
│       └── vendor/chart.min.js
├── app/
│   ├── config/
│   │   ├── config.php          # Konfigurasi umum
│   │   └── database.php        # Kredensial DB (jangan di-commit)
│   ├── core/
│   │   ├── Database.php        # PDO singleton
│   │   ├── Router.php
│   │   ├── Auth.php            # Session + RBAC
│   │   ├── Csrf.php
│   │   ├── Validator.php
│   │   └── helpers.php         # e(), redirect(), flash()
│   ├── controllers/
│   │   ├── AuthController.php
│   │   ├── admin/              # Dashboard, Document, Category, Synonym,
│   │   │                       # Query, GroundTruth, Preprocess,
│   │   │                       # Experiment, Report, User
│   │   └── user/               # Home, Search, History, Profile, Document
│   ├── models/                 # Satu model per tabel
│   ├── services/
│   │   ├── Preprocessor.php
│   │   ├── Stemmer.php
│   │   ├── StopwordList.php
│   │   ├── Indexer.php
│   │   ├── TfIdf.php
│   │   ├── CosineSimilarity.php
│   │   ├── QueryExpander.php
│   │   ├── SearchEngine.php
│   │   ├── Evaluator.php
│   │   ├── CsvImporter.php
│   │   └── PdfExporter.php
│   └── views/
│       ├── layouts/
│       ├── auth/
│       ├── admin/
│       └── user/
├── database/
│   ├── schema.sql
│   └── seed.sql                # Hanya akun admin awal + stopword/kategori dasar
├── storage/
│   ├── uploads/                # CSV sementara (di luar akses publik)
│   ├── cache/                  # Cache indeks (opsional)
│   └── logs/
├── docs/
│   ├── SPEC.md                 # Prompt rancangan asli
│   ├── ARCHITECTURE.md
│   ├── ERD.md
│   ├── TASK.md
│   └── DEPLOYMENT.md
└── README.md
```

## 5. Skema Database (ringkas)

| Tabel | Fungsi |
|---|---|
| `users` | Akun (role: admin/user), password hash |
| `categories` | Kategori dokumen & kategori query |
| `documents` | Dokumen + kolom hasil preprocessing |
| `synonym_groups` | Kata utama |
| `synonyms` | Sinonim milik kata utama (FK ke group) |
| `queries` | Query pengujian |
| `relevance_labels` | Label 0/1 per (query, dokumen), unik |
| `experiments` | Konfigurasi, metode, K, waktu pengujian |
| `experiment_results` | Ranking & skor per query/dokumen/metode |
| `evaluation_metrics` | P@K, R@K, F1, AP, nDCG per query & metode (+ MAP agregat) |
| `search_history` | Kata kunci, metode, waktu pencarian pengguna |

Semua tabel memakai foreign key, indeks pada kolom pencarian/relasi, serta `created_at` dan `updated_at` bila relevan. Skema lengkap dibuat pada `database/schema.sql` (lihat `TASK.md` Fase 1).

## 6. Instalasi Cepat (Laragon)

1. Salin folder proyek ke `C:\Laragon\htdocs\query-expansion-ir`
2. Jalankan **Apache** dan **MySQL** di Laragon Control Panel
3. Buka `http://localhost/phpmyadmin`, buat database `ir_query_expansion` (utf8mb4_unicode_ci), lalu import `database/schema.sql` dan `database/seed.sql`
4. Salin `app/config/database.example.php` menjadi `database.php`, sesuaikan kredensial
5. Akses `http://localhost/query-expansion-ir/public/`
6. Login admin awal (dari seed), **segera ganti password**

Panduan lengkap: lihat [`DEPLOYMENT.md`](DEPLOYMENT.md).

## 7. Keamanan

- `password_hash` / `password_verify`, tidak ada plaintext password
- Session authentication + role-based access control per route
- PDO prepared statements di seluruh query
- Validasi input server-side, CSRF token pada semua form POST
- Escape output (`htmlspecialchars`) untuk mencegah XSS
- Validasi upload CSV (ekstensi, MIME, ukuran, encoding, header kolom)
- `session_regenerate_id` saat login, cookie `HttpOnly` + `SameSite`

## 8. Panduan Pengembangan di Antigravity

1. Buka folder proyek sebagai workspace di Antigravity.
2. Simpan prompt rancangan asli sebagai `docs/SPEC.md` (sumber kebenaran).
3. Letakkan `README.md`, `TASK.md`, `DEPLOYMENT.md` di folder proyek.
4. Di Agent Manager, gunakan **Planning mode**; minta agent membaca `docs/SPEC.md` dan `docs/TASK.md` lebih dulu.
5. Kerjakan **satu fase per sesi/agent** sesuai `TASK.md`, tinjau Implementation Plan dan Artifacts sebelum menyetujui.
6. Minta agent mencentang checklist di `TASK.md` setelah tiap tugas lolos kriteria penerimaan.
7. Jalankan pengujian manual per fase (lihat bagian *Acceptance* di tiap fase).

**Aturan untuk agent** (taruh sebagai workspace rules):

- Hanya PHP Native, tanpa framework PHP.
- Semua akses DB via PDO prepared statements.
- Tidak ada data dummy permanen maupun angka evaluasi hard-coded.
- Metode A dan B wajib memakai indeks & preprocessing yang sama.
- Ground truth tidak boleh diturunkan dari hasil algoritma.
- Setiap form POST wajib CSRF token; setiap output wajib di-escape.

## 9. Lisensi & Penggunaan

Proyek untuk keperluan akademik/penelitian. Sesuaikan lisensi sesuai kebutuhan institusi.
