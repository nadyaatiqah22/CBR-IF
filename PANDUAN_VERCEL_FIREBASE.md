# Panduan Deployment ke Vercel & Koneksi Firebase

Sistem ini telah dimigrasikan dari **PHP + MySQL** menjadi **Node.js (JavaScript) + Firebase Firestore**, siap di-deploy secara serverless di **Vercel** dengan UI yang tetap identik.

---

## 1. Menjalankan di Lokal (Development)

1. Pastikan dependensi sudah terinstal:
   ```bash
   npm install
   ```
2. Jalankan server:
   ```bash
   npm start
   # atau untuk mode auto-reload:
   npm run dev
   ```
3. Buka browser di `http://localhost:3000`.

---

## 2. Menghubungkan ke Firebase Firestore

Aplikasi sudah memiliki mode **fallback (in-memory)** sehingga bisa langsung dites tanpa konfigurasi awal. Untuk menghubungkannya ke Firebase sungguhan:

1. Buka [Firebase Console](https://console.firebase.google.com/) dan buat project baru.
2. Aktifkan **Cloud Firestore** dalam mode *Production* atau *Test*.
3. Buka menu **Project Settings (Ikon Gerigi) -> Service accounts**.
4. Klik **Generate new private key** (akan terunduh file JSON).
5. **Opsi A (Lokal):** Ganti nama file tersebut menjadi `firebase-service-account.json` dan letakkan di root direktori project ini.
6. **Opsi B (Rekomendasi untuk Vercel):** Salin isi dari JSON ke file `.env` (atau Environment Variables di Vercel):
   ```env
   FIREBASE_PROJECT_ID="project-id-anda"
   FIREBASE_CLIENT_EMAIL="firebase-adminsdk-...@project-id.iam.gserviceaccount.com"
   FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
   ```

---

## 3. Langkah Deploy ke Vercel

### Menggunakan Vercel CLI:
1. Pastikan Vercel CLI terpasang:
   ```bash
   npm i -g vercel
   ```
2. Jalankan perintah deploy:
   ```bash
   vercel
   ```
3. Untuk rilis ke production:
   ```bash
   vercel --prod
   ```

### Menggunakan GitHub & Vercel Dashboard:
1. Push project ini ke repository GitHub Anda:
   ```bash
   git add .
   git commit -m "Migrasi backend ke Node.js dan Firebase untuk Vercel"
   git push origin main
   ```
2. Masuk ke [Vercel Dashboard](https://vercel.com).
3. Klik **Add New Project** -> Pilih repositori GitHub Anda.
4. Masukkan **Environment Variables**:
   - `FIREBASE_PROJECT_ID`
   - `FIREBASE_CLIENT_EMAIL`
   - `FIREBASE_PRIVATE_KEY`
   - `SESSION_SECRET`
5. Klik **Deploy**! Project Anda akan aktif dalam beberapa detik.

---

## 4. Struktur File Sistem Baru

- `server.js`: Server utama Express dan endpoint rute.
- `vercel.json`: Konfigurasi serverless function untuk platform Vercel.
- `lib/firebase.js`: Inisialisasi Firebase Admin SDK & Firestore.
- `lib/ir/`: Seluruh engine Information Retrieval yang telah di-porting ke JS:
  - `preprocessor.js`: Case folding, cleaning, tokenizing, stopword removal, stemming.
  - `stemmer.js`: Morfologi Nazief & Adriani dalam JS.
  - `stopwords.js`: Daftar stopword bahasa Indonesia baku.
  - `cosineSimilarity.js`: Perhitungan Cosine Similarity dot product & norm L2.
  - `evaluator.js`: Precision@K, Recall@K, F1@K, MAP, dan nDCG@K.
  - `searchEngine.js`: Pemrosesan Metode A (Original) & Metode B (Query Expansion).
- `views/`: Template EJS yang mempertahankan struktur tampilan dan style CSS asli.
- `public/assets/css/app.css`: Styling visual UI asli.
