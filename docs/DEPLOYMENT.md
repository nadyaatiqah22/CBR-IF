# DEPLOYMENT – Panduan Menjalankan & Merilis

Panduan ini mencakup: (A) pengembangan lokal dengan Laragon, (B) pengembangan di Antigravity, (C) rilis ke hosting/VPS, (D) operasional, dan (E) pemecahan masalah.

---

## A. Menjalankan Secara Lokal (Laragon)

### A.1 Prasyarat

| Komponen | Versi disarankan |
|---|---|
| Laragon | Berisi PHP 8.1+ dan MariaDB/MySQL 10.4+ |
| Browser | Chrome / Edge / Firefox terbaru |
| Ekstensi PHP aktif | `pdo_mysql`, `mbstring`, `fileinfo`, `intl` (opsional), `gd` (opsional untuk PDF) |

### A.2 Langkah

1. **Salin proyek** ke `C:\Laragon\htdocs\query-expansion-ir\`
2. **Start** Apache dan MySQL di Laragon Control Panel.
3. **Buat database**
   - Buka `http://localhost/phpmyadmin`
   - Buat database `ir_query_expansion` dengan collation `utf8mb4_unicode_ci`
4. **Import skema**
   - Tab *Import* → pilih `database/schema.sql` → Go
   - Lalu import `database/seed.sql` (akun admin awal)
5. **Konfigurasi koneksi**
   ```php
   // app/config/database.php
   return [
       'host'    => '127.0.0.1',
       'name'    => 'ir_query_expansion',
       'user'    => 'root',
       'pass'    => '',
       'charset' => 'utf8mb4',
   ];
   ```
6. **Konfigurasi aplikasi** (`app/config/config.php`)
   ```php
   'base_url'   => '/query-expansion-ir/public',
   'env'        => 'development',   // production saat rilis
   'upload_max' => 5 * 1024 * 1024, // 5 MB
   ```
7. **Atur batas PHP** (`C:\Laragon\php\php.ini`), lalu restart Apache:
   ```ini
   upload_max_filesize = 20M
   post_max_size       = 25M
   max_execution_time  = 300
   memory_limit        = 512M
   ```
   (Pembuatan indeks dan evaluasi seluruh query memerlukan waktu/memori lebih besar.)
8. **Aktifkan mod_rewrite** (default aktif di Laragon) dan pastikan `AllowOverride All` pada `httpd.conf` untuk `htdocs`.
9. **Buka** `http://localhost/query-expansion-ir/public/`

### A.3 Alternatif: Virtual Host (disarankan, URL bersih)

`C:\Laragon\apache\conf\extra\httpd-vhosts.conf`:

```apache
<VirtualHost *:80>
    ServerName ir.local
    DocumentRoot "C:/Laragon/htdocs/query-expansion-ir/public"
    <Directory "C:/Laragon/htdocs/query-expansion-ir/public">
        AllowOverride All
        Require all granted
    </Directory>
</VirtualHost>
```

Tambahkan di `C:\Windows\System32\drivers\etc\hosts` (jalankan editor sebagai Administrator):

```
127.0.0.1  ir.local
```

Restart Apache, lalu buka `http://ir.local/` dan set `base_url` menjadi `''`.

### A.4 `.htaccess` pada `public/`

```apache
Options -Indexes
RewriteEngine On
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteRule ^ index.php [QSA,L]
```

### A.5 Alur Penggunaan Pertama

1. Login admin → **ganti password** di Pengaturan Profil
2. Tambah kategori
3. Import dokumen CSV → cek preview → konfirmasi
4. Isi kamus sinonim (manual atau CSV)
5. Jalankan **Preprocessing** dan **Bangun Indeks**
6. Tambah query pengujian → lakukan **pelabelan ground truth**
7. Jalankan **Pengujian** (Metode A vs B) → lihat **Evaluasi** dan **Laporan**

### A.6 Format CSV

**Dokumen** (`documents.csv`, UTF-8, header wajib):

```
judul,isi,kategori,sumber_url,tanggal_publikasi
```

- `tanggal_publikasi`: `YYYY-MM-DD`
- Kategori yang belum ada dapat dibuat otomatis atau ditolak (sesuai pengaturan impor)

**Sinonim** (`synonyms.csv`):

```
kata_utama,sinonim
keamanan siber,cybersecurity;keamanan digital
kecerdasan buatan,artificial intelligence;ai
pembelajaran mesin,machine learning
```

Pemisah sinonim: `;` · Pemisah kolom: `,`

---

## B. Pengembangan di Antigravity

1. Buka folder `query-expansion-ir/` sebagai workspace.
2. Pastikan Laragon (Apache + MySQL) berjalan di mesin yang sama; agent dapat menjalankan perintah terminal untuk uji CLI (`C:\Laragon\php\php.exe`).
3. Tambahkan `C:\Laragon\php` ke **PATH** agar `php -v` dapat dipanggil dari terminal Antigravity.
4. Simpan:
   - `docs/SPEC.md` (prompt rancangan asli)
   - `README.md`, `docs/TASK.md`, `docs/DEPLOYMENT.md`
5. Kerjakan per fase (lihat `TASK.md`). Untuk tiap fase:
   - Minta Implementation Plan → tinjau → setujui
   - Setelah implementasi, jalankan uji (`php tests/run.php`, uji manual di browser)
   - Commit ke Git sebelum lanjut fase berikutnya
6. Jangan biarkan agent menaruh kredensial DB ke repositori; gunakan `database.example.php` + `.gitignore`.

**`.gitignore` minimal:**

```
app/config/database.php
storage/uploads/*
storage/cache/*
storage/logs/*
!storage/**/.gitkeep
```

---

## C. Rilis ke Server (Hosting / VPS)

### C.1 Opsi

| Opsi | Cocok untuk | Catatan |
|---|---|---|
| Shared hosting (cPanel) | Demo/sidang online | Murah; batas memori/waktu eksekusi lebih ketat |
| VPS (Ubuntu + LAMP) | Kendali penuh | Perlu konfigurasi dan pemeliharaan sendiri |
| Tetap lokal (Laragon) | Sidang/demonstrasi offline | Paling sederhana dan aman |

### C.2 Shared hosting (cPanel)

1. Buat database + user di **MySQL Databases**, beri semua hak pada database tersebut.
2. Import `schema.sql` dan `seed.sql` via phpMyAdmin.
3. Unggah proyek. **Document root harus mengarah ke `public/`**:
   - Idealnya ubah document root domain/subdomain ke `.../query-expansion-ir/public`
   - Jika tidak bisa, letakkan isi `public/` di `public_html/` dan folder `app/`, `storage/`, `database/` **di luar** `public_html/`, lalu sesuaikan path `require` pada `index.php`.
4. Edit `app/config/database.php` (host biasanya `localhost`) dan `config.php`: `env => 'production'`, `base_url` sesuai domain.
5. Pilih PHP 8.1+ di *Select PHP Version* dan aktifkan ekstensi yang diperlukan.
6. Atur izin: `storage/` dan subfoldernya dapat ditulis (`755`/`775`), file lain `644`.
7. Aktifkan SSL (AutoSSL/Let's Encrypt), lalu paksa HTTPS.

### C.3 VPS Ubuntu (LAMP)

```bash
sudo apt update
sudo apt install apache2 mariadb-server php php-mysql php-mbstring php-xml php-gd unzip -y
sudo a2enmod rewrite headers
sudo mysql_secure_installation
```

Buat database dan user:

```sql
CREATE DATABASE ir_query_expansion CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'ir_user'@'localhost' IDENTIFIED BY 'GANTI_DENGAN_PASSWORD_KUAT';
GRANT ALL PRIVILEGES ON ir_query_expansion.* TO 'ir_user'@'localhost';
FLUSH PRIVILEGES;
```

Import dan deploy:

```bash
mysql -u ir_user -p ir_query_expansion < database/schema.sql
mysql -u ir_user -p ir_query_expansion < database/seed.sql
sudo cp -r query-expansion-ir /var/www/
sudo chown -R www-data:www-data /var/www/query-expansion-ir/storage
```

Virtual host (`/etc/apache2/sites-available/ir.conf`):

```apache
<VirtualHost *:80>
    ServerName contoh-domain.id
    DocumentRoot /var/www/query-expansion-ir/public
    <Directory /var/www/query-expansion-ir/public>
        AllowOverride All
        Require all granted
    </Directory>
</VirtualHost>
```

```bash
sudo a2ensite ir.conf && sudo systemctl reload apache2
sudo apt install certbot python3-certbot-apache -y
sudo certbot --apache -d contoh-domain.id
```

### C.4 Hardening Produksi

- [ ] `env = production` (matikan tampilan error ke layar; log ke `storage/logs/`)
- [ ] `display_errors = Off`, `expose_php = Off`
- [ ] Ganti password admin awal; hapus akun contoh
- [ ] Cookie sesi: `Secure`, `HttpOnly`, `SameSite=Lax` (aktifkan `session.cookie_secure=1` di HTTPS)
- [ ] Folder `app/`, `storage/`, `database/` tidak dapat diakses langsung dari web
- [ ] Pastikan `storage/uploads/` tidak mengeksekusi PHP (`php_flag engine off` / `.htaccess` deny)
- [ ] User database hanya memiliki hak pada database proyek
- [ ] Header keamanan: `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`
- [ ] Hapus file instalasi/debug (`phpinfo.php`, dump SQL dari webroot)

---

## D. Operasional

### D.1 Backup

```bash
# Database
mysqldump -u ir_user -p ir_query_expansion > backup_$(date +%F).sql
# Berkas
tar -czf backup_files_$(date +%F).tar.gz query-expansion-ir/storage
```

Di Laragon: phpMyAdmin → *Export* → Quick → SQL. Simpan juga ekspor akhir ke `database/dump_final.sql` sebagai lampiran penelitian.

### D.2 Pembaruan

1. Backup database dan berkas
2. Unggah perubahan kode
3. Jalankan migrasi SQL tambahan jika ada
4. Bangun ulang indeks bila dokumen/preprocessing berubah
5. Uji cepat: login, pencarian, satu eksperimen

### D.3 Reproduksibilitas Penelitian

Untuk menjaga hasil eksperimen konsisten:

- Jangan ubah stopword, stemmer, atau kamus sinonim di tengah eksperimen tanpa mencatatnya
- Simpan konfigurasi tiap eksperimen (K, versi indeks, jumlah sinonim) di tabel `experiments`
- Ekspor laporan (CSV/PDF) setiap kali eksperimen final dijalankan

---

## E. Pemecahan Masalah

| Gejala | Penyebab umum | Solusi |
|---|---|---|
| 404 pada semua halaman selain beranda | `mod_rewrite`/`AllowOverride` belum aktif | Aktifkan rewrite, set `AllowOverride All`, restart Apache |
| `could not find driver` | `pdo_mysql` nonaktif | Aktifkan `extension=pdo_mysql` di `php.ini` |
| `Access denied for user` | Kredensial salah | Periksa `database.php`; Laragon default `root` tanpa password |
| Import CSV gagal / terpotong | Batas upload/`post_max_size` | Naikkan nilai di `php.ini`, restart Apache |
| Karakter Indonesia/simbol rusak | Encoding bukan UTF-8 | Simpan CSV sebagai UTF-8; pastikan charset `utf8mb4` |
| Timeout saat bangun indeks/eksperimen | `max_execution_time` kecil | Naikkan limit; proses dalam batch |
| Memori habis saat pencarian | Indeks dimuat penuh | Naikkan `memory_limit`; gunakan cache indeks di `storage/cache/` |
| Form selalu "CSRF tidak valid" | Sesi tidak tersimpan | Periksa izin `session.save_path`, cookie domain/path |
| Port 80 bentrok di Laragon | Skype/IIS/layanan lain | Ubah port Apache (mis. 8080) dan sesuaikan `base_url` |
| Grafik tidak muncul | `chart.min.js` tidak termuat | Periksa path `assets/vendor/chart.min.js` dan konsol browser |

---

## F. Checklist Sebelum Sidang/Demonstrasi

- [ ] Database berisi dataset, kamus sinonim, query, dan ground truth final
- [ ] Indeks sudah dibangun ulang dan eksperimen final sudah dijalankan
- [ ] Laporan CSV/PDF sudah diekspor
- [ ] Backup database tersimpan di lokasi terpisah
- [ ] Akun admin dan pengguna demo berfungsi
- [ ] Uji ulang di perangkat/peramban yang akan dipakai presentasi
