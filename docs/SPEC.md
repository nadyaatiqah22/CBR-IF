# SPESIFIKASI SISTEM TEMU KEMBALI INFORMASI (IR)
## Evaluasi Query Expansion Berbasis Sinonim untuk Meningkatkan Relevansi Pencarian Dokumen Bahasa Indonesia

Dokumen ini merupakan ringkasan spesifikasi acuan perancangan sistem Information Retrieval (IR) berbasis Web dengan metode perbandingan **Metode A (Original Query)** dan **Metode B (Synonym-Based Query Expansion)**.

---

### 1. Prinsip Utama Sistem
1. **PHP Native 8.x**: Tanpa framework (tanpa Laravel/CodeIgniter/Symfony).
2. **Keamanan Database**: Menggunakan PDO dengan Prepared Statements di seluruh query.
3. **Reproducible & Deterministik**: Indeks dokumen dan konfigurasi preprocessing antara Metode A dan Metode B **harus identik 100%**. Perbedaan hasil pencarian murni timbul dari ekspansi sinonim.
4. **Ground Truth Independen**: Penilaian relevansi (0 / 1) dibuat secara independen, tidak diurutkan/disaring dari skor algoritma sistem.
5. **Tanpa Data Dummy Permanen**: Tidak ada data uji/dummy permanen atau metrik evaluasi buatan (*hardcoded*).

---

### 2. Arsitektur & Pipeline
- **Pola Desain**: Model-View-Controller (MVC) sederhana dengan Front Controller (`public/index.php`) dan Router.
- **Preprocessing Pipeline**:
  1. Case Folding (lowercase)
  2. Cleaning (pembersihan tanda baca, angka, URL, karakter non-alfanumerik)
  3. Tokenizing
  4. Stopword Removal (Kamus Stopword Bahasa Indonesia)
  5. Stemming (Algoritma Nazief & Adriani / confix stripping deterministik dengan kamus kata dasar)
- **Indexing & Scoring**:
  - Term Frequency (TF)
  - Document Frequency (DF)
  - Inverse Document Frequency (IDF) dengan smoothing
  - Bobot TF-IDF
  - Cosine Similarity & L2 Normalization (menangani zero-vector)
- **Query Expansion**:
  - Pencocokan token query ke kamus sinonim (termasuk frasa multi-kata)
  - Penambahan term sinonim ke query
  - Menjalankan pipeline preprocessing yang sama dengan query original
- **Evaluasi IR**:
  - Precision@K
  - Recall@K
  - F1-Score@K
  - Average Precision (AP) & Mean Average Precision (MAP)
  - Normalized Discounted Cumulative Gain (nDCG@K) biner

---

### 3. Entitas & Tabel Database (11 Tabel)
1. `users` (id, username, password_hash, role [admin/user], nama_lengkap, email, created_at, updated_at)
2. `categories` (id, nama_kategori, deskripsi, slug, created_at, updated_at)
3. `documents` (id, category_id, judul, isi, tokens, sumber_url, tanggal_publikasi, created_at, updated_at)
4. `synonym_groups` (id, kata_utama, deskripsi, created_at, updated_at)
5. `synonyms` (id, group_id, kata_sinonim, created_at)
6. `queries` (id, category_id, teks_query, deskripsi, created_at, updated_at)
7. `relevance_labels` (id, query_id, document_id, is_relevant, catatan, created_at, updated_at) -> `UNIQUE(query_id, document_id)`
8. `experiments` (id, nama_eksperimen, deskripsi, nilai_k, total_queries, waktu_eksekusi, created_at)
9. `experiment_results` (id, experiment_id, query_id, document_id, metode [original/expansion], ranking, skor_similarity, is_relevant)
10. `evaluation_metrics` (id, experiment_id, query_id, metode [original/expansion], precision_k, recall_k, f1_k, average_precision, ndcg_k, created_at)
11. `search_history` (id, user_id, kata_kunci, metode_dipilih, total_hasil, waktu_pencarian, created_at)

---

### 4. Standar UI/UX
- Palet Warna: Navy `#172554`, Blue `#2563EB`, Teal `#0F766E`, Background `#F8FAFC`, Surface `#FFFFFF`, Text `#1E293B`, Muted `#64748B`.
- Gaya editorial minimalis, bersih, responsif desktop/tablet/mobile, tanpa template dashboard generik.
- Fitur visualisasi evaluasi menggunakan Chart.js (Grafik Presisi, Recall, F1, MAP).

