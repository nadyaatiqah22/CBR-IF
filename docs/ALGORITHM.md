# ALGORITHM – Alur Algoritma Preprocessing, Indexing, Search & Evaluasi

Dokumen ini merinci secara matematis dan alur komputasi setiap tahapan pipeline Information Retrieval (IR) dalam sistem.

---

## 1. Diagram Alur Keseluruhan Pipeline

```mermaid
flowchart TD
    subgraph Offline_Indexing ["A. Tahap Indexing Dokumen (Offline / Pre-computed)"]
        D1["Dokumen Mentah (Judul + Isi)"] --> P1["1. Case Folding"]
        P1 --> P2["2. Text Cleaning"]
        P2 --> P3["3. Tokenisasi"]
        P3 --> P4["4. Stopword Removal"]
        P4 --> P5["5. Stemming (Nazief-Adriani)"]
        P5 --> D2["Token Dokumen Bersih"]
        D2 --> IDX1["Hitung TF (Term Frequency) per Dokumen"]
        D2 --> IDX2["Hitung DF & IDF (Inverse Document Frequency)"]
        IDX1 & IDX2 --> IDX3["Bobot TF-IDF & Normalisasi Vektor Dokumen"]
        IDX3 --> IDX_CACHE[("Indeks Tersimpan di DB / Cache")]
    end

    subgraph Online_Query ["B. Tahap Pemrosesan Query & Pencarian (Online)"]
        Q["Input Query Pengguna"] --> QE{"Apakah Metode B (Expansion)?"}
        
        QE -- Ya (Metode B) --> DETECT["Deteksi Kata Utama & Frasa di Kamus Sinonim"]
        DETECT --> EXPAND["Tambahkan Istilah Sinonim ke String Query"]
        EXPAND --> Q_EXP["Query yang Diperluas"]
        
        QE -- Tidak (Metode A) --> Q_ORIG["Query Asli"]

        Q_ORIG & Q_EXP --> QP["Pipeline Preprocessing Identik (1..5)"]
        QP --> Q_TOKENS["Token Query Bersih"]
        Q_TOKENS --> Q_VEC["Hitung Vektor Bobot TF-IDF Query"]
        
        Q_VEC & IDX_CACHE --> COS["Cosine Similarity Calculation"]
        COS --> RANK["Pengurutan Ranking Dokumen (Skor Tertinggi ke Terendah)"]
    end

    subgraph Evaluation ["C. Tahap Pengujian & Evaluasi Ground Truth"]
        GT[("Ground Truth Independen (Label 1 / 0)")]
        RANK & GT --> METRICS["Hitung Metrik Evaluasi"]
        METRICS --> P_AT_K["Precision@K"]
        METRICS --> R_AT_K["Recall@K"]
        METRICS --> F1_AT_K["F1-Score@K"]
        METRICS --> AP_MAP["Average Precision (AP) & MAP"]
        METRICS --> NDCG_AT_K["nDCG@K (Binary)"]
    end
```

---

## 2. Rincian Tahapan Preprocessing

Preprocessing diterapkan secara deterministik dan seragam pada korpus dokumen maupun teks query:

1. **Case Folding**: Mengubah semua karakter teks menjadi huruf kecil (*lowercase*) dengan penanganan multibyte `mb_strtolower($text, 'UTF-8')`.
2. **Text Cleaning**:
   - Menghapus tag HTML jika ada: `strip_tags()`.
   - Menghapus URL (`http://...`, `https://...`).
   - Menghilangkan tanda baca dan angka (atau mempertahankan istilah alphanumeric tertentu yang relevan).
   - Menghapus spasi ganda atau whitespace berlebih.
3. **Tokenisasi**: Memecah string menjadi array token kata berdasarkan pemisah spasi (`preg_split('/\s+/', $text)`).
4. **Stopword Removal**: Menyaring token dengan mencocokkan terhadap daftar kata tidak bermakna (*Stopwords*) Bahasa Indonesia (misal: *dan, yang, di, ke, dari, pada, untuk, adalah*).
5. **Stemming (Nazief & Adriani / Confix Stripping)**: Mengubah kata berimbuhan menjadi kata dasar (*root word*) melalui pemeriksaan aturan afiksasi Bahasa Indonesia dan pencocokan kamus kata dasar.

---

## 3. Pembobotan Term (TF-IDF) & Cosine Similarity

### A. Perhitungan Term Frequency (TF)
Menggunakan *Raw Term Frequency* (jumlah kemunculan kata $t$ dalam dokumen $d$):
$$TF(t, d) = f_{t, d}$$

### B. Perhitungan Inverse Document Frequency (IDF) dengan Smoothing
Untuk menghindari pembagian dengan nol jika suatu kata tidak muncul di korpus:
$$IDF(t) = \ln\left( \frac{N + 1}{DF(t) + 1} \right) + 1$$
Dimana:
- $N$ = total jumlah dokumen dalam korpus.
- $DF(t)$ = jumlah dokumen yang mengandung term $t$.

### C. Bobot TF-IDF
$$w_{t, d} = TF(t, d) \times IDF(t)$$
$$w_{t, q} = TF(t, q) \times IDF(t)$$

### D. Cosine Similarity & Normalisasi L2
Kemiripan antara vektor query $\vec{q}$ dan vektor dokumen $\vec{d}$:
$$\text{Cosine Similarity}(q, d) = \frac{\vec{q} \cdot \vec{d}}{\|\vec{q}\| \|\vec{d}\|} = \frac{\sum_{t \in q \cap d} w_{t, q} \cdot w_{t, d}}{\sqrt{\sum_{t \in q} (w_{t, q})^2} \cdot \sqrt{\sum_{t \in d} (w_{t, d})^2}}$$

**Penanganan Vektor Nol (Edge Cases):**
- Jika $\|\vec{q}\| = 0$ atau $\|\vec{d}\| = 0$ (misalnya setelah stopword removal tidak ada term tersisa atau tidak ada irisan), skor similarity bernilai `0.0`.
- Skor dijamin berada dalam rentang `[0.0000, 1.0000]`.

---

## 4. Mekanisme Query Expansion

1. Deteksi kata kunci pada input query:
   - Pencocokan frasa multi-kata terlebih dahulu (misal: `"keamanan siber"` atau `"kecerdasan buatan"`).
   - Pencocokan kata tunggal ke kamus sinonim (`synonym_groups` & `synonyms`).
2. Menghasilkan informasi detail ekspansi:
   - **Query Asli**: string query yang diketikkan pengguna.
   - **Kata Utama Terdeteksi**: kelompok kata dasar sinonim yang cocok.
   - **Sinonim yang Ditambahkan**: daftar sinonim yang disuntikkan ke dalam query.
   - **Query Hasil Ekspansi**: gabungan teks asli dengan sinonim tambahan.
3. Query hasil ekspansi kemudian diproses melalui pipeline preprocessing yang persis sama dengan Metode A sebelum dikonversi menjadi vektor bobot TF-IDF.

---

## 5. Metrik Evaluasi IR (Berdasarkan Ground Truth Independen)

Diberikan nilai $K$ (misal top 5, 10, atau 20 hasil teratas) dan daftar dokumen relevan $R$ dari tabel `relevance_labels`:

### 1. Precision@K
Proporsi dokumen relevan yang ditemukan dalam $K$ dokumen teratas:
$$\text{Precision@K} = \frac{\sum_{i=1}^{K} \text{rel}(i)}{K}$$
di mana $\text{rel}(i) \in \{0, 1\}$ adalah relevansi dokumen pada ranking ke-$i$.

### 2. Recall@K
Proporsi dokumen relevan di top-$K$ terhadap total seluruh dokumen relevan dalam ground truth ($|R|$):
$$\text{Recall@K} = \begin{cases} 
\frac{\sum_{i=1}^{K} \text{rel}(i)}{|R|} & \text{jika } |R| > 0 \\ 
0 & \text{jika } |R| = 0 
\end{cases}$$

### 3. F1-Score@K
Rata-rata harmonik antara Precision@K dan Recall@K:
$$\text{F1@K} = \begin{cases} 
2 \cdot \frac{\text{Precision@K} \cdot \text{Recall@K}}{\text{Precision@K} + \text{Recall@K}} & \text{jika } (\text{Precision@K} + \text{Recall@K}) > 0 \\ 
0 & \text{lainnya} 
\end{cases}$$

### 4. Average Precision (AP) & Mean Average Precision (MAP)
Untuk satu query:
$$AP = \frac{\sum_{k=1}^{N} (\text{Precision@}k \times \text{rel}(k))}{|R|}$$
Untuk sekumpulan query $Q$:
$$MAP = \frac{1}{|Q|} \sum_{q=1}^{|Q|} AP(q)$$

### 5. Normalized Discounted Cumulative Gain (nDCG@K)
$$\text{DCG@K} = \sum_{i=1}^{K} \frac{2^{\text{rel}(i)} - 1}{\log_2(i + 1)}$$
$$\text{IDCG@K} = \sum_{i=1}^{|R|_K} \frac{2^1 - 1}{\log_2(i + 1)}$$
$$\text{nDCG@K} = \begin{cases} 
\frac{\text{DCG@K}}{\text{IDCG@K}} & \text{jika } \text{IDCG@K} > 0 \\ 
0 & \text{jika } \text{IDCG@K} = 0 
\end{cases}$$
*(Catatan: Karena relevansi biner, $2^{\text{rel}(i)} - 1 = \text{rel}(i)$).*

