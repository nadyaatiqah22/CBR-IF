# VERIFIKASI PERHITUNGAN MANUAL TF-IDF & COSINE SIMILARITY

Dokumen ini menyajikan contoh perhitungan tangan (*hand calculation*) dari rumus TF-IDF dan Cosine Similarity yang digunakan oleh sistem untuk menjamin kesesuaian matematis dengan implementasi kode di `app/services/Indexer.php` dan `app/services/CosineSimilarity.php`.

---

## 1. Data Uji Korpus Sederhana

Misalkan terdapat korpus dengan total **$N = 3$ dokumen**:

- **Dokumen 1 ($d_1$)**: `"aman siber"` &rarr; Token: `['aman', 'siber']`
- **Dokumen 2 ($d_2$)**: `"aman sistem informasi"` &rarr; Token: `['aman', 'sistem', 'informasi']`
- **Dokumen 3 ($d_3$)**: `"sistem informasi"` &rarr; Token: `['sistem', 'informasi']`

Dan sebuah query pencarian:
- **Query ($q$)**: `"aman siber"` &rarr; Token: `['aman', 'siber']`

---

## 2. Perhitungan Document Frequency (DF) & IDF Smoothing

Rumus standard natural logarithm smoothing yang digunakan:
$$IDF(t) = \ln\left( \frac{N + 1}{DF(t) + 1} \right) + 1$$

Dengan $N = 3$, maka $(N + 1) = 4$:

| Term ($t$) | Dokumen Kemunculan | $DF(t)$ | Rumus IDF: $\ln(4 / (DF + 1)) + 1$ | Nilai IDF (4 desimal) |
|---|---|---|---|---|
| `aman` | $d_1, d_2$ | 2 | $\ln(4 / 3) + 1 = \ln(1.33333) + 1$ | **1.28768** |
| `siber` | $d_1$ | 1 | $\ln(4 / 2) + 1 = \ln(2.00000) + 1$ | **1.69315** |
| `sistem` | $d_2, d_3$ | 2 | $\ln(4 / 3) + 1 = \ln(1.33333) + 1$ | **1.28768** |
| `informasi` | $d_2, d_3$ | 2 | $\ln(4 / 3) + 1 = \ln(1.33333) + 1$ | **1.28768** |

---

## 3. Pembobotan Vektor TF-IDF Dokumen & Normalisasi L2

Rumus: $w(t, d) = TF(t, d) \times IDF(t)$ dan $\|d\| = \sqrt{\sum w(t, d)^2}$

### A. Dokumen 1 ($d_1$):
- $w(\text{aman}, d_1) = 1 \times 1.28768 = 1.28768$
- $w(\text{siber}, d_1) = 1 \times 1.69315 = 1.69315$
- $\|d_1\| = \sqrt{(1.28768)^2 + (1.69315)^2} = \sqrt{1.65812 + 2.86676} = \sqrt{4.52488} =$ **2.12718**

### B. Dokumen 2 ($d_2$):
- $w(\text{aman}, d_2) = 1 \times 1.28768 = 1.28768$
- $w(\text{sistem}, d_2) = 1 \times 1.28768 = 1.28768$
- $w(\text{informasi}, d_2) = 1 \times 1.28768 = 1.28768$
- $\|d_2\| = \sqrt{3 \times (1.28768)^2} = \sqrt{3 \times 1.65812} = \sqrt{4.97436} =$ **2.23033**

### C. Dokumen 3 ($d_3$):
- $w(\text{sistem}, d_3) = 1.28768$
- $w(\text{informasi}, d_3) = 1.28768$
- $\|d_3\| = \sqrt{2 \times (1.28768)^2} = \sqrt{3.31624} =$ **1.82105**

---

## 4. Pembobotan Vektor Query ($q$)

Query: `"aman siber"` ($TF = 1$ untuk tiap kata):
- $w(\text{aman}, q) = 1 \times 1.28768 = 1.28768$
- $w(\text{siber}, q) = 1 \times 1.69315 = 1.69315$
- $\|q\| = \sqrt{(1.28768)^2 + (1.69315)^2} =$ **2.12718**

---

## 5. Perhitungan Cosine Similarity

$$\text{Cosine}(q, d) = \frac{\sum_{t} w(t, q) \cdot w(t, d)}{\|q\| \times \|d\|}$$

### A. Sim($q, d_1$):
- Dot product: $(1.28768 \times 1.28768) + (1.69315 \times 1.69315) = 1.65812 + 2.86676 = 4.52488$
- $\text{Cosine}(q, d_1) = \frac{4.52488}{2.12718 \times 2.12718} = \frac{4.52488}{4.52488} =$ **1.00000** (Kecocokan Sempurna)

### B. Sim($q, d_2$):
- Irisan term hanya pada kata `'aman'`
- Dot product: $1.28768 \times 1.28768 = 1.65812$
- $\|q\| \times \|d_2\| = 2.12718 \times 2.23033 = 4.74431$
- $\text{Cosine}(q, d_2) = \frac{1.65812}{4.74431} =$ **0.34949**

### C. Sim($q, d_3$):
- Tidak ada term yang sama (dot product = 0)
- $\text{Cosine}(q, d_3) =$ **0.00000**

---

## 6. Urutan Ranking yang Diharapkan
1. **$d_1$**: Skor **1.00000**
2. **$d_2$**: Skor **0.34949**
3. **$d_3$**: Skor **0.00000** (Dieliminasi karena threshold similarity > 0)

