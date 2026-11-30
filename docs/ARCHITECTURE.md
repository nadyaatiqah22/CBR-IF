# ARCHITECTURE – Arsitektur Sistem Temu Kembali Informasi (IR)

Dokumen ini menjelaskan struktur arsitektur teknis sistem temu kembali informasi (IR) berbasis Query Expansion menggunakan PHP Native tanpa framework.

---

## 1. Pola Arsitektur MVC (Model-View-Controller)

Sistem dirancang dengan pemisahan tanggung jawab (*Separation of Concerns*) yang ketat menggunakan pola MVC sederhana:

```
[ HTTP Request ]
       │
       ▼
[ public/index.php ] (Front Controller)
       │
       ├─► Inisialisasi Sesi Aman, Autoloading/Requires, Helper functions
       │
       ▼
[ app/core/Router.php ]
       │
       ├─► Middleware: Csrf::verify() (untuk method POST/PUT/DELETE)
       ├─► Middleware: Auth::requireLogin(), Auth::requireRole()
       │
       ▼
[ app/controllers/... ] (Controller)
       │
       ├─► Memanggil Input Validator (app/core/Validator.php)
       ├─► Memanggil Service Logika Bisnis (app/services/...)
       ├─► Berinteraksi dengan Data Layer (app/models/...)
       │         │
       │         ▼
       │   [ app/core/Database.php (PDO Singleton) ]
       │
       ▼
[ app/views/... ] (View Templates via Layout)
       │
       └─► Output Escaping menggunakan e() (htmlspecialchars)
       │
       ▼
[ HTTP Response ]
```

### Penjelasan Komponen:
1. **Front Controller (`public/index.php`)**:
   - Satu-satunya titik masuk publik (*entry point*).
   - Membaca konfigurasi aplikasi, menginisialisasi error reporting sesuai environment (`development` / `production`), dan mendaftarkan route ke instance `Router`.
2. **Router & Middleware (`app/core/Router.php`)**:
   - Memetakan HTTP Request method (`GET`, `POST`) dan path URI ke Controller dan Method yang sesuai.
   - Menyediakan hook middleware untuk verifikasi otentikasi (`Auth`), otorisasi role (`admin` / `user`), dan token CSRF.
3. **Database Access (`app/core/Database.php`)**:
   - Desain singleton PDO connection dengan atribut `PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION`, `PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC`, dan `PDO::ATTR_EMULATE_PREPARES => false`.
   - Menjamin 100% penggunaan *prepared statements* dengan parameter binding untuk mencegah SQL Injection.
4. **Services Layer (`app/services/`)**:
   - Menampung seluruh algoritma terisolasi: Preprocessing, Stemming, Indexing (TF-IDF), Cosine Similarity, Query Expansion, Evaluator metrik, CSV Importer, dan PDF Exporter.
   - Menjaga controller tetap ramping (*thin controllers*) dan algoritma mudah diuji secara modular/unit test.
5. **Models (`app/models/`)**:
   - Menangani abstraksi query database untuk tiap entitas tabel, memvalidasi integritas data sebelum persistensi.
6. **Views & Layouts (`app/views/`)**:
   - Menggunakan PHP Native templating sederhana dengan layout terpisah (`layouts/header.php`, `layouts/footer.php`, `layouts/sidebar.php`).
   - Setiap variabel dinamis yang dicetak ke HTML wajib melalui helper escaping `e($val)` untuk proteksi Cross-Site Scripting (XSS).

---

## 2. Alur Request & Pipeline Eksekusi Lengkap

```mermaid
sequenceDiagram
    autonumber
    actor User as Peramban Klien
    participant FC as public/index.php
    participant Router as app/core/Router
    participant Auth as app/core/Auth & Csrf
    participant Controller as app/controllers/...
    participant Service as app/services/...
    participant Model as app/models/...
    participant DB as MariaDB / MySQL
    participant View as app/views/...

    User->>FC: Request HTTP (e.g. GET /search?q=keamanan+siber)
    FC->>Router: Dispatch(URI, Method)
    Router->>Auth: Cek Middleware (Sesi & Role)
    Auth-->>Router: Izin Diberikan
    Router->>Controller: invoke ActionMethod()
    
    alt Pemrosesan Pencarian (Metode A & B)
        Controller->>Service: SearchEngine::search(query, 'both')
        Service->>Service: Preprocessor::process(query)
        Service->>Service: QueryExpander::expand(query)
        Service->>Model: Ambil Dokumen & Indeks TF-IDF
        Model->>DB: Query Prepared Statements
        DB-->>Model: Dokumen & Term Frequencies
        Service->>Service: CosineSimilarity::calculate()
        Service-->>Controller: Ranking & Skor (Metode A vs B)
    end

    Controller->>View: render('search/results', $data)
    View-->>User: HTML Respons Terproteksi (XSS-Free)
```

---

## 3. Keamanan & Konvensi Teknis

| Aspek | Standar yang Diterapkan |
|---|---|
| **SQL Injection** | PDO Prepared Statements di semua query (`prepare()` + `execute()`). Tidak ada string concatenation pada query SQL. |
| **Cross-Site Scripting (XSS)** | Semua output dinamis di-escape dengan fungsi `e($string)` yang membungkus `htmlspecialchars($val, ENT_QUOTES, 'UTF-8')`. |
| **Cross-Site Request Forgery (CSRF)** | Token kriptografis per-sesi dihasilkan via `Csrf::generateToken()` dan diverifikasi pada seluruh request ber-metode `POST`. |
| **Otentikasi & Password** | `password_hash($pwd, PASSWORD_BCRYPT)` dan `password_verify()`. Tidak ada penyimpanan teks sandi polos. |
| **Sesi Aman** | `session_regenerate_id(true)` saat proses autentikasi berhasil, atribut cookie sesi `HttpOnly`, `SameSite=Lax`, dan `Secure` (saat HTTPS aktif). |
| **Role-Based Access Control (RBAC)** | Pengecekan ketat pada router: route bertanda `admin` akan menolak akses dari pengguna ber-role `user` (HTTP 403 Forbidden atau redirect dengan flash alert). |
| **Upload File CSV** | Validasi ekstensi `.csv`, MIME type (`text/csv`, `text/plain`), batas ukuran file (maks 5MB), verifikasi format baris header, dan pelaporan rinci baris data yang cacat (*error report*). |

