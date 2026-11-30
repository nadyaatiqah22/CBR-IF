# ERD – Entity Relationship Diagram (11 Tabel)

Dokumen ini mendefinisikan skema relasional 11 tabel untuk sistem temu kembali informasi (IR) berbasis Query Expansion.

---

## 1. Diagram Relasi Entitas (Mermaid)

```mermaid
erDiagram
    users ||--o{ search_history : "memiliki riwayat"
    categories ||--o{ documents : "mengelompokkan"
    categories ||--o{ queries : "mengelompokkan"
    synonym_groups ||--o{ synonyms : "memiliki sinonim"
    queries ||--o{ relevance_labels : "dinilai relevansinya"
    documents ||--o{ relevance_labels : "diberi label"
    experiments ||--o{ experiment_results : "menghasilkan"
    experiments ||--o{ evaluation_metrics : "menghasilkan metrik"
    queries ||--o{ experiment_results : "diuji dalam"
    documents ||--o{ experiment_results : "diberi skor di"
    queries ||--o{ evaluation_metrics : "memiliki metrik per"

    users {
        int id PK
        string username UK
        string password_hash
        string role "enum('admin', 'user')"
        string nama_lengkap
        string email UK
        datetime created_at
        datetime updated_at
    }

    categories {
        int id PK
        string nama_kategori UK
        string slug UK
        text deskripsi
        datetime created_at
        datetime updated_at
    }

    documents {
        int id PK
        int category_id FK
        string judul
        text isi
        mediumtext tokens "hasil preprocessing json/teks"
        string sumber_url
        date tanggal_publikasi
        datetime created_at
        datetime updated_at
    }

    synonym_groups {
        int id PK
        string kata_utama UK
        text deskripsi
        datetime created_at
        datetime updated_at
    }

    synonyms {
        int id PK
        int group_id FK
        string kata_sinonim
        datetime created_at
    }

    queries {
        int id PK
        int category_id FK
        text teks_query
        text deskripsi
        datetime created_at
        datetime updated_at
    }

    relevance_labels {
        int id PK
        int query_id FK
        int document_id FK
        tinyint is_relevant "1 (relevan) / 0 (tidak)"
        text catatan
        datetime created_at
        datetime updated_at
    }

    experiments {
        int id PK
        string nama_eksperimen
        text deskripsi
        int nilai_k "default 5, 10, atau 20"
        int total_queries
        decimal waktu_eksekusi "dalam detik"
        datetime created_at
    }

    experiment_results {
        int id PK
        int experiment_id FK
        int query_id FK
        int document_id FK
        string metode "enum('original', 'expansion')"
        int ranking "urutan hasil 1..K"
        decimal skor_similarity "nilai cosine 0.0000 - 1.0000"
        tinyint is_relevant "1 / 0 (diambil dari ground truth)"
    }

    evaluation_metrics {
        int id PK
        int experiment_id FK
        int query_id FK "NULL jika merupakan agregat/MAP"
        string metode "enum('original', 'expansion')"
        decimal precision_k "Precision@K"
        decimal recall_k "Recall@K"
        decimal f1_k "F1-Score"
        decimal average_precision "AP per query"
        decimal ndcg_k "nDCG@K"
        datetime created_at
    }

    search_history {
        int id PK
        int user_id FK "NULL jika anonim/guest"
        string kata_kunci
        string metode_dipilih "original / expansion / both"
        int total_hasil
        decimal waktu_pencarian
        datetime created_at
    }
```

---

## 2. Keterangan Constraint & Integritas Relasi

1. **`relevance_labels`**:
   - Wajib memiliki constraint unik: `UNIQUE KEY uk_query_document (query_id, document_id)`.
   - Ini memastikan satu query dan satu dokumen hanya dapat dilabeli satu kali pada ground truth.
   - `ON DELETE CASCADE` untuk `query_id` dan `document_id`.

2. **`documents`**:
   - `category_id` menggunakan `ON DELETE RESTRICT` atau `SET NULL` agar penghapusan kategori tidak menghapus dokumen sembarangan tanpa peringatan.
   - Kolom `tokens` menyimpan token hasil preprocessing (termasuk stopword removal dan stemming) untuk mempercepat kalkulasi TF-IDF tanpa harus re-tokenize saat pencarian.
   - Indeks pada `category_id`, `tanggal_publikasi`, dan indeks Full-text opsional pada `judul, isi`.

3. **`synonym_groups` dan `synonyms`**:
   - `synonyms.group_id` memiliki `FOREIGN KEY REFERENCES synonym_groups(id) ON DELETE CASCADE`.
   - `UNIQUE KEY uk_group_synonym (group_id, kata_sinonim)` untuk mencegah sinonim ganda dalam satu kelompok kata utama.

4. **`experiments` & `experiment_results` & `evaluation_metrics`**:
   - Jika satu eksperimen dihapus, seluruh baris riwayat evaluasi dan ranking pada `experiment_results` dan `evaluation_metrics` dihapus otomatis (`ON DELETE CASCADE`).
   - `evaluation_metrics.query_id` dapat bernilai `NULL` untuk baris agregasi (misal skor rata-rata MAP dari seluruh query eksperimen).

5. **`search_history`**:
   - `user_id` memiliki `ON DELETE SET NULL` sehingga jika akun pengguna dinonaktifkan/dihapus, riwayat statistik pencarian tetap tersimpan untuk analisis agregat sistem.

