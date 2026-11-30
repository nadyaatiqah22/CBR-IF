# STEMMER – Keterbatasan Stemmer PHP & Pendekatan Reproducible

Dokumen ini mendokumentasikan analisis keterbatasan algoritma stemming Bahasa Indonesia pada lingkungan PHP Native serta strategi yang diterapkan untuk memastikan sifat komputasi yang deterministik dan reproducible.

---

## 1. Keterbatasan Stemmer PHP Native

Dalam ekosistem PHP Native:
1. **Ketiadaan Ekstensi Bawaan**: PHP tidak memiliki ekstensi bawaan untuk Natural Language Processing (NLP) bahasa Indonesia (berbeda dengan Python yang memiliki NLTK/Sastrawi).
2. **Kekompleksan Morfologi Bahasa Indonesia**:
   - Pola afiksasi berulang (*inflectional* dan *derivational*), termasuk kombinasi prefiks (*me-, ber-, di-, pe-, ke-, ter-*), sufiks (*-kan, -i, -an*), konfiks (*ke-...-an, pe-...-an, per-...-an*), partikel (*-lah, -kah, -pun*), dan klitika kepunyaan (*-ku, -mu, -nya*).
   - Fenomena peluluhan fonem (*nasalisasi*), misalnya:
     - `p` luluh menjadi `m` (*pemrogram* &rarr; *program*)
     - `k` luluh menjadi `ng` (*mengirim* &rarr; *kirim*)
     - `s` luluh menjadi `ny` (*menyimpan* &rarr; *simpan*)
     - `t` luluh menjadi `n` (*menulis* &rarr; *tulis*)
3. **Risiko Over-stemming dan Under-stemming**:
   - *Over-stemming*: Pemotongan afiks berlebihan yang merusak makna kata dasar (misal: *berita* dipotong seolah berimbuhan `ber-` menjadi *ita*).
   - *Under-stemming*: Kegagalan melepaskan imbuhan ganda karena aturan afiksasi yang tidak lengkap (misal: *mempertanggungjawabkan*).

---

## 2. Pendekatan Deterministik & Reproducible

Untuk keperluan penelitian akademik dan pengujian Information Retrieval yang valid:

### A. Algoritma Nazief & Adriani dengan Confix Stripping
Algoritma diimplementasikan dalam kelas `app/services/Stemmer.php` dengan urutan langkah baku:
1. Periksa apakah kata sudah merupakan kata dasar di kamus dasar (*root words dictionary*). Jika ya, proses berhenti.
2. Hapus partikel inflectional (`-lah`, `-kah`, `-tah`, `-pun`).
3. Hapus klitika kepunyaan / possessive pronoun (`-ku`, `-mu`, `-nya`).
4. Hapus derivational suffix (`-kan`, `-i`, `-an`).
5. Hapus derivational prefix (termasuk penanganan peluluhan bunyi `me-`, `di-`, `ke-`, `pe-`, `be-`, `te-`).
6. Jika kata dasar belum ditemukan di kamus, lakukan aturan *re-check* dan restorasi morfologi sesuai kaidah Nazief-Adriani.

### B. Kamus Kata Dasar Terkurasi (*Root Words Dictionary*)
- Daftar kata dasar Bahasa Indonesia disimpan dalam file terindeks (*lookup hash table / array map*) agar pencarian $O(1)$.
- Bersifat statis dan terisolasi pada `app/services/dict/rootwords.php` untuk memastikan tidak ada perubahan kamus yang terjadi secara acak di tengah pengujian.

### C. Whitelist Istilah Asing & Frasa Khusus (Preservation List)
- Istilah serapan atau terminologi komputasi/IT (seperti: *database*, *query*, *online*, *offline*, *server*, *client*, *cloud*, *cybersecurity*, *machine learning*, *artificial intelligence*, *AI*) dimasukkan ke dalam daftar pengecualian (*bypass stemming*).
- Hal ini mencegah rusaknya istilah teknologi penting yang menjadi fokus pencarian dokumen.

### D. Sifat Deterministik
- Diberikan input string kata yang sama, fungsi `Stemmer::stem($word)` dijamin **100% menghasilkan output yang identik** kapan pun dieksekusi.
- Hasil stemming tidak bergantung pada sesi, koneksi luar, maupun library eksternal dinamis.
- Disediakan CLI test runner (`tests/stemmer_test.php`) yang menguji pasangan kata berimbuhan umum beserta kata dasarnya yang diharapkan:
  - `pembelajaran` &rarr; `ajar`
  - `keamanan` &rarr; `aman`
  - `mengembangkan` &rarr; `kembang`
  - `pencarian` &rarr; `cari`
  - `pengujian` &rarr; `uji`

